package handler

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"

	"openclaw-backend/internal/model"
	"openclaw-backend/internal/service"
)

func validateGenerateVideoRequest(req model.GenerateVideoRequest) string {
	styleCount := 0
	assetCount := 0
	for i, ref := range req.ReferenceImages {
		if strings.TrimSpace(ref.Image) == "" {
			return fmt.Sprintf("reference_images[%d].image 不能为空", i)
		}
		switch strings.ToLower(strings.TrimSpace(ref.ReferenceType)) {
		case "style":
			styleCount++
		case "asset":
			assetCount++
		case "":
			return fmt.Sprintf("reference_images[%d].reference_type 不能为空", i)
		default:
			return fmt.Sprintf("reference_images[%d].reference_type 仅支持 asset 或 style", i)
		}
	}
	if styleCount > 0 && assetCount > 0 {
		return "reference_images 不能混用 asset 和 style"
	}
	if styleCount > 1 {
		return "reference_images 使用 style 时最多只能传 1 张"
	}
	if assetCount > 3 {
		return "reference_images 使用 asset 时最多只能传 3 张"
	}
	if len(req.ReferenceImages) > 0 && req.DurationSeconds != 0 && req.DurationSeconds != 8 {
		return "使用 reference_images 时 duration_seconds 只能为 8"
	}
	return ""
}

// PrepareVideoPayload 视频生成请求预处理接口
func PrepareVideoPayload(svc *service.AIVideoService) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req model.GenerateVideoRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, model.GenerateVideoResponse{
				Success: false,
				Error:   "请求参数错误: " + err.Error(),
			})
			return
		}
		if validationErr := validateGenerateVideoRequest(req); validationErr != "" {
			c.JSON(http.StatusBadRequest, model.GenerateVideoResponse{
				Success: false,
				Error:   validationErr,
			})
			return
		}

		resp, err := svc.PrepareVideoPayload(req)
		if err != nil {
			c.JSON(http.StatusInternalServerError, model.GenerateVideoResponse{
				Success: false,
				Error:   "服务内部错误: " + err.Error(),
			})
			return
		}

		if resp.Success {
			c.JSON(http.StatusOK, resp)
		} else {
			c.JSON(http.StatusInternalServerError, resp)
		}
	}
}

// GenerateVideo 视频生成接口
func GenerateVideo(svc *service.AIVideoService) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req model.GenerateVideoRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, model.GenerateVideoResponse{
				Success: false,
				Error:   "请求参数错误: " + err.Error(),
			})
			return
		}
		if validationErr := validateGenerateVideoRequest(req); validationErr != "" {
			c.JSON(http.StatusBadRequest, model.GenerateVideoResponse{
				Success: false,
				Error:   validationErr,
			})
			return
		}

		resp, err := svc.GenerateVideo(req)
		if err != nil {
			c.JSON(http.StatusInternalServerError, model.GenerateVideoResponse{
				Success: false,
				Error:   "服务内部错误: " + err.Error(),
			})
			return
		}

		if resp.Success {
			c.JSON(http.StatusOK, resp)
		} else {
			c.JSON(http.StatusInternalServerError, resp)
		}
	}
}

// GetVideoTask 查询视频任务状态接口
func GetVideoTask(svc *service.AIVideoService) gin.HandlerFunc {
	return func(c *gin.Context) {
		taskID := c.Param("task_id")
		if taskID == "" {
			c.JSON(http.StatusBadRequest, model.VideoTaskResponse{
				Success: false,
				Status:  "error",
				Reason:  "缺少 task_id 参数",
			})
			return
		}

		resp, err := svc.GetVideoTask(taskID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, model.VideoTaskResponse{
				Success: false,
				Status:  "error",
				Reason:  "服务内部错误: " + err.Error(),
			})
			return
		}

		if resp.Success {
			c.JSON(http.StatusOK, resp)
		} else {
			c.JSON(http.StatusInternalServerError, resp)
		}
	}
}
