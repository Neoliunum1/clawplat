import { useState } from 'react';
import { Card, Row, Col, Table, Tag, Button, Input, Select, Space, Avatar, Typography, Badge, Tabs, Tooltip, message } from 'antd';
import { SearchOutlined, RobotOutlined, CheckOutlined, EditOutlined, ReloadOutlined } from '@ant-design/icons';

const { Text } = Typography;

interface Comment {
  id: string;
  account: string;
  noteTitle: string;
  user: string;
  userAvatar: string;
  content: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  time: string;
  aiReply: string;
  replied: boolean;
}

const mockComments: Comment[] = [
  { id: 'c1', account: '雅雅美妆日记', noteTitle: '这个粉底液真的绝了！', user: '小仙女Linda', userAvatar: 'L', content: '求链接！这个真的好用吗？油皮可以用吗？', sentiment: 'positive', time: '2026-04-18 15:30', aiReply: '亲爱的～链接在主页置顶哦！油皮完全OK，我自己就是油皮用了三个月了，持妆真的很棒！', replied: false },
  { id: 'c2', account: '雅雅美妆日记', noteTitle: '这个粉底液真的绝了！', user: '美妆达人Amy', userAvatar: 'A', content: '我也在用！确实很好用，推荐给姐妹们了', sentiment: 'positive', time: '2026-04-18 14:20', aiReply: '哈哈同款姐妹！用了就回不去了对吧～有好物一起分享呀 🥰', replied: true },
  { id: 'c3', account: '潮玩Z穿搭', noteTitle: '一衣多穿｜一件白T的7种穿法', user: '路人甲', userAvatar: 'R', content: '感觉一般般吧，没什么特别的', sentiment: 'neutral', time: '2026-04-18 12:00', aiReply: '谢谢你的反馈呀～每个人风格不一样，下次我会尝试更多有创意的搭配！有什么想看的可以告诉我～', replied: false },
  { id: 'c4', account: '大厨探美食', noteTitle: '福田CBD隐藏的川菜馆', user: '吃货小王', userAvatar: 'W', content: '这家店我去过！味道确实不错，但是排队太久了', sentiment: 'positive', time: '2026-04-17 20:15', aiReply: '对！周末去最好提前电话预约，工作日中午人少很多，推荐试试～', replied: true },
  { id: 'c5', account: '知识星球Leo', noteTitle: '5个提升效率的Mac快捷键', user: '代码小哥', userAvatar: 'C', content: '第三个快捷键好像写错了，应该是 Cmd+Shift+4 不是 Cmd+Shift+3', sentiment: 'neutral', time: '2026-04-18 09:30', aiReply: '感谢指正！Cmd+Shift+3 是全屏截图，Cmd+Shift+4 是区域截图，我在文中补充说明一下～', replied: false },
  { id: 'c6', account: '元气Mia生活', noteTitle: '租房改造', user: '匿名用户', userAvatar: '?', content: '这也太假了吧，500块根本做不到', sentiment: 'negative', time: '2026-04-17 18:30', aiReply: '理解你的疑问～500块是软装部分的预算（灯串+挂画+绿植+收纳盒），大件家具是原有的哦，下次我会把清单列得更详细！', replied: false },
  { id: 'c7', account: '雅雅美妆日记', noteTitle: '早C晚A到底怎么用', user: '护肤小白', userAvatar: 'B', content: '请问敏感肌可以用A醇吗？有点害怕', sentiment: 'positive', time: '2026-04-18 11:00', aiReply: '敏感肌建议从低浓度（0.1%）开始，一周2-3次，建立耐受后再慢慢加量。如果有刺痛感就先停用哦～', replied: false },
  { id: 'c8', account: '大厨探美食', noteTitle: '福田CBD隐藏的川菜馆', user: '黑粉路过', userAvatar: 'H', content: '广告吧？这种软文看多了', sentiment: 'negative', time: '2026-04-17 21:00', aiReply: '', replied: false },
];

const sentimentConfig = {
  positive: { color: 'green', text: '😊 正面', count: mockComments.filter(c => c.sentiment === 'positive').length },
  neutral: { color: 'blue', text: '😐 中性', count: mockComments.filter(c => c.sentiment === 'neutral').length },
  negative: { color: 'red', text: '😤 负面', count: mockComments.filter(c => c.sentiment === 'negative').length },
};

