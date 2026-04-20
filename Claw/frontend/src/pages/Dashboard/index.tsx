import { Card, Row, Col, Statistic, Select, Table, Tag, Typography } from 'antd';
import { ArrowUpOutlined, ArrowDownOutlined, EyeOutlined, HeartOutlined, StarOutlined, MessageOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { mockDashboardOverview, mockTrendData, mockNoteRankings, mockTimeSlots } from '../../mock/data';
import { useAppStore } from '../../store';

const { Text } = Typography;

const fmtNum = (n: number) => n >= 10000 ? (n / 10000).toFixed(1) + '万' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : n.toString();

export default function DashboardPage() {
  const { publishLogs } = useAppStore();
  const ov = mockDashboardOverview;
  const publishedLogs = publishLogs.filter((l) => l.publish_status === 'published');

  // 趋势图配置
  const trendOption = {
    tooltip: { trigger: 'axis' as const },
    legend: { data: ['阅读量', '互动量'] },
    grid: { left: 60, right: 20, top: 40, bottom: 30 },
    xAxis: { type: 'category' as const, data: mockTrendData.map((d) => d.date) },
    yAxis: [
      { type: 'value' as const, name: '阅读量', axisLabel: { formatter: (v: number) => fmtNum(v) } },
      { type: 'value' as const, name: '互动量', axisLabel: { formatter: (v: number) => fmtNum(v) } },
    ],
    series: [
      { name: '阅读量', type: 'line', smooth: true, data: mockTrendData.map((d) => d.views), itemStyle: { color: '#ff2442' }, areaStyle: { color: 'rgba(255,36,66,0.1)' } },
      { name: '互动量', type: 'line', smooth: true, yAxisIndex: 1, data: mockTrendData.map((d) => d.interactions), itemStyle: { color: '#2563eb' }, areaStyle: { color: 'rgba(37,99,235,0.1)' } },
    ],
  };

  // 时段分析图
  const timeSlotOption = {
    tooltip: { trigger: 'axis' as const },
    grid: { left: 60, right: 20, top: 20, bottom: 30 },
    xAxis: { type: 'category' as const, data: mockTimeSlots.map((s) => s.slot) },
    yAxis: { type: 'value' as const, axisLabel: { formatter: (v: number) => fmtNum(v) } },
    series: [{
      type: 'bar',
      data: mockTimeSlots.map((s) => ({
        value: s.avg_views,
        itemStyle: { color: s.avg_views === Math.max(...mockTimeSlots.map((x) => x.avg_views)) ? '#ff2442' : '#ffa0b4' },
      })),
      barWidth: 30,
      label: { show: true, position: 'top' as const, formatter: (p: { value: number }) => fmtNum(p.value), fontSize: 11 },
    }],
  };

  // 笔记排名表
  const rankColumns = [
    { title: '#', key: 'rank', width: 40, render: (_: unknown, __: unknown, i: number) => <span style={{ fontWeight: 600, color: i < 3 ? '#ff2442' : '#999' }}>{i + 1}</span> },
    {
      title: '笔记', dataIndex: 'title', key: 'title',
      render: (v: string) => <span style={{ fontSize: 13 }}>{v.length > 20 ? v.slice(0, 20) + '...' : v}</span>,
    },
    { title: '阅读', dataIndex: 'views', key: 'views', width: 80, render: (v: number) => fmtNum(v) },
    {
      title: '互动率', dataIndex: 'interaction_rate', key: 'rate', width: 80,
      render: (v: number) => <Tag color={v >= 15 ? 'red' : v >= 10 ? 'orange' : 'default'}>{v.toFixed(1)}%</Tag>,
    },
    { title: '发布', dataIndex: 'publish_time', key: 'time', width: 90 },
  ];

  return (
    <div>
      {/* 核心指标 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card size="small">
            <Statistic title="总粉丝" value={ov.total_fans} formatter={(v) => fmtNum(v as number)}
              suffix={<span style={{ fontSize: 12, color: '#52c41a' }}><ArrowUpOutlined /> {ov.fans_change}%</span>} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic title="7日阅读量" value={ov.total_views_7d} formatter={(v) => fmtNum(v as number)}
              suffix={<span style={{ fontSize: 12, color: '#52c41a' }}><ArrowUpOutlined /> {ov.views_change}%</span>} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic title="平均互动率" value={ov.avg_interaction_rate} precision={1} suffix={<>% <span style={{ fontSize: 12, color: '#ff4d4f' }}><ArrowDownOutlined /> {Math.abs(ov.interaction_change)}%</span></>} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic title="本周发布" value={ov.publish_count_7d} suffix={<>条 <span style={{ fontSize: 12, color: '#52c41a' }}><ArrowUpOutlined /> {ov.publish_change}%</span></>} />
          </Card>
        </Col>
      </Row>

      {/* 趋势图 + 笔记排名 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={15}>
          <Card title="📈 阅读量 & 互动量趋势（近7天）" size="small">
            <ReactECharts option={trendOption} style={{ height: 300 }} />
          </Card>
        </Col>
        <Col span={9}>
          <Card title="🏆 笔记效果 Top 5" size="small">
            <Table columns={rankColumns} dataSource={mockNoteRankings} rowKey="id" pagination={false} size="small" />
          </Card>
        </Col>
      </Row>

      {/* 时段分析 + 最近发布 */}
      <Row gutter={16}>
        <Col span={12}>
          <Card title="⏰ 最佳发布时段分析" size="small" extra={<Text type="secondary" style={{ fontSize: 12 }}>基于历史数据</Text>}>
            <ReactECharts option={timeSlotOption} style={{ height: 260 }} />
            <div style={{ textAlign: 'center', marginTop: 8, fontSize: 12, color: '#ff2442' }}>
              💡 最佳发布时段: <strong>18:00-20:00</strong>，平均阅读量最高
            </div>
          </Card>
        </Col>
        <Col span={12}>
          <Card title="📋 最近发布（带数据）" size="small">
            {publishedLogs.slice(0, 6).map((log) => (
              <div key={log.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid #f3f4f6' }}>
                <img src={log.cover_url} alt="" style={{ width: 48, height: 48, borderRadius: 6, objectFit: 'cover' }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>{log.title.length > 20 ? log.title.slice(0, 20) + '...' : log.title}</div>
                  <div style={{ fontSize: 11, color: '#6b7280' }}>{log.account_name} · {log.publish_time}</div>
                </div>
                <div style={{ textAlign: 'right', fontSize: 12 }}>
                  <div><EyeOutlined /> {fmtNum(log.stats.views)}</div>
                  <div style={{ color: '#6b7280' }}>
                    <HeartOutlined /> {fmtNum(log.stats.likes)} <StarOutlined /> {fmtNum(log.stats.collects)} <MessageOutlined /> {log.stats.comments}
                  </div>
                </div>
              </div>
            ))}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
