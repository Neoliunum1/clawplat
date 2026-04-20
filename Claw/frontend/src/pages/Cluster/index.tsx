import { Card, Row, Col, Table, Tag, Progress, Typography, Badge, Space } from 'antd';
import { CloudServerOutlined, ThunderboltOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';

const { Text } = Typography;

interface NodeInfo {
  id: string;
  name: string;
  type: 'GPU' | 'CPU';
  status: 'running' | 'idle' | 'fault';
  gpu: string;
  gpuUsage: number;
  cpuUsage: number;
  memUsage: number;
  vramUsage: number;
  vramTotal: string;
  tasks: number;
  uptime: string;
}

const mockNodes: NodeInfo[] = [
  { id: 'n1', name: 'GPU-Node-01', type: 'GPU', status: 'running', gpu: 'RTX 4090 24GB', gpuUsage: 87, cpuUsage: 45, memUsage: 62, vramUsage: 85, vramTotal: '24GB', tasks: 3, uptime: '15天2小时' },
  { id: 'n2', name: 'GPU-Node-02', type: 'GPU', status: 'running', gpu: 'RTX 4090 24GB', gpuUsage: 72, cpuUsage: 38, memUsage: 55, vramUsage: 68, vramTotal: '24GB', tasks: 2, uptime: '15天2小时' },
  { id: 'n3', name: 'GPU-Node-03', type: 'GPU', status: 'idle', gpu: 'RTX 4080 16GB', gpuUsage: 5, cpuUsage: 12, memUsage: 30, vramUsage: 8, vramTotal: '16GB', tasks: 0, uptime: '10天8小时' },
  { id: 'n4', name: 'CPU-Node-01', type: 'CPU', status: 'running', gpu: '-', gpuUsage: 0, cpuUsage: 78, memUsage: 82, vramUsage: 0, vramTotal: '-', tasks: 5, uptime: '20天' },
  { id: 'n5', name: 'GPU-Node-04', type: 'GPU', status: 'fault', gpu: 'RTX 4080 16GB', gpuUsage: 0, cpuUsage: 0, memUsage: 0, vramUsage: 0, vramTotal: '16GB', tasks: 0, uptime: '故障' },
  { id: 'n6', name: 'CPU-Node-02', type: 'CPU', status: 'running', gpu: '-', gpuUsage: 0, cpuUsage: 55, memUsage: 48, vramUsage: 0, vramTotal: '-', tasks: 3, uptime: '20天' },
];

const taskQueue = [
  { id: 't1', name: 'TTS配音-小雅种草', node: 'GPU-Node-01', status: 'running', progress: 72, priority: '高' },
  { id: 't2', name: '视频渲染-老王测评', node: 'GPU-Node-01', status: 'running', progress: 45, priority: '普通' },
  { id: 't3', name: '虚拟人驱动-Mia', node: 'GPU-Node-02', status: 'running', progress: 88, priority: '高' },
  { id: 't4', name: '文案生成-批量', node: 'CPU-Node-01', status: 'running', progress: 33, priority: '低' },
  { id: 't5', name: 'AI改写-防封号', node: 'CPU-Node-01', status: 'queued', progress: 0, priority: '普通' },
  { id: 't6', name: '封面图生成-小Z', node: 'GPU-Node-02', status: 'queued', progress: 0, priority: '普通' },
];

const statusColor: Record<string, string> = { running: 'green', idle: 'blue', fault: 'red' };
const statusText: Record<string, string> = { running: '运行中', idle: '空闲', fault: '故障' };
const barColor = (v: number) => v >= 80 ? '#ff4d4f' : v >= 60 ? '#faad14' : '#52c41a';

export default function ClusterPage() {
  const stats = {
    total: mockNodes.length,
    running: mockNodes.filter(n => n.status === 'running').length,
    fault: mockNodes.filter(n => n.status === 'fault').length,
    totalTasks: taskQueue.length,
  };

  // 24h 算力趋势
  const trendOption = {
    tooltip: { trigger: 'axis' as const },
    legend: { data: ['GPU 算力占用', 'CPU 算力占用'] },
    grid: { left: 50, right: 20, top: 40, bottom: 30 },
    xAxis: { type: 'category' as const, data: ['00:00','02:00','04:00','06:00','08:00','10:00','12:00','14:00','16:00','18:00','20:00','22:00'] },
    yAxis: { type: 'value' as const, max: 100, axisLabel: { formatter: '{value}%' } },
    series: [
      { name: 'GPU 算力占用', type: 'line', smooth: true, data: [15,12,10,18,45,72,85,88,82,78,65,35], areaStyle: { color: 'rgba(37,99,235,0.1)' }, itemStyle: { color: '#2563eb' } },
      { name: 'CPU 算力占用', type: 'line', smooth: true, data: [25,20,18,22,55,65,70,75,72,68,58,40], areaStyle: { color: 'rgba(250,173,20,0.1)' }, itemStyle: { color: '#faad14' } },
    ],
  };

  const taskColumns = [
    { title: '任务', dataIndex: 'name', key: 'name', render: (v: string) => <Text strong style={{ fontSize: 13 }}>{v}</Text> },
    { title: '执行节点', dataIndex: 'node', key: 'node', width: 130 },
    { title: '状态', dataIndex: 'status', key: 'status', width: 100, render: (v: string) => <Tag color={v === 'running' ? 'processing' : 'default'}>{v === 'running' ? '🔄 执行中' : '⏳ 排队'}</Tag> },
    { title: '进度', dataIndex: 'progress', key: 'progress', width: 160, render: (v: number) => <Progress percent={v} size="small" strokeColor={v > 0 ? '#2563eb' : '#d1d5db'} /> },
    { title: '优先级', dataIndex: 'priority', key: 'priority', width: 80, render: (v: string) => <Tag color={v === '高' ? 'red' : v === '低' ? 'default' : 'blue'}>{v}</Tag> },
  ];

  return (
    <div>
      {/* 概览 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 28, fontWeight: 700 }}>{stats.total}</div><Text type="secondary" style={{ fontSize: 12 }}>节点总数</Text></div></Card></Col>
        <Col span={6}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 28, fontWeight: 700, color: '#52c41a' }}>{stats.running}</div><Text type="secondary" style={{ fontSize: 12 }}>运行中</Text></div></Card></Col>
        <Col span={6}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 28, fontWeight: 700, color: '#ff4d4f' }}>{stats.fault}</div><Text type="secondary" style={{ fontSize: 12 }}>故障</Text></div></Card></Col>
        <Col span={6}><Card size="small"><div style={{ textAlign: 'center' }}><div style={{ fontSize: 28, fontWeight: 700, color: '#2563eb' }}>{stats.totalTasks}</div><Text type="secondary" style={{ fontSize: 12 }}>任务队列</Text></div></Card></Col>
      </Row>

      {/* 节点卡片 */}
      <Card title={<span><CloudServerOutlined /> AI 节点状态</span>} size="small" style={{ marginBottom: 16 }}>
        <Row gutter={12}>
          {mockNodes.map(n => (
            <Col span={8} key={n.id} style={{ marginBottom: 12 }}>
              <Card size="small" style={{ borderLeft: `3px solid ${statusColor[n.status] === 'green' ? '#52c41a' : statusColor[n.status] === 'red' ? '#ff4d4f' : '#2563eb'}`, background: n.status === 'fault' ? '#fef2f2' : '#fff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <Text strong>{n.name}</Text>
                  <Space>
                    <Tag color={n.type === 'GPU' ? 'blue' : 'default'}>{n.type}</Tag>
                    <Badge status={statusColor[n.status] as any} text={<Text style={{ fontSize: 12 }}>{statusText[n.status]}</Text>} />
                  </Space>
                </div>
                {n.type === 'GPU' && <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 8 }}>🎮 {n.gpu}</div>}
                {n.status !== 'fault' ? (
                  <>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 4, fontSize: 11 }}>
                      <span style={{ width: 40 }}>CPU</span>
                      <Progress percent={n.cpuUsage} size="small" style={{ flex: 1 }} strokeColor={barColor(n.cpuUsage)} />
                    </div>
                    {n.type === 'GPU' && (
                      <div style={{ display: 'flex', gap: 6, marginBottom: 4, fontSize: 11 }}>
                        <span style={{ width: 40 }}>GPU</span>
                        <Progress percent={n.gpuUsage} size="small" style={{ flex: 1 }} strokeColor={barColor(n.gpuUsage)} />
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 6, marginBottom: 4, fontSize: 11 }}>
                      <span style={{ width: 40 }}>内存</span>
                      <Progress percent={n.memUsage} size="small" style={{ flex: 1 }} strokeColor={barColor(n.memUsage)} />
                    </div>
                    <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 6 }}>任务: {n.tasks} · 运行: {n.uptime}</div>
                  </>
                ) : (
                  <div style={{ color: '#dc2626', fontSize: 13, padding: '8px 0' }}>⚠️ 节点故障，GPU 驱动异常，已自动摘除任务</div>
                )}
              </Card>
            </Col>
          ))}
        </Row>
      </Card>

      <Row gutter={16}>
        {/* 任务队列 */}
        <Col span={12}>
          <Card title={<span><ThunderboltOutlined /> 任务队列</span>} size="small">
            <Table columns={taskColumns} dataSource={taskQueue} rowKey="id" pagination={false} size="small" />
          </Card>
        </Col>
        {/* 算力趋势 */}
        <Col span={12}>
          <Card title="📈 24h 算力趋势" size="small">
            <ReactECharts option={trendOption} style={{ height: 280 }} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
