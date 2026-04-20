import { useState, useRef } from 'react';
import { Card, Row, Col, Statistic, Input, Select, Button, Tag, Progress, Modal, Form, message, Popconfirm, Badge, Avatar, Space, Tooltip, Image, Spin } from 'antd';
import { PlusOutlined, ReloadOutlined, SearchOutlined, SafetyCertificateOutlined, QrcodeOutlined, LoadingOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useAppStore } from '../../store';
import type { XhsAccount } from '../../types';

const API_BASE = 'http://localhost:3001';

// 平台配置
const platformConfig: Record<string, { name: string; icon: string; color: string; idLabel: string; contentLabel: string; likeLabel: string; loginMethod: 'qrcode' | 'coming'; apiPrefix: string }> = {
  xiaohongshu: { name: '小红书', icon: '📕', color: '#ff2442', idLabel: '小红书号', contentLabel: '笔记', likeLabel: '获赞收藏', loginMethod: 'qrcode', apiPrefix: '/api/xhs' },
  douyin: { name: '抖音', icon: '🎵', color: '#000000', idLabel: '抖音号', contentLabel: '作品', likeLabel: '获赞', loginMethod: 'coming', apiPrefix: '/api/douyin' },
  kuaishou: { name: '快手', icon: '🎬', color: '#ff5e00', idLabel: '快手号', contentLabel: '作品', likeLabel: '获赞', loginMethod: 'coming', apiPrefix: '/api/kuaishou' },
  tiktok: { name: 'TikTok', icon: '🌐', color: '#010101', idLabel: 'TikTok ID', contentLabel: 'Videos', likeLabel: 'Likes', loginMethod: 'coming', apiPrefix: '/api/tiktok' },
  youtube: { name: 'YouTube', icon: '▶️', color: '#ff0000', idLabel: 'Channel ID', contentLabel: 'Videos', likeLabel: 'Subscribers', loginMethod: 'coming', apiPrefix: '/api/youtube' },
  instagram: { name: 'Instagram', icon: '📷', color: '#e1306c', idLabel: 'Username', contentLabel: 'Posts', likeLabel: 'Followers', loginMethod: 'coming', apiPrefix: '/api/instagram' },
  shipinhao: { name: '视频号', icon: '📺', color: '#07c160', idLabel: '视频号ID', contentLabel: '视频', likeLabel: '获赞', loginMethod: 'coming', apiPrefix: '/api/shipinhao' },
};

const cookieStatusMap: Record<string, { color: string; text: string }> = {
  valid: { color: 'success', text: '🟢 正常托管' },
  expiring: { color: 'warning', text: '🟡 即将过期' },
  expired: { color: 'error', text: '🔴 已失效' },
  unconfigured: { color: 'default', text: '⚪ 未托管' },
};
const healthColor = (score: number) => score >= 80 ? '#52c41a' : score >= 60 ? '#faad14' : '#ff4d4f';
const fmtFans = (n: number) => n >= 10000 ? (n / 10000).toFixed(1) + '万' : n.toString();

