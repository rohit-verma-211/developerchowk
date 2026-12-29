import { useEffect } from 'react';
import { SITE } from '../config.js';
import { Link } from '../router.jsx';
import AuthForm from './Auth.jsx';

export default function Login() {
  useEffect(() => { document.title = `Log in | ${SITE.name}`; }, []);
  return (
    <div className="auth">
      <section className="auth-side">
        <Link to="/" className="logo auth-logo">
          <img src="/logo.png" alt="" />
          <span>Developer<b><i>&lt;/</i>Chowk</b></span>
        </Link>
        <h1><span>You bring the idea.</span><span><em>We code</em></span><span>your website.</span></h1>
        <p>Clear one-time plans, mobile-friendly design and WhatsApp support, from your first idea to go-live.</p>
      </section>
      <section className="auth-main">
        <AuthForm page />
        <Link to="/" className="text-link">Back to home</Link>
      </section>
    </div>
  );
}