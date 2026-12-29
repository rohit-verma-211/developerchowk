import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export async function api(path, { method = 'GET', body } = {}) {
  const isForm = body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'X-Requested-With': 'devchowk', ...(body && !isForm && { 'Content-Type': 'application/json' }) },
    body: body && !isForm ? JSON.stringify(body) : body,
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok || !data) throw new Error(data?.message || 'Could not reach the server. Try again.');
  return data;
}

export function useFetch(path) {
  const [state, setState] = useState({});
  const reload = useCallback(() => api(path).then((data) => setState({ data }), (e) => setState({ error: e.message })), [path]);
  useEffect(() => { setState({}); reload(); }, [reload]);
  return { ...state, reload };
}

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
