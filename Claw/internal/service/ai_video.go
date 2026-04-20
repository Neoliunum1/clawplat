package service

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"mime"
	"mime/multipart"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/google/uuid"

	"openclaw-backend/internal/config"
	"openclaw-backend/internal/model"
)

const tmpImageUploadEndpoint = "https://tmpfile.link/api/upload"

// AIVideoService Veo 3.1 视频生成服务
type AIVideoService struct {
	cfg    config.JiekouAIConfig
	client *http.Client
}

type tmpImageUploadResponse struct {
	DownloadLink        string `json:"downloadLink"`
	DownloadLinkEncoded string `json:"downloadLinkEncoded"`
	FileName            string `json:"fileName"`
}

// NewAIVideoService 创建视频生成服务实例
func NewAIVideoService(cfg config.JiekouAIConfig) *AIVideoService {
	return &AIVideoService{
		cfg: cfg,
		client: &http.Client{
			Timeout: 120 * time.Second,
		},
	}
}

func applyVideoDefaults(req *model.GenerateVideoRequest) {
	if req.AspectRatio == "" {
		req.AspectRatio = "16:9"
	}
	if req.DurationSeconds == 0 {
		req.DurationSeconds = 8
	}
	if req.Resolution == "" {
		req.Resolution = "720p"
	}
}

func mustJSON(v interface{}) string {
	data, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return fmt.Sprintf("<json marshal error: %v>", err)
	}
	return string(data)
}

// PrepareVideoPayload 预处理视频生成请求，把图片转换为公网 URL
func (s *AIVideoService) PrepareVideoPayload(req model.GenerateVideoRequest) (*model.GenerateVideoResponse, error) {
	log.Printf("[ai_video.prepare] incoming request:\n%s", mustJSON(req))
	applyVideoDefaults(&req)
	log.Printf("[ai_video.prepare] request after defaults:\n%s", mustJSON(req))

	if s.cfg.APIKey == "" {
		resp := &model.GenerateVideoResponse{
			Success:           true,
			Message:           "[Mock] 视频请求预处理完成",
			NormalizedPayload: &req,
		}
		log.Printf("[ai_video.prepare] mock response:\n%s", mustJSON(resp))
		return resp, nil
	}

	normalizedReq, err := s.normalizeImageSources(req)
	if err != nil {
		resp := &model.GenerateVideoResponse{
			Success: false,
			Error:   fmt.Sprintf("处理参考图片失败: %v", err),
		}
		log.Printf("[ai_video.prepare] normalize failed: %v", err)
		log.Printf("[ai_video.prepare] response:\n%s", mustJSON(resp))
		return resp, nil
	}

	resp := &model.GenerateVideoResponse{
		Success:           true,
		Message:           "视频请求预处理完成",
		NormalizedPayload: &normalizedReq,
	}
	log.Printf("[ai_video.prepare] normalized payload:\n%s", mustJSON(normalizedReq))
	log.Printf("[ai_video.prepare] response:\n%s", mustJSON(resp))
	return resp, nil
}

