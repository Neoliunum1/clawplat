package store

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
)

// CookieStore Cookie JSON 文件存储
type CookieStore struct {
	Dir string
}

func NewCookieStore(dir string) *CookieStore {
	os.MkdirAll(dir, 0755)
	return &CookieStore{Dir: dir}
}

// Path 获取账号 Cookie 文件路径
func (s *CookieStore) Path(accountID string) string {
	return filepath.Join(s.Dir, accountID+".json")
}

// Exists 检查 Cookie 文件是否存在
func (s *CookieStore) Exists(accountID string) bool {
	_, err := os.Stat(s.Path(accountID))
	return err == nil
}

// Save 保存 Cookie JSON
func (s *CookieStore) Save(accountID string, data []byte) error {
	return os.WriteFile(s.Path(accountID), data, 0600)
}

// Load 读取 Cookie JSON
func (s *CookieStore) Load(accountID string) ([]byte, error) {
	if !s.Exists(accountID) {
		return nil, fmt.Errorf("cookie file not found for account: %s", accountID)
	}
	return os.ReadFile(s.Path(accountID))
}

// Delete 删除 Cookie 文件
func (s *CookieStore) Delete(accountID string) error {
	path := s.Path(accountID)
	if _, err := os.Stat(path); os.IsNotExist(err) {
		return nil
	}
	return os.Remove(path)
}

// ParseUserInfo 从 Cookie storage_state JSON 中提取用户信息
func (s *CookieStore) ParseUserInfo(data []byte) (map[string]interface{}, error) {
	var state struct {
		Origins []struct {
			Origin       string `json:"origin"`
			LocalStorage []struct {
				Name  string `json:"name"`
				Value string `json:"value"`
			} `json:"localStorage"`
		} `json:"origins"`
	}
	if err := json.Unmarshal(data, &state); err != nil {
		return nil, err
	}
	for _, origin := range state.Origins {
		if origin.Origin == "https://creator.xiaohongshu.com" {
			for _, item := range origin.LocalStorage {
				if item.Name == "USER_INFO_FOR_BIZ" {
					var info map[string]interface{}
					if err := json.Unmarshal([]byte(item.Value), &info); err != nil {
						return nil, err
					}
					return info, nil
				}
			}
		}
	}
	return nil, fmt.Errorf("USER_INFO_FOR_BIZ not found in storage state")
}
