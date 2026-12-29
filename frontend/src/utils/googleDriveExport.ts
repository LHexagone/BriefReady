export interface GoogleDriveAuthState {
  signedIn: boolean;
  accessToken: string | null;
  email: string | null;
}

export interface GoogleDriveUploadResult {
  id: string;
  name: string;
  webViewLink: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const DRIVE_SCOPE =
  'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email';

let cachedServerClientId: string | null = null;

let inMemoryAuth: GoogleDriveAuthState = {
  signedIn: false,
  accessToken: null,
  email: null,
};
let inMemoryExpiresAt: number | null = null;

let gisLoadPromise: Promise<void> | null = null;

interface GoogleOAuthTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

export interface GoogleOAuthGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: GoogleOAuthTokenResponse) => void;
        error_callback?: (error: { message?: string; type?: string }) => void;
      }) => {
        requestAccessToken: (override?: { prompt?: string }) => void;
      };
      revoke?: (token: string, done?: () => void) => void;
    };
  };
}

function getEnvGoogleClientId(): string {
  return (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? '';
}

export function isGoogleDriveConfigured(): boolean {
  return getEnvGoogleClientId().length > 0 || Boolean(cachedServerClientId);
}

export async function resolveGoogleClientId(): Promise<string> {
  const fromEnv = getEnvGoogleClientId();
  if (fromEnv) return fromEnv;
  if (cachedServerClientId !== null) return cachedServerClientId;

  try {
    const resp = await fetch(`${API_BASE}/api/oauth/google-config`);
    if (resp.ok) {
      const data = (await resp.json()) as { client_id?: string };
      const id = (data.client_id ?? '').trim();
      cachedServerClientId = id;
      return id;
    }
  } catch {
    // Fall through to empty string
  }
  return '';
}

export function getGoogleDriveAuthState(): GoogleDriveAuthState {
  if (inMemoryExpiresAt !== null && Date.now() >= inMemoryExpiresAt) {
    inMemoryAuth = { signedIn: false, accessToken: null, email: null };
    inMemoryExpiresAt = null;
  }
  return { ...inMemoryAuth };
}

export function loadGisScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Sign-In is only available in the browser.'));
  }
  const win = window as unknown as { google?: GoogleOAuthGlobal };
  if (win.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_URL}"]`);
  if (existing) {
    gisLoadPromise = new Promise<void>((resolve, reject) => {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gisLoadPromise = null;
          reject(new Error('Failed to load Google Identity Services script.'));
        },
        { once: true },
      );
    });
    return gisLoadPromise;
  }

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Failed to load Google Identity Services script.'));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

export async function signInWithGoogleDrive(): Promise<{
  accessToken: string;
  email: string | null;
}> {
  const clientId = await resolveGoogleClientId();
  if (!clientId) {
    throw new Error(
      'Google Sign-In is not configured on this server yet. Set VITE_GOOGLE_CLIENT_ID (frontend) or GOOGLE_CLIENT_ID (backend) to enable Drive export.',
    );
  }

  await loadGisScript();

  const win = window as unknown as { google?: GoogleOAuthGlobal };
  const oauth2 = win.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services did not initialize properly.');
  }

  const { accessToken, expiresIn } = await new Promise<{
    accessToken: string;
    expiresIn: number;
  }>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Google Sign-In cancelled.'));
          return;
        }
        resolve({
          accessToken: resp.access_token,
          expiresIn: typeof resp.expires_in === 'number' && resp.expires_in > 0 ? resp.expires_in : 3600,
        });
      },
      error_callback: (err) => {
        reject(new Error(err?.message || 'Google Sign-In popup closed or blocked.'));
      },
    });
    client.requestAccessToken({ prompt: 'consent' });
  });

  let email: string | null = null;
  try {
    const infoResp = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (infoResp.ok) {
      const data = (await infoResp.json()) as { email?: string };
      email = data.email ?? null;
    }
  } catch {
    // Email fetch is best-effort; token still works for Drive upload
  }

  inMemoryAuth = { signedIn: true, accessToken, email };
  inMemoryExpiresAt = Date.now() + Math.max(60, expiresIn - 60) * 1000;
  return { accessToken, email };
}

export function signOutGoogleDrive(): void {
  const token = inMemoryAuth.accessToken;
  inMemoryAuth = { signedIn: false, accessToken: null, email: null };
  inMemoryExpiresAt = null;
  if (token && typeof window !== 'undefined') {
    const win = window as unknown as { google?: GoogleOAuthGlobal };
    win.google?.accounts?.oauth2?.revoke?.(token);
  }
}

export function buildDriveMultipartBody(
  metadata: Record<string, unknown>,
  content: string,
  contentMimeType: string,
  boundary = 'briefready_drive_boundary',
): string {
  return [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${contentMimeType}; charset=UTF-8`,
    '',
    content,
    `--${boundary}--`,
  ].join('\r\n');
}

export async function exportBriefToGoogleDrive(params: {
  title: string;
  htmlContent: string;
  accessToken: string;
}): Promise<GoogleDriveUploadResult> {
  const boundary = `briefready_${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}_${Math.random().toString(36).slice(2)}`}`;
  const safeName = params.title.trim() || 'BriefReady Project Brief';
  const metadata = {
    name: safeName,
    mimeType: 'application/vnd.google-apps.document',
  };
  const body = buildDriveMultipartBody(metadata, params.htmlContent, 'text/html', boundary);

  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    },
  );

  if (!response.ok) {
    if (response.status === 401) {
      inMemoryAuth = { signedIn: false, accessToken: null, email: null };
      inMemoryExpiresAt = null;
      throw new Error('Google Drive session expired. Please sign in again.');
    }
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Google Drive upload failed (${response.status}): ${errText || response.statusText}`,
    );
  }

  const data = (await response.json()) as Partial<GoogleDriveUploadResult>;
  if (!data.id) {
    throw new Error('Google Drive did not return a file ID.');
  }

  return {
    id: data.id,
    name: data.name ?? safeName,
    webViewLink: data.webViewLink ?? `https://drive.google.com/file/d/${data.id}/view`,
  };
}