export default function AccountsPage() {
  const { accounts, addAccount, upsertAccounts, removeAccount, updateAccount } = useAppStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [currentPlatform, setCurrentPlatform] = useState<string>('xiaohongshu');
  const [showAdd, setShowAdd] = useState(false);
  const [form] = Form.useForm();

  const pf = platformConfig[currentPlatform];

  // 扫码登录状态
  const [qrModal, setQrModal] = useState(false);
  const [qrImage, setQrImage] = useState('');
  const [qrSessionId, setQrSessionId] = useState('');
  const [qrLoading, setQrLoading] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [qrStep, setQrStep] = useState<'loading' | 'scan' | 'confirming' | 'success' | 'error'>('loading');
  const [qrMessage, setQrMessage] = useState('');

  const filtered = accounts.filter((a) => {
    const matchPlatform = a.platform === currentPlatform;
    const matchSearch = !search || a.nickname.includes(search) || a.xhs_id.includes(search);
    const matchStatus = statusFilter === 'all' || a.cookie_status === statusFilter;
    return matchPlatform && matchSearch && matchStatus;
  });

  const platformAccounts = accounts.filter(a => a.platform === currentPlatform);
  const stats = {
    total: platformAccounts.length,
    active: platformAccounts.filter((a) => a.cookie_status === 'valid').length,
    expired: platformAccounts.filter((a) => a.cookie_status === 'expired').length,
    todayPosts: platformAccounts.reduce((s, a) => s + a.daily_post_count, 0),
  };

  // ===== 获取二维码 =====
  const fetchQrCode = async () => {
    setQrModal(true);
    setQrStep('loading');
    setQrImage('');
    setQrSessionId('');
    setQrMessage('正在获取二维码...');

    try {
      const resp = await fetch(`${API_BASE}${pf.apiPrefix}/login/start`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ platform: currentPlatform }) });
      const data = await resp.json();
      if (data.success && data.qr_image) {
        setQrImage(data.qr_image);
        setQrSessionId(data.session_id || '');
        setQrStep('scan');
        setQrMessage(`请使用${pf.name} App 扫描下方二维码`);
      } else {

        setQrStep('error');
        setQrMessage('获取二维码失败: ' + (data.error || '未知错误'));
      }
    } catch {
      setQrStep('error');
      setQrMessage(`无法连接后端服务 (localhost:3001)，请确认后端已启动`);
    }
  };

  // ===== 刷新二维码 =====
  const refreshQr = async () => {
    if (!qrSessionId) { fetchQrCode(); return; }
    setQrStep('loading');
    setQrMessage('正在刷新二维码...');
    try {
      const resp = await fetch(`${API_BASE}${pf.apiPrefix}/login/refresh?session_id=${encodeURIComponent(qrSessionId)}`, { method: 'POST' });
      const data = await resp.json();
      if (data.success && data.qr_image) {
        setQrImage(data.qr_image);
        setQrSessionId(data.session_id || qrSessionId);
        setQrStep('scan');
        setQrMessage('二维码已刷新，请重新扫码');
      } else {
        fetchQrCode();
      }
    } catch {
      fetchQrCode();
    }
  };

  // ===== 用户点"确认登录" =====
  const confirmLogin = async () => {
    setConfirmLoading(true);
    setQrStep('confirming');
    setQrMessage('正在验证登录状态...');

    try {
      const query = qrSessionId ? `?session_id=${encodeURIComponent(qrSessionId)}` : '';
      const resp = await fetch(`${API_BASE}${pf.apiPrefix}/login/confirm${query}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ platform: currentPlatform }) });
      const data = await resp.json();

      if (data.success && data.status === 'logged_in') {
        setQrStep('success');
        setQrMessage(`✅ 登录成功！已托管「${data.account.nickname}」`);

        const acc = data.account;
        const newAcc: XhsAccount = {
          id: acc.id, platform: currentPlatform as 'xiaohongshu', nickname: acc.nickname,
          xhs_id: acc.xhs_id || '', avatar_url: acc.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${acc.nickname}`,
          cookie_status: 'valid', cookie_last_check: new Date().toLocaleString(),
          fans_count: acc.fans_count || 0, following_count: 0,
          notes_count: acc.notes_count || 0,
          likes_collected: acc.likes_collected || 0,
          group: '默认分组', remark: '扫码登录',
          health_score: 85, risk_level: 'low',
          daily_post_count: 0, daily_post_limit: 3,
          violation_count: 0, status: 'active',
          created_at: new Date().toISOString().slice(0, 10),
          updated_at: new Date().toISOString().slice(0, 10),
        };
        addAccount(newAcc);
        message.success(`🎉 登录成功！已托管${pf.name}账号「${acc.nickname}」`);

        setTimeout(() => { setQrModal(false); setQrSessionId(''); }, 2000);
      } else {
        setQrStep('scan');
        setQrMessage('❌ ' + (data.message || '未检测到登录，请先扫码再点确认'));
        message.warning(data.message || '未检测到登录状态，请先扫码');
      }
    } catch {
      setQrStep('error');
      setQrMessage('验证失败，请重试');
    }
    setConfirmLoading(false);
  };

  // ===== 取消登录 =====
  const cancelLogin = () => {
    const query = qrSessionId ? `?session_id=${encodeURIComponent(qrSessionId)}` : '';
    fetch(`${API_BASE}${pf.apiPrefix}/login/cancel${query}`, { method: 'POST' }).catch(() => {});
    setQrModal(false);
    setQrSessionId('');
    setQrImage('');
  };

  // ===== 验证 Cookie =====
  const handleVerify = async (id: string) => {
    message.loading('验证中...');
    try {
      const resp = await fetch(`${API_BASE}${pf.apiPrefix}/accounts/${id}/verify`, { method: 'POST' });
      const data = await resp.json();
      if (data.status === 'valid') {
        updateAccount(id, { cookie_status: 'valid', cookie_last_check: new Date().toLocaleString() });
        message.success('✅ Cookie 有效！');
      } else {
        updateAccount(id, { cookie_status: 'expired' });
        message.error('❌ Cookie 已过期，请重新扫码登录');
      }
    } catch { message.warning('无法连接后端'); }
  };

  // ===== 手动添加 =====
  const handleAdd = () => {
    form.validateFields().then((values) => {
      const newAcc: XhsAccount = {
        id: 'acc_xhs_' + Date.now(), platform: currentPlatform as 'xiaohongshu',
        nickname: values.nickname, xhs_id: values.xhs_id,
        avatar_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${values.nickname}`,
        cookie_status: values.cookie ? 'valid' : 'unconfigured',
        cookie_last_check: new Date().toLocaleString(),
        fans_count: 0, following_count: 0, notes_count: 0, likes_collected: 0,
        group: values.group || '默认分组', remark: values.remark || '',
        health_score: values.cookie ? 80 : 0, risk_level: 'low',
        daily_post_count: 0, daily_post_limit: 3, violation_count: 0, status: 'active',
        created_at: new Date().toISOString().slice(0, 10), updated_at: new Date().toISOString().slice(0, 10),
      };
      addAccount(newAcc);
      message.success(`账号「${values.nickname}」添加成功！`);
      setShowAdd(false); form.resetFields();
    });
  };

  return (
    <div>
      {/* 平台选择 */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 500, color: '#6b7280', marginRight: 4 }}>托管平台：</span>
          {Object.entries(platformConfig).map(([key, cfg]) => (
            <Button
              key={key}
              type={currentPlatform === key ? 'primary' : 'default'}
              size="small"
              onClick={() => setCurrentPlatform(key)}
              style={currentPlatform === key ? { background: cfg.color, borderColor: cfg.color } : {}}
            >
              {cfg.icon} {cfg.name}
            </Button>
          ))}
        </div>
      </Card>

      {/* 统计卡片 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}><Card size="small"><Statistic title={`${pf.name}总账号`} value={stats.total} prefix={<SafetyCertificateOutlined />} /></Card></Col>
        <Col span={6}><Card size="small"><Statistic title="正常托管" value={stats.active} valueStyle={{ color: '#52c41a' }} /></Card></Col>
        <Col span={6}><Card size="small"><Statistic title="登录失效" value={stats.expired} valueStyle={{ color: '#ff4d4f' }} /></Card></Col>
        <Col span={6}><Card size="small"><Statistic title="今日已发布" value={stats.todayPosts} suffix="条" /></Card></Col>
      </Row>

      {/* 工具栏 */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Space>
            <Input prefix={<SearchOutlined />} placeholder="搜索账号..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 240 }} allowClear />
            <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 140 }} options={[
              { value: 'all', label: '全部状态' }, { value: 'valid', label: '🟢 正常托管' },
              { value: 'expired', label: '🔴 已失效' },
            ]} />
          </Space>
          <Space>
            {pf.loginMethod === 'qrcode' ? (
              <Button type="primary" icon={<QrcodeOutlined />} onClick={fetchQrCode} style={{ background: pf.color, borderColor: pf.color }}>
                📱 扫码登录{pf.name}
              </Button>
            ) : (
              <Tooltip title={`${pf.name}平台接入即将上线`}>
                <Button type="primary" disabled icon={<QrcodeOutlined />} style={{ background: '#d9d9d9', borderColor: '#d9d9d9' }}>
                  {pf.icon} {pf.name} 即将支持
                </Button>
              </Tooltip>
            )}
            <Button icon={<PlusOutlined />} onClick={() => { if (pf.loginMethod !== 'qrcode') { message.info(`${pf.name}平台即将支持`); return; } setShowAdd(true); }}>手动添加</Button>
          </Space>
        </div>
      </Card>

      {/* 账号卡片 */}
      <Row gutter={16}>
        {filtered.map((acc) => {
          const cs = cookieStatusMap[acc.cookie_status];
          return (
            <Col span={8} key={acc.id} style={{ marginBottom: 16 }}>
              <Card hoverable size="small" style={{ borderLeft: `3px solid ${cs.color === 'success' ? '#52c41a' : cs.color === 'warning' ? '#faad14' : cs.color === 'error' ? '#ff4d4f' : '#d9d9d9'}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                  <Avatar size={48} src={acc.avatar_url} style={{ background: pf.color }}>{pf.icon}</Avatar>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{acc.nickname}</div>
                    <div style={{ color: '#6b7280', fontSize: 12 }}>{pf.idLabel}: {acc.xhs_id}</div>
                  </div>
                  <Tag color={cs.color === 'success' ? 'green' : cs.color === 'warning' ? 'orange' : cs.color === 'error' ? 'red' : 'default'}>{cs.text}</Tag>
                </div>
                <Row gutter={8} style={{ marginBottom: 12, textAlign: 'center' }}>
                  <Col span={6}><div style={{ fontSize: 16, fontWeight: 600 }}>{fmtFans(acc.fans_count)}</div><div style={{ fontSize: 11, color: '#6b7280' }}>粉丝</div></Col>
                  <Col span={6}><div style={{ fontSize: 16, fontWeight: 600 }}>{acc.notes_count}</div><div style={{ fontSize: 11, color: '#6b7280' }}>{pf.contentLabel}</div></Col>
                  <Col span={6}><div style={{ fontSize: 16, fontWeight: 600 }}>{fmtFans(acc.likes_collected)}</div><div style={{ fontSize: 11, color: '#6b7280' }}>{pf.likeLabel}</div></Col>
                  <Col span={6}><div style={{ fontSize: 16, fontWeight: 600 }}>{acc.daily_post_count}/{acc.daily_post_limit}</div><div style={{ fontSize: 11, color: '#6b7280' }}>今日发布</div></Col>
                </Row>
                <div style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                    <span>健康评分</span>
                    <span style={{ fontWeight: 600, color: healthColor(acc.health_score) }}>{acc.health_score > 0 ? acc.health_score + '分' : '--'}</span>
                  </div>
                  <Progress percent={acc.health_score} showInfo={false} strokeColor={healthColor(acc.health_score)} size="small" />
                </div>
                {acc.violation_count > 0 && <div style={{ marginBottom: 8 }}><Badge status="error" text={<span style={{ fontSize: 12, color: '#ff4d4f' }}>违规记录: {acc.violation_count}次</span>} /></div>}
                {acc.last_post_time && <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 4 }}>最近发布: {acc.last_post_time}</div>}
                <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 12 }}>上次验证: {acc.cookie_last_check}</div>
                <Space>
                  <Button size="small" icon={<ReloadOutlined />} onClick={() => handleVerify(acc.id)}>验证</Button>
                  <Popconfirm title="确定解除托管？" onConfirm={() => { removeAccount(acc.id); message.success('已解除托管'); }}>
                    <Button size="small" danger>解除托管</Button>
                  </Popconfirm>
                </Space>
              </Card>
            </Col>
          );
        })}
      </Row>

      {/* ===== 扫码登录弹窗 ===== */}
      <Modal
        title={`📱 扫码登录${pf.name}`}
        open={qrModal}
        onCancel={cancelLogin}
        footer={null}
        width={480}
        centered
      >
        <div style={{ textAlign: 'center', padding: '16px 0' }}>
          {/* 二维码区域 */}
          {qrStep === 'loading' && (
            <div style={{ padding: 60 }}>
              <Spin indicator={<LoadingOutlined style={{ fontSize: 36 }} spin />} />
              <div style={{ marginTop: 16, color: '#6b7280' }}>{qrMessage}</div>
            </div>
          )}

          {(qrStep === 'scan' || qrStep === 'confirming') && qrImage && (
            <>
              <div style={{ marginBottom: 12, color: '#374151', fontSize: 14 }}>{qrMessage}</div>
              <div style={{ display: 'inline-block', border: '2px solid #e5e7eb', borderRadius: 12, padding: 8, background: '#fff' }}>
                <img src={qrImage} alt="小红书登录二维码" style={{ width: 300, height: 'auto', borderRadius: 8 }} />
              </div>
              <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center', gap: 12 }}>
                <Button onClick={refreshQr} icon={<ReloadOutlined />}>二维码过期？点击刷新</Button>
              </div>
              <div style={{ marginTop: 20, padding: '0 20px' }}>
                <Button
                  type="primary"
                  size="large"
                  icon={<CheckCircleOutlined />}
                  onClick={confirmLogin}
                  loading={confirmLoading}
                  block
                  style={{ height: 48, fontSize: 16, background: '#ff2442', borderColor: '#ff2442' }}
                >
                  ✅ 我已扫码，确认登录
                </Button>
                <div style={{ marginTop: 8, fontSize: 12, color: '#9ca3af' }}>
                  扫码成功后，请点击上方按钮确认。系统将自动验证并托管账号。
                </div>
              </div>
            </>
          )}

          {qrStep === 'success' && (
            <div style={{ padding: 40 }}>
              <CheckCircleOutlined style={{ fontSize: 64, color: '#52c41a' }} />
              <div style={{ marginTop: 16, fontSize: 18, fontWeight: 600, color: '#16a34a' }}>{qrMessage}</div>
            </div>
          )}

          {qrStep === 'error' && (
            <div style={{ padding: 40 }}>
              <div style={{ fontSize: 48 }}>❌</div>
              <div style={{ marginTop: 16, color: '#dc2626' }}>{qrMessage}</div>
              <Button type="primary" style={{ marginTop: 16 }} onClick={fetchQrCode}>重新获取二维码</Button>
            </div>
          )}
        </div>
      </Modal>

      {/* 手动添加弹窗 */}
      <Modal title={`手动添加${pf.name}账号`} open={showAdd} onOk={handleAdd} onCancel={() => setShowAdd(false)} okText="添加" cancelText="取消">
        <Form form={form} layout="vertical">
          <Form.Item name="nickname" label="账号昵称" rules={[{ required: true }]}><Input placeholder={`如：雅雅美妆日记`} /></Form.Item>
          <Form.Item name="xhs_id" label={pf.idLabel} rules={[{ required: true }]}><Input placeholder={`输入${pf.idLabel}`} /></Form.Item>
          <Form.Item name="group" label="分组"><Input placeholder="如：美妆矩阵" /></Form.Item>
          <Form.Item name="remark" label="备注"><Input placeholder="可选备注" /></Form.Item>
          <Form.Item name="cookie" label="Cookie（可选）"><Input.TextArea rows={3} placeholder="粘贴小红书 Cookie" /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