// GenerateVideo 提交视频生成任务
func (s *AIVideoService) GenerateVideo(req model.GenerateVideoRequest) (*model.GenerateVideoResponse, error) {
	log.Printf("[ai_video.generate] incoming request:\n%s", mustJSON(req))

	if s.cfg.APIKey == "" {
		resp, err := s.mockGenerateVideo(req)
		if resp != nil {
			log.Printf("[ai_video.generate] mock response:\n%s", mustJSON(resp))
		}
		return resp, err
	}

	applyVideoDefaults(&req)
	log.Printf("[ai_video.generate] request after defaults:\n%s", mustJSON(req))

	normalizedReq, err := s.normalizeImageSources(req)
	if err != nil {
		resp := &model.GenerateVideoResponse{
			Success: false,
			Error:   fmt.Sprintf("处理参考图片失败: %v", err),
		}
		log.Printf("[ai_video.generate] normalize failed: %v", err)
		log.Printf("[ai_video.generate] response:\n%s", mustJSON(resp))
		return resp, nil
	}
	log.Printf("[ai_video.generate] normalized payload:\n%s", mustJSON(normalizedReq))

	body, err := json.Marshal(normalizedReq)
	if err != nil {
		resp := &model.GenerateVideoResponse{
			Success: false,
			Error:   fmt.Sprintf("序列化请求失败: %v", err),
		}
		log.Printf("[ai_video.generate] marshal failed: %v", err)
		log.Printf("[ai_video.generate] response:\n%s", mustJSON(resp))
		return resp, nil
	}

	apiURL := strings.TrimRight(s.cfg.BaseURL, "/") + s.cfg.VideoEndpoint
	log.Printf("[ai_video.generate] upstream request url=%s", apiURL)
	log.Printf("[ai_video.generate] upstream request body:\n%s", string(body))

	httpReq, err := http.NewRequest("POST", apiURL, bytes.NewReader(body))
	if err != nil {
		resp := &model.GenerateVideoResponse{
			Success: false,
			Error:   fmt.Sprintf("创建请求失败: %v", err),
		}
		log.Printf("[ai_video.generate] create request failed: %v", err)
		log.Printf("[ai_video.generate] response:\n%s", mustJSON(resp))
		return resp, nil
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Authorization", "Bearer "+s.cfg.APIKey)

	resp, err := s.client.Do(httpReq)
	if err != nil {
		apiResp := &model.GenerateVideoResponse{
			Success: false,
			Error:   fmt.Sprintf("调用视频生成 API 失败: %v", err),
		}
		log.Printf("[ai_video.generate] upstream call failed: %v", err)
		log.Printf("[ai_video.generate] response:\n%s", mustJSON(apiResp))
		return apiResp, nil
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		apiResp := &model.GenerateVideoResponse{
			Success: false,
			Error:   fmt.Sprintf("读取响应失败: %v", err),
		}
		log.Printf("[ai_video.generate] upstream read body failed: %v", err)
		log.Printf("[ai_video.generate] response:\n%s", mustJSON(apiResp))
		return apiResp, nil
	}
	log.Printf("[ai_video.generate] upstream response status=%d body=%s", resp.StatusCode, string(respBody))

	if resp.StatusCode != http.StatusOK {
		apiResp := &model.GenerateVideoResponse{
			Success: false,
			Error:   fmt.Sprintf("视频生成 API 返回错误 (%d): %s", resp.StatusCode, string(respBody)),
		}
		log.Printf("[ai_video.generate] response:\n%s", mustJSON(apiResp))
		return apiResp, nil
	}

	var upstreamResp struct {
		TaskID string `json:"task_id"`
	}
	if err := json.Unmarshal(respBody, &upstreamResp); err != nil {
		apiResp := &model.GenerateVideoResponse{
			Success: false,
			Error:   fmt.Sprintf("解析响应失败: %v", err),
		}
		log.Printf("[ai_video.generate] unmarshal upstream response failed: %v", err)
		log.Printf("[ai_video.generate] response:\n%s", mustJSON(apiResp))
		return apiResp, nil
	}

	finalResp := &model.GenerateVideoResponse{
		Success:           true,
		TaskID:            upstreamResp.TaskID,
		Message:           "视频生成任务已提交",
		NormalizedPayload: &normalizedReq,
	}
	log.Printf("[ai_video.generate] final response:\n%s", mustJSON(finalResp))
	return finalResp, nil
}

func (s *AIVideoService) normalizeImageSources(req model.GenerateVideoRequest) (model.GenerateVideoRequest, error) {
	var err error
	if req.Image, err = s.ensurePublicImageURL(req.Image, "首帧图片"); err != nil {
		return req, err
	}
	if req.LastImage, err = s.ensurePublicImageURL(req.LastImage, "尾帧图片"); err != nil {
		return req, err
	}
	for i := range req.ReferenceImages {
		label := fmt.Sprintf("参考图 #%d", i+1)
		if req.ReferenceImages[i].Image, err = s.ensurePublicImageURL(req.ReferenceImages[i].Image, label); err != nil {
			return req, err
		}
	}
	return req, nil
}

func (s *AIVideoService) ensurePublicImageURL(src, label string) (string, error) {
	src = strings.TrimSpace(src)
	log.Printf("[ai_video.image] %s incoming source=%s", label, src)
	if src == "" {
		return "", nil
	}
	if isLikelyPublicHTTPURL(src) {
		log.Printf("[ai_video.image] %s already public url=%s", label, src)
		return src, nil
	}

	tmpFile, fileName, cleanup, err := s.materializeImageSource(src, label)
	if err != nil {
		return "", err
	}
	defer cleanup()

	publicURL, err := s.uploadTempImage(tmpFile, fileName)
	if err != nil {
		return "", fmt.Errorf("%s 转公网 URL 失败: %w", label, err)
	}
	log.Printf("[ai_video.image] %s uploaded public url=%s", label, publicURL)
	return publicURL, nil
}

func (s *AIVideoService) materializeImageSource(src, label string) (string, string, func(), error) {
	if strings.HasPrefix(src, "data:") {
		log.Printf("[ai_video.image] %s materialize from data url", label)
		return writeDataURLToTempFile(src, label)
	}
	if isHTTPURL(src) {
		log.Printf("[ai_video.image] %s materialize by downloading url=%s", label, src)
		return s.downloadImageToTempFile(src, label)
	}
	if localPath, err := s.resolveLocalImagePath(src); err == nil {
		log.Printf("[ai_video.image] %s materialize from local file=%s", label, localPath)
		return localPath, filepath.Base(localPath), func() {}, nil
	}
	return "", "", func() {}, fmt.Errorf("%s 不是可识别的图片来源: %s", label, src)
}

func (s *AIVideoService) resolveLocalImagePath(src string) (string, error) {
	if src == "" {
		return "", fmt.Errorf("empty path")
	}
	candidates := make([]string, 0, 4)
	if filepath.IsAbs(src) {
		candidates = append(candidates, src)
	} else {
		wd, _ := os.Getwd()
		projectRoot := findProjectRoot(wd)
		candidates = append(candidates,
			filepath.Join(wd, src),
			filepath.Join(projectRoot, src),
			filepath.Join(projectRoot, "frontend", "public", "studio", src),
		)
	}
	for _, candidate := range candidates {
		if info, err := os.Stat(candidate); err == nil && !info.IsDir() {
			return candidate, nil
		}
	}
	return "", fmt.Errorf("local file not found: %s", src)
}

func (s *AIVideoService) downloadImageToTempFile(rawURL, label string) (string, string, func(), error) {
	log.Printf("[ai_video.image] download request label=%s url=%s", label, rawURL)
	resp, err := s.client.Get(rawURL)
	if err != nil {
		return "", "", func() {}, fmt.Errorf("下载 %s 失败: %w", label, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", "", func() {}, fmt.Errorf("下载 %s 失败，状态码 %d", label, resp.StatusCode)
	}

	contentType := normalizeImageContentType(resp.Header.Get("Content-Type"))
	ext := canonicalizeImageExtension(strings.ToLower(filepath.Ext(strings.Split(strings.Split(rawURL, "?")[0], "#")[0])), contentType)
	if ext == "" {
		ext = imageExtensionFromMimeType(contentType)
	}
	if ext == "" {
		ext = ".jpg"
	}

	tmpFile, err := os.CreateTemp("", "openclaw-video-ref-*"+ext)
	if err != nil {
		return "", "", func() {}, fmt.Errorf("创建临时文件失败: %w", err)
	}
	cleanup := func() { _ = os.Remove(tmpFile.Name()) }
	if _, err := io.Copy(tmpFile, resp.Body); err != nil {
		tmpFile.Close()
		cleanup()
		return "", "", func() {}, fmt.Errorf("写入临时文件失败: %w", err)
	}
	if err := tmpFile.Close(); err != nil {
		cleanup()
		return "", "", func() {}, fmt.Errorf("关闭临时文件失败: %w", err)
	}
	log.Printf("[ai_video.image] download saved label=%s temp_file=%s content_type=%s", label, tmpFile.Name(), contentType)
	return tmpFile.Name(), filepath.Base(tmpFile.Name()), cleanup, nil
}

func writeDataURLToTempFile(dataURL, label string) (string, string, func(), error) {
	parts := strings.SplitN(dataURL, ",", 2)
	if len(parts) != 2 {
		return "", "", func() {}, fmt.Errorf("%s data URL 格式非法", label)
	}
	meta := parts[0]
	payload := parts[1]
	if !strings.Contains(meta, ";base64") {
		return "", "", func() {}, fmt.Errorf("%s data URL 缺少 base64 标记", label)
	}
	mimeType := ""
	if strings.HasPrefix(meta, "data:") {
		mimeType = strings.TrimPrefix(strings.Split(meta, ";")[0], "data:")
	}
	decoded, err := base64.StdEncoding.DecodeString(payload)
	if err != nil {
		return "", "", func() {}, fmt.Errorf("%s base64 解码失败: %w", label, err)
	}
	ext := imageExtensionFromMimeType(normalizeImageContentType(mimeType))
	if ext == "" {
		ext = ".png"
	}
	tmpFile, err := os.CreateTemp("", "openclaw-video-ref-*"+ext)
	if err != nil {
		return "", "", func() {}, fmt.Errorf("创建临时文件失败: %w", err)
	}
	cleanup := func() { _ = os.Remove(tmpFile.Name()) }
	if _, err := tmpFile.Write(decoded); err != nil {
		tmpFile.Close()
		cleanup()
		return "", "", func() {}, fmt.Errorf("写入临时文件失败: %w", err)
	}
	if err := tmpFile.Close(); err != nil {
		cleanup()
		return "", "", func() {}, fmt.Errorf("关闭临时文件失败: %w", err)
	}
	log.Printf("[ai_video.image] data url saved label=%s temp_file=%s mime_type=%s", label, tmpFile.Name(), mimeType)
	return tmpFile.Name(), filepath.Base(tmpFile.Name()), cleanup, nil
}

func (s *AIVideoService) uploadTempImage(filePath, fileName string) (string, error) {
	log.Printf("[ai_video.image] upload tmpfile request url=%s file=%s local_path=%s", tmpImageUploadEndpoint, fileName, filePath)
	file, err := os.Open(filePath)
	if err != nil {
		return "", err
	}
	defer file.Close()

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("file", fileName)
	if err != nil {
		return "", err
	}
	if _, err := io.Copy(part, file); err != nil {
		return "", err
	}
	if err := writer.Close(); err != nil {
		return "", err
	}

	req, err := http.NewRequest("POST", tmpImageUploadEndpoint, &body)
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", writer.FormDataContentType())

	resp, err := s.client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", err
	}
	log.Printf("[ai_video.image] upload tmpfile response status=%d body=%s", resp.StatusCode, string(respBody))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("tmpfile.link 返回错误 (%d): %s", resp.StatusCode, string(respBody))
	}

	var apiResp tmpImageUploadResponse
	if err := json.Unmarshal(respBody, &apiResp); err != nil {
		return "", fmt.Errorf("解析 tmpfile.link 响应失败: %w", err)
	}
	publicURL := strings.TrimSpace(apiResp.DownloadLinkEncoded)
	if publicURL == "" {
		publicURL = strings.TrimSpace(apiResp.DownloadLink)
	}
	if publicURL == "" {
		return "", fmt.Errorf("tmpfile.link 未返回下载链接")
	}
	return publicURL, nil
}

