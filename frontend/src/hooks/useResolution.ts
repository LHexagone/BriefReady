import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type {
  AnalyzeResponse,
  BriefFieldUpdate,
  DraftBrief,
  EditableBriefField,
  EditableDeliverable,
  EditableQuestion,
  PromotedDeliverable,
  ResolutionDiff,
  ResolvedTension,
} from '../types/brief';
import { ApiError, isAbortError, resolveBrief } from '../utils/api';
import { resolveMatchingQuestions } from '../utils/formatters';
import { maskPII } from '../utils/piiMasker';

interface UseResolutionOptions {
  result: AnalyzeResponse | null;
  locked?: boolean;
  briefFields: EditableBriefField[];
  setBriefFields: Dispatch<SetStateAction<EditableBriefField[]>>;
  deliverables: EditableDeliverable[];
  setDeliverables: Dispatch<SetStateAction<EditableDeliverable[]>>;
  questions: EditableQuestion[];
  setQuestions: Dispatch<SetStateAction<EditableQuestion[]>>;
  maskEnabled: boolean;
  toDraftBriefObject: (fields: EditableBriefField[]) => DraftBrief;
  onOpenResolveView: () => void;
  setError: (err: { message: string; retryable: boolean } | null) => void;
  setRetryCountdown: (seconds: number) => void;
  showToast: (message: string, kind?: 'success' | 'error') => void;
}

