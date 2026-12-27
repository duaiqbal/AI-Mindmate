import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api } from "./client";
import type {
  ChatReply,
  ChatRequest,
  ConsentRecord,
  CrisisResources,
  ExportBundle,
  HistoryTurnOut,
  MemoryItem,
  MemoryList,
  MoodEntry,
  MoodTrends,
  OpenerReply,
  OpenerRequest,
  UiLanguage,
} from "./types";

export const TREND_WINDOW_DAYS = 7;

export function useMoodTrends(windowDays = TREND_WINDOW_DAYS) {
  return useQuery({
    queryKey: ["mood", "trends", windowDays],
    queryFn: () => api.get<MoodTrends>(`/v1/mood/trends?window_days=${windowDays}`),
  });
}

export function useLogMood() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entry: { mood: number; note?: string }) =>
      api.post<MoodEntry>("/v1/mood", entry),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mood", "trends"] }),
  });
}

export function useMemory() {
  return useQuery({
    queryKey: ["memory"],
    queryFn: () => api.get<MemoryList>("/v1/memory"),
  });
}

export function useAddMemory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (content: string) => api.post<MemoryItem>("/v1/memory", { content }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["memory"] }),
  });
}

export function useUpdateMemory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; content: string }) =>
      api.patch<MemoryItem>(`/v1/memory/${encodeURIComponent(v.id)}`, { content: v.content }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["memory"] }),
  });
}

export function useDeleteMemory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.del(`/v1/memory/${encodeURIComponent(id)}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["memory"] }),
  });
}

export function useExportData() {
  return useMutation({ mutationFn: () => api.get<ExportBundle>("/v1/export") });
}

export function useDeleteAccount() {
  return useMutation({ mutationFn: () => api.del("/v1/account") });
}

export function useSendChat() {
  return useMutation({
    mutationFn: (req: {
      message: string;
      history: HistoryTurnOut[];
      conversation_id?: string | null;
    }) =>
      api.post<ChatReply>("/v1/chat", {
        message: req.message,
        history: req.history,
        dismissed_insights: [],
        ...(req.conversation_id ? { conversation_id: req.conversation_id } : {}),
      } satisfies ChatRequest),
  });
}
export function useOpener(language: UiLanguage, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["chat", "opener", language],
    queryFn: () =>
      api.post<OpenerReply>("/v1/chat/opener", {
        language,
      } satisfies OpenerRequest),
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export const CONSENT_KEY = ["consent"] as const;

export function useConsents(enabled: boolean) {
  return useQuery({
    enabled,
    queryKey: CONSENT_KEY,
    queryFn: () => api.get<ConsentRecord[]>("/v1/consent"),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

export function useGrantConsent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.post<ConsentRecord>("/v1/consent", { consent_type: "data_processing" }),
    onSuccess: (record) =>
      qc.setQueryData<ConsentRecord[]>(CONSENT_KEY, (old) => [...(old ?? []), record]),
  });
}

export function useCrisisResources() {
  return useQuery({
    queryKey: ["crisis-resources"],
    queryFn: () => api.get<CrisisResources>("/v1/crisis-resources"),
  });
}