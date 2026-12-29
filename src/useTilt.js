import { useEffect } from 'react';

// Cards aur code window mouse ke saath 3D mein jhukte hain.
export default function useTilt() {
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
    let current = null;
    const reset = () => { current?.classList.remove('tilting'); current = null; };
    const move = (e) => {
      const el = e.target.closest?.('.card:not(.form), .code') ?? null;
      if (el !== current) reset();
      if (!el) return;
      current = el;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 10}deg`);
      el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 10}deg`);
      el.classList.add('tilting');
    };
    document.addEventListener('pointermove', move);
    document.documentElement.addEventListener('pointerleave', reset);
    return () => {
      reset();
      document.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', reset);
    };
  }, []);
}
