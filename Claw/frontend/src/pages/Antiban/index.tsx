import { useState } from 'react';
import { Card, Row, Col, Switch, Tag, Table, Button, Progress, Space, Typography, Alert, Descriptions, Divider } from 'antd';
import { SafetyCertificateOutlined, ThunderboltOutlined, WarningOutlined, CheckCircleOutlined } from '@ant-design/icons';

const { Text, Title } = Typography;

// Mock 策略数据
const strategies = [
  { key: 'text', name: '文案差异化改写', desc: 'AI 自动改写文案，保留核心卖点，差异化表达', enabled: true, strength: 75 },
  { key: 'timing', name: '发布时间随机化', desc: '在设定时间窗口内随机偏移 ±30 分钟', enabled: true, strength: 60 },
  { key: 'media', name: '封面图微调', desc: 'AI 自动调整裁剪、滤镜、文字位置', enabled: false, strength: 50 },
  { key: 'tag', name: '标签/话题轮替', desc: '从标签池中随机组合，避免重复', enabled: true, strength: 65 },
];

// Mock Diff 预览
const diffData = {
  original: '姐妹们～今天给大家分享一个我最近超爱的粉底液！这个花西子轻雾粉底我已经用了快三个月了，真的有话要说～',
  modified: '宝子们好呀～最近发现了一款让我回购三次的粉底液！花西子的轻雾系列，持妆效果真的让我惊喜～',
  similarity: 32,
};

// Mock 风险预警数据
const riskData = [
  { id: 'r1', account: '雅雅美妆日记', platform: '小红书', level: 'low', type: '内容相似度偏高', detail: '近3篇笔记文案相似度 > 70%，建议差异化', time: '2026-04-18 14:30', action: '已自动改写' },
  { id: 'r2', account: '潮玩Z穿搭', platform: '小红书', level: 'medium', type: '发布频率过高', detail: '今日已发布 3 篇，超过安全阈值(3篇/天)', time: '2026-04-18 15:20', action: '已暂停发布队列' },
  { id: 'r3', account: '元气Mia生活', platform: '小红书', level: 'high', type: '账号限流预警', detail: '近7日互动率下降 40%，疑似被限流', time: '2026-04-18 10:00', action: '待处理' },
  { id: 'r4', account: '大厨探美食', platform: '小红书', level: 'low', type: '评论区敏感词', detail: '检测到1条评论含敏感词，已自动隐藏', time: '2026-04-17 22:10', action: '已处理' },
  { id: 'r5', account: '知识星球Leo', platform: '小红书', level: 'low', type: '正常运营', detail: '各项指标正常，无风险', time: '2026-04-18 17:00', action: '无需处理' },
  { id: 'r6', account: '雅雅美妆日记', platform: '小红书', level: 'medium', type: 'Cookie 即将过期', detail: '登录态剩余有效期 < 48小时', time: '2026-04-18 16:00', action: '建议重新扫码' },
];

const riskColor: Record<string, string> = { low: 'green', medium: 'orange', high: 'red' };
const riskText: Record<string, string> = { low: '低风险', medium: '中风险', high: '高风险' };

