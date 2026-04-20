import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { XhsAccount, ContentItem, PublishLog } from '../types';
import { mockAccounts, mockContents, mockPublishLogs } from '../mock/data';

interface AppState {
  accounts: XhsAccount[];
  contents: ContentItem[];
  publishLogs: PublishLog[];
  addAccount: (acc: XhsAccount) => void;
  upsertAccounts: (accounts: XhsAccount[]) => void;
  removeAccount: (id: string) => void;
  updateAccount: (id: string, data: Partial<XhsAccount>) => void;
  addPublishLog: (log: PublishLog) => void;
  updatePublishLog: (id: string, data: Partial<PublishLog>) => void;
  updateContentStatus: (id: string, status: ContentItem['status']) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      accounts: mockAccounts,
      contents: mockContents,
      publishLogs: mockPublishLogs,
      addAccount: (acc) => set((s) => ({
        accounts: s.accounts.some((a) => a.id === acc.id)
          ? s.accounts.map((a) => a.id === acc.id ? { ...a, ...acc } : a)
          : [acc, ...s.accounts],
      })),
      upsertAccounts: (accounts) => set((s) => {
        const map = new Map(s.accounts.map((acc) => [acc.id, acc]));
        accounts.forEach((acc) => map.set(acc.id, { ...map.get(acc.id), ...acc }));
        return { accounts: Array.from(map.values()) };
      }),
      removeAccount: (id) => set((s) => ({ accounts: s.accounts.filter((a) => a.id !== id) })),
      updateAccount: (id, data) => set((s) => ({ accounts: s.accounts.map((a) => a.id === id ? { ...a, ...data } : a) })),
      addPublishLog: (log) => set((s) => ({ publishLogs: [log, ...s.publishLogs] })),
      updatePublishLog: (id, data) => set((s) => ({ publishLogs: s.publishLogs.map((l) => l.id === id ? { ...l, ...data } : l) })),
      updateContentStatus: (id, status) => set((s) => ({ contents: s.contents.map((c) => c.id === id ? { ...c, status } : c) })),
    }),
    {
      name: 'openclaw-app-store-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        accounts: state.accounts,
        contents: state.contents,
        publishLogs: state.publishLogs,
      }),
    },
  ),
);
