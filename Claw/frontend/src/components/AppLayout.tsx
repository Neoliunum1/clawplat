import { Layout, Menu, theme, Avatar, Typography, Tag } from 'antd';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import type { MenuProps } from 'antd';

const { Sider, Content, Header } = Layout;
const { Text } = Typography;

type MenuItem = Required<MenuProps>['items'][number];
type StudioSection = 'ip' | 'persona' | 'script' | 'style' | 'studio' | 'publish' | 'account' | 'antiban' | 'comment' | 'dash' | 'cluster';

const STUDIO_ROUTE_MAP: Record<string, StudioSection> = {
  '/publish': 'publish',
  '/publish/logs': 'publish',
  '/accounts': 'account',
  '/dashboard': 'dash',
  '/antiban': 'antiban',
  '/comments': 'comment',
  '/cluster': 'cluster',
};

const STUDIO_PAGE_TITLES: Record<StudioSection, string> = {
  ip: '虚拟人IP管理',
  persona: '人设库',
  script: '话术库',
  style: '风格库',
  studio: '内容生产工作台',
  publish: '多平台发布中心',
  account: '账号矩阵管理',
  antiban: '防封号/自动分发',
  comment: '评论互动管理',
  dash: '数据看板',
  cluster: 'AI节点集群管理',
};

// MVP 标记
const mvpTag = <Tag color="blue" style={{ fontSize: 10, marginLeft: 4, padding: '0 4px', lineHeight: '16px' }}>MVP</Tag>;

const menuItems: MenuItem[] = [
  { type: 'group', label: '📂 资源库', children: [
    { key: '/studio#ip', label: <span>🎭 虚拟人IP管理{mvpTag}</span> },
    { key: '/studio#persona', label: '📝 人设库' },
    { key: '/studio#script', label: '💬 话术库' },
    { key: '/studio#style', label: '🎨 风格库' },
  ]},
  { type: 'group', label: '🎬 AIGC 生产工坊', children: [
    { key: '/studio', label: <span>🎬 内容生产工作台{mvpTag}</span> },
  ]},
  { type: 'group', label: '📡 账号运营中心', children: [
    { key: '/studio#publish', label: <span>📤 多平台发布中心{mvpTag}</span> },
    { key: '/studio#account', label: <span>👥 账号矩阵管理{mvpTag}</span> },
    { key: '/studio#antiban', label: '🛡️ 防封号/自动分发' },
  ]},
  { type: 'group', label: '📊 运营', children: [
    { key: '/studio#comment', label: '💬 评论互动管理' },
    { key: '/studio#dash', label: '📊 数据看板' },
    { key: '/studio#cluster', label: '🖥️ AI节点集群管理' },
  ]},
];

function buildStudioMenuKey(section: StudioSection) {
  return section === 'studio' ? '/studio' : `/studio#${section}`;
}

function getStudioSection(location: ReturnType<typeof useLocation>): StudioSection {
  if (location.pathname === '/studio') {
    const hash = location.hash.replace('#', '') as StudioSection | '';
    return hash && hash in STUDIO_PAGE_TITLES ? hash : 'studio';
  }
  return STUDIO_ROUTE_MAP[location.pathname] || 'studio';
}

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { token: { colorBgContainer } } = theme.useToken();

  const isStudio = location.pathname === '/studio';
  const activeStudioSection = getStudioSection(location);
  const selectedMenuKey = buildStudioMenuKey(activeStudioSection);
  const currentTitle = STUDIO_PAGE_TITLES[activeStudioSection];

  const notifyStudioFrame = (section: StudioSection) => {
    const iframe = document.querySelector('iframe') as HTMLIFrameElement | null;
    if (iframe && iframe.contentWindow) {
      try { iframe.contentWindow.postMessage({ type: 'navigate', page: section }, '*'); } catch (_) {}
      try { (iframe.contentWindow as any).go(section); } catch (_) {}
    }
  };

  const handleMenuClick = (key: string) => {
    if (key.startsWith('/studio')) {
      navigate(key);
      const section = key === '/studio' ? 'studio' : key.replace('/studio#', '');
      if (location.pathname === '/studio' && section in STUDIO_PAGE_TITLES) {
        setTimeout(() => notifyStudioFrame(section as StudioSection), 0);
      }
      return;
    }
    navigate(key);
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider width={220} style={{ background: 'linear-gradient(180deg, #0f172a 0%, #1a1a2e 50%, #16213e 100%)' }}>
        <div style={{ padding: '20px 16px 16px', borderBottom: '1px solid rgba(255,255,255,.08)', background: 'linear-gradient(135deg, rgba(225,29,72,.15), rgba(225,29,72,.05))' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 26, filter: 'drop-shadow(0 0 6px rgba(225,29,72,.5))' }}>🦞</span>
            <Text strong style={{ color: '#fff', fontSize: 18 }}>龙虾AI</Text>
          </div>
          <Text style={{ color: '#64748b', fontSize: 11 }}>AIGC 营销系统 v2.0</Text>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[selectedMenuKey]}
          items={menuItems}
          onClick={({ key }) => handleMenuClick(String(key))}
          style={{ background: 'transparent', borderRight: 0, color: '#94a3b8', marginTop: 4 }}
          theme="dark"
        />
        <div style={{ position: 'absolute', bottom: 0, width: '100%', padding: '14px 16px', borderTop: '1px solid rgba(255,255,255,.08)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar size={32} style={{ background: '#2563eb' }}>L</Avatar>
          <div>
            <div style={{ color: '#e2e8f0', fontSize: 13, fontWeight: 500 }}>Leo 管理员</div>
            <div style={{ fontSize: 10, color: '#64748b' }}>超级管理员</div>
          </div>
        </div>
      </Sider>
      <Layout>
        {!isStudio && (
          <Header style={{ background: colorBgContainer, padding: '0 24px', height: 54, lineHeight: '54px', borderBottom: '1px solid #e5e7eb', display: 'flex', alignItems: 'center' }}>
            <Text style={{ fontSize: 12, color: '#6b7280' }}>首页 / <Text style={{ color: '#2563eb', fontWeight: 500 }}>{currentTitle}</Text></Text>
            <Text strong style={{ fontSize: 17, marginLeft: 12 }}>{currentTitle}</Text>
          </Header>
        )}
        <Content style={{ padding: isStudio ? 0 : 24, background: isStudio ? '#fff' : '#f5f7fa', overflow: 'auto' }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