export default function AntibanPage() {
  const [strats, setStrats] = useState(strategies);

  const toggleStrategy = (key: string) => {
    setStrats(strats.map(s => s.key === key ? { ...s, enabled: !s.enabled } : s));
  };

  const riskColumns = [
    { title: '账号', dataIndex: 'account', key: 'account', width: 140, render: (v: string) => <Text strong>📕 {v}</Text> },
    { title: '风险等级', dataIndex: 'level', key: 'level', width: 100, render: (v: string) => <Tag color={riskColor[v]}>{riskText[v]}</Tag> },
    { title: '风险类型', dataIndex: 'type', key: 'type', width: 140 },
    { title: '详情', dataIndex: 'detail', key: 'detail' },
    { title: '时间', dataIndex: 'time', key: 'time', width: 160 },
    { title: '处置', dataIndex: 'action', key: 'action', width: 130, render: (v: string) => <Tag color={v === '待处理' ? 'red' : 'default'}>{v}</Tag> },
  ];

  const stats = {
    high: riskData.filter(r => r.level === 'high').length,
    medium: riskData.filter(r => r.level === 'medium').length,
    low: riskData.filter(r => r.level === 'low').length,
  };

  return (
    <div>
      {/* 风险概览 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 28, fontWeight: 700, color: '#52c41a' }}><CheckCircleOutlined /> {strats.filter(s => s.enabled).length}/4</div><div style={{ color: '#6b7280', fontSize: 12 }}>策略已启用</div></div></Card></Col>
        <Col span={6}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 28, fontWeight: 700, color: '#ff4d4f' }}>{stats.high}</div><div style={{ color: '#6b7280', fontSize: 12 }}>高风险预警</div></div></Card></Col>
        <Col span={6}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 28, fontWeight: 700, color: '#faad14' }}>{stats.medium}</div><div style={{ color: '#6b7280', fontSize: 12 }}>中风险预警</div></div></Card></Col>
        <Col span={6}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 28, fontWeight: 700, color: '#52c41a' }}>{stats.low}</div><div style={{ color: '#6b7280', fontSize: 12 }}>低风险/正常</div></div></Card></Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 16 }}>
        {/* 防封策略配置 */}
        <Col span={12}>
          <Card title={<span><SafetyCertificateOutlined /> 防封策略配置</span>} size="small">
            {strats.map(s => (
              <div key={s.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #f3f4f6' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 500, fontSize: 14 }}>{s.name}</div>
                  <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>{s.desc}</div>
                  <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Text style={{ fontSize: 11, color: '#9ca3af' }}>强度</Text>
                    <Progress percent={s.strength} size="small" style={{ flex: 1, maxWidth: 200 }} strokeColor={s.enabled ? '#2563eb' : '#d1d5db'} />
                  </div>
                </div>
                <Switch checked={s.enabled} onChange={() => toggleStrategy(s.key)} />
              </div>
            ))}
          </Card>
        </Col>

        {/* AI 差异化 Diff 预览 */}
        <Col span={12}>
          <Card title={<span><ThunderboltOutlined /> AI 差异化改写预览</span>} size="small" extra={<Button type="primary" size="small" onClick={() => {}}>🤖 重新生成</Button>}>
            <Alert message={`差异度：${100 - diffData.similarity}% — 安全（建议 > 50%）`} type="success" showIcon style={{ marginBottom: 12 }} />
            <Row gutter={16}>
              <Col span={12}>
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 12 }}>
                  <Tag color="red" style={{ marginBottom: 8 }}>原始文案</Tag>
                  <div style={{ fontSize: 13, lineHeight: 1.8, color: '#374151' }}>{diffData.original}</div>
                </div>
              </Col>
              <Col span={12}>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: 12 }}>
                  <Tag color="green" style={{ marginBottom: 8 }}>AI 改写后</Tag>
                  <div style={{ fontSize: 13, lineHeight: 1.8, color: '#374151' }}>{diffData.modified}</div>
                </div>
              </Col>
            </Row>
            <Divider style={{ margin: '12px 0' }} />
            <Descriptions size="small" column={3}>
              <Descriptions.Item label="改写模型">Qwen3.5-34B</Descriptions.Item>
              <Descriptions.Item label="保留关键词">粉底液, 花西子, 持妆</Descriptions.Item>
              <Descriptions.Item label="生成耗时">1.2s</Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
      </Row>

      {/* 风险预警表 */}
      <Card title={<span><WarningOutlined /> 风险预警记录</span>} size="small">
        <Table columns={riskColumns} dataSource={riskData} rowKey="id" pagination={false} size="small" />
      </Card>
    </div>
  );
}