// GetVideoTask 查询视频生成任务状态
func (s *AIVideoService) GetVideoTask(taskID string) (*model.VideoTaskResponse, error) {
	log.Printf("[ai_video.task] query task_id=%s", taskID)
	if s.cfg.APIKey == "" {
		resp, err := s.mockGetVideoTask(taskID)
		if resp != nil {
			log.Printf("[ai_video.task] mock response:\n%s", mustJSON(resp))
		}
		return resp, err
	}

	apiURL := strings.TrimRight(s.cfg.BaseURL, "/") + s.cfg.TaskResultEndpoint + "?task_id=" + taskID
	log.Printf("[ai_video.task] upstream request url=%s", apiURL)
	httpReq, err := http.NewRequest("GET", apiURL, nil)
	if err != nil {
		apiResp := &model.VideoTaskResponse{
			Success: false,
			Status:  "error",
			Reason:  fmt.Sprintf("创建请求失败: %v", err),
		}
		log.Printf("[ai_video.task] create request failed: %v", err)
		log.Printf("[ai_video.task] response:\n%s", mustJSON(apiResp))
		return apiResp, nil
	}
	httpReq.Header.Set("Authorization", "Bearer "+s.cfg.APIKey)

	resp, err := s.client.Do(httpReq)
	if err != nil {
		apiResp := &model.VideoTaskResponse{
			Success: false,
			Status:  "error",
			Reason:  fmt.Sprintf("查询任务失败: %v", err),
		}
		log.Printf("[ai_video.task] upstream call failed: %v", err)
		log.Printf("[ai_video.task] response:\n%s", mustJSON(apiResp))
		return apiResp, nil
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		apiResp := &model.VideoTaskResponse{
			Success: false,
			Status:  "error",
			Reason:  fmt.Sprintf("读取响应失败: %v", err),
		}
		log.Printf("[ai_video.task] read response failed: %v", err)
		log.Printf("[ai_video.task] response:\n%s", mustJSON(apiResp))
		return apiResp, nil
	}
	log.Printf("[ai_video.task] upstream response status=%d body=%s", resp.StatusCode, string(respBody))

	if resp.StatusCode != http.StatusOK {
		apiResp := &model.VideoTaskResponse{
			Success: false,
			Status:  "error",
			Reason:  fmt.Sprintf("API 返回错误 (%d): %s", resp.StatusCode, string(respBody)),
		}
		log.Printf("[ai_video.task] response:\n%s", mustJSON(apiResp))
		return apiResp, nil
	}

	var upstreamResp struct {
		Task struct {
			Status          string `json:"status"`
			ProgressPercent int    `json:"progress_percent"`
			ETA             int    `json:"eta"`
			Reason          string `json:"reason"`
		} `json:"task"`
		Videos []model.VideoResult `json:"videos"`
	}
	if err := json.Unmarshal(respBody, &upstreamResp); err != nil {
		apiResp := &model.VideoTaskResponse{
			Success: false,
			Status:  "error",
			Reason:  fmt.Sprintf("解析响应失败: %v", err),
		}
		log.Printf("[ai_video.task] unmarshal upstream response failed: %v", err)
		log.Printf("[ai_video.task] response:\n%s", mustJSON(apiResp))
		return apiResp, nil
	}

	finalResp := &model.VideoTaskResponse{
		Success:         true,
		Status:          upstreamResp.Task.Status,
		ProgressPercent: upstreamResp.Task.ProgressPercent,
		ETA:             upstreamResp.Task.ETA,
		Reason:          upstreamResp.Task.Reason,
		Videos:          upstreamResp.Videos,
	}
	log.Printf("[ai_video.task] final response:\n%s", mustJSON(finalResp))
	return finalResp, nil
}

