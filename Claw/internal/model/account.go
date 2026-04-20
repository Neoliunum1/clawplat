package model

// XhsAccount 小红书账号模型（对应前端 TypeScript XhsAccount）
type XhsAccount struct {
	ID              string `json:"id"`
	Platform        string `json:"platform"`
	Nickname        string `json:"nickname"`
	XhsID           string `json:"xhs_id"`
	AvatarURL       string `json:"avatar_url"`
	CookieStatus    string `json:"cookie_status"`
	CookieLastCheck string `json:"cookie_last_check"`
	FansCount       int    `json:"fans_count"`
	FollowingCount  int    `json:"following_count"`
	NotesCount      int    `json:"notes_count"`
	LikesCollected  int    `json:"likes_collected"`
	Group           string `json:"group"`
	BoundIP         string `json:"bound_ip,omitempty"`
	Remark          string `json:"remark"`
	HealthScore     int    `json:"health_score"`
	RiskLevel       string `json:"risk_level"`
	DailyPostCount  int    `json:"daily_post_count"`
	DailyPostLimit  int    `json:"daily_post_limit"`
	LastPostTime    string `json:"last_post_time,omitempty"`
	ViolationCount  int    `json:"violation_count"`
	Status          string `json:"status"`
	CreatedAt       string `json:"created_at"`
	UpdatedAt       string `json:"updated_at"`
}

// LoginStartRequest 扫码登录请求
type LoginStartRequest struct {
	Platform string `json:"platform"`
}

// LoginStartResponse 扫码登录响应
type LoginStartResponse struct {
	Success   bool   `json:"success"`
	QRImage   string `json:"qr_image,omitempty"`
	SessionID string `json:"session_id,omitempty"`
	Error     string `json:"error,omitempty"`
}

// LoginConfirmRequest 确认登录请求
type LoginConfirmRequest struct {
	Platform string `json:"platform"`
}

// LoginConfirmResponse 确认登录响应
type LoginConfirmResponse struct {
	Success bool                    `json:"success"`
	Status  string                  `json:"status"`
	Message string                  `json:"message,omitempty"`
	Account *LoginConfirmAccount    `json:"account,omitempty"`
}

// LoginConfirmAccount 登录成功返回的账号信息
type LoginConfirmAccount struct {
	ID             string `json:"id"`
	Nickname       string `json:"nickname"`
	XhsID          string `json:"xhs_id"`
	AvatarURL      string `json:"avatar_url"`
	FansCount      int    `json:"fans_count"`
	NotesCount     int    `json:"notes_count"`
	LikesCollected int    `json:"likes_collected"`
}

// VerifyResponse Cookie 验证响应
type VerifyResponse struct {
	Status string `json:"status"`
}
