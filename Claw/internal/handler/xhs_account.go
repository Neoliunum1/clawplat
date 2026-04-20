package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"openclaw-backend/internal/model"
	"openclaw-backend/internal/service"
)

// ListAccounts 获取已托管账号列表
func ListAccounts(svc *service.XHSLoginService) gin.HandlerFunc {
	return func(c *gin.Context) {
		accounts, err := svc.ListAccounts()
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "error": err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"success": true, "accounts": accounts})
	}
}

// VerifyAccount 验证账号 Cookie 状态
func VerifyAccount(svc *service.XHSLoginService) gin.HandlerFunc {
	return func(c *gin.Context) {
		accountID := c.Param("id")
		if accountID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "error": "account id is required"})
			return
		}

		status, err := svc.VerifyCookie(accountID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "error": err.Error()})
			return
		}

		c.JSON(http.StatusOK, model.VerifyResponse{
			Status: status,
		})
	}
}
