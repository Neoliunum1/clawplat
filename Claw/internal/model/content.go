package model

// ---- AI 文案生成 ----

// GenerateContentRequest AI 文案生成请求
type GenerateContentRequest struct {
	Platform     string `json:"platform" binding:"required"`
	Template     string `json:"template" binding:"required"`
	Prompt       string `json:"prompt"`
	Scene        string `json:"scene"`
	ContentTitle string `json:"content_title"`
}

// GenerateContentResponse AI 文案生成响应
type GenerateContentResponse struct {
	Success bool     `json:"success"`
	Title   string   `json:"title,omitempty"`
	Content string   `json:"content,omitempty"`
	Tags    []string `json:"tags,omitempty"`
	Error   string   `json:"error,omitempty"`
}

// ---- AI 视频生成 ----

// GenerateVideoRequest Veo 3.1 视频生成请求
type GenerateVideoRequest struct {
	Prompt           string           `json:"prompt" binding:"required"`
	Image            string           `json:"image,omitempty"`
	LastImage        string           `json:"last_image,omitempty"`
	ReferenceImages  []ReferenceImage `json:"reference_images,omitempty"`
	AspectRatio      string           `json:"aspect_ratio,omitempty"`
	DurationSeconds  int              `json:"duration_seconds,omitempty"`
	GenerateAudio    bool             `json:"generate_audio"`
	Resolution       string           `json:"resolution,omitempty"`
	NegativePrompt   string           `json:"negative_prompt,omitempty"`
	PersonGeneration string           `json:"person_generation,omitempty"`
	SampleCount      int              `json:"sample_count,omitempty"`
	Seed             uint32           `json:"seed,omitempty"`
	EnhancePrompt    *bool            `json:"enhance_prompt,omitempty"`
}

// ReferenceImage 参考图片
type ReferenceImage struct {
	Image         string `json:"image"`
	ReferenceType string `json:"reference_type"`
}

// GenerateVideoResponse 视频生成提交响应
type GenerateVideoResponse struct {
	Success           bool                  `json:"success"`
	TaskID            string                `json:"task_id,omitempty"`
	Message           string                `json:"message,omitempty"`
	Error             string                `json:"error,omitempty"`
	NormalizedPayload *GenerateVideoRequest `json:"normalized_payload,omitempty"`
}

// VideoTaskResponse 视频任务查询响应
type VideoTaskResponse struct {
	Success         bool          `json:"success"`
	Status          string        `json:"status"`
	ProgressPercent int           `json:"progress_percent"`
	ETA             int           `json:"eta"`
	Reason          string        `json:"reason,omitempty"`
	Videos          []VideoResult `json:"videos"`
}

// VideoResult 视频结果
type VideoResult struct {
	VideoURL    string `json:"video_url"`
	VideoType   string `json:"video_type"`
	VideoURLTTL string `json:"video_url_ttl"`
}

// ---- 小红书发布 ----

// PublishRequest 发布笔记请求
type PublishRequest struct {
	AccountID     string   `json:"account_id" binding:"required"`
	Title         string   `json:"title" binding:"required"`
	Content       string   `json:"content" binding:"required"`
	Tags          []string `json:"tags"`
	MediaURLs     []string `json:"media_urls"`
	ContentType   string   `json:"content_type" binding:"required"`
	PublishMode   string   `json:"publish_mode" binding:"required"`
	ScheduledTime string   `json:"scheduled_time,omitempty"`
}

// PublishResponse 发布响应
type PublishResponse struct {
	Success       bool   `json:"success"`
	PublishStatus string `json:"publish_status"`
	XhsNoteURL    string `json:"xhs_note_url,omitempty"`
	Message       string `json:"message,omitempty"`
	ErrorMessage  string `json:"error_message,omitempty"`
}
