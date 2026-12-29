import type { EditableDeliverable } from '../types/brief';

export type MilestonePhase = 'Kickoff' | 'MVP' | 'Phase 2' | 'Buffer / QA' | 'Launch';

export interface TimelineMilestone {
  id: string;
  title: string;
  phase: MilestonePhase;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (inclusive)
  durationDays: number; // working days (or calendar days if workdaysOnly=false)
  included: boolean;
  deliverableId?: string;
  notes?: string;
}

export interface TimelineCalculationInput {
  projectTitle: string;
  timelineText: string;
  deliverables: EditableDeliverable[];
  startDate: string; // YYYY-MM-DD
  workdaysOnly: boolean;
  bufferPercent: number; // 0..100
  hoursPerDay: number;
  defaultDaysPerDeliverable: number;
  customDurations?: Record<string, number>;
  customTitles?: Record<string, string>;
  excludedIds?: Set<string>;
}

export interface TimelineCalculationResult {
  milestones: TimelineMilestone[];
  startDate: string;
  estimatedEndDate: string;
  totalWorkingDays: number;
  totalCalendarDays: number;
  bufferDays: number;
  totalHours: number;
  parsedTargetDays: number | null;
  exceedsTarget: boolean;
}

/** Formats a local Date as YYYY-MM-DD without timezone drift. */
export function formatDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parses YYYY-MM-DD into a local Date at noon to avoid DST edge cases. */
export function parseDateIso(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0);
}

export function getTodayIso(): string {
  return formatDateIso(new Date());
}

export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

export function ensureWorkingDay(date: Date, workdaysOnly: boolean): Date {
  const d = new Date(date.getTime());
  if (!workdaysOnly) return d;
  while (isWeekend(d)) {
    d.setDate(d.getDate() + 1);
  }
  return d;
}

/** Adds N days (1-based span: duration=1 starts and ends on the same day). */
export function addSpanDays(start: Date, durationDays: number, workdaysOnly: boolean): Date {
  const span = Math.max(1, Math.round(durationDays));
  const d = ensureWorkingDay(start, workdaysOnly);
  let remaining = span - 1;
  while (remaining > 0) {
    d.setDate(d.getDate() + 1);
    if (!workdaysOnly || !isWeekend(d)) {
      remaining -= 1;
    }
  }
  return d;
}

/** Returns the next start date strictly after `end`. */
export function nextStartDate(end: Date, workdaysOnly: boolean): Date {
  const d = new Date(end.getTime());
  d.setDate(d.getDate() + 1);
  return ensureWorkingDay(d, workdaysOnly);
}

/** Adds 1 calendar day to a YYYY-MM-DD string (for RFC 5545 / Google Calendar exclusive end date). */
export function addOneCalendarDayIso(iso: string): string {
  const d = parseDateIso(iso);
  d.setDate(d.getDate() + 1);
  return formatDateIso(d);
}

export function diffCalendarDays(startIso: string, endIso: string): number {
  const a = parseDateIso(startIso);
  const b = parseDateIso(endIso);
  return Math.max(1, Math.round((b.getTime() - a.getTime()) / 86400000) + 1);
}

/**
 * Extracts a rough target duration in calendar days from free-text timeline fields
 * like "4 weeks", "2 months", "10 business days", or "30 days".
 */
export function parseTimelineHintDays(timelineText: string): number | null {
  if (!timelineText || timelineText === 'To be confirmed') return null;
  const text = timelineText.toLowerCase();

  const weekMatch = /(\d+(?:\.\d+)?)\s*(?:-\s*\d+\s*)?weeks?\b/.exec(text);
  if (weekMatch) return Math.round(parseFloat(weekMatch[1]) * 7);

  const monthMatch = /(\d+(?:\.\d+)?)\s*(?:-\s*\d+\s*)?months?\b/.exec(text);
  if (monthMatch) return Math.round(parseFloat(monthMatch[1]) * 30);

  const bizDayMatch = /(\d+)\s*(?:business|working)\s*days?\b/.exec(text);
  if (bizDayMatch) return Math.round(parseInt(bizDayMatch[1], 10) * 1.4);

  const dayMatch = /(\d+)\s*days?\b/.exec(text);
  if (dayMatch) return parseInt(dayMatch[1], 10);

  return null;
}

