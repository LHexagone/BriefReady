import type { EditableDeliverable } from '../../types/brief';
import { formatClientReadyHtml } from './htmlPdf';
import { csvCell, downloadTextFile, getExportFileBaseName, type ExportBundleInput } from './shared';

export function formatDeliverablesCsv(deliverables: EditableDeliverable[]): string {
  const rows = [
    ['Item', 'Status', 'Authorship', 'Source Label', 'Source Quote', 'BR-ID', 'Phase']
      .map(csvCell)
      .join(','),
  ];
  for (const d of deliverables) {
    const authorship = d.is_builder_added ? 'Builder-Added' : d.status;
    rows.push(
      [
        d.item,
        d.status,
        authorship,
        d.source_label ?? '',
        d.quote ?? '',
        d.br_id ?? '',
        d.phase ?? 'MVP',
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}

export function formatMilestonesIcs(
  title: string,
  timelineValue: string,
  deliverables: EditableDeliverable[],
): string {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const baseDate = new Date();
  const formatDay = (d: Date) =>
    `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BriefReady//Scope Milestones//EN',
    'CALSCALE:GREGORIAN',
  ];

  const safeIcsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/[\r\n,;]+/g, ' ').trim();
  const safeTitle = safeIcsText(title);
  const items = deliverables.length > 0 ? deliverables : [{ id: 'kickoff', item: `Kickoff: ${safeTitle}` }];
  items.slice(0, 12).forEach((d, idx) => {
    const start = new Date(baseDate.getTime() + (idx + 1) * 7 * 86400000);
    const end = new Date(start.getTime() + 86400000);
    const desc =
      timelineValue && timelineValue !== 'To be confirmed'
        ? safeIcsText(timelineValue)
        : 'Milestone from BriefReady';
    const safeUid = (d.id || String(idx)).replace(/[^A-Za-z0-9._-]/g, '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${safeUid}-${nowStamp}@briefready.local`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${formatDay(start)}`,
      `DTEND;VALUE=DATE:${formatDay(end)}`,
      `SUMMARY:${safeTitle} — ${safeIcsText(d.item)}`,
      `DESCRIPTION:${desc}`,
      'END:VEVENT',
    );
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function exportBriefWordDoc(input: ExportBundleInput): void {
  const filename = `${getExportFileBaseName(input.fields)}.doc`;
  const html = formatClientReadyHtml(input, { includeToolbar: false }).replace(
    '<html lang="en">',
    '<html xmlns:w="urn:schemas-microsoft-com:office:word" lang="en">',
  );
  downloadTextFile(html, filename, 'application/msword;charset=utf-8');
}

export function serializeWorkspaceJson(workspace: unknown): string {
  return JSON.stringify(
    { format: 'briefready-session-v1', exportedAt: new Date().toISOString(), workspace },
    null,
    2,
  );
}

export function parseWorkspaceJson<T = unknown>(raw: string): T | null {
  try {
    const parsed = JSON.parse(raw) as { workspace?: T; result?: unknown; briefFields?: unknown };
    const candidate = (parsed && parsed.workspace ? parsed.workspace : parsed) as Record<string, unknown>;
    if (candidate && typeof candidate === 'object' && 'result' in candidate && 'briefFields' in candidate) {
      return candidate as unknown as T;
    }
    return null;
  } catch {
    return null;
  }
}
