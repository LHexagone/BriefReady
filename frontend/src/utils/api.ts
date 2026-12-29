import type { AnalyzeResponse, ResolutionDiff, ResolveRequest } from '../types/brief';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const DEFAULT_TIMEOUT_MS = 60_000;

export class ApiError extends Error {
  status: number;
  retryable: boolean;
  retryAfterSeconds?: number;
  isTimeout?: boolean;

  constructor(
    message: string,
    status: number,
    retryable = false,
    options?: { retryAfterSeconds?: number; isTimeout?: boolean },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryable = retryable;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.isTimeout = options?.isTimeout;
  }
}

function createTimeoutController(externalSignal?: AbortSignal, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  let timedOut = false;

  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      globalThis.clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
  };
}

export function isAbortError(err: unknown): boolean {
  return (err instanceof DOMException || err instanceof Error) && err.name === 'AbortError';
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let detail = `Request failed with status ${response.status}.`;
  try {
    const body = (await response.json()) as {
      detail?: string | Array<{ msg?: string } | string>;
    };
    if (typeof body.detail === 'string' && body.detail.trim()) {
      detail = body.detail;
    } else if (Array.isArray(body.detail) && body.detail.length > 0) {
      detail = body.detail
        .map((item) => (typeof item === 'string' ? item : item?.msg || JSON.stringify(item)))
        .join('; ');
    }
  } catch {
    // ignore json parse failure
  }
  const retryAfterRaw = response.headers.get('Retry-After');
  const retryAfterSeconds = retryAfterRaw ? parseInt(retryAfterRaw, 10) : undefined;
  const retryable = response.status === 429 || response.status >= 500;
  return new ApiError(detail, response.status, retryable, {
    retryAfterSeconds:
      retryAfterSeconds && Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
  });
}

export interface ServerHealthInfo {
  status: string;
  mock_mode?: boolean;
  model?: string;
  fallback_model_configured?: boolean;
  rate_limit_per_minute?: number;
  max_input_chars?: number;
  max_upload_chars?: number;
}

export async function pingHealth(): Promise<ServerHealthInfo | null> {
  try {
    const res = await fetch(`${API_BASE}/api/health`, { method: 'GET' });
    if (!res.ok) return null;
    return (await res.json()) as ServerHealthInfo;
  } catch {
    // Best-effort cold-start wake-up ping
    return null;
  }
}

export async function analyzeMessage(
  text: string,
  externalSignal?: AbortSignal,
  forceFallback = false,
): Promise<AnalyzeResponse> {
  const { signal, didTimeout, cleanup } = createTimeoutController(externalSignal);
  try {
    const body = forceFallback ? { text, force_fallback: true } : { text };
    const response = await fetch(`${API_BASE}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
    if (!response.ok) {
      throw await parseErrorResponse(response);
    }
    return (await response.json()) as AnalyzeResponse;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (didTimeout()) {
      throw new ApiError(
        'The server took longer than 60 seconds to respond (it may still be waking up). Please retry.',
        0,
        true,
        { isTimeout: true },
      );
    }
    if (isAbortError(err)) {
      throw err;
    }
    throw new ApiError(
      'Unable to reach the BriefReady backend. Make sure the FastAPI server is running and try again.',
      0,
      true,
    );
  } finally {
    cleanup();
  }
}

export async function analyzeUpload(
  files: File[],
  text: string,
  maskPii: boolean,
  externalSignal?: AbortSignal,
): Promise<AnalyzeResponse> {
  const { signal, didTimeout, cleanup } = createTimeoutController(externalSignal);
  try {
    const formData = new FormData();
    formData.append('text', text);
    formData.append('mask_pii', String(maskPii));
    for (const f of files) {
      formData.append('files', f);
    }

    const response = await fetch(`${API_BASE}/api/analyze/upload`, {
      method: 'POST',
      body: formData,
      signal,
    });
    if (!response.ok) {
      throw await parseErrorResponse(response);
    }
    return (await response.json()) as AnalyzeResponse;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (didTimeout()) {
      throw new ApiError(
        'The server took longer than 60 seconds to process your files. Please retry.',
        0,
        true,
        { isTimeout: true },
      );
    }
    if (isAbortError(err)) {
      throw err;
    }
    throw new ApiError(
      'Unable to reach the BriefReady backend while uploading files. Please try again.',
      0,
      true,
    );
  } finally {
    cleanup();
  }
}

export async function resolveBrief(
  payload: ResolveRequest,
  externalSignal?: AbortSignal,
): Promise<ResolutionDiff> {
  const { signal, didTimeout, cleanup } = createTimeoutController(externalSignal);
  try {
    const response = await fetch(`${API_BASE}/api/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });
    if (!response.ok) {
      throw await parseErrorResponse(response);
    }
    return (await response.json()) as ResolutionDiff;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (didTimeout()) {
      throw new ApiError(
        'Verifying the client reply timed out after 60 seconds. Please retry.',
        0,
        true,
        { isTimeout: true },
      );
    }
    if (isAbortError(err)) {
      throw err;
    }
    throw new ApiError(
      'Unable to reach the BriefReady backend to verify the client reply. Please try again.',
      0,
      true,
    );
  } finally {
    cleanup();
  }
}
