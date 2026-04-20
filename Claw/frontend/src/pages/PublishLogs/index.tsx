import { useEffect, useMemo, useState } from 'react';
import { Card, Table, Tag, Button, Space, Select, Input, message, Tooltip, Image, Drawer, Descriptions, Typography, Divider, Row, Col, Statistic, Empty } from 'antd';
import { ReloadOutlined, SearchOutlined, LinkOutlined, EyeOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useAppStore } from '../../store';
import type { PublishLog } from '../../types';
import { useNavigate, useSearchParams } from 'react-router-dom';

const { Text, Paragraph } = Typography;

const statusMap: Record<string, { color: string; text: string }> = {
  published: { color: 'green', text: '✅ 已发布' },
  scheduled: { color: 'blue', text: '📅 定时等待' },
  publishing: { color: 'processing', text: '🔄 发布中' },
  pending: { color: 'gold', text: '⏳ 排队中' },
  failed: { color: 'red', text: '❌ 失败' },
};

const fmtNum = (n: number) => n >= 10000 ? (n / 10000).toFixed(1) + 'w' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : n.toString();

export default function PublishLogsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { publishLogs, updatePublishLog } = useAppStore();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedLogId, setSelectedLogId] = useState<string>();

  const logIdFromQuery = searchParams.get('logId') || undefined;
  const autoOpen = searchParams.get('autoOpen') === '1';

  const filtered = publishLogs.filter((l) => {
    const matchStatus = statusFilter === 'all' || l.publish_status === statusFilter;
    const matchSearch = !search || l.title.includes(search) || l.account_name.includes(search);
    return matchStatus && matchSearch;
  });

  const selectedLog = useMemo(
    () => publishLogs.find((log) => log.id === selectedLogId) || publishLogs.find((log) => log.id === logIdFromQuery),
    [publishLogs, selectedLogId, logIdFromQuery],
  );

  useEffect(() => {
    if (autoOpen && logIdFromQuery) {
      setSelectedLogId(logIdFromQuery);
    }
  }, [autoOpen, logIdFromQuery]);

  const openDetail = (log: PublishLog) => {
    setSelectedLogId(log.id);
    setSearchParams({ logId: log.id });
  };

  const closeDetail = () => {
    setSelectedLogId(undefined);
    setSearchParams({});
  };

  const handleRetry = (log: PublishLog) => {
    updatePublishLog(log.id, { publish_status: 'publishing' });
    message.loading('正在重新发布...');
    setTimeout(() => {
      updatePublishLog(log.id, {
        publish_status: 'published',
        publish_time: new Date().toLocaleString(),
        xhs_note_url: 'https://www.xiaohongshu.com/explore/retried_note',
        error_message: undefined,
        stats: { views: 200, likes: 15, collects: 8, comments: 2, shares: 1, interaction_rate: 13 },
      });
      message.success('重新发布成功！');
    }, 2000);
  };

  const columns = [
    {
      title: '内容', dataIndex: 'title', key: 'title', width: 280,
      render: (_: string, r: PublishLog) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Image src={r.cover_url} width={48} height={48} style={{ borderRadius: 6, objectFit: 'cover' }} preview={false} fallback="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'><rect fill='%23eee' width='48' height='48'/></svg>" />
          <div>
            <div style={{ fontWeight: 500, fontSize: 13 }}>{r.title.length > 22 ? r.title.slice(0, 22) + '...' : r.title}</div>
            <div style={{ fontSize: 11, color: '#6b7280' }}>{r.content_type === 'image' ? '📷 图文' : '🎬 视频'} · {(r.platform || 'xiaohongshu') === 'xiaohongshu' ? '小红书' : r.platform}</div>
          </div>
        </div>
      ),
    },
    {
      title: '发布账号', dataIndex: 'account_name', key: 'account_name', width: 140,
      render: (v: string) => <span>📕 {v}</span>,
    },
    {
      title: '状态', dataIndex: 'publish_status', key: 'publish_status', width: 120,
      render: (v: string) => { const s = statusMap[v]; return <Tag color={s?.color}>{s?.text}</Tag>; },
    },
    {
      title: '发布时间', key: 'time', width: 160,
      render: (_: unknown, r: PublishLog) => r.publish_time || r.scheduled_time || '-',
    },
    {
      title: '数据', key: 'stats', width: 220,
      render: (_: unknown, r: PublishLog) => r.publish_status === 'published' ? (
        <Space size={12} style={{ fontSize: 12 }}>
          <Tooltip title="阅读"><span>👁 {fmtNum(r.stats.views)}</span></Tooltip>
          <Tooltip title="点赞"><span>❤️ {fmtNum(r.stats.likes)}</span></Tooltip>
          <Tooltip title="收藏"><span>⭐ {fmtNum(r.stats.collects)}</span></Tooltip>
          <Tooltip title="评论"><span>💬 {r.stats.comments}</span></Tooltip>
        </Space>
      ) : <span style={{ color: '#999' }}>--</span>,
    },
    {
      title: '操作', key: 'action', width: 180,
      render: (_: unknown, r: PublishLog) => (
        <Space>
          {r.xhs_note_url && <Button type="link" size="small" icon={<LinkOutlined />} onClick={(e) => { e.stopPropagation(); window.open(r.xhs_note_url); }}>查看</Button>}
          {r.publish_status === 'failed' && <Button type="link" size="small" icon={<ReloadOutlined />} onClick={(e) => { e.stopPropagation(); handleRetry(r); }}>重试</Button>}
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={(e) => { e.stopPropagation(); openDetail(r); }}>详情</Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card size="small" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Space>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/publish')}>返回发布中心</Button>
            <Input prefix={<SearchOutlined />} placeholder="搜索标题或账号..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 240 }} allowClear />
            <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 140 }} options={[
              { value: 'all', label: '全部状态' },
              { value: 'published', label: '✅ 已发布' },
              { value: 'scheduled', label: '📅 定时等待' },
              { value: 'failed', label: '❌ 失败' },
            ]} />
          </Space>
          <Space style={{ fontSize: 12, color: '#6b7280' }}>
            <span>共 {publishLogs.length} 条</span>
            <span>· 已发布 {publishLogs.filter(l => l.publish_status === 'published').length}</span>
            <span>· 失败 {publishLogs.filter(l => l.publish_status === 'failed').length}</span>
          </Space>
        </div>
      </Card>
      <Card>
        <Table
          columns={columns}
          dataSource={filtered}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          size="middle"
          onRow={(record) => ({
            onClick: () => openDetail(record),
            style: {
              cursor: 'pointer',
              background: record.id === (selectedLogId || logIdFromQuery) ? '#f0f7ff' : undefined,
            },
          })}
        />
      </Card>

      <Drawer
        title="发布详情"
        width={720}
        open={!!selectedLog}
        onClose={closeDetail}
        extra={selectedLog?.xhs_note_url ? <Button type="primary" icon={<LinkOutlined />} onClick={() => window.open(selectedLog.xhs_note_url)}>查看原文</Button> : null}
      >
        {!selectedLog ? <Empty description="未找到对应日志" /> : (
          <div>
            <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
              <Image src={selectedLog.cover_url} width={120} height={160} style={{ borderRadius: 12, objectFit: 'cover' }} preview={false} fallback="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='160'><rect fill='%23eee' width='120' height='160'/></svg>" />
              <div style={{ flex: 1 }}>
                <Space style={{ marginBottom: 10 }}>
                  <Tag color={statusMap[selectedLog.publish_status]?.color}>{statusMap[selectedLog.publish_status]?.text}</Tag>
                  <Tag color="red">{(selectedLog.platform || 'xiaohongshu') === 'xiaohongshu' ? '小红书' : selectedLog.platform}</Tag>
                  <Tag>{selectedLog.content_type === 'image' ? '图文' : '视频'}</Tag>
                </Space>
                <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.5, marginBottom: 8 }}>{selectedLog.title}</div>
                <Text type="secondary">账号：{selectedLog.account_name}</Text>
                <br />
                <Text type="secondary">创建时间：{selectedLog.created_at}</Text>
                <br />
                <Text type="secondary">发布时间：{selectedLog.publish_time || selectedLog.scheduled_time || '-'}</Text>
                <br />
                <Text type="secondary">日志 ID：{selectedLog.id}</Text>
              </div>
            </div>

            <Row gutter={12} style={{ marginBottom: 8 }}>
              <Col span={8}><Card size="small"><Statistic title="阅读" value={selectedLog.stats.views} /></Card></Col>
              <Col span={8}><Card size="small"><Statistic title="点赞" value={selectedLog.stats.likes} /></Card></Col>
              <Col span={8}><Card size="small"><Statistic title="互动率" value={selectedLog.stats.interaction_rate} suffix="%" precision={1} /></Card></Col>
            </Row>
            <Row gutter={12} style={{ marginBottom: 16 }}>
              <Col span={8}><Card size="small"><Statistic title="收藏" value={selectedLog.stats.collects} /></Card></Col>
              <Col span={8}><Card size="small"><Statistic title="评论" value={selectedLog.stats.comments} /></Card></Col>
              <Col span={8}><Card size="small"><Statistic title="分享" value={selectedLog.stats.shares} /></Card></Col>
            </Row>

            <Descriptions column={2} bordered size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="内容 ID">{selectedLog.content_id}</Descriptions.Item>
              <Descriptions.Item label="账号 ID">{selectedLog.account_id}</Descriptions.Item>
              <Descriptions.Item label="笔记链接" span={2}>{selectedLog.xhs_note_url ? <a href={selectedLog.xhs_note_url} target="_blank" rel="noreferrer">{selectedLog.xhs_note_url}</a> : '-'}</Descriptions.Item>
              <Descriptions.Item label="失败原因" span={2}>{selectedLog.error_message || '-'}</Descriptions.Item>
            </Descriptions>

            <Divider orientation="left">正文内容</Divider>
            <Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 16 }}>
              {selectedLog.content_text || '暂无正文记录'}
            </Paragraph>

            <Divider orientation="left">话题标签</Divider>
            <div style={{ marginBottom: 16 }}>
              {selectedLog.tags.length ? selectedLog.tags.map((tag) => <Tag key={tag} color="red" style={{ marginBottom: 8 }}>#{tag}</Tag>) : <Text type="secondary">暂无标签</Text>}
            </div>

            <Divider orientation="left">发布素材</Divider>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {selectedLog.media_urls?.length ? selectedLog.media_urls.map((url, index) => (
                <Image key={`${selectedLog.id}-${index}`} src={url} width={92} height={92} style={{ borderRadius: 8, objectFit: 'cover' }} />
              )) : <Text type="secondary">暂无素材记录</Text>}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
