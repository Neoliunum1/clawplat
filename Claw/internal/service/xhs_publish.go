package service

import (
	"encoding/json"
	"fmt"
	"io"
	"mime"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"openclaw-backend/internal/config"
	"openclaw-backend/internal/model"

	"go.uber.org/zap"
)

// XHSPublishService 小红书发布服务
type XHSPublishService struct {
	cookieDir string
	stealthJS string
	headless  bool
	logger    *zap.Logger
}

type sauCommandResult struct {
	Command string
	Dir     string
}

type sauCLIResponse struct {
	Success    bool   `json:"success"`
	Message    string `json:"message,omitempty"`
	Error      string `json:"error,omitempty"`
	XhsNoteURL string `json:"xhs_note_url,omitempty"`
	NoteURL    string `json:"note_url,omitempty"`
	URL        string `json:"url,omitempty"`
}

// NewXHSPublishService 创建发布服务实例
func NewXHSPublishService(cfg config.BrowserConfig, cookieDir string) *XHSPublishService {
	logger, _ := zap.NewProduction()
	return &XHSPublishService{
		cookieDir: cookieDir,
		stealthJS: cfg.StealthJS,
		headless:  cfg.Headless,
		logger:    logger,
	}
}

// Publish 发布小红书笔记/视频
func (s *XHSPublishService) Publish(req model.PublishRequest) (*model.PublishResponse, error) {
	// 1. 检查 Cookie 文件是否存在
	cookiePath := filepath.Join(s.cookieDir, req.AccountID+".json")
	if _, err := os.Stat(cookiePath); os.IsNotExist(err) {
		return &model.PublishResponse{
			Success:       false,
			PublishStatus: "failed",
			ErrorMessage:  fmt.Sprintf("cookie file not found for account: %s, please login first", req.AccountID),
		}, nil
	}

	// 2. 下载媒体文件到临时目录
	localPaths, err := s.downloadMedia(req.MediaURLs, req.ContentType)
	if err != nil {
		return &model.PublishResponse{
			Success:       false,
			PublishStatus: "failed",
			ErrorMessage:  fmt.Sprintf("failed to download media: %v", err),
		}, nil
	}
	// 发布完成后清理临时文件
	defer s.cleanupMedia(localPaths)

	if err := validateMediaFiles(req.ContentType, localPaths); err != nil {
		return &model.PublishResponse{
			Success:       false,
			PublishStatus: "failed",
			ErrorMessage:  err.Error(),
		}, nil
	}

	// 3. 构建 sau CLI 命令
	cmdInfo := s.buildSauCommand(req, localPaths)
	s.logger.Info("executing sau command", zap.String("command", cmdInfo.Command))

	// 4. 执行命令
	cmd := exec.Command("bash", "-c", cmdInfo.Command)
	cmd.Dir = cmdInfo.Dir
	output, err := cmd.CombinedOutput()
	outputText := strings.TrimSpace(string(output))
	if err != nil {
		s.logger.Warn("sau CLI failed",
			zap.String("error", err.Error()),
			zap.String("output", outputText))
		return &model.PublishResponse{
			Success:       false,
			PublishStatus: "failed",
			ErrorMessage:  extractSauErrorMessage(outputText, err),
		}, nil
	}

	s.logger.Info("sau command succeeded", zap.String("output", outputText))

	// 5. 解析输出，构建响应
	resp := s.parseSauOutput(outputText, req)
	return resp, nil
}

// buildSauCommand 构建 sau CLI 命令字符串
func (s *XHSPublishService) buildSauCommand(req model.PublishRequest, localPaths []string) sauCommandResult {
	// 确定上传子命令
	subCmd := "upload-note"
	mediaArgs := ""
	contentArg := fmt.Sprintf(`--note %s`, quoteShellArg(req.Content))
	if req.ContentType == "video" {
		subCmd = "upload-video"
		contentArg = fmt.Sprintf(`--desc %s`, quoteShellArg(req.Content))
		if len(localPaths) > 0 {
			mediaArgs = fmt.Sprintf(`--file %s`, quoteShellArg(localPaths[0]))
		}
	} else if len(localPaths) > 0 {
		quotedPaths := make([]string, 0, len(localPaths))
		for _, path := range localPaths {
			quotedPaths = append(quotedPaths, quoteShellArg(path))
		}
		mediaArgs = fmt.Sprintf("--images %s", strings.Join(quotedPaths, " "))
	}

	// 构建 tags 参数
	tagsArg := ""
	if len(req.Tags) > 0 {
		tagsArg = fmt.Sprintf(`--tags %s`, quoteShellArg(strings.Join(req.Tags, ",")))
	}

	// 基础命令 — 使用项目内打包的 xhs_api.py
	scriptDir := filepath.Join(s.getProjectRoot(), "scripts", "social_auto_upload")
	pythonBin := s.findPython(scriptDir)
	cmd := fmt.Sprintf(
		`cd %s && %s xhs_api.py %s --account %s %s --title %s %s %s`,
		quoteShellArg(scriptDir),
		quoteShellArg(pythonBin),
		subCmd,
		quoteShellArg(req.AccountID),
		mediaArgs,
		quoteShellArg(req.Title),
		contentArg,
		tagsArg,
	)

	// 定时发布
	if req.PublishMode == "scheduled" && req.ScheduledTime != "" {
		cmd += fmt.Sprintf(` --schedule %s`, quoteShellArg(req.ScheduledTime))
	}

	if !s.headless {
		cmd += ` --headed`
	}

	return sauCommandResult{Command: cmd, Dir: scriptDir}
}

