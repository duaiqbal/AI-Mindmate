// Thin fetch wrapper. Base URL comes from VITE_API_BASE_URL; MSW intercepts in
// dev/test. The AuthProvider registers a token getter and the 401/403 handlers;
// this module never stores or logs a token.
const BASE = import.meta.env.VITE_API_BASE_URL ?? "";

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string | null;
  readonly retryAfter?: number;

  constructor(path: string, status: number, detail: string | null, retryAfter?: number) {
    super(`API ${path} failed: ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.retryAfter = retryAfter;
  }
}

type TokenGetter = () => string | null;
type Handler = () => void;

let tokenGetter: TokenGetter | null = null;
let unauthorizedHandler: Handler | null = null;
let consentRequiredHandler: Handler | null = null;

export function setTokenGetter(getter: TokenGetter | null): void {
  tokenGetter = getter;
}
export function setUnauthorizedHandler(handler: Handler | null): void {
  unauthorizedHandler = handler;
}
export function setConsentRequiredHandler(handler: Handler | null): void {
  consentRequiredHandler = handler;
}

async function readDetail(res: Response): Promise<string | null> {
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object" && "detail" in body) {
      const detail = (body as { detail: unknown }).detail;
      return typeof detail === "string" ? detail : null;
    }
  } catch {
    // Empty or non-JSON error body.
  }
  return null;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };
  const token = tokenGetter?.();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    const detail = await readDetail(res);
    const retryRaw = Number(res.headers.get("Retry-After"));
    const retryAfter = Number.isFinite(retryRaw) && retryRaw > 0 ? retryRaw : undefined;
    if (res.status === 401) unauthorizedHandler?.();
    if (res.status === 403 && detail === "consent_required") consentRequiredHandler?.();
    throw new ApiError(path, res.status, detail, retryAfter);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body ?? {}) }),
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
