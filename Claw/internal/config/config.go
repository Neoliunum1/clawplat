package config

import (
	"os"
	"sync"

	"gopkg.in/yaml.v3"
)

type Config struct {
	Server   ServerConfig   `yaml:"server"`
	JiekouAI JiekouAIConfig `yaml:"jiekou_ai"`
	LLM      LLMConfig      `yaml:"llm"`
	Browser  BrowserConfig  `yaml:"browser"`
	Storage  StorageConfig  `yaml:"storage"`
}

type ServerConfig struct {
	Port        int      `yaml:"port"`
	CorsOrigins []string `yaml:"cors_origins"`
}

type JiekouAIConfig struct {
	APIKey              string `yaml:"api_key"`
	BaseURL             string `yaml:"base_url"`
	VideoEndpoint       string `yaml:"video_endpoint"`
	TaskResultEndpoint  string `yaml:"task_result_endpoint"`
}

type LLMConfig struct {
	Provider string `yaml:"provider"`
	APIKey   string `yaml:"api_key"`
	Model    string `yaml:"model"`
	BaseURL  string `yaml:"base_url"`
}

type BrowserConfig struct {
	Headless            bool   `yaml:"headless"`
	ChromePath          string `yaml:"chrome_path"`
	StealthJS           string `yaml:"stealth_js"`
	LoginSessionTimeout int    `yaml:"login_session_timeout"`
}

type StorageConfig struct {
	CookieDir string `yaml:"cookie_dir"`
}

var (
	cfg  *Config
	once sync.Once
)

func Load(path string) (*Config, error) {
	var loadErr error
	once.Do(func() {
		data, err := os.ReadFile(path)
		if err != nil {
			loadErr = err
			return
		}
		cfg = &Config{}
		if err := yaml.Unmarshal(data, cfg); err != nil {
			loadErr = err
			cfg = nil
			return
		}
		// 环境变量覆盖
		if v := os.Getenv("JIEKOU_AI_API_KEY"); v != "" {
			cfg.JiekouAI.APIKey = v
		}
		if v := os.Getenv("LLM_API_KEY"); v != "" {
			cfg.LLM.APIKey = v
		}
	})
	return cfg, loadErr
}

func Get() *Config {
	return cfg
}
