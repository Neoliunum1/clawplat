package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"openclaw-backend/internal/model"
	"openclaw-backend/internal/service"
)

// LoginStart 开始扫码登录
func LoginStart(svc *service.XHSLoginService) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req model.LoginStartRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "error": "invalid request body"})
			return
		}
		if req.Platform == "" {
			req.Platform = "xiaohongshu"
		}

		resp, err := svc.StartLogin(req.Platform)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "error": err.Error()})
			return
		}
		c.JSON(http.StatusOK, resp)
	}
}

// LoginRefresh 刷新二维码
func LoginRefresh(svc *service.XHSLoginService) gin.HandlerFunc {
	return func(c *gin.Context) {
		// 优先从 query param 获取 session_id，其次从 body 获取
		sessionID := c.Query("session_id")
		if sessionID == "" {
			var body struct {
				SessionID string `json:"session_id"`
			}
			if err := c.ShouldBindJSON(&body); err == nil {
				sessionID = body.SessionID
			}
		}
		if sessionID == "" {
			sessionID = svc.GetLatestSession()
		}
		if sessionID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "error": "session_id is required"})
			return
		}

		resp, err := svc.RefreshQR(sessionID)
		if err != nil {
			c.JSON(http.StatusNotFound, resp)
			return
		}
		c.JSON(http.StatusOK, resp)
	}
}

// LoginConfirm 确认登录
func LoginConfirm(svc *service.XHSLoginService) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req model.LoginConfirmRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "error": "invalid request body"})
			return
		}
		if req.Platform == "" {
			req.Platform = "xiaohongshu"
		}

		// 前端不传 session_id，自动使用最近的 session
		sessionID := c.Query("session_id")
		if sessionID == "" {
			sessionID = svc.GetLatestSession()
		}
		if sessionID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "未检测到登录会话，请先点击扫码登录"})
			return
		}

		resp, err := svc.ConfirmLogin(sessionID, req.Platform)
		if err != nil {
			c.JSON(http.StatusNotFound, resp)
			return
		}
		c.JSON(http.StatusOK, resp)
	}
}

// LoginCancel 取消登录
func LoginCancel(svc *service.XHSLoginService) gin.HandlerFunc {
	return func(c *gin.Context) {
		sessionID := c.Query("session_id")
		if sessionID == "" {
			sessionID = svc.GetLatestSession()
		}

		if sessionID != "" {
			_ = svc.CancelLogin(sessionID)
		}
		c.JSON(http.StatusOK, gin.H{"success": true, "message": "login cancelled"})
	}
}