export function useResolution({
  result,
  locked = false,
  briefFields,
  setBriefFields,
  deliverables,
  setDeliverables,
  questions,
  setQuestions,
  maskEnabled,
  toDraftBriefObject,
  onOpenResolveView,
  setError,
  setRetryCountdown,
  showToast,
}: UseResolutionOptions) {
  const [resolvedTensions, setResolvedTensions] = useState<Record<string, ResolvedTension>>({});
  const [replyRound, setReplyRound] = useState(1);
  const [isResolving, setIsResolving] = useState(false);
  const [pendingDiff, setPendingDiff] = useState<ResolutionDiff | null>(null);
  const resolveAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      resolveAbortRef.current?.abort();
    };
  }, []);

  const runResolve = useCallback(
    async (replyText: string) => {
      if (!result) return;
      const inlineAnswers = questions
        .filter((q) => (q.inline_answer ?? '').trim().length > 0)
        .map((q) => ({
          question_id: q.id,
          question_text: q.question,
          client_answer: maskEnabled
            ? maskPII(q.inline_answer ?? '').maskedText
            : (q.inline_answer ?? '').trim(),
        }));
      const maskedReply = maskEnabled ? maskPII(replyText).maskedText : replyText;

      resolveAbortRef.current?.abort();
      const controller = new AbortController();
      resolveAbortRef.current = controller;

      setIsResolving(true);
      setError(null);
      try {
        const diff = await resolveBrief(
          {
            current_brief: toDraftBriefObject(briefFields),
            open_tensions: result.feasibility_tensions.filter((t) => !resolvedTensions[t.id]),
            deliverables,
            original_segments: result.segments ?? [],
            client_reply_text: maskedReply,
            question_answers: inlineAnswers,
            reply_round: replyRound,
          },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setPendingDiff(diff);
        onOpenResolveView();
        showToast(
          `Verified ${diff.verified_quotes_count} resolution quote${diff.verified_quotes_count === 1 ? '' : 's'}`,
        );
      } catch (err) {
        if (isAbortError(err)) return;
        if (err instanceof ApiError) {
          if (err.status === 429 && err.retryAfterSeconds) {
            setRetryCountdown(err.retryAfterSeconds);
          }
          setError({ message: err.message, retryable: err.retryable });
        } else {
          setError({
            message: 'Could not verify client reply. Please try again.',
            retryable: true,
          });
        }
      } finally {
        if (resolveAbortRef.current === controller) {
          resolveAbortRef.current = null;
          setIsResolving(false);
        }
      }
    },
    [
      result,
      questions,
      briefFields,
      resolvedTensions,
      deliverables,
      replyRound,
      maskEnabled,
      toDraftBriefObject,
      onOpenResolveView,
      setError,
      setRetryCountdown,
      showToast,
    ],
  );

  const acceptedInRoundRef = useRef(false);

  const finalizeIfEmpty = useCallback(
    (next: ResolutionDiff, label: string): ResolutionDiff | null => {
      const remaining =
        next.resolved_tensions.length +
        next.updated_brief_fields.length +
        next.promoted_deliverables.length +
        (next.scope_creep_alerts?.length ?? 0);
      if (remaining > 0) return next;
      if (acceptedInRoundRef.current) {
        setQuestions((prev) => resolveMatchingQuestions(prev, { kind: 'inline_answers', source: label }));
        setReplyRound((r) => r + 1);
        acceptedInRoundRef.current = false;
      }
      return null;
    },
    [setQuestions],
  );

  const handleAcceptTension = useCallback(
    (rt: ResolvedTension) => {
      if (locked) return;
      acceptedInRoundRef.current = true;
      const label = pendingDiff?.reply_source_label ?? `Client Reply #${replyRound}`;
      const riskType = result?.feasibility_tensions.find((t) => t.id === rt.tension_id)?.risk_type;
      setResolvedTensions((prev) => ({ ...prev, [rt.tension_id]: rt }));
      setQuestions((prev) =>
        resolveMatchingQuestions(prev, {
          kind: 'tension',
          riskType,
          title: rt.title,
          summary: rt.resolution_summary,
          quote: rt.verified_quote.quote,
          source: rt.verified_quote.source_label ?? label,
        }),
      );
      setPendingDiff((prev) =>
        prev
          ? finalizeIfEmpty(
              {
                ...prev,
                resolved_tensions: prev.resolved_tensions.filter((x) => x.tension_id !== rt.tension_id),
              },
              label,
            )
          : null,
      );
      showToast(`Resolved tension: ${rt.title}`);
    },
    [locked, pendingDiff, replyRound, result, setQuestions, showToast, finalizeIfEmpty],
  );

  const handleAcceptField = useCallback(
    (fu: BriefFieldUpdate) => {
      if (locked) return;
      acceptedInRoundRef.current = true;
      const label = pendingDiff?.reply_source_label ?? `Client Reply #${replyRound}`;
      setBriefFields((prev) =>
        prev.map((f) => {
          if (f.key !== fu.field_key) return f;
          return {
            ...f,
            value: fu.proposed_value,
            authorship: 'Client-Stated',
            original_value: fu.proposed_value,
            original_authorship: 'Client-Stated',
            supporting_quotes: [...f.supporting_quotes, fu.verified_quote],
            history: [
              ...(f.history ?? []),
              {
                timestamp: new Date().toLocaleTimeString(),
                from: f.authorship,
                to: 'Client-Stated',
                source: label,
              },
            ],
          };
        }),
      );
      setQuestions((prev) =>
        resolveMatchingQuestions(prev, {
          kind: 'field',
          fieldKey: fu.field_key,
          fieldLabel: fu.field_label,
          quote: fu.verified_quote.quote,
          source: fu.verified_quote.source_label ?? label,
        }),
      );
      setPendingDiff((prev) =>
        prev
          ? finalizeIfEmpty(
              {
                ...prev,
                updated_brief_fields: prev.updated_brief_fields.filter(
                  (x) => x.field_key !== fu.field_key,
                ),
              },
              label,
            )
          : null,
      );
      showToast(`Updated ${fu.field_label} (Client-Stated)`);
    },
    [locked, pendingDiff, replyRound, setBriefFields, setQuestions, showToast, finalizeIfEmpty],
  );

  const handleAcceptDeliverable = useCallback(
    (pd: PromotedDeliverable) => {
      if (locked) return;
      acceptedInRoundRef.current = true;
      const label = pendingDiff?.reply_source_label ?? `Client Reply #${replyRound}`;
      setDeliverables((prev) =>
        prev.map((d) =>
          d.id === pd.deliverable_id
            ? {
                ...d,
                status: 'Confirmed',
                quote: pd.verified_quote.quote,
                source_label: pd.verified_quote.source_label ?? label,
              }
            : d,
        ),
      );
      setQuestions((prev) =>
        resolveMatchingQuestions(prev, {
          kind: 'deliverable',
          item: pd.item,
          quote: pd.verified_quote.quote,
          source: pd.verified_quote.source_label ?? label,
        }),
      );
      setPendingDiff((prev) =>
        prev
          ? finalizeIfEmpty(
              {
                ...prev,
                promoted_deliverables: prev.promoted_deliverables.filter(
                  (x) => x.deliverable_id !== pd.deliverable_id,
                ),
              },
              label,
            )
          : null,
      );
      showToast(`Confirmed deliverable: ${pd.item}`);
    },
    [locked, pendingDiff, replyRound, setDeliverables, setQuestions, showToast, finalizeIfEmpty],
  );

  const handleRejectItem = useCallback(
    (kind: 'tension' | 'field' | 'deliverable', id: string) => {
      setPendingDiff((prev) => {
        if (!prev) return null;
        const label = prev.reply_source_label ?? `Client Reply #${replyRound}`;
        if (kind === 'tension') {
          return finalizeIfEmpty(
            {
              ...prev,
              resolved_tensions: prev.resolved_tensions.filter((x) => x.tension_id !== id),
            },
            label,
          );
        }
        if (kind === 'field') {
          return finalizeIfEmpty(
            {
              ...prev,
              updated_brief_fields: prev.updated_brief_fields.filter((x) => x.field_key !== id),
            },
            label,
          );
        }
        return finalizeIfEmpty(
          {
            ...prev,
            promoted_deliverables: prev.promoted_deliverables.filter((x) => x.deliverable_id !== id),
          },
          label,
        );
      });
    },
    [replyRound, finalizeIfEmpty],
  );

  const handleAcceptAll = useCallback(() => {
    if (locked || !pendingDiff) return;
    acceptedInRoundRef.current = false;
    const label = pendingDiff.reply_source_label ?? `Client Reply #${replyRound}`;
    const timestamp = new Date().toLocaleTimeString();

    if (pendingDiff.resolved_tensions.length > 0) {
      setResolvedTensions((prev) => {
        const next = { ...prev };
        for (const rt of pendingDiff.resolved_tensions) {
          next[rt.tension_id] = rt;
        }
        return next;
      });
    }

    if (pendingDiff.updated_brief_fields.length > 0) {
      const updatesByKey = new Map(
        pendingDiff.updated_brief_fields.map((fu) => [fu.field_key, fu]),
      );
      setBriefFields((prev) =>
        prev.map((f) => {
          const fu = updatesByKey.get(f.key);
          if (!fu) return f;
          return {
            ...f,
            value: fu.proposed_value,
            authorship: 'Client-Stated',
            original_value: fu.proposed_value,
            original_authorship: 'Client-Stated',
            supporting_quotes: [...f.supporting_quotes, fu.verified_quote],
            history: [
              ...(f.history ?? []),
              {
                timestamp,
                from: f.authorship,
                to: 'Client-Stated',
                source: label,
              },
            ],
          };
        }),
      );
    }

    if (pendingDiff.promoted_deliverables.length > 0) {
      const promosById = new Map(
        pendingDiff.promoted_deliverables.map((pd) => [pd.deliverable_id, pd]),
      );
      setDeliverables((prev) =>
        prev.map((d) => {
          const pd = promosById.get(d.id);
          if (!pd) return d;
          return {
            ...d,
            status: 'Confirmed',
            quote: pd.verified_quote.quote,
            source_label: pd.verified_quote.source_label ?? label,
          };
        }),
      );
    }

    setQuestions((prev) => {
      let next = prev;
      for (const rt of pendingDiff.resolved_tensions) {
        const riskType = result?.feasibility_tensions.find((t) => t.id === rt.tension_id)?.risk_type;
        next = resolveMatchingQuestions(next, {
          kind: 'tension',
          riskType,
          title: rt.title,
          summary: rt.resolution_summary,
          quote: rt.verified_quote.quote,
          source: rt.verified_quote.source_label ?? label,
        });
      }
      for (const fu of pendingDiff.updated_brief_fields) {
        next = resolveMatchingQuestions(next, {
          kind: 'field',
          fieldKey: fu.field_key,
          fieldLabel: fu.field_label,
          quote: fu.verified_quote.quote,
          source: fu.verified_quote.source_label ?? label,
        });
      }
      for (const pd of pendingDiff.promoted_deliverables) {
        next = resolveMatchingQuestions(next, {
          kind: 'deliverable',
          item: pd.item,
          quote: pd.verified_quote.quote,
          source: pd.verified_quote.source_label ?? label,
        });
      }
      return resolveMatchingQuestions(next, { kind: 'inline_answers', source: label });
    });

    setPendingDiff(null);
    setReplyRound((r) => r + 1);
    showToast('All verified updates applied to brief');
  }, [
    locked,
    pendingDiff,
    replyRound,
    result,
    setBriefFields,
    setDeliverables,
    setQuestions,
    showToast,
  ]);

  const handleDismissScopeCreepAlert = useCallback(
    (alertId: string) => {
      setPendingDiff((prev) => {
        if (!prev) return null;
        const label = prev.reply_source_label ?? `Client Reply #${replyRound}`;
        return finalizeIfEmpty(
          {
            ...prev,
            scope_creep_alerts: (prev.scope_creep_alerts ?? []).filter((a) => a.id !== alertId),
          },
          label,
        );
      });
    },
    [replyRound, finalizeIfEmpty],
  );

  return {
    resolvedTensions,
    setResolvedTensions,
    replyRound,
    setReplyRound,
    isResolving,
    pendingDiff,
    setPendingDiff,
    runResolve,
    handleAcceptTension,
    handleAcceptField,
    handleAcceptDeliverable,
    handleRejectItem,
    handleDismissScopeCreepAlert,
    handleAcceptAll,
  };
}