export function calculateTimeline(input: TimelineCalculationInput): TimelineCalculationResult {
  const {
    projectTitle,
    timelineText,
    deliverables,
    startDate,
    workdaysOnly,
    bufferPercent,
    hoursPerDay,
    defaultDaysPerDeliverable,
    customDurations = {},
    customTitles = {},
    excludedIds = new Set<string>(),
  } = input;

  const safeTitle = projectTitle.trim() || 'Project';
  const safeDefaultDays = Math.max(
    1,
    Math.round(Number.isFinite(defaultDaysPerDeliverable) ? defaultDaysPerDeliverable : 3),
  );
  const safeBufferPct = Math.max(
    0,
    Math.min(100, Number.isFinite(bufferPercent) ? bufferPercent : 15),
  );
  const safeHoursPerDay = Math.max(1, Number.isFinite(hoursPerDay) ? hoursPerDay : 6);
  const safeDuration = (raw: number | undefined, fallback: number) =>
    Math.max(1, Math.round(raw !== undefined && Number.isFinite(raw) ? raw : fallback));

  const rawItems: Array<{
    id: string;
    title: string;
    phase: MilestonePhase;
    durationDays: number;
    deliverableId?: string;
    notes?: string;
  }> = [
    {
      id: 'kickoff',
      title: `Kickoff & Scope Alignment`,
      phase: 'Kickoff',
      durationDays: safeDuration(customDurations.kickoff, 1),
      notes: `Initial kickoff for ${safeTitle}`,
    },
  ];

  const sourceDeliverables = deliverables.length > 0 ? deliverables : [];
  if (sourceDeliverables.length > 0) {
    for (const d of sourceDeliverables) {
      rawItems.push({
        id: d.id,
        title: customTitles[d.id] ?? d.item,
        phase: d.phase === 'Phase 2' ? 'Phase 2' : 'MVP',
        durationDays: safeDuration(customDurations[d.id], safeDefaultDays),
        deliverableId: d.id,
        notes: d.quote ? `Source: "${d.quote}"` : `Status: ${d.status}`,
      });
    }
  } else {
    rawItems.push({
      id: 'core-build',
      title: 'Core Implementation',
      phase: 'MVP',
      durationDays: safeDuration(customDurations['core-build'], safeDefaultDays * 2),
      notes: 'Primary build phase (no deliverables extracted yet)',
    });
  }

  // Compute buffer days based on included work items (excluding kickoff/buffer/launch)
  const workDaysSoFar = rawItems
    .filter((item) => item.id !== 'kickoff' && !excludedIds.has(item.id))
    .reduce((sum, item) => sum + Math.max(1, Math.round(item.durationDays)), 0);

  const computedBufferDays =
    safeBufferPct > 0 && workDaysSoFar > 0
      ? Math.max(1, Math.ceil((workDaysSoFar * safeBufferPct) / 100))
      : 0;

  if (computedBufferDays > 0 || customDurations['qa-buffer'] !== undefined) {
    rawItems.push({
      id: 'qa-buffer',
      title: customTitles['qa-buffer'] ?? 'QA, Revisions & Feedback Buffer',
      phase: 'Buffer / QA',
      durationDays: customDurations['qa-buffer'] ?? computedBufferDays,
      notes: `${safeBufferPct}% contingency buffer for client reviews and revisions`,
    });
  }

  rawItems.push({
    id: 'launch',
    title: customTitles.launch ?? 'Final Handoff & Launch',
    phase: 'Launch',
    durationDays: customDurations.launch ?? 1,
    notes: `Final sign-off and delivery for ${safeTitle}`,
  });

  // Schedule milestones sequentially
  let cursor = ensureWorkingDay(parseDateIso(startDate), workdaysOnly);
  let totalWorkingDays = 0;
  let actualBufferDays = 0;

  const milestones: TimelineMilestone[] = rawItems.map((item) => {
    const included = !excludedIds.has(item.id);
    const duration = Math.max(1, Math.round(item.durationDays));
    if (!included) {
      return {
        ...item,
        title: customTitles[item.id] ?? item.title,
        durationDays: duration,
        startDate: formatDateIso(cursor),
        endDate: formatDateIso(cursor),
        included: false,
      };
    }

    const start = ensureWorkingDay(cursor, workdaysOnly);
    const end = addSpanDays(start, duration, workdaysOnly);
    cursor = nextStartDate(end, workdaysOnly);
    totalWorkingDays += duration;
    if (item.phase === 'Buffer / QA') {
      actualBufferDays += duration;
    }

    return {
      ...item,
      title: customTitles[item.id] ?? item.title,
      durationDays: duration,
      startDate: formatDateIso(start),
      endDate: formatDateIso(end),
      included: true,
    };
  });

  const includedMilestones = milestones.filter((m) => m.included);
  const actualStartDate = includedMilestones[0]?.startDate ?? formatDateIso(parseDateIso(startDate));
  const estimatedEndDate =
    includedMilestones[includedMilestones.length - 1]?.endDate ?? actualStartDate;
  const totalCalendarDays = diffCalendarDays(actualStartDate, estimatedEndDate);
  const parsedTargetDays = parseTimelineHintDays(timelineText);

  return {
    milestones,
    startDate: actualStartDate,
    estimatedEndDate,
    totalWorkingDays,
    totalCalendarDays,
    bufferDays: actualBufferDays,
    totalHours: totalWorkingDays * safeHoursPerDay,
    parsedTargetDays,
    exceedsTarget: parsedTargetDays !== null && totalCalendarDays > parsedTargetDays,
  };
}

/** Formats calculated milestones as an RFC 5545 .ics calendar file. */
export function formatCalculatedTimelineIcs(
  projectTitle: string,
  milestones: TimelineMilestone[],
): string {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const safeIcsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/[\r\n,;]+/g, ' ').trim();
  const safeTitle = safeIcsText(projectTitle || 'BriefReady Project');
  const toIcsDate = (iso: string) => iso.replace(/-/g, '');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BriefReady//Timeline Calculator//EN',
    'CALSCALE:GREGORIAN',
  ];

  for (const m of milestones) {
    if (!m.included) continue;
    const exclusiveEnd = addOneCalendarDayIso(m.endDate);
    const safeUid = m.id.replace(/[^A-Za-z0-9._-]/g, '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${safeUid}-${nowStamp}@briefready.local`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${toIcsDate(m.startDate)}`,
      `DTEND;VALUE=DATE:${toIcsDate(exclusiveEnd)}`,
      `SUMMARY:${safeTitle} — ${safeIcsText(m.title)}`,
      `DESCRIPTION:${safeIcsText(`[${m.phase}] ${m.notes || `${m.durationDays} day(s)`}`)}`,
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
