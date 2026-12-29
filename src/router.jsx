import { useEffect, useState } from 'react';

const read = () => window.location.pathname + window.location.search + window.location.hash;

export function navigate(to) {
  window.history.pushState({}, '', to);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function useRoute() {
  const [url, setUrl] = useState(read);
  useEffect(() => {
    const update = () => setUrl(read());
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  useEffect(() => {
    const { hash } = window.location;
    if (hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 50);
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }, [url]);
  return new URL(url, window.location.origin);
}

export function Link({ to, onClick, children, ...props }) {
  return (
    <a href={to} {...props} onClick={(e) => {
      onClick?.(e);
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      navigate(to);
    }}>{children}</a>
  );
}
