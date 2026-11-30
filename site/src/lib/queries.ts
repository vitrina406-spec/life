import { useMutation, useQuery, useQueryClient, QueryClient } from '@tanstack/react-query';
import type { AccountDto, CategoryDto, DashboardDto, FinanceAnalyticsDto, MeDto, NoteDto, SettingsUpdate, TaskDto, TaskStatsDto, TransactionDto } from '@life/types';
import { api, del, patch, post } from './api';

export const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: false } } });

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<MeDto>('/me'), staleTime: 60_000 });
export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: () => api<DashboardDto>('/dashboard') });
export const useTasks = (filter: string) => useQuery({ queryKey: ['tasks', filter], queryFn: () => api<TaskDto[]>(`/tasks?filter=${filter}`) });
export const useNotes = (q: string) => useQuery({ queryKey: ['notes', q], queryFn: () => api<NoteDto[]>(`/notes?q=${encodeURIComponent(q)}`) });
export const useAccounts = () => useQuery({ queryKey: ['accounts'], queryFn: () => api<AccountDto[]>('/finance/accounts') });
export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: () => api<CategoryDto[]>('/finance/categories') });
export const useTransactions = () => useQuery({ queryKey: ['transactions'], queryFn: () => api<TransactionDto[]>('/finance/transactions?limit=30') });
export const useFinanceAnalytics = (period: string) => useQuery({ queryKey: ['an-fin', period], queryFn: () => api<FinanceAnalyticsDto>(`/analytics/finance?period=${period}`) });
export const useTaskStats = (period: string) => useQuery({ queryKey: ['an-tasks', period], queryFn: () => api<TaskStatsDto>(`/analytics/tasks?period=${period}`) });

/** Любое изменение данных пересчитывает все связанные экраны. */
function useInvalidatingMutation<V, R = unknown>(fn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries() });
}
export const useCreateTask = () => useInvalidatingMutation((b: { title: string; priority?: number; dueAt?: string | null; notes?: string }) => post<TaskDto>('/tasks', b));
export const useUpdateTask = () => useInvalidatingMutation((v: { id: string; body: Record<string, unknown> }) => patch<TaskDto>(`/tasks/${v.id}`, v.body));
export const useDeleteTask = () => useInvalidatingMutation((id: string) => del(`/tasks/${id}`));
export const useCreateNote = () => useInvalidatingMutation((b: { title: string; body: string }) => post<NoteDto>('/notes', b));
export const useUpdateNote = () => useInvalidatingMutation((v: { id: string; body: Record<string, unknown> }) => patch<NoteDto>(`/notes/${v.id}`, v.body));
export const useDeleteNote = () => useInvalidatingMutation((id: string) => del(`/notes/${id}`));
export const useCreateAccount = () => useInvalidatingMutation((b: { name: string; type: string; currency: string; openingBalance: string }) => post<AccountDto>('/finance/accounts', b));
export const useCreateTransaction = () => useInvalidatingMutation((b: { accountId: string; kind: 'income' | 'expense'; amount: string; categoryId?: string | null; merchant?: string; note?: string }) => post<TransactionDto>('/finance/transactions', b));
export const useUpdateSettings = () => useInvalidatingMutation((b: SettingsUpdate) => patch<MeDto>('/me/settings', b));
