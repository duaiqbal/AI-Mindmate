import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api } from "./client";
import { loadCrisisResources, saveCrisisResources } from "./crisisCache";
import type {
  ChatReply,
  ChatRequest,
  ConsentRecord,
  CrisisResources,
  ExportBundle,
  HistoryTurnOut,
  InsightCorrection,
  InsightDetail,
  InsightList,
  MemoryItem,
  MemoryList,
  MoodEntry,
  MoodEntryList,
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

export function useMoodEntriesToday() {
  return useQuery({
    queryKey: ["mood", "entries", "today"],
    queryFn: () => api.get<MoodEntryList>("/v1/mood/entries"),
  });
}

export const INSIGHTS_KEY = ["insights"] as const;

export function useInsights(enabled = true) {
  return useQuery({
    enabled,
    queryKey: INSIGHTS_KEY,
    queryFn: () => api.get<InsightList>("/v1/insights"),
    retry: 1,
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  });
}

interface RejectContext {
  previous: InsightList | undefined;
  index: number;
  removed: InsightDetail | undefined;
}

export function useRejectInsight() {
  const qc = useQueryClient();
  return useMutation<InsightCorrection, Error, string, RejectContext>({
    mutationFn: (key) =>
      api.post<InsightCorrection>(
        `/v1/insights/${encodeURIComponent(key)}/correction`,
        {},
      ),
    onMutate: async (key) => {
      await qc.cancelQueries({ queryKey: INSIGHTS_KEY });
      const previous = qc.getQueryData<InsightList>(INSIGHTS_KEY);
      const index = previous?.insights.findIndex((i) => i.key === key) ?? -1;
      const removed = index >= 0 ? previous?.insights[index] : undefined;
      if (previous) {
        qc.setQueryData<InsightList>(INSIGHTS_KEY, {
          ...previous,
          insights: previous.insights.filter((i) => i.key !== key),
        });
      }
      return { previous, index, removed };
    },
    onError: (_err, _key, ctx) => {
      if (!ctx) return;
      const current = qc.getQueryData<InsightList>(INSIGHTS_KEY);
      if (!current || !ctx.removed) {
        if (ctx.previous) qc.setQueryData(INSIGHTS_KEY, ctx.previous);
        return;
      }
      if (current.insights.some((i) => i.key === ctx.removed!.key)) return;
      const next = [...current.insights];
      next.splice(Math.min(ctx.index, next.length), 0, ctx.removed);
      qc.setQueryData<InsightList>(INSIGHTS_KEY, { ...current, insights: next });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: INSIGHTS_KEY }),
  });
}

export function useLogMood() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entry: { mood: number; note?: string }) =>
      api.post<MoodEntry>("/v1/mood", entry),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mood"] }),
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
      dismissedInsights?: string[];
    }) =>
      api.post<ChatReply>("/v1/chat", {
        message: req.message,
        history: req.history,
        dismissed_insights: req.dismissedInsights ?? [],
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
  const cached = loadCrisisResources();
  return useQuery({
    queryKey: ["crisis-resources"],
    queryFn: async () => {
      const data = await api.get<CrisisResources>("/v1/crisis-resources");
      saveCrisisResources(data.resources);
      return data;
    },
    // Cached help shows at once and survives being offline; updatedAt 0 keeps it stale so it refreshes.
    initialData: cached ? { resources: cached.resources } : undefined,
    initialDataUpdatedAt: 0,
    staleTime: 3_600_000,
    retry: 1,
    retryDelay: 1500,
    refetchOnWindowFocus: false,
  });
}
