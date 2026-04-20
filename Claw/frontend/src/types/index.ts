// ========== 小红书账号 ==========
export interface XhsAccount {
  id: string;
  platform: 'xiaohongshu';
  nickname: string;
  xhs_id: string;
  avatar_url: string;
  cookie_status: 'valid' | 'expiring' | 'expired' | 'unconfigured';
  cookie_last_check: string;
  fans_count: number;
  following_count: number;
  notes_count: number;
  likes_collected: number;
  group: string;
  bound_ip?: string;
  remark: string;
  health_score: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  daily_post_count: number;
  daily_post_limit: number;
  last_post_time?: string;
  violation_count: number;
  status: 'active' | 'warning' | 'banned' | 'inactive';
  created_at: string;
  updated_at: string;
}

// ========== 待发布内容 ==========
export interface ContentItem {
  id: string;
  title: string;
  content_text: string;
  content_type: 'image' | 'video';
  media_urls: string[];
  cover_url: string;
  tags: string[];
  virtual_person_id?: string;
  virtual_person_name?: string;
  scene?: string;               // 内容场景：美妆种草/探店/穿搭等
  media_count?: number;          // 素材数量
  status: 'draft' | 'ready' | 'published';
  created_at: string;
  updated_at: string;
}

// ========== 发布记录 ==========
export interface PublishLog {
  id: string;
  content_id: string;
  account_id: string;
  account_name: string;
  platform?: 'xiaohongshu' | string;
  title: string;
  content_text?: string;
  content_type: 'image' | 'video';
  cover_url: string;
  media_urls?: string[];
  tags: string[];
  publish_status: 'pending' | 'scheduled' | 'publishing' | 'published' | 'failed';
  scheduled_time?: string;
  publish_time?: string;
  xhs_note_url?: string;
  error_message?: string;
  stats: NoteStats;
  created_at: string;
}

// ========== 笔记数据 ==========
export interface NoteStats {
  views: number;
  likes: number;
  collects: number;
  comments: number;
  shares: number;
  interaction_rate: number;
}

export interface NoteStatsSnapshot {
  time_label: string;
  stats: NoteStats;
}

// ========== 数据监控 ==========
export interface DashboardOverview {
  total_fans: number;
  fans_change: number;
  total_views_7d: number;
  views_change: number;
  avg_interaction_rate: number;
  interaction_change: number;
  publish_count_7d: number;
  publish_change: number;
}

export interface TrendDataPoint {
  date: string;
  views: number;
  interactions: number;
}

export interface NoteRanking {
  id: string;
  title: string;
  cover_url: string;
  views: number;
  interaction_rate: number;
  publish_time: string;
}

export interface TimeSlotPerformance {
  slot: string;
  avg_views: number;
}
