import { useEffect, useState } from 'react';

interface ConnectorPath {
  d: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface ConnectorOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  activeCardId: string | null;
  activeKey: string;
}

/**
 * Renders the @a_dark 1.5px dashed SVG cubic Bézier curve in #7a97bf
 * anchored by 5px solid circular endpoints between the active quote
 * in the left pane and the clicked card in the right pane.
 */
export function ConnectorOverlay({
  containerRef,
  activeCardId,
  activeKey,
}: ConnectorOverlayProps) {
  const [curve, setCurve] = useState<ConnectorPath | null>(null);

  useEffect(() => {
    const compute = () => {
      const container = containerRef.current;
      if (!container || !activeCardId) {
        setCurve(null);
        return;
      }

      const sourceEl = container.querySelector('[data-active-highlight="true"]');
      const targetEl = container.querySelector(`[data-connector-card="${activeCardId}"]`);
      if (!sourceEl || !targetEl) {
        setCurve(null);
        return;
      }

      const cRect = container.getBoundingClientRect();
      const sRect = sourceEl.getBoundingClientRect();
      const tRect = targetEl.getBoundingClientRect();

      let x1 = sRect.right - cRect.left;
      let y1 = sRect.top + sRect.height / 2 - cRect.top;

      const scrollBox = sourceEl.closest('[data-quote-scroll-container="true"]');
      if (scrollBox) {
        const boxRect = scrollBox.getBoundingClientRect();
        if (sRect.bottom < boxRect.top || sRect.top > boxRect.bottom) {
          setCurve(null);
          return;
        }
        const minY = boxRect.top - cRect.top + 8;
        const maxY = boxRect.bottom - cRect.top - 8;
        y1 = Math.max(minY, Math.min(maxY, y1));
        x1 = Math.min(x1, boxRect.right - cRect.left);
      }

      const x2 = tRect.left - cRect.left;
      const y2 = tRect.top + Math.min(tRect.height / 2, 28) - cRect.top;

      if (x2 <= x1 + 8) {
        setCurve(null);
        return;
      }

      const dx = Math.max(40, (x2 - x1) * 0.55);
      const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
      setCurve((prev) => (prev && prev.d === d ? prev : { d, x1, y1, x2, y2 }));
    };

    let rafId: number | null = window.requestAnimationFrame(() => {
      rafId = null;
      compute();
    });
    const scheduleCompute = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        compute();
      });
    };

    window.addEventListener('resize', scheduleCompute);
    window.addEventListener('scroll', scheduleCompute, true);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleCompute);
      window.removeEventListener('scroll', scheduleCompute, true);
    };
  }, [containerRef, activeCardId, activeKey]);

  if (!curve) return null;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 hidden h-full w-full lg:block"
    >
      <path
        d={curve.d}
        fill="none"
        stroke="var(--accent-info)"
        strokeWidth="1.5"
        className="flow-dash"
      />
      <circle cx={curve.x1} cy={curve.y1} r="2.5" fill="var(--accent-info)" />
      <circle cx={curve.x2} cy={curve.y2} r="2.5" fill="var(--accent-info)" />
    </svg>
  );
}
