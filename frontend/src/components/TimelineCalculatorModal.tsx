import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarPlus,
  Clock,
  Download,
  ExternalLink,
  Loader2,
  LogOut,
  RotateCcw,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { EditableDeliverable, TimelineConfigState } from '../types/brief';
import {
  exportTimelineToGoogleCalendar,
  getGoogleCalendarAuthState,
  signInWithGoogleCalendar,
  signOutGoogleCalendar,
  type GoogleCalendarExportResult,
} from '../utils/googleCalendarExport';
import { downloadTextFile } from '../utils/exporters/shared';
import {
  calculateTimeline,
  diffCalendarDays,
  formatCalculatedTimelineIcs,
  getTodayIso,
  type MilestonePhase,
} from '../utils/timelineCalculator';
import { ModalShell } from './ModalShell';

export function createDefaultTimelineConfig(): TimelineConfigState {
  return {
    startDate: getTodayIso(),
    workdaysOnly: true,
    bufferPercent: 15,
    hoursPerDay: 6,
    defaultDaysPerDeliverable: 3,
    customDurations: {},
    customTitles: {},
    excludedIds: [],
  };
}

interface TimelineCalculatorModalProps {
  open: boolean;
  onClose: () => void;
  projectTitle: string;
  timelineText: string;
  deliverables: EditableDeliverable[];
  config?: TimelineConfigState;
  onChangeConfig?: (next: TimelineConfigState) => void;
  onApplyToBrief?: (summary: string) => void;
  onNotify?: (message: string) => void;
}

const PHASE_COLOR: Record<MilestonePhase, string> = {
  Kickoff: 'var(--accent-info)',
  MVP: 'var(--accent-success)',
  'Phase 2': 'var(--accent-ai)',
  'Buffer / QA': 'var(--accent-warning)',
  Launch: 'var(--accent-success)',
};

