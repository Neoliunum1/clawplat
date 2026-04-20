import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import AppLayout from './components/AppLayout';
import StudioPage from './pages/Studio';
import { useAppStore } from './store';
import type { XhsAccount } from './types';

function StoreBootstrap() {
  useEffect(() => {
    let cancelled = false;
    const bootstrapAccounts = async () => {
      try {
        const resp = await fetch('http://localhost:3001/api/xhs/accounts');
        const data = await resp.json();
        if (cancelled || !data.success || !Array.isArray(data.accounts)) return;
        useAppStore.setState((state) => {
          const map = new Map<string, XhsAccount>(state.accounts.map((acc) => [acc.id, acc]));
          (data.accounts as XhsAccount[]).forEach((acc) => map.set(acc.id, { ...map.get(acc.id), ...acc }));
          return { accounts: Array.from(map.values()) };
        });
      } catch {
        // 忽略恢复失败，保留本地状态
      }
    };
    bootstrapAccounts();
    return () => { cancelled = true; };
  }, []);
  return null;
}

function LegacyStudioRedirect({ section, preserveSearch = false }: { section: string; preserveSearch?: boolean }) {
  const location = useLocation();
  return (
    <Navigate
      to={{
        pathname: '/studio',
        hash: section === 'studio' ? '' : `#${section}`,
        search: preserveSearch ? location.search : '',
      }}
      replace
    />
  );
}

export default function App() {
  return (
    <ConfigProvider locale={zhCN} theme={{ token: { colorPrimary: '#2563eb', borderRadius: 8, fontFamily: "'Inter', -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif" } }}>
      <StoreBootstrap />

      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/studio" element={<StudioPage />} />

            {/* 兼容旧入口：统一收口到 studio 主界面 */}
            <Route path="/publish" element={<LegacyStudioRedirect section="publish" />} />
            <Route path="/publish/logs" element={<LegacyStudioRedirect section="publish" preserveSearch />} />
            <Route path="/accounts" element={<LegacyStudioRedirect section="account" />} />
            <Route path="/dashboard" element={<LegacyStudioRedirect section="dash" />} />
            <Route path="/antiban" element={<LegacyStudioRedirect section="antiban" />} />
            <Route path="/comments" element={<LegacyStudioRedirect section="comment" />} />
            <Route path="/cluster" element={<LegacyStudioRedirect section="cluster" />} />

            <Route path="*" element={<Navigate to="/studio" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}
