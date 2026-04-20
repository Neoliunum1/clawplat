import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

type StudioSection = 'ip' | 'persona' | 'script' | 'style' | 'studio' | 'publish' | 'account' | 'antiban' | 'comment' | 'dash' | 'cluster';

function buildStudioPath(section: StudioSection) {
  return section === 'studio' ? '/studio' : `/studio#${section}`;
}

export default function StudioPage() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const activePage = (location.hash.replace('#', '') || 'studio') as StudioSection;
  const currentStudioPath = `${location.pathname}${location.hash}`;

  const syncIframePage = (page: StudioSection) => {
    const iframe = iframeRef.current;
    if (iframe && iframe.contentWindow) {
      try { iframe.contentWindow.postMessage({ type: 'navigate', page }, '*'); } catch (_) {}
      try { (iframe.contentWindow as any).go(page); } catch (_) {}
    }
  };

  // 监听 iframe 发来的路由同步消息
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (!e.data || e.data.type !== 'navigate_parent') return;
      const nextPath = typeof e.data.path === 'string'
        ? e.data.path
        : (e.data.page ? buildStudioPath(e.data.page as StudioSection) : '');
      if (nextPath && nextPath !== currentStudioPath) {
        navigate(nextPath);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [currentStudioPath, navigate]);

  useEffect(() => {
    const timer = setTimeout(() => syncIframePage(activePage), 120);
    return () => clearTimeout(timer);
  }, [activePage]);

  return (
    <div style={{ margin: -24, height: 'calc(100vh - 54px)' }}>
      <iframe
        ref={iframeRef}
        src="/studio/index.html"
        style={{ width: '100%', height: '100%', border: 'none' }}
        title="内容生产工作台"
        onLoad={() => syncIframePage(activePage)}
      />
    </div>
  );
}
