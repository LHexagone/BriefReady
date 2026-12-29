const MAGNETIC_SELECTOR =
  'button:not(.card-interactive):not([data-no-magnetic]), a.btn-primary, a.btn-secondary, label.btn-secondary';

const MAX_SHIFT_PX = 0.65;

function resetElement(el: HTMLElement): void {
  el.style.setProperty('--mx', '0px');
  el.style.setProperty('--my', '0px');
  delete el.dataset.magneticActive;
}

export function initMagneticButtons(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  if (
    window.matchMedia?.('(pointer: coarse)').matches ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    return () => {};
  }

  let activeEl: HTMLElement | null = null;
  let rafId: number | null = null;

  const onPointerMove = (e: PointerEvent) => {
    const rawTarget = e.target as Element | null;
    const candidate = rawTarget?.closest<HTMLElement>(MAGNETIC_SELECTOR) ?? null;
    const target =
      candidate && !(candidate as HTMLButtonElement).disabled ? candidate : null;

    if (activeEl && activeEl !== target) {
      resetElement(activeEl);
    }

    if (!target) {
      activeEl = null;
      return;
    }

    activeEl = target;
    target.dataset.magneticActive = 'true';

    const clientX = e.clientX;
    const clientY = e.clientY;

    if (rafId !== null) window.cancelAnimationFrame(rafId);
    rafId = window.requestAnimationFrame(() => {
      rafId = null;
      if (!activeEl || activeEl !== target) return;
      const rect = target.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width - 0.5) * 2));
      const ny = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height - 0.5) * 2));

      target.style.setProperty('--mx', `${(nx * MAX_SHIFT_PX).toFixed(2)}px`);
      target.style.setProperty('--my', `${(ny * MAX_SHIFT_PX).toFixed(2)}px`);
      target.style.setProperty('--spot-x', `${(clientX - rect.left).toFixed(1)}px`);
      target.style.setProperty('--spot-y', `${(clientY - rect.top).toFixed(1)}px`);
    });
  };

  const resetActive = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (activeEl) {
      resetElement(activeEl);
      activeEl = null;
    }
  };

  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', resetActive, { passive: true });
  window.addEventListener('blur', resetActive);

  return () => {
    resetActive();
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerleave', resetActive);
    window.removeEventListener('blur', resetActive);
  };
}
