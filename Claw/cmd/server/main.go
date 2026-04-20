package main

import (
	"fmt"
	"log"
	"strings"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"

	"openclaw-backend/internal/config"
	"openclaw-backend/internal/handler"
	"openclaw-backend/internal/service"
	"openclaw-backend/internal/store"
)

func main() {
	// 加载配置
	cfg, err := config.Load("configs/config.yaml")
	if err != nil {
		log.Fatalf("Failed to load config: %v", err)
	}

	// 初始化存储
	cookieStore := store.NewCookieStore(cfg.Storage.CookieDir)

	// 初始化 Service
	aiContentSvc := service.NewAIContentService(cfg.LLM)
	aiVideoSvc := service.NewAIVideoService(cfg.JiekouAI)
	xhsLoginSvc := service.NewXHSLoginService(cookieStore, cfg.Browser.Headless)
	xhsPublishSvc := service.NewXHSPublishService(cfg.Browser, cfg.Storage.CookieDir)

	// 创建 Gin 引擎
	r := gin.Default()

	// CORS 配置
	allowedOrigins := make(map[string]struct{}, len(cfg.Server.CorsOrigins))
	for _, origin := range cfg.Server.CorsOrigins {
		allowedOrigins[origin] = struct{}{}
	}
	r.Use(cors.New(cors.Config{
		AllowOriginFunc: func(origin string) bool {
			if _, ok := allowedOrigins[origin]; ok {
				return true
			}
			return strings.HasPrefix(origin, "http://localhost:") || strings.HasPrefix(origin, "http://127.0.0.1:")
		},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Content-Type", "Authorization"},
		AllowCredentials: true,
	}))

	// ========== 路由注册 ==========

	// AI 内容生成
	ai := r.Group("/api/ai")
	{
		ai.POST("/generate-content", handler.GenerateContent(aiContentSvc))
		ai.POST("/prepare-video-payload", handler.PrepareVideoPayload(aiVideoSvc))
		ai.POST("/generate-video", handler.GenerateVideo(aiVideoSvc))
		ai.GET("/video-task/:task_id", handler.GetVideoTask(aiVideoSvc))
	}

	// 小红书相关
	xhs := r.Group("/api/xhs")
	{
		// 登录
		xhs.POST("/login/start", handler.LoginStart(xhsLoginSvc))
		xhs.POST("/login/refresh", handler.LoginRefresh(xhsLoginSvc))
		xhs.POST("/login/confirm", handler.LoginConfirm(xhsLoginSvc))
		xhs.POST("/login/cancel", handler.LoginCancel(xhsLoginSvc))

		// 账号列表 / 验证
		xhs.GET("/accounts", handler.ListAccounts(xhsLoginSvc))
		xhs.POST("/accounts/:id/verify", handler.VerifyAccount(xhsLoginSvc))

		// 发布
		xhs.POST("/publish", handler.Publish(xhsPublishSvc))
	}

	// 健康检查
	r.GET("/healthz", func(c *gin.Context) {
		c.JSON(200, gin.H{"status": "ok", "service": "openclaw-backend"})
	})

	// 启动服务
	addr := fmt.Sprintf(":%d", cfg.Server.Port)
	log.Printf("🦞 OpenClaw Backend starting on %s", addr)
	if err := r.Run(addr); err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}
