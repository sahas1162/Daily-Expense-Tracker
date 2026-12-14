import { useEffect } from 'react';

const TILT_SELECTOR = [
  '.stat',
  '.panel',
  '.auth-card',
  '.auth-side-note',
  '.budget-card',
  '.target-card',
  '.purse-card',
  '.income-source-card',
  '.lending-card',
  '.lending-savings',
  '.setting-card',
  '.analytics-kpi',
  '.side-note',
  '.modal',
  '.app-tour-card',
  '.assistant-panel',
].join(',');

export function useThreeDInteractive() {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (reduced || coarse) return undefined;

    let activeEl = null;
    let raf = 0;
    let pendingEvent = null;

    const resetEl = (el) => {
      if (!el) return;
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
      el.style.setProperty('--gx', '50%');
      el.style.setProperty('--gy', '50%');
      el.classList.remove('is-3d-tilting');
    };

    const applyTilt = () => {
      raf = 0;
      const e = pendingEvent;
      if (!e) return;

      const target = e.target instanceof Element ? e.target.closest(TILT_SELECTOR) : null;
      if (activeEl && activeEl !== target) {
        resetEl(activeEl);
      }
      activeEl = target;
      if (!target) return;

      // Avoid tilting while interacting directly with form controls or scrolling tables
      if (e.target instanceof Element && e.target.closest('input, select, textarea, table')) {
        resetEl(target);
        return;
      }

      const rect = target.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;

      const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const maxTilt = target.classList.contains('modal') || target.classList.contains('assistant-panel') || target.classList.contains('panel')
        ? 3.2
        : 6.5;

      const ry = ((px - 0.5) * 2 * maxTilt).toFixed(2);
      const rx = ((0.5 - py) * 2 * maxTilt).toFixed(2);

      target.classList.add('is-3d-tilting');
      target.style.setProperty('--rx', `${rx}deg`);
      target.style.setProperty('--ry', `${ry}deg`);
      target.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
      target.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
    };

    const onPointerMove = (e) => {
      pendingEvent = e;
      if (!raf) {
        raf = requestAnimationFrame(applyTilt);
      }
    };

    const onPointerLeave = () => {
      if (activeEl) {
        resetEl(activeEl);
        activeEl = null;
      }
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      if (activeEl) resetEl(activeEl);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);
}
