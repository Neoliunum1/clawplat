package service

import (
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"

	"openclaw-backend/internal/model"
	"openclaw-backend/internal/store"
)

// LoginSession 登录会话
type LoginSession struct {
	SessionID  string
	Platform   string
	QRImage    string
	Status     string
	CreatedAt  time.Time
	AccountID  string
	StatusFile string
	LogFile    string
	Command    *exec.Cmd
}

type loginWorkerStatus struct {
	SessionID  string `json:"session_id"`
	AccountID  string `json:"account_id"`
	Status     string `json:"status"`
	QRImage    string `json:"qr_image,omitempty"`
	Message    string `json:"message,omitempty"`
	Error      string `json:"error,omitempty"`
	CurrentURL string `json:"current_url,omitempty"`
	UpdatedAt  string `json:"updated_at,omitempty"`
}

// XHSLoginService 小红书登录服务
type XHSLoginService struct {
	cookieStore *store.CookieStore
	sessions    sync.Map
	headless    bool
	sessionDir  string
	projectRoot string
}

// NewXHSLoginService 创建登录服务实例
func NewXHSLoginService(cookieStore *store.CookieStore, headless bool) *XHSLoginService {
	projectRoot, _ := os.Getwd()
	sessionDir := filepath.Join(filepath.Dir(cookieStore.Dir), "login_sessions")
	_ = os.MkdirAll(sessionDir, 0755)
	return &XHSLoginService{
		cookieStore: cookieStore,
		headless:    headless,
		sessionDir:  sessionDir,
		projectRoot: projectRoot,
	}
}

func (s *XHSLoginService) pythonExecutable() string {
	candidates := []string{
		filepath.Join(s.projectRoot, "scripts", "social_auto_upload", ".venv", "bin", "python"),
		filepath.Join(s.projectRoot, "scripts", "social_auto_upload", ".venv", "bin", "python3"),
		filepath.Join(s.projectRoot, ".venv", "bin", "python"),
		filepath.Join(s.projectRoot, ".venv", "bin", "python3"),
		filepath.Join(os.Getenv("HOME"), "social-auto-upload", ".venv", "bin", "python"),
	}
	for _, candidate := range candidates {
		if info, err := os.Stat(candidate); err == nil && !info.IsDir() {
			return candidate
		}
	}
	return "python3"
}

func (s *XHSLoginService) loginScriptPath() string {
	return filepath.Join(s.projectRoot, "scripts", "social_auto_upload", "xhs_login_session.py")
}

func (s *XHSLoginService) startLoginWorker(sessionID, accountID, statusFile, logFile string) (*exec.Cmd, error) {
	pythonExec := s.pythonExecutable()
	scriptPath := s.loginScriptPath()
	cookieFile := s.cookieStore.Path(accountID)

	if err := os.MkdirAll(filepath.Dir(statusFile), 0755); err != nil {
		return nil, err
	}
	logWriter, err := os.Create(logFile)
	if err != nil {
		return nil, err
	}

	args := []string{scriptPath, "--session-id", sessionID, "--account-id", accountID, "--cookie-file", cookieFile, "--status-file", statusFile}
	if s.headless {
		args = append(args, "--headless")
	} else {
		args = append(args, "--headed")
	}

	cmd := exec.Command(pythonExec, args...)
	cmd.Dir = s.projectRoot
	cmd.Stdout = logWriter
	cmd.Stderr = logWriter
	if err := cmd.Start(); err != nil {
		_ = logWriter.Close()
		return nil, err
	}

	go func() {
		defer logWriter.Close()
		_ = cmd.Wait()
	}()
	return cmd, nil
}

func (s *XHSLoginService) stopLoginWorker(session *LoginSession) {
	if session == nil || session.Command == nil || session.Command.Process == nil {
		return
	}
	_ = session.Command.Process.Kill()
}

func (s *XHSLoginService) readWorkerStatus(statusFile string) (*loginWorkerStatus, error) {
	data, err := os.ReadFile(statusFile)
	if err != nil {
		return nil, err
	}
	var status loginWorkerStatus
	if err := json.Unmarshal(data, &status); err != nil {
		return nil, err
	}
	return &status, nil
}

func (s *XHSLoginService) waitForQRCode(statusFile string, timeout time.Duration) (*loginWorkerStatus, error) {
	deadline := time.Now().Add(timeout)
	for time.Now().Before(deadline) {
		status, err := s.readWorkerStatus(statusFile)
		if err == nil {
			if status.QRImage != "" {
				return status, nil
			}
			if status.Status == "failed" || status.Status == "timeout" {
				msg := status.Error
				if msg == "" {
					msg = status.Message
				}
				if msg == "" {
					msg = "二维码生成失败"
				}
				return status, fmt.Errorf(msg)
			}
		}
		time.Sleep(500 * time.Millisecond)
	}
	return nil, fmt.Errorf("等待二维码超时")
}