// downloadMedia 将 URL 下载到临时目录，返回本地路径列表
func (s *XHSPublishService) downloadMedia(urls []string, expectedContentType string) ([]string, error) {
	if len(urls) == 0 {
		return nil, nil
	}

	tmpDir, err := os.MkdirTemp("", "openclaw-media-*")
	if err != nil {
		return nil, fmt.Errorf("failed to create temp dir: %w", err)
	}

	var localPaths []string
	client := &http.Client{Timeout: 60 * time.Second}

	for i, rawURL := range urls {
		if rawURL == "" {
			continue
		}

		// 如果已经是本地文件路径，直接使用
		if strings.HasPrefix(rawURL, "/") || strings.HasPrefix(rawURL, "./") {
			localPaths = append(localPaths, rawURL)
			continue
		}

		resp, err := client.Get(rawURL)
		if err != nil {
			return localPaths, fmt.Errorf("failed to download %s: %w", rawURL, err)
		}

		if resp.StatusCode != http.StatusOK {
			resp.Body.Close()
			return localPaths, fmt.Errorf("download %s returned status %d", rawURL, resp.StatusCode)
		}

		contentType := normalizeContentType(resp.Header.Get("Content-Type"))
		ext, err := detectMediaExtension(rawURL, contentType, expectedContentType)
		if err != nil {
			resp.Body.Close()
			return localPaths, err
		}

		localPath := filepath.Join(tmpDir, fmt.Sprintf("media_%d%s", i, ext))
		file, err := os.Create(localPath)
		if err != nil {
			resp.Body.Close()
			return localPaths, fmt.Errorf("failed to create file %s: %w", localPath, err)
		}

		if _, err := io.Copy(file, resp.Body); err != nil {
			file.Close()
			resp.Body.Close()
			return localPaths, fmt.Errorf("failed to write file %s: %w", localPath, err)
		}
		file.Close()
		resp.Body.Close()

		localPaths = append(localPaths, localPath)
	}

	return localPaths, nil
}

// getProjectRoot 获取项目根目录（通过查找 go.mod 所在位置）
func (s *XHSPublishService) getProjectRoot() string {
	// 从当前工作目录往上查找 go.mod
	dir, _ := os.Getwd()
	for {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			return dir
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			break
		}
		dir = parent
	}
	// fallback: 当前目录
	wd, _ := os.Getwd()
	return wd
}

// findPython 查找可用的 Python 解释器（优先使用项目内 venv）
func (s *XHSPublishService) findPython(scriptDir string) string {
	// 1. 项目内 scripts/social_auto_upload/.venv/bin/python
	venvPy := filepath.Join(scriptDir, ".venv", "bin", "python")
	if _, err := os.Stat(venvPy); err == nil {
		return venvPy
	}
	// 2. 仓库根目录 .venv（使用 pip install -r scripts/social_auto_upload/requirements.txt 生成）
	rootPy := filepath.Join(s.getProjectRoot(), ".venv", "bin", "python")
	if _, err := os.Stat(rootPy); err == nil {
		return rootPy
	}
	// 3. social-auto-upload 原始 venv（macOS 典型路径）
	homePy := filepath.Join(os.Getenv("HOME"), "social-auto-upload", ".venv", "bin", "python")
	if _, err := os.Stat(homePy); err == nil {
		return homePy
	}
	// 4. 系统 python3
	return "python3"
}

// cleanupMedia 清理临时媒体文件
func (s *XHSPublishService) cleanupMedia(paths []string) {
	if len(paths) == 0 {
		return
	}
	// 所有临时文件都在同一个临时目录中，清理该目录
	dirs := make(map[string]struct{})
	for _, p := range paths {
		// 只清理临时目录中的文件
		if strings.Contains(p, "openclaw-media-") {
			dirs[filepath.Dir(p)] = struct{}{}
		}
	}
	for dir := range dirs {
		if err := os.RemoveAll(dir); err != nil {
			s.logger.Warn("failed to cleanup temp dir", zap.String("dir", dir), zap.Error(err))
		}
	}
}

// parseSauOutput 解析 sau CLI 输出，构建响应
func (s *XHSPublishService) parseSauOutput(output string, req model.PublishRequest) *model.PublishResponse {
	status := "published"
	if req.PublishMode == "scheduled" {
		status = "scheduled"
	}

	if parsed, ok := parseSauJSON(output); ok {
		if !parsed.Success {
			return &model.PublishResponse{
				Success:       false,
				PublishStatus: "failed",
				ErrorMessage:  firstNonEmpty(parsed.Error, parsed.Message, "publish failed"),
			}
		}
		return &model.PublishResponse{
			Success:       true,
			PublishStatus: status,
			XhsNoteURL:    firstNonEmpty(parsed.XhsNoteURL, parsed.NoteURL, parsed.URL, extractNoteURL(output)),
			Message:       firstNonEmpty(parsed.Message, "publish succeeded"),
		}
	}

	return &model.PublishResponse{
		Success:       true,
		PublishStatus: status,
		XhsNoteURL:    extractNoteURL(output),
		Message:       "publish succeeded",
	}
}

