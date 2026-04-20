package service

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"openclaw-backend/internal/config"
	"openclaw-backend/internal/model"
)

// AIContentService AI 文案生成服务
type AIContentService struct {
	cfg    config.LLMConfig
	client *http.Client
}

// NewAIContentService 创建 AI 文案生成服务实例
func NewAIContentService(cfg config.LLMConfig) *AIContentService {
	return &AIContentService{
		cfg: cfg,
		client: &http.Client{
			Timeout: 60 * time.Second,
		},
	}
}

// templateSystemPrompt 根据模板类型构建 System Prompt
func templateSystemPrompt(template, scene string) string {
	base := "你是一位专业的小红书内容创作者。请根据用户需求生成小红书笔记内容。"
	rules := "规则：标题不超过20字，正文不超过1000字，标签不超过10个。请以 JSON 格式返回：{\"title\": \"...\", \"content\": \"...\", \"tags\": [\"...\"]}"

	var templateGuide string
	switch template {
	case "种草推荐":
		templateGuide = "风格：种草推荐。用真实体验感的语气，突出产品亮点和使用场景，让读者产生购买欲望。多用感叹词和emoji。"
	case "教程攻略":
		templateGuide = "风格：教程攻略。用清晰的步骤和条理化的方式，分享实用的教程或攻略，让读者能轻松跟着做。"
	case "探店测评":
		templateGuide = "风格：探店测评。以第一人称分享探店体验，包含环境、服务、产品等维度的真实评价，给出推荐建议。"
	case "日常vlog":
		templateGuide = "风格：日常vlog。用轻松随意的语气分享日常生活，营造亲切感和生活氛围，适当加入个人感悟。"
	case "对比测评":
		templateGuide = "风格：对比测评。从多个维度客观对比不同产品或方案，用数据和体验说话，给出明确的推荐结论。"
	default:
		templateGuide = fmt.Sprintf("风格：%s。请根据该风格自由发挥创作。", template)
	}

	sceneGuide := ""
	if scene != "" {
		sceneGuide = fmt.Sprintf("场景：%s。", scene)
	}

	return fmt.Sprintf("%s\n%s\n%s\n%s", base, templateGuide, sceneGuide, rules)
}

