package handler

import (
	"net/http"

	"openclaw-backend/internal/model"
	"openclaw-backend/internal/service"

	"github.com/gin-gonic/gin"
)

// Publish 小红书发布笔记/视频 Handler
func Publish(svc *service.XHSPublishService) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req model.PublishRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, model.PublishResponse{
				Success:      false,
				PublishStatus: "failed",
				ErrorMessage: "invalid request: " + err.Error(),
			})
			return
		}

		// 校验 content_type（前端传 image/video）
		if req.ContentType != "image" && req.ContentType != "video" {
			c.JSON(http.StatusBadRequest, model.PublishResponse{
				Success:      false,
				PublishStatus: "failed",
				ErrorMessage: "content_type must be 'image' or 'video'",
			})
			return
		}

		// 校验 publish_mode（前端传 now/scheduled）
		if req.PublishMode != "now" && req.PublishMode != "scheduled" {
			c.JSON(http.StatusBadRequest, model.PublishResponse{
				Success:      false,
				PublishStatus: "failed",
				ErrorMessage: "publish_mode must be 'now' or 'scheduled'",
			})
			return
		}

		// 定时发布需要 scheduled_time
		if req.PublishMode == "scheduled" && req.ScheduledTime == "" {
			c.JSON(http.StatusBadRequest, model.PublishResponse{
				Success:      false,
				PublishStatus: "failed",
				ErrorMessage: "scheduled_time is required when publish_mode is 'scheduled'",
			})
			return
		}

		resp, err := svc.Publish(req)
		if err != nil {
			c.JSON(http.StatusInternalServerError, model.PublishResponse{
				Success:      false,
				PublishStatus: "failed",
				ErrorMessage: "internal error: " + err.Error(),
			})
			return
		}

		if resp.Success {
			c.JSON(http.StatusOK, resp)
		} else {
			c.JSON(http.StatusUnprocessableEntity, resp)
		}
	}
}
