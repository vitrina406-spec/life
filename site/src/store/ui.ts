import { create } from 'zustand';
import type { NoteDto, TaskDto, TransactionDto } from '@life/types';

export type Tab = 'home' | 'plan' | 'finance' | 'analytics' | 'profile';
export type SheetState =
  | { kind: 'quick'; initial?: 'task' | 'expense' | 'income' | 'note' }
  | { kind: 'task'; task: TaskDto }
  | { kind: 'note'; note: NoteDto }
  | { kind: 'tx'; tx: TransactionDto }
  | { kind: 'account' }
  | { kind: 'export'; json: string }
  | { kind: 'delete' };

interface UI {
  tab: Tab; setTab: (t: Tab) => void;
  planView: 'tasks' | 'notes'; setPlanView: (v: 'tasks' | 'notes') => void;
  sheet: SheetState | null; openSheet: (s: SheetState) => void; closeSheet: () => void;
  toasts: { id: number; text: string; tone: 'ok' | 'error' }[]; toast: (text: string, tone?: 'ok' | 'error') => void;
}
let n = 0;
export const useUI = create<UI>((set, get) => ({
  tab: 'home', setTab: (tab) => set({ tab }),
  planView: 'tasks', setPlanView: (planView) => set({ planView }),
  sheet: null, openSheet: (sheet) => set({ sheet }), closeSheet: () => set({ sheet: null }),
  toasts: [],
  toast: (text, tone = 'ok') => {
    const id = ++n;
    set({ toasts: [...get().toasts, { id, text, tone }] });
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), 2600);
  },
}));
