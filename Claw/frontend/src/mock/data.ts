import type { XhsAccount, ContentItem, PublishLog, DashboardOverview, TrendDataPoint, NoteRanking, TimeSlotPerformance, NoteStatsSnapshot } from '../types';

// ========== 小红书账号 Mock ==========
export const mockAccounts: XhsAccount[] = [
  { id: 'acc_xhs_001', platform: 'xiaohongshu', nickname: '雅雅美妆日记', xhs_id: '5201314520', avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=yaYa', cookie_status: 'valid', cookie_last_check: '2026-04-18 17:30', fans_count: 86000, following_count: 320, notes_count: 62, likes_collected: 152000, group: '美妆矩阵', bound_ip: 'ip_001', remark: '主力美妆账号', health_score: 85, risk_level: 'low', daily_post_count: 2, daily_post_limit: 3, last_post_time: '2026-04-18 14:30', violation_count: 0, status: 'active', created_at: '2026-03-01', updated_at: '2026-04-18' },
  { id: 'acc_xhs_002', platform: 'xiaohongshu', nickname: '元气Mia生活', xhs_id: '6688778899', avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=mia', cookie_status: 'expired', cookie_last_check: '2026-04-17 10:00', fans_count: 32000, following_count: 180, notes_count: 28, likes_collected: 68000, group: '生活矩阵', remark: '生活好物分享', health_score: 0, risk_level: 'medium', daily_post_count: 0, daily_post_limit: 3, last_post_time: '2026-04-15 20:00', violation_count: 0, status: 'warning', created_at: '2026-03-10', updated_at: '2026-04-17' },
  { id: 'acc_xhs_003', platform: 'xiaohongshu', nickname: '潮玩Z穿搭', xhs_id: '9988776655', avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=zStyle', cookie_status: 'expiring', cookie_last_check: '2026-04-18 16:00', fans_count: 15000, following_count: 95, notes_count: 45, likes_collected: 42000, group: '穿搭矩阵', remark: '', health_score: 72, risk_level: 'medium', daily_post_count: 1, daily_post_limit: 3, last_post_time: '2026-04-18 10:00', violation_count: 1, status: 'active', created_at: '2026-02-15', updated_at: '2026-04-18' },
  { id: 'acc_xhs_004', platform: 'xiaohongshu', nickname: '大厨探美食', xhs_id: '1122334455', avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=chef', cookie_status: 'valid', cookie_last_check: '2026-04-18 17:00', fans_count: 8500, following_count: 52, notes_count: 18, likes_collected: 21000, group: '美食矩阵', remark: '探店号', health_score: 90, risk_level: 'low', daily_post_count: 0, daily_post_limit: 3, last_post_time: '2026-04-17 12:30', violation_count: 0, status: 'active', created_at: '2026-04-01', updated_at: '2026-04-18' },
  { id: 'acc_xhs_005', platform: 'xiaohongshu', nickname: '知识星球Leo', xhs_id: '5566778800', avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=leo', cookie_status: 'valid', cookie_last_check: '2026-04-18 17:30', fans_count: 12000, following_count: 200, notes_count: 35, likes_collected: 38000, group: '知识矩阵', remark: '', health_score: 88, risk_level: 'low', daily_post_count: 1, daily_post_limit: 3, last_post_time: '2026-04-18 09:00', violation_count: 0, status: 'active', created_at: '2026-03-20', updated_at: '2026-04-18' },
];

// ========== 待发布内容 Mock（纯素材，无文案） ==========
export const mockContents: ContentItem[] = [
  { id: 'ct_001', title: '粉底液合集素材', content_text: '', content_type: 'image', media_urls: ['https://picsum.photos/400/500?random=1', 'https://picsum.photos/400/500?random=2', 'https://picsum.photos/400/500?random=3', 'https://picsum.photos/400/500?random=4', 'https://picsum.photos/400/500?random=5', 'https://picsum.photos/400/500?random=6'], cover_url: 'https://picsum.photos/400/500?random=1', tags: [], virtual_person_name: '小雅', scene: '美妆种草', media_count: 6, status: 'ready', created_at: '2026-04-18 10:00', updated_at: '2026-04-18 10:00' },
  { id: 'ct_002', title: '日常妆容教程视频', content_text: '', content_type: 'video', media_urls: ['https://picsum.photos/400/500?random=10'], cover_url: 'https://picsum.photos/400/500?random=10', tags: [], virtual_person_name: '小雅', scene: '化妆教程', media_count: 1, status: 'ready', created_at: '2026-04-18 11:00', updated_at: '2026-04-18 11:00' },
  { id: 'ct_003', title: '南山日料探店素材', content_text: '', content_type: 'image', media_urls: ['https://picsum.photos/400/500?random=20', 'https://picsum.photos/400/500?random=21', 'https://picsum.photos/400/500?random=22', 'https://picsum.photos/400/500?random=23', 'https://picsum.photos/400/500?random=24', 'https://picsum.photos/400/500?random=25', 'https://picsum.photos/400/500?random=26', 'https://picsum.photos/400/500?random=27', 'https://picsum.photos/400/500?random=28'], cover_url: 'https://picsum.photos/400/500?random=20', tags: [], virtual_person_name: '大厨', scene: '美食探店', media_count: 9, status: 'ready', created_at: '2026-04-17 16:00', updated_at: '2026-04-17 16:00' },
  { id: 'ct_004', title: '春夏穿搭素材', content_text: '', content_type: 'image', media_urls: ['https://picsum.photos/400/500?random=30', 'https://picsum.photos/400/500?random=31', 'https://picsum.photos/400/500?random=32'], cover_url: 'https://picsum.photos/400/500?random=30', tags: [], virtual_person_name: '潮玩小Z', scene: '穿搭展示', media_count: 3, status: 'ready', created_at: '2026-04-17 14:00', updated_at: '2026-04-17 14:00' },
];

// ========== 发布日志 Mock ==========
export const mockPublishLogs: PublishLog[] = [
  { id: 'pub_001', content_id: 'ct_old_001', account_id: 'acc_xhs_001', account_name: '雅雅美妆日记', title: '这个粉底液真的绝了！油皮姐妹冲', content_type: 'image', cover_url: 'https://picsum.photos/200/250?random=40', tags: ['美妆', '粉底液'], publish_status: 'published', publish_time: '2026-04-18 14:30', xhs_note_url: 'https://www.xiaohongshu.com/explore/example1', stats: { views: 12580, likes: 890, collects: 456, comments: 67, shares: 23, interaction_rate: 11.4 }, created_at: '2026-04-18 14:00' },
  { id: 'pub_002', content_id: 'ct_old_002', account_id: 'acc_xhs_001', account_name: '雅雅美妆日记', title: '早C晚A到底怎么用？一篇讲清楚', content_type: 'image', cover_url: 'https://picsum.photos/200/250?random=41', tags: ['护肤', '早C晚A'], publish_status: 'published', publish_time: '2026-04-18 10:00', xhs_note_url: 'https://www.xiaohongshu.com/explore/example2', stats: { views: 8900, likes: 620, collects: 380, comments: 42, shares: 18, interaction_rate: 11.9 }, created_at: '2026-04-18 09:30' },
  { id: 'pub_003', content_id: 'ct_old_003', account_id: 'acc_xhs_003', account_name: '潮玩Z穿搭', title: '一衣多穿｜一件白T的7种穿法', content_type: 'image', cover_url: 'https://picsum.photos/200/250?random=42', tags: ['穿搭', '一衣多穿'], publish_status: 'published', publish_time: '2026-04-18 10:00', xhs_note_url: 'https://www.xiaohongshu.com/explore/example3', stats: { views: 6500, likes: 420, collects: 310, comments: 28, shares: 15, interaction_rate: 11.9 }, created_at: '2026-04-18 09:00' },
  { id: 'pub_004', content_id: 'ct_old_004', account_id: 'acc_xhs_004', account_name: '大厨探美食', title: '福田CBD隐藏的川菜馆🌶️', content_type: 'image', cover_url: 'https://picsum.photos/200/250?random=43', tags: ['深圳美食', '川菜'], publish_status: 'published', publish_time: '2026-04-17 12:30', xhs_note_url: 'https://www.xiaohongshu.com/explore/example4', stats: { views: 15200, likes: 1100, collects: 820, comments: 95, shares: 45, interaction_rate: 13.6 }, created_at: '2026-04-17 12:00' },
  { id: 'pub_005', content_id: 'ct_old_005', account_id: 'acc_xhs_005', account_name: '知识星球Leo', title: '5个提升效率的Mac快捷键💻', content_type: 'image', cover_url: 'https://picsum.photos/200/250?random=44', tags: ['效率工具', 'Mac技巧'], publish_status: 'published', publish_time: '2026-04-18 09:00', xhs_note_url: 'https://www.xiaohongshu.com/explore/example5', stats: { views: 22000, likes: 1800, collects: 2200, comments: 120, shares: 85, interaction_rate: 19.1 }, created_at: '2026-04-18 08:30' },
  { id: 'pub_006', content_id: 'ct_old_006', account_id: 'acc_xhs_002', account_name: '元气Mia生活', title: '租房改造｜500块打造ins风卧室', content_type: 'image', cover_url: 'https://picsum.photos/200/250?random=45', tags: ['租房改造', '家居'], publish_status: 'failed', error_message: 'Cookie 已过期，无法发布。请刷新账号登录状态。', publish_time: '2026-04-17 18:00', stats: { views: 0, likes: 0, collects: 0, comments: 0, shares: 0, interaction_rate: 0 }, created_at: '2026-04-17 17:30' },
  { id: 'pub_007', content_id: 'ct_003', account_id: 'acc_xhs_004', account_name: '大厨探美食', title: '深圳南山探店｜人均50的宝藏日料🍣', content_type: 'image', cover_url: 'https://picsum.photos/200/250?random=46', tags: ['深圳美食', '南山探店'], publish_status: 'scheduled', scheduled_time: '2026-04-19 12:00', stats: { views: 0, likes: 0, collects: 0, comments: 0, shares: 0, interaction_rate: 0 }, created_at: '2026-04-18 16:00' },
];

// ========== 数据监控 Mock ==========
export const mockDashboardOverview: DashboardOverview = {
  total_fans: 153500,
  fans_change: 8.5,
  total_views_7d: 586000,
  views_change: 12.1,
  avg_interaction_rate: 10.8,
  interaction_change: -0.5,
  publish_count_7d: 18,
  publish_change: 20,
};

export const mockTrendData: TrendDataPoint[] = [
  { date: '04-12', views: 68000, interactions: 7200 },
  { date: '04-13', views: 72000, interactions: 7800 },
  { date: '04-14', views: 85000, interactions: 9500 },
  { date: '04-15', views: 78000, interactions: 8200 },
  { date: '04-16', views: 92000, interactions: 10500 },
  { date: '04-17', views: 98000, interactions: 11200 },
  { date: '04-18', views: 93000, interactions: 10800 },
];

export const mockNoteRankings: NoteRanking[] = [
  { id: 'pub_005', title: '5个提升效率的Mac快捷键💻', cover_url: 'https://picsum.photos/80/80?random=50', views: 22000, interaction_rate: 19.1, publish_time: '2026-04-18' },
  { id: 'pub_004', title: '福田CBD隐藏的川菜馆🌶️', cover_url: 'https://picsum.photos/80/80?random=51', views: 15200, interaction_rate: 13.6, publish_time: '2026-04-17' },
  { id: 'pub_001', title: '这个粉底液真的绝了！油皮姐妹冲', cover_url: 'https://picsum.photos/80/80?random=52', views: 12580, interaction_rate: 11.4, publish_time: '2026-04-18' },
  { id: 'pub_002', title: '早C晚A到底怎么用？一篇讲清楚', cover_url: 'https://picsum.photos/80/80?random=53', views: 8900, interaction_rate: 11.9, publish_time: '2026-04-18' },
  { id: 'pub_003', title: '一衣多穿｜一件白T的7种穿法', cover_url: 'https://picsum.photos/80/80?random=54', views: 6500, interaction_rate: 11.9, publish_time: '2026-04-18' },
];

export const mockTimeSlots: TimeSlotPerformance[] = [
  { slot: '08-10', avg_views: 3200 },
  { slot: '10-12', avg_views: 5100 },
  { slot: '12-14', avg_views: 6800 },
  { slot: '14-16', avg_views: 4500 },
  { slot: '16-18', avg_views: 5800 },
  { slot: '18-20', avg_views: 9200 },
  { slot: '20-22', avg_views: 8500 },
  { slot: '22-24', avg_views: 4200 },
];

export const mockNoteSnapshots: NoteStatsSnapshot[] = [
  { time_label: '发布后1h', stats: { views: 1200, likes: 85, collects: 42, comments: 8, shares: 3, interaction_rate: 11.5 } },
  { time_label: '发布后6h', stats: { views: 5800, likes: 380, collects: 185, comments: 28, shares: 12, interaction_rate: 10.4 } },
  { time_label: '发布后24h', stats: { views: 10200, likes: 720, collects: 380, comments: 52, shares: 20, interaction_rate: 11.5 } },
  { time_label: '发布后3天', stats: { views: 12580, likes: 890, collects: 456, comments: 67, shares: 23, interaction_rate: 11.4 } },
];
