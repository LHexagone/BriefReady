import {
  loadGisScript,
  resolveGoogleClientId,
  type GoogleOAuthGlobal,
} from './googleDriveExport';
import { addOneCalendarDayIso, type TimelineMilestone } from './timelineCalculator';

export interface GoogleCalendarAuthState {
  signedIn: boolean;
  accessToken: string | null;
  email: string | null;
}

export interface GoogleCalendarExportResult {
  createdCount: number;
  failedCount: number;
  calendarUrl: string;
}

const CALENDAR_SCOPE =
  'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/userinfo.email';

let inMemoryAuth: GoogleCalendarAuthState = {
  signedIn: false,
  accessToken: null,
  email: null,
};
let inMemoryExpiresAt: number | null = null;

export function getGoogleCalendarAuthState(): GoogleCalendarAuthState {
  if (inMemoryExpiresAt !== null && Date.now() >= inMemoryExpiresAt) {
    inMemoryAuth = { signedIn: false, accessToken: null, email: null };
    inMemoryExpiresAt = null;
  }
  return { ...inMemoryAuth };
}

export async function signInWithGoogleCalendar(): Promise<{
  accessToken: string;
  email: string | null;
}> {
  const clientId = await resolveGoogleClientId();
  if (!clientId) {
    throw new Error(
      'Google Sign-In is not configured on this server yet. Set VITE_GOOGLE_CLIENT_ID (frontend) or GOOGLE_CLIENT_ID (backend) to enable Google Calendar export.',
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
      scope: CALENDAR_SCOPE,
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
    // Email lookup is best-effort
  }

  inMemoryAuth = { signedIn: true, accessToken, email };
  inMemoryExpiresAt = Date.now() + Math.max(60, expiresIn - 60) * 1000;
  return { accessToken, email };
}

export function signOutGoogleCalendar(): void {
  const token = inMemoryAuth.accessToken;
  inMemoryAuth = { signedIn: false, accessToken: null, email: null };
  inMemoryExpiresAt = null;
  if (token && typeof window !== 'undefined') {
    const win = window as unknown as { google?: GoogleOAuthGlobal };
    win.google?.accounts?.oauth2?.revoke?.(token);
  }
}

export async function exportTimelineToGoogleCalendar(params: {
  projectTitle: string;
  milestones: TimelineMilestone[];
  accessToken: string;
  calendarId?: string;
}): Promise<GoogleCalendarExportResult> {
  const active = params.milestones.filter((m) => m.included);
  if (active.length === 0) {
    throw new Error('Select at least one milestone to export.');
  }

  const calendarId = encodeURIComponent(params.calendarId ?? 'primary');
  const safeTitle = params.projectTitle.trim() || 'BriefReady Project';
  const endpoint = `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`;

  let createdCount = 0;
  let failedCount = 0;

  for (const m of active) {
    const body = {
      summary: `${safeTitle} — ${m.title}`,
      description: `[${m.phase}] ${m.notes || ''}\nDuration: ${m.durationDays} day(s)\nExported from BriefReady`.trim(),
      start: { date: m.startDate },
      end: { date: addOneCalendarDayIso(m.endDate) },
    };

    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (resp.status === 401) {
        inMemoryAuth = { signedIn: false, accessToken: null, email: null };
        inMemoryExpiresAt = null;
        throw new Error('Google Calendar session expired. Please sign in again.');
      }

      if (resp.ok) {
        createdCount += 1;
      } else {
        failedCount += 1;
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('session expired')) {
        throw err;
      }
      failedCount += 1;
    }
  }

  if (createdCount === 0) {
    throw new Error('Failed to create events in Google Calendar. Please reconnect and try again.');
  }

  return {
    createdCount,
    failedCount,
    calendarUrl: 'https://calendar.google.com/calendar/r',
  };
}
