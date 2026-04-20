import { Card, Typography } from 'antd';

export default function PlaceholderPage({ title, icon }: { title: string; icon: string }) {
  return (
    <Card style={{ textAlign: 'center', padding: 60 }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>{icon}</div>
      <Typography.Title level={4} style={{ color: '#9ca3af' }}>{title}</Typography.Title>
      <Typography.Text type="secondary">同事负责模块 — 已在内容生产工作台中集成</Typography.Text>
    </Card>
  );
}