export function TimelineCalculatorPanel({
  projectTitle,
  timelineText,
  deliverables,
  config: controlledConfig,
  onChangeConfig,
  onApplyToBrief,
  onNotify,
}: Omit<TimelineCalculatorModalProps, 'open' | 'onClose'>) {
  const { t } = useLanguage();
  const [internalConfig, setInternalConfig] = useState<TimelineConfigState>(() =>
    createDefaultTimelineConfig(),
  );
  const cfg = controlledConfig ?? internalConfig;
  const updateCfg = (patch: Partial<TimelineConfigState>) => {
    const next = { ...cfg, ...patch };
    setInternalConfig(next);
    onChangeConfig?.(next);
  };

  const {
    startDate,
    workdaysOnly,
    bufferPercent,
    hoursPerDay,
    defaultDaysPerDeliverable,
    customDurations,
    customTitles,
  } = cfg;
  const excludedIds = useMemo(() => new Set(cfg.excludedIds), [cfg.excludedIds]);
  const setStartDate = (v: string) => updateCfg({ startDate: v });
  const setWorkdaysOnly = (v: boolean) => updateCfg({ workdaysOnly: v });
  const setBufferPercent = (v: number) => updateCfg({ bufferPercent: v });
  const setHoursPerDay = (v: number) => updateCfg({ hoursPerDay: v });
  const setDefaultDaysPerDeliverable = (v: number) => updateCfg({ defaultDaysPerDeliverable: v });
  const setCustomDurations = (fn: (prev: Record<string, number>) => Record<string, number>) =>
    updateCfg({ customDurations: fn(cfg.customDurations) });
  const setCustomTitles = (fn: (prev: Record<string, string>) => Record<string, string>) =>
    updateCfg({ customTitles: fn(cfg.customTitles) });
  const setExcludedIds = (fn: (prev: Set<string>) => Set<string>) =>
    updateCfg({ excludedIds: Array.from(fn(excludedIds)) });

  const [authEmail, setAuthEmail] = useState<string | null>(() => getGoogleCalendarAuthState().email);
  const [signedIn, setSignedIn] = useState<boolean>(() => getGoogleCalendarAuthState().signedIn);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<GoogleCalendarExportResult | null>(null);

  const calc = useMemo(
    () =>
      calculateTimeline({
        projectTitle,
        timelineText,
        deliverables,
        startDate,
        workdaysOnly,
        bufferPercent,
        hoursPerDay,
        defaultDaysPerDeliverable,
        customDurations,
        customTitles,
        excludedIds,
      }),
    [
      projectTitle,
      timelineText,
      deliverables,
      startDate,
      workdaysOnly,
      bufferPercent,
      hoursPerDay,
      defaultDaysPerDeliverable,
      customDurations,
      customTitles,
      excludedIds,
    ],
  );

  const handleReset = () => {
    const fresh = createDefaultTimelineConfig();
    setInternalConfig(fresh);
    onChangeConfig?.(fresh);
    setExportError(null);
    setLastResult(null);
  };

  const toggleMilestone = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDownloadIcs = () => {
    const ics = formatCalculatedTimelineIcs(projectTitle, calc.milestones);
    const slug = (projectTitle || 'briefready-timeline')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    downloadTextFile(ics, `${slug || 'timeline'}-milestones.ics`, 'text/calendar;charset=utf-8');
    onNotify?.('Downloaded calculated timeline (.ics)');
  };

  const handleExportGoogleCalendar = async () => {
    setExporting(true);
    setExportError(null);
    setLastResult(null);
    try {
      let auth = getGoogleCalendarAuthState();
      if (!auth.signedIn || !auth.accessToken) {
        const result = await signInWithGoogleCalendar();
        auth = { signedIn: true, accessToken: result.accessToken, email: result.email };
        setSignedIn(true);
        setAuthEmail(result.email);
      }

      const exported = await exportTimelineToGoogleCalendar({
        projectTitle,
        milestones: calc.milestones,
        accessToken: auth.accessToken!,
      });

      setLastResult(exported);
      onNotify?.(`Added ${exported.createdCount} milestone event(s) to Google Calendar`);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Failed to export timeline to Google Calendar.',
      );
    } finally {
      setExporting(false);
    }
  };

  const handleSignOut = () => {
    signOutGoogleCalendar();
    setSignedIn(false);
    setAuthEmail(null);
    setLastResult(null);
    setExportError(null);
  };

  const includedCount = calc.milestones.filter((m) => m.included).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Calendar className="h-4 w-4" style={{ color: 'var(--accent-warning)' }} strokeWidth={1.75} />
            {t.timeline.heading}
          </h3>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {projectTitle || 'Project Brief'} · {includedCount} milestone{includedCount === 1 ? '' : 's'} scheduled
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="btn-secondary inline-flex h-8 items-center gap-1.5 px-2.5 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
            Reset
          </button>
          {onApplyToBrief && (
            <button
              type="button"
              onClick={() =>
                onApplyToBrief(
                  `Estimated ${calc.totalWorkingDays} ${workdaysOnly ? 'working' : 'calendar'} days (${calc.startDate} → ${calc.estimatedEndDate}, incl. ${bufferPercent}% buffer, ~${calc.totalHours}h)`,
                )
              }
              className="btn-secondary inline-flex h-8 items-center gap-1.5 px-2.5 text-xs"
            >
              Apply to Brief
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadIcs}
            disabled={includedCount === 0}
            className="btn-secondary inline-flex h-8 items-center gap-1.5 px-2.5 text-xs disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            Download .ICS
          </button>
          <button
            type="button"
            onClick={() => void handleExportGoogleCalendar()}
            disabled={exporting || includedCount === 0}
            className="btn-primary inline-flex h-8 items-center gap-1.5 px-3 text-xs disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CalendarPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            {signedIn ? 'Export to Google Calendar' : 'Google Calendar'}
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <label className="space-y-1 text-[11px]">
          <span className="font-medium text-[var(--text-secondary)]">Start Date</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input-field h-8 w-full px-2 text-xs"
          />
        </label>
        <label className="space-y-1 text-[11px]">
          <span className="font-medium text-[var(--text-secondary)]">Days / Deliverable</span>
          <input
            type="number"
            min={1}
            max={60}
            value={defaultDaysPerDeliverable}
            onChange={(e) => setDefaultDaysPerDeliverable(Math.max(1, Number(e.target.value) || 1))}
            className="input-field h-8 w-full px-2 text-xs"
          />
        </label>
        <label className="space-y-1 text-[11px]">
          <span className="font-medium text-[var(--text-secondary)]">Buffer %</span>
          <select
            value={bufferPercent}
            onChange={(e) => setBufferPercent(Number(e.target.value))}
            className="input-field h-8 w-full px-2 text-xs"
          >
            <option value={0}>0% (Tight)</option>
            <option value={10}>10%</option>
            <option value={15}>15% (Rec.)</option>
            <option value={20}>20%</option>
            <option value={30}>30% (Safe)</option>
          </select>
        </label>
        <label className="space-y-1 text-[11px]">
          <span className="font-medium text-[var(--text-secondary)]">Hours / Day</span>
          <input
            type="number"
            min={1}
            max={16}
            value={hoursPerDay}
            onChange={(e) => setHoursPerDay(Math.max(1, Math.min(16, Number(e.target.value) || 6)))}
            className="input-field h-8 w-full px-2 text-xs"
          />
        </label>
        <label className="flex cursor-pointer flex-col justify-end gap-1 pb-1.5 text-[11px]">
          <span className="flex items-center gap-2 font-medium text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={workdaysOnly}
              onChange={(e) => setWorkdaysOnly(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#6fa889]"
            />
            Workdays only
          </span>
        </label>
      </div>

      {/* Summary KPI Strip */}
      <div className="stagger-children grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2">
          <p className="text-[10px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
            Estimated Launch
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)]">
            {calc.estimatedEndDate}
          </p>
        </div>
        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2">
          <p className="text-[10px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
            Duration
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)]">
            {calc.totalWorkingDays} {workdaysOnly ? 'work' : 'cal'} d
            <span className="ml-1 text-[10px] font-normal text-[var(--text-muted)]">
              ({calc.totalCalendarDays} cal)
            </span>
          </p>
        </div>
        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2">
          <p className="text-[10px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
            QA / Buffer
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold" style={{ color: 'var(--accent-warning)' }}>
            {calc.bufferDays} d
          </p>
        </div>
        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2">
          <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
            <Clock className="h-3 w-3" strokeWidth={1.75} />
            Est. Effort
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)]">
            {calc.totalHours} hrs
          </p>
        </div>
      </div>

      {/* Target warning */}
      {calc.exceedsTarget && calc.parsedTargetDays !== null && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[10px] border px-3.5 py-2.5 text-xs"
          style={{
            borderColor: 'var(--border-warning)',
            backgroundColor: 'var(--tint-warning)',
            color: 'var(--text-primary)',
          }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-warning)' }} />
          <span>
            Brief mentions a target timeline of ~<strong>{calc.parsedTargetDays} calendar days</strong>{' '}
            (&ldquo;{timelineText}&rdquo;), but the calculated schedule is{' '}
            <strong>{calc.totalCalendarDays} calendar days</strong>. Consider reducing scope,
            adjusting buffer %, or moving items to Phase 2.
          </span>
        </div>
      )}

      {/* Google Calendar Auth / Status Banner */}
      {(signedIn || exportError || lastResult) && (
        <div className="space-y-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2.5 text-xs">
          {signedIn && (
            <div className="flex items-center justify-between gap-2 text-[var(--text-secondary)]">
              <span className="truncate">
                Google Calendar connected as{' '}
                <strong className="text-[var(--text-primary)]">
                  {authEmail ?? 'Google Account'}
                </strong>
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <LogOut className="h-3 w-3" strokeWidth={1.75} />
                Sign out
              </button>
            </div>
          )}
          {exportError && (
            <p className="text-[11px]" style={{ color: 'var(--accent-danger)' }}>
              {exportError}
            </p>
          )}
          {lastResult && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px]" style={{ color: 'var(--accent-success)' }}>
                Created {lastResult.createdCount} event{lastResult.createdCount === 1 ? '' : 's'} in Google Calendar
                {lastResult.failedCount > 0 ? ` (${lastResult.failedCount} failed)` : ''}.
              </span>
              <a
                href={lastResult.calendarUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
                style={{ color: 'var(--accent-info)' }}
              >
                Open Google Calendar
                <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
              </a>
            </div>
          )}
        </div>
      )}

      {/* Milestone Schedule + Gantt Bars */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)]">
          <span>Milestones ({calc.startDate} → {calc.estimatedEndDate})</span>
          <span>Edit titles or days to recalculate</span>
        </div>
        <div className="space-y-1.5 pr-1">
          {calc.milestones.map((m) => {
            const offsetDays = Math.max(0, diffCalendarDays(calc.startDate, m.startDate) - 1);
            const spanDays = Math.max(1, diffCalendarDays(m.startDate, m.endDate));
            const totalSpan = Math.max(1, calc.totalCalendarDays);
            const leftPct = Math.min(96, (offsetDays / totalSpan) * 100);
            const widthPct = Math.max(4, Math.min(100 - leftPct, (spanDays / totalSpan) * 100));

            return (
              <div
                key={m.id}
                className={`rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5 transition ${
                  m.included ? '' : 'opacity-45'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="checkbox"
                    checked={m.included}
                    onChange={() => toggleMilestone(m.id)}
                    aria-label={`Include ${m.title}`}
                    className="h-3.5 w-3.5 shrink-0 accent-[#6fa889]"
                  />
                  <span
                    className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold"
                    style={{
                      color: PHASE_COLOR[m.phase],
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {m.phase}
                  </span>
                  <input
                    type="text"
                    value={m.title}
                    onChange={(e) =>
                      setCustomTitles((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                    className="min-w-[140px] flex-1 bg-transparent text-xs font-medium text-[var(--text-primary)] outline-none focus:underline"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={m.durationDays}
                      onChange={(e) =>
                        setCustomDurations((prev) => ({
                          ...prev,
                          [m.id]: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      aria-label={`Duration days for ${m.title}`}
                      className="input-field h-6 w-12 px-1.5 text-center font-mono text-[11px]"
                    />
                    <span className="text-[10px] text-[var(--text-muted)]">d</span>
                  </div>
                  <span className="w-[152px] shrink-0 text-right font-mono text-[10px] text-[var(--text-secondary)]">
                    {m.startDate} → {m.endDate}
                  </span>
                </div>

                {/* Proportional Gantt Bar */}
                {m.included && (
                  <div className="relative mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-card)]">
                    <div
                      className="absolute top-0 bottom-0 rounded-full transition-all duration-500 ease-out"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        backgroundColor: PHASE_COLOR[m.phase],
                      }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function TimelineCalculatorModal({
  open,
  onClose,
  projectTitle,
  timelineText,
  deliverables,
  config,
  onChangeConfig,
  onApplyToBrief,
  onNotify,
}: TimelineCalculatorModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Timeline Calculator"
      subtitle={`${projectTitle || 'Project Brief'} · Schedule & Google Calendar Export`}
      icon={<Calendar className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
      iconTone="warning"
      maxWidthClass="max-w-3xl"
      ariaLabel="Timeline Calculator"
      footer={
        <button type="button" onClick={onClose} className="btn-secondary">
          Done
        </button>
      }
    >
      <TimelineCalculatorPanel
        projectTitle={projectTitle}
        timelineText={timelineText}
        deliverables={deliverables}
        config={config}
        onChangeConfig={onChangeConfig}
        onApplyToBrief={onApplyToBrief}
        onNotify={onNotify}
      />
    </ModalShell>
  );
}
