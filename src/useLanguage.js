import { useEffect, useState } from 'react';
import HI from './hindi.js';

const originals = new WeakMap(); // node -> { en, hi }

function translate(node, lang) {
  if (node.nodeType === 1) {
    if (!node.closest('pre, .logo, textarea')) node.childNodes.forEach((n) => translate(n, lang));
    return;
  }
  if (node.nodeType !== 3 || node.parentElement?.closest('pre, .logo, textarea')) return;
  let saved = originals.get(node);
  const now = node.nodeValue;
  if (!saved || (now !== saved.en && now !== saved.hi)) {
    const key = now.trim();
    saved = { en: now, hi: HI[key] ? now.replace(key, () => HI[key]) : now };
    originals.set(node, saved);
  }
  const next = lang === 'hi' ? saved.hi : saved.en;
  if (next !== now) node.nodeValue = next;
}

export default function useLanguage() {
  const [lang, setLang] = useState(() => {
    try { return localStorage.getItem('lang') === 'hi' ? 'hi' : 'en'; } catch { return 'en'; }
  });
  useEffect(() => {
    const root = document.getElementById('root');
    document.documentElement.lang = lang;
    try { localStorage.setItem('lang', lang); } catch { /* storage band ho to bhi chale */ }
    translate(root, lang);
    const watch = new MutationObserver((list) => list.forEach((m) => (m.type === 'characterData' ? translate(m.target, lang) : m.addedNodes.forEach((n) => translate(n, lang)))));
    watch.observe(root, { childList: true, characterData: true, subtree: true });
    return () => watch.disconnect();
  }, [lang]);
  return [lang, () => setLang(lang === 'en' ? 'hi' : 'en')];
}