func normalizeImageContentType(value string) string {
	if value == "" {
		return ""
	}
	return strings.ToLower(strings.TrimSpace(strings.Split(value, ";")[0]))
}

func imageExtensionFromMimeType(contentType string) string {
	contentType = normalizeImageContentType(contentType)
	if contentType == "" {
		return ""
	}
	if exts, _ := mime.ExtensionsByType(contentType); len(exts) > 0 {
		for _, ext := range exts {
			ext = canonicalizeImageExtension(strings.ToLower(ext), contentType)
			if ext != "" {
				return ext
			}
		}
	}
	switch contentType {
	case "image/jpeg":
		return ".jpeg"
	case "image/png":
		return ".png"
	case "image/webp":
		return ".webp"
	case "image/bmp":
		return ".bmp"
	case "image/gif":
		return ".gif"
	default:
		return ""
	}
}

func canonicalizeImageExtension(ext, contentType string) string {
	switch ext {
	case ".jpe", ".jfif", ".pjpeg":
		return ".jpeg"
	}
	if normalizeImageContentType(contentType) == "image/jpeg" && ext == "" {
		return ".jpeg"
	}
	return ext
}

func isHTTPURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil {
		return false
	}
	return u.Scheme == "http" || u.Scheme == "https"
}

func isLikelyPublicHTTPURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil {
		return false
	}
	if u.Scheme != "http" && u.Scheme != "https" {
		return false
	}
	host := strings.TrimSpace(u.Hostname())
	if host == "" || host == "localhost" || strings.HasSuffix(host, ".local") {
		return false
	}
	if ip := net.ParseIP(host); ip != nil {
		if ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalMulticast() || ip.IsLinkLocalUnicast() || ip.IsUnspecified() {
			return false
		}
		return true
	}
	return strings.Contains(host, ".")
}

func findProjectRoot(start string) string {
	dir := start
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
	return start
}

// mockGenerateVideo mock 视频生成
func (s *AIVideoService) mockGenerateVideo(_ model.GenerateVideoRequest) (*model.GenerateVideoResponse, error) {
	mockTaskID := "mock-video-" + uuid.New().String()[:8]
	return &model.GenerateVideoResponse{
		Success: true,
		TaskID:  mockTaskID,
		Message: "[Mock] 视频生成任务已提交",
	}, nil
}

// mockGetVideoTask mock 查询视频任务
func (s *AIVideoService) mockGetVideoTask(taskID string) (*model.VideoTaskResponse, error) {
	return &model.VideoTaskResponse{
		Success:         true,
		Status:          "completed",
		ProgressPercent: 100,
		ETA:             0,
		Videos: []model.VideoResult{
			{
				VideoURL:    "https://mock.example.com/videos/" + taskID + ".mp4",
				VideoType:   "mp4",
				VideoURLTTL: "3600",
			},
		},
	}, nil
}