func stringValue(v interface{}) string {
	switch val := v.(type) {
	case string:
		return val
	case fmt.Stringer:
		return val.String()
	case float64:
		return fmt.Sprintf("%.0f", val)
	case int:
		return fmt.Sprintf("%d", val)
	default:
		return ""
	}
}

func intValue(v interface{}) int {
	switch val := v.(type) {
	case int:
		return val
	case int32:
		return int(val)
	case int64:
		return int(val)
	case float64:
		return int(val)
	default:
		return 0
	}
}

func buildAccountFromCookie(accountID string, info map[string]interface{}, modTime time.Time) model.XhsAccount {
	nickname := stringValue(info["nickname"])
	if nickname == "" {
		nickname = stringValue(info["userName"])
	}
	if nickname == "" {
		nickname = "小红书用户"
	}

	xhsID := stringValue(info["xhs_id"])
	if xhsID == "" {
		xhsID = stringValue(info["redId"])
	}
	if xhsID == "" {
		xhsID = stringValue(info["id"])
	}
	if xhsID == "" {
		xhsID = stringValue(info["userId"])
	}

	avatarURL := stringValue(info["avatar_url"])
	if avatarURL == "" {
		avatarURL = stringValue(info["avatar"])
	}
	if avatarURL == "" {
		avatarURL = stringValue(info["userAvatar"])
	}

	date := modTime.Format("2006-01-02")
	checkTime := modTime.Format("2006-01-02 15:04:05")
	return model.XhsAccount{
		ID:              accountID,
		Platform:        "xiaohongshu",
		Nickname:        nickname,
		XhsID:           xhsID,
		AvatarURL:       avatarURL,
		CookieStatus:    "valid",
		CookieLastCheck: checkTime,
		FansCount:       intValue(info["fansCount"]),
		FollowingCount:  0,
		NotesCount:      intValue(info["noteCount"]),
		LikesCollected:  intValue(info["likesCount"]),
		Group:           "已托管账号",
		Remark:          "从 cookie 恢复",
		HealthScore:     85,
		RiskLevel:       "low",
		DailyPostCount:  0,
		DailyPostLimit:  3,
		ViolationCount:  0,
		Status:          "active",
		CreatedAt:       date,
		UpdatedAt:       date,
	}
}

// StartLogin 开始扫码登录
func (s *XHSLoginService) StartLogin(platform string) (*model.LoginStartResponse, error) {
	sessionID := uuid.New().String()
	accountID := fmt.Sprintf("acc_xhs_%d", time.Now().UnixMilli())
	statusFile := filepath.Join(s.sessionDir, sessionID+".json")
	logFile := filepath.Join(s.sessionDir, sessionID+".log")

	cmd, err := s.startLoginWorker(sessionID, accountID, statusFile, logFile)
	if err != nil {
		return &model.LoginStartResponse{Success: false, Error: err.Error()}, err
	}

	session := &LoginSession{
		SessionID:  sessionID,
		Platform:   platform,
		Status:     "starting",
		CreatedAt:  time.Now(),
		AccountID:  accountID,
		StatusFile: statusFile,
		LogFile:    logFile,
		Command:    cmd,
	}
	s.sessions.Store(sessionID, session)

	status, err := s.waitForQRCode(statusFile, 45*time.Second)
	if err != nil {
		return &model.LoginStartResponse{Success: false, Error: err.Error()}, err
	}
	session.QRImage = status.QRImage
	session.Status = status.Status
	s.sessions.Store(sessionID, session)

	return &model.LoginStartResponse{
		Success:   true,
		QRImage:   status.QRImage,
		SessionID: sessionID,
	}, nil
}

// RefreshQR 刷新二维码
func (s *XHSLoginService) RefreshQR(sessionID string) (*model.LoginStartResponse, error) {
	val, ok := s.sessions.Load(sessionID)
	if !ok {
		return &model.LoginStartResponse{Success: false, Error: "session not found"}, fmt.Errorf("session not found: %s", sessionID)
	}

	session := val.(*LoginSession)
	s.stopLoginWorker(session)
	cmd, err := s.startLoginWorker(session.SessionID, session.AccountID, session.StatusFile, session.LogFile)
	if err != nil {
		return &model.LoginStartResponse{Success: false, Error: err.Error()}, err
	}
	session.Command = cmd
	session.Status = "starting"
	s.sessions.Store(sessionID, session)

	status, err := s.waitForQRCode(session.StatusFile, 45*time.Second)
	if err != nil {
		return &model.LoginStartResponse{Success: false, Error: err.Error()}, err
	}
	session.QRImage = status.QRImage
	session.Status = status.Status
	s.sessions.Store(sessionID, session)

	return &model.LoginStartResponse{
		Success:   true,
		QRImage:   status.QRImage,
		SessionID: sessionID,
	}, nil
}