// GenerateContent 生成 AI 文案
func (s *AIContentService) GenerateContent(req model.GenerateContentRequest) (*model.GenerateContentResponse, error) {
	// 如果 apiKey 为空，使用 mock 数据
	if s.cfg.APIKey == "" {
		return s.mockGenerateContent(req)
	}

	systemPrompt := templateSystemPrompt(req.Template, req.Scene)

	userPrompt := req.Prompt
	if userPrompt == "" {
		userPrompt = fmt.Sprintf("请为「%s」场景创作一篇%s风格的小红书笔记", req.Scene, req.Template)
		if req.ContentTitle != "" {
			userPrompt += fmt.Sprintf("，主题为「%s」", req.ContentTitle)
		}
	}

	// 构建 OpenAI 兼容 API 请求
	apiReq := map[string]interface{}{
		"model": s.cfg.Model,
		"messages": []map[string]string{
			{"role": "system", "content": systemPrompt},
			{"role": "user", "content": userPrompt},
		},
	}

	body, err := json.Marshal(apiReq)
	if err != nil {
		return &model.GenerateContentResponse{
			Success: false,
			Error:   fmt.Sprintf("序列化请求失败: %v", err),
		}, nil
	}

	url := strings.TrimRight(s.cfg.BaseURL, "/") + "/chat/completions"
	httpReq, err := http.NewRequest("POST", url, bytes.NewReader(body))
	if err != nil {
		return &model.GenerateContentResponse{
			Success: false,
			Error:   fmt.Sprintf("创建请求失败: %v", err),
		}, nil
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Authorization", "Bearer "+s.cfg.APIKey)

	resp, err := s.client.Do(httpReq)
	if err != nil {
		return &model.GenerateContentResponse{
			Success: false,
			Error:   fmt.Sprintf("调用 LLM 失败: %v", err),
		}, nil
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return &model.GenerateContentResponse{
			Success: false,
			Error:   fmt.Sprintf("读取响应失败: %v", err),
		}, nil
	}

	if resp.StatusCode != http.StatusOK {
		return &model.GenerateContentResponse{
			Success: false,
			Error:   fmt.Sprintf("LLM API 返回错误 (%d): %s", resp.StatusCode, string(respBody)),
		}, nil
	}

	// 解析 OpenAI 兼容响应
	var apiResp struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.Unmarshal(respBody, &apiResp); err != nil {
		return &model.GenerateContentResponse{
			Success: false,
			Error:   fmt.Sprintf("解析 LLM 响应失败: %v", err),
		}, nil
	}

	if len(apiResp.Choices) == 0 {
		return &model.GenerateContentResponse{
			Success: false,
			Error:   "LLM 返回空结果",
		}, nil
	}

	// 从 LLM 回复中提取 JSON
	llmContent := apiResp.Choices[0].Message.Content
	parsed, err := extractJSON(llmContent)
	if err != nil {
		return &model.GenerateContentResponse{
			Success: false,
			Error:   fmt.Sprintf("解析 LLM 内容失败: %v", err),
		}, nil
	}

	// 应用小红书规则
	enforceXhsRules(parsed)

	return &model.GenerateContentResponse{
		Success: true,
		Title:   parsed.Title,
		Content: parsed.Content,
		Tags:    parsed.Tags,
	}, nil
}

// llmParsedContent LLM 返回的解析内容
type llmParsedContent struct {
	Title   string   `json:"title"`
	Content string   `json:"content"`
	Tags    []string `json:"tags"`
}

// extractJSON 从 LLM 回复中提取 JSON 内容
func extractJSON(text string) (*llmParsedContent, error) {
	// 尝试直接解析
	var parsed llmParsedContent
	if err := json.Unmarshal([]byte(text), &parsed); err == nil {
		return &parsed, nil
	}

	// 尝试从 markdown code block 中提取
	text = strings.TrimSpace(text)
	if idx := strings.Index(text, "```json"); idx != -1 {
		text = text[idx+7:]
		if end := strings.Index(text, "```"); end != -1 {
			text = text[:end]
		}
	} else if idx := strings.Index(text, "```"); idx != -1 {
		text = text[idx+3:]
		if end := strings.Index(text, "```"); end != -1 {
			text = text[:end]
		}
	}

	// 尝试找到 JSON 对象
	start := strings.Index(text, "{")
	end := strings.LastIndex(text, "}")
	if start != -1 && end != -1 && end > start {
		text = text[start : end+1]
	}

	if err := json.Unmarshal([]byte(strings.TrimSpace(text)), &parsed); err != nil {
		return nil, fmt.Errorf("无法从 LLM 回复中提取 JSON: %w", err)
	}
	return &parsed, nil
}

// enforceXhsRules 应用小红书内容规则
func enforceXhsRules(c *llmParsedContent) {
	// 标题 ≤ 20 字
	if utf8.RuneCountInString(c.Title) > 20 {
		runes := []rune(c.Title)
		c.Title = string(runes[:20])
	}
	// 正文 ≤ 1000 字
	if utf8.RuneCountInString(c.Content) > 1000 {
		runes := []rune(c.Content)
		c.Content = string(runes[:1000])
	}
	// 标签 ≤ 10 个
	if len(c.Tags) > 10 {
		c.Tags = c.Tags[:10]
	}
}

// mockGenerateContent 生成 mock 数据
func (s *AIContentService) mockGenerateContent(req model.GenerateContentRequest) (*model.GenerateContentResponse, error) {
	titleMap := map[string]string{
		"种草推荐": "超好用！必须安利给你们",
		"教程攻略": "手把手教你轻松搞定",
		"探店测评": "探店实录｜这家店绝了",
		"日常vlog": "今日份的小确幸分享",
		"对比测评": "横评对比｜到底谁更值",
	}

	contentMap := map[string]string{
		"种草推荐": "姐妹们！！！今天必须给你们安利这个宝贝！用了一个月真的爱不释手 ❤️\n\n先说说我的使用感受：\n✅ 质感超级好，拿在手里就很有高级感\n✅ 效果真的肉眼可见，朋友都问我最近是不是偷偷变美了\n✅ 性价比很高，这个价位能买到这个品质真的赚到了\n\n使用小tips：\n1. 建议每天坚持使用\n2. 搭配xxx效果更佳\n3. 新手建议从基础款入手\n\n总之，闭眼入就对了！你们用了一定会来谢我的 🥰",
		"教程攻略": "今天分享一个超实用的教程，小白也能轻松上手 📝\n\n【准备工作】\n首先，我们需要准备以下材料...\n\n【详细步骤】\nStep 1️⃣：先进行基础准备\nStep 2️⃣：按照顺序操作\nStep 3️⃣：注意细节调整\nStep 4️⃣：最后完善收尾\n\n【注意事项】\n⚠️ 新手容易踩的坑：\n- 不要着急，慢慢来\n- 注意xxx的比例\n- 如果失败了不要气馁，多试几次\n\n按照这个方法来，成功率超高！快试试吧 💪",
		"探店测评": "周末去探了这家超火的店，给大家出个真实测评 🔍\n\n📍 地址：市中心商圈\n💰 人均：100-200\n⭐ 综合评分：4.5/5\n\n【环境】\n装修风格很有特色，拍照超出片 📸\n灯光氛围感拉满，适合约会打卡\n\n【服务】\n服务员态度很好，上菜速度也快\n还会主动推荐特色菜品\n\n【菜品】\n招牌菜真的绝了！每一道都很精致\n味道层次丰富，食材也很新鲜\n\n总结：强烈推荐！下次还会再来 🌟",
		"日常vlog": "记录今天平凡又美好的一天 🌸\n\n早上被阳光叫醒，心情就很好～\n给自己做了一顿丰盛的早餐 🍳\n\n上午去了常去的咖啡店\n点了一杯拿铁，配上一本好书\n这就是我理想中的周末时光 ☕️\n\n下午和好朋友约了逛街\n逛了好几家店，收获满满\n还发现了一家超可爱的杂货铺\n\n晚上回家做了简单的晚餐\n看了一部温馨的电影\n感觉生活就是这些小事的累积\n\n愿每一天都能这样简单快乐 ✨",
		"对比测评": "应大家要求，今天做一期详细对比测评 📊\n\n【产品A vs 产品B】\n\n1️⃣ 外观设计\nA：简约大方 ⭐⭐⭐⭐\nB：时尚精致 ⭐⭐⭐⭐⭐\n\n2️⃣ 使用体验\nA：上手简单 ⭐⭐⭐⭐⭐\nB：功能更多 ⭐⭐⭐⭐\n\n3️⃣ 性价比\nA：价格亲民 ⭐⭐⭐⭐⭐\nB：品质更高 ⭐⭐⭐⭐\n\n4️⃣ 耐用程度\nA：表现稳定 ⭐⭐⭐⭐\nB：长期更优 ⭐⭐⭐⭐⭐\n\n【最终结论】\n预算有限选A，追求品质选B\n两款都是同价位中的优秀选手 👍",
	}

	tagsMap := map[string][]string{
		"种草推荐": {"#好物推荐", "#必买清单", "#种草", "#安利", "#好物分享"},
		"教程攻略": {"#教程", "#攻略", "#干货分享", "#学习", "#新手必看"},
		"探店测评": {"#探店", "#测评", "#美食推荐", "#打卡", "#周末去哪"},
		"日常vlog": {"#日常vlog", "#生活记录", "#日常", "#我的一天", "#生活"},
		"对比测评": {"#测评", "#对比", "#真实测评", "#好物推荐", "#选购指南"},
	}

	title := titleMap[req.Template]
	if title == "" {
		title = fmt.Sprintf("关于%s的分享", req.Template)
	}

	content := contentMap[req.Template]
	if content == "" {
		content = fmt.Sprintf("这是一篇关于「%s」的%s内容。\n\n在这里分享一些有价值的信息和个人体验...\n\n希望对大家有帮助！", req.Scene, req.Template)
	}

	tags := tagsMap[req.Template]
	if tags == nil {
		tags = []string{"#分享", "#记录", "#生活", "#推荐", "#日常"}
	}

	// 如果有 scene，在标题中体现
	if req.Scene != "" {
		sceneRunes := []rune(req.Scene)
		if len(sceneRunes) > 8 {
			sceneRunes = sceneRunes[:8]
		}
		title = fmt.Sprintf("%s｜%s", string(sceneRunes), title)
		if utf8.RuneCountInString(title) > 20 {
			runes := []rune(title)
			title = string(runes[:20])
		}
	}

	return &model.GenerateContentResponse{
		Success: true,
		Title:   title,
		Content: content,
		Tags:    tags,
	}, nil
}
