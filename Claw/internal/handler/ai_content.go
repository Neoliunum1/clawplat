package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"openclaw-backend/internal/model"
	"openclaw-backend/internal/service"
)

// GenerateContent AI 文案生成接口
func GenerateContent(svc *service.AIContentService) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req model.GenerateContentRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, model.GenerateContentResponse{
				Success: false,
				Error:   "请求参数错误: " + err.Error(),
			})
			return
		}

		resp, err := svc.GenerateContent(req)
		if err != nil {
			c.JSON(http.StatusInternalServerError, model.GenerateContentResponse{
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