// ConfirmLogin 确认登录
func (s *XHSLoginService) ConfirmLogin(sessionID string, platform string) (*model.LoginConfirmResponse, error) {
	val, ok := s.sessions.Load(sessionID)
	if !ok {
		return &model.LoginConfirmResponse{Success: false, Status: "error", Message: "session not found"}, fmt.Errorf("session not found: %s", sessionID)
	}
	session := val.(*LoginSession)

	status, err := s.readWorkerStatus(session.StatusFile)
	if err != nil {
		return &model.LoginConfirmResponse{Success: false, Status: "pending", Message: "二维码已生成，请先扫码登录"}, nil
	}

	session.Status = status.Status
	if status.QRImage != "" {
		session.QRImage = status.QRImage
	}
	s.sessions.Store(sessionID, session)

	switch status.Status {
	case "logged_in", "success":
		data, err := s.cookieStore.Load(session.AccountID)
		if err != nil {
			return &model.LoginConfirmResponse{Success: false, Status: "error", Message: "cookie 保存失败或不存在"}, err
		}
		info, _ := s.cookieStore.ParseUserInfo(data)
		nickname := stringValue(info["nickname"])
		if nickname == "" {
			nickname = "小红书用户"
		}
		xhsID := stringValue(info["redId"])
		if xhsID == "" {
			xhsID = stringValue(info["id"])
		}
		avatarURL := stringValue(info["avatar"])
		s.sessions.Delete(sessionID)
		return &model.LoginConfirmResponse{
			Success: true,
			Status:  "logged_in",
			Message: "登录成功",
			Account: &model.LoginConfirmAccount{
				ID:             session.AccountID,
				Nickname:       nickname,
				XhsID:          xhsID,
				AvatarURL:      avatarURL,
				FansCount:      intValue(info["fansCount"]),
				NotesCount:     intValue(info["noteCount"]),
				LikesCollected: intValue(info["likesCount"]),
			},
		}, nil
	case "failed", "timeout", "cookie_invalid":
		msg := status.Message
		if msg == "" {
			msg = status.Error
		}
		if msg == "" {
			msg = "登录失败，请重试"
		}
		return &model.LoginConfirmResponse{Success: false, Status: status.Status, Message: msg}, fmt.Errorf(msg)
	default:
		return &model.LoginConfirmResponse{Success: false, Status: "pending", Message: "未检测到登录，请扫码后再确认"}, nil
	}
}

// GetLatestSession 获取最近创建的登录会话（前端不传 session_id 时兜底）
func (s *XHSLoginService) GetLatestSession() string {
	var latestID string
	var latestTime time.Time
	s.sessions.Range(func(key, value interface{}) bool {
		session := value.(*LoginSession)
		if session.CreatedAt.After(latestTime) {
			latestTime = session.CreatedAt
			latestID = session.SessionID
		}
		return true
	})
	return latestID
}

// CancelLogin 取消登录
func (s *XHSLoginService) CancelLogin(sessionID string) error {
	if val, ok := s.sessions.Load(sessionID); ok {
		session := val.(*LoginSession)
		s.stopLoginWorker(session)
		s.sessions.Delete(sessionID)
		_ = os.Remove(session.StatusFile)
	}
	return nil
}

// ListAccounts 从 cookie 文件恢复已托管账号
func (s *XHSLoginService) ListAccounts() ([]model.XhsAccount, error) {
	entries, err := os.ReadDir(s.cookieStore.Dir)
	if err != nil {
		return nil, err
	}

	accounts := make([]model.XhsAccount, 0)
	for _, entry := range entries {
		if entry.IsDir() || filepath.Ext(entry.Name()) != ".json" {
			continue
		}
		accountID := strings.TrimSuffix(entry.Name(), filepath.Ext(entry.Name()))
		data, err := os.ReadFile(filepath.Join(s.cookieStore.Dir, entry.Name()))
		if err != nil {
			continue
		}
		info, err := s.cookieStore.ParseUserInfo(data)
		if err != nil {
			continue
		}
		fileInfo, err := entry.Info()
		if err != nil {
			accounts = append(accounts, buildAccountFromCookie(accountID, info, time.Now()))
			continue
		}
		accounts = append(accounts, buildAccountFromCookie(accountID, info, fileInfo.ModTime()))
	}
	return accounts, nil
}

// VerifyCookie 验证 Cookie 状态
func (s *XHSLoginService) VerifyCookie(accountID string) (string, error) {
	if !s.cookieStore.Exists(accountID) {
		return "expired", nil
	}

	data, err := s.cookieStore.Load(accountID)
	if err != nil {
		return "expired", nil
	}

	// 尝试解析 JSON 验证格式正确
	var parsed map[string]interface{}
	if err := json.Unmarshal(data, &parsed); err != nil {
		return "expired", nil
	}

	return "valid", nil
}