export default function CommentsPage() {
  const [search, setSearch] = useState('');
  const [sentimentFilter, setSentimentFilter] = useState<string>('all');
  const [comments, setComments] = useState(mockComments);

  const filtered = comments.filter(c => {
    const matchSearch = !search || c.content.includes(search) || c.user.includes(search) || c.account.includes(search);
    const matchSentiment = sentimentFilter === 'all' || c.sentiment === sentimentFilter;
    return matchSearch && matchSentiment;
  });

  const handleAdopt = (id: string) => {
    setComments(comments.map(c => c.id === id ? { ...c, replied: true } : c));
    message.success('✅ AI 回复已采纳并发送');
  };

  const stats = {
    total: comments.length,
    pending: comments.filter(c => !c.replied).length,
    replied: comments.filter(c => c.replied).length,
  };

  return (
    <div>
      {/* 统计 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={5}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 24, fontWeight: 700 }}>{stats.total}</div><Text type="secondary" style={{ fontSize: 12 }}>总评论</Text></div></Card></Col>
        <Col span={5}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 24, fontWeight: 700, color: '#ff4d4f' }}>{stats.pending}</div><Text type="secondary" style={{ fontSize: 12 }}>待回复</Text></div></Card></Col>
        <Col span={5}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 24, fontWeight: 700, color: '#52c41a' }}>{stats.replied}</div><Text type="secondary" style={{ fontSize: 12 }}>已回复</Text></div></Card></Col>
        <Col span={3}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 24, fontWeight: 700, color: '#52c41a' }}>{sentimentConfig.positive.count}</div><Text type="secondary" style={{ fontSize: 12 }}>😊 正面</Text></div></Card></Col>
        <Col span={3}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 24, fontWeight: 700, color: '#2563eb' }}>{sentimentConfig.neutral.count}</div><Text type="secondary" style={{ fontSize: 12 }}>😐 中性</Text></div></Card></Col>
        <Col span={3}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 24, fontWeight: 700, color: '#ff4d4f' }}>{sentimentConfig.negative.count}</div><Text type="secondary" style={{ fontSize: 12 }}>😤 负面</Text></div></Card></Col>
      </Row>

      {/* 筛选 */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <Space>
          <Input prefix={<SearchOutlined />} placeholder="搜索评论内容/用户/账号..." value={search} onChange={e => setSearch(e.target.value)} style={{ width: 280 }} allowClear />
          <Select value={sentimentFilter} onChange={setSentimentFilter} style={{ width: 130 }} options={[
            { value: 'all', label: '全部情感' },
            { value: 'positive', label: '😊 正面' },
            { value: 'neutral', label: '😐 中性' },
            { value: 'negative', label: '😤 负面' },
          ]} />
          <Button icon={<RobotOutlined />} type="primary" onClick={() => message.success('AI 已为所有未回复评论生成建议')}>🤖 AI 批量生成回复</Button>
        </Space>
      </Card>

      {/* 评论列表 */}
      {filtered.map(c => {
        const sc = sentimentConfig[c.sentiment];
        return (
          <Card key={c.id} size="small" style={{ marginBottom: 12, borderLeft: `3px solid ${sc.color === 'green' ? '#52c41a' : sc.color === 'blue' ? '#2563eb' : '#ff4d4f'}` }}>
            <Row gutter={16}>
              <Col span={16}>
                <div style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
                  <Avatar style={{ background: c.sentiment === 'negative' ? '#ff4d4f' : '#2563eb' }}>{c.userAvatar}</Avatar>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Text strong>{c.user}</Text>
                      <Tag color={sc.color}>{sc.text}</Tag>
                      {c.replied && <Tag color="green"><CheckOutlined /> 已回复</Tag>}
                    </div>
                    <div style={{ fontSize: 11, color: '#9ca3af' }}>评论于「{c.noteTitle}」· {c.account} · {c.time}</div>
                  </div>
                </div>
                <div style={{ background: '#f9fafb', borderRadius: 8, padding: '10px 14px', fontSize: 14, color: '#1f2937', lineHeight: 1.8 }}>
                  {c.content}
                </div>
              </Col>
              <Col span={8}>
                {c.aiReply ? (
                  <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: 12 }}>
                    <div style={{ fontSize: 11, color: '#2563eb', fontWeight: 500, marginBottom: 6 }}><RobotOutlined /> AI 建议回复</div>
                    <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.7, marginBottom: 10 }}>{c.aiReply}</div>
                    {!c.replied && (
                      <Space>
                        <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => handleAdopt(c.id)}>采纳</Button>
                        <Button size="small" icon={<EditOutlined />} onClick={() => message.info('编辑回复...')}>编辑</Button>
                        <Button size="small" icon={<ReloadOutlined />} onClick={() => message.success('已重新生成')}>换一个</Button>
                      </Space>
                    )}
                  </div>
                ) : (
                  <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 12, textAlign: 'center' }}>
                    <div style={{ fontSize: 12, color: '#dc2626', marginBottom: 8 }}>⚠️ 疑似恶意评论，建议忽略</div>
                    <Space>
                      <Button size="small" danger>隐藏评论</Button>
                      <Button size="small" onClick={() => message.info('强制生成回复...')}>仍要回复</Button>
                    </Space>
                  </div>
                )}
              </Col>
            </Row>
          </Card>
        );
      })}
    </div>
  );
}
