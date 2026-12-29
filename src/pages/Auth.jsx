import { useState } from 'react';
import { api, useAuth } from '../api.js';

// page = login page ka bada layout; bina page ke order form ke andar chhota card.
export default function AuthForm({ page }) {
  const { setUser } = useAuth();
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { user } = await api(signup ? '/auth/register' : '/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(e.currentTarget)) });
      setUser(user);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };
  const Title = page ? 'h2' : 'h3';
  return (
    <form className={page ? 'form auth-form' : 'card form narrow'} onSubmit={submit}>
      <Title>{signup ? 'Create your account' : page ? 'Welcome back' : 'Log in'}</Title>
      {page && <p className="muted">{signup ? 'Sign up to order your website and track it.' : 'Log in to track your website orders and payments.'}</p>}
      {signup && <label>Your name<input name="name" required minLength={2} autoComplete="name" /></label>}
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      {signup && <label>Mobile number<input name="phone" type="tel" required autoComplete="tel" /></label>}
      <label>Password<input name="password" type="password" required minLength={signup ? 8 : 1} autoComplete={signup ? 'new-password' : 'current-password'} /></label>
      <label className="check agree"><input type="checkbox" required /><span><span>I agree with the </span><a href="/terms" target="_blank">Terms</a><span> and </span><a href="/privacy" target="_blank">Privacy Policy</a></span></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn" disabled={busy}>{signup ? 'Sign up' : 'Log in'}</button>
      <button type="button" className="text-btn" onClick={() => { setSignup(!signup); setError(''); }}>{signup ? 'I already have an account' : 'Create a new account'}</button>
    </form>
  );
}