func validateMediaFiles(contentType string, localPaths []string) error {
	if contentType != "video" {
		return nil
	}
	if len(localPaths) == 0 {
		return fmt.Errorf("视频发布失败：未找到可上传的视频文件")
	}
	if !isLikelyVideoFile(localPaths[0]) {
		return fmt.Errorf("视频发布失败：素材不是有效的视频文件（%s）", filepath.Base(localPaths[0]))
	}
	return nil
}

func normalizeContentType(value string) string {
	if value == "" {
		return ""
	}
	return strings.ToLower(strings.TrimSpace(strings.Split(value, ";")[0]))
}

func detectMediaExtension(rawURL, contentType, expectedContentType string) (string, error) {
	cleanURL := strings.Split(strings.Split(rawURL, "?")[0], "#")[0]
	ext := canonicalizeMediaExtension(strings.ToLower(filepath.Ext(cleanURL)), contentType)
	if isUsableExt(ext) {
		if expectedContentType == "video" && !isLikelyVideoFile("file"+ext) && strings.HasPrefix(contentType, "image/") {
			return "", fmt.Errorf("video media url returned non-video content type: %s", contentType)
		}
		return ext, nil
	}

	if contentType != "" {
		if expectedContentType == "video" && !strings.HasPrefix(contentType, "video/") {
			return "", fmt.Errorf("video media url returned non-video content type: %s", contentType)
		}
		if exts, _ := mime.ExtensionsByType(contentType); len(exts) > 0 {
			for _, candidate := range exts {
				candidate = canonicalizeMediaExtension(strings.ToLower(candidate), contentType)
				if isUsableExt(candidate) {
					return candidate, nil
				}
			}
		}
	}

	if expectedContentType == "video" {
		return ".mp4", nil
	}
	return ".jpg", nil
}

func canonicalizeMediaExtension(ext, contentType string) string {
	switch ext {
	case ".jpe", ".jfif", ".pjpeg":
		return ".jpeg"
	}
	if normalizeContentType(contentType) == "image/jpeg" && ext == "" {
		return ".jpeg"
	}
	return ext
}

func isUsableExt(ext string) bool {
	return ext != "" && len(ext) <= 8 && !strings.Contains(ext, "/")
}

func isLikelyVideoFile(path string) bool {
	switch strings.ToLower(filepath.Ext(path)) {
	case ".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm":
		return true
	default:
		return false
	}
}

func parseSauJSON(output string) (*sauCLIResponse, bool) {
	for _, line := range reverseNonEmptyLines(output) {
		if !strings.HasPrefix(line, "{") {
			continue
		}
		var parsed sauCLIResponse
		if err := json.Unmarshal([]byte(line), &parsed); err == nil {
			return &parsed, true
		}
	}
	return nil, false
}

func extractSauErrorMessage(output string, err error) string {
	if parsed, ok := parseSauJSON(output); ok {
		return firstNonEmpty(parsed.Error, parsed.Message, errString(err), "publish failed")
	}
	for _, line := range reverseNonEmptyLines(output) {
		if strings.Contains(strings.ToLower(line), "error") {
			return line
		}
	}
	for _, line := range reverseNonEmptyLines(output) {
		return line
	}
	return firstNonEmpty(errString(err), "publish failed")
}

func extractNoteURL(output string) string {
	for _, line := range strings.Split(output, "\n") {
		line = strings.TrimSpace(line)
		if strings.Contains(line, "xiaohongshu.com/explore/") || strings.Contains(line, "xhslink.com/") {
			return line
		}
	}
	return ""
}

func reverseNonEmptyLines(output string) []string {
	lines := strings.Split(output, "\n")
	result := make([]string, 0, len(lines))
	for i := len(lines) - 1; i >= 0; i-- {
		line := strings.TrimSpace(lines[i])
		if line != "" {
			result = append(result, line)
		}
	}
	return result
}

func firstNonEmpty(values ...string) string {
	for _, value := range values {
		if strings.TrimSpace(value) != "" {
			return strings.TrimSpace(value)
		}
	}
	return ""
}

func errString(err error) string {
	if err == nil {
		return ""
	}
	return err.Error()
}

// escapeShellArg 转义 shell 参数中的特殊字符
func escapeShellArg(s string) string {
	s = strings.ReplaceAll(s, `\\`, `\\\\`)
	s = strings.ReplaceAll(s, `"`, `\\"`)
	s = strings.ReplaceAll(s, "`", "\\`")
	s = strings.ReplaceAll(s, "$", `\\$`)
	return s
}

func quoteShellArg(s string) string {
	return `"` + escapeShellArg(s) + `"`
}
