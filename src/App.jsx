import { useEffect, useState } from 'react';
import { api, AuthContext } from './api.js';
import Login from './pages/Login.jsx';
import Legal from './pages/Legal.jsx';
import Account from './pages/Account.jsx';
import Admin from './pages/Admin.jsx';
import { FaWhatsapp } from 'react-icons/fa6';
import { LuMail, LuMapPin, LuMenu, LuPhone, LuX } from 'react-icons/lu';
import { SITE, whatsapp } from './config.js';
import { Link, useRoute } from './router.jsx';
import Home from './pages/Home.jsx';
import useLanguage from './useLanguage.js';
import useTilt from './useTilt.js';
import Order from './pages/Order.jsx';

const LINKS = [['Home', '/'], ['Websites', '/#types'], ['Pricing', '/#pricing'], ['Process', '/#how'],  ['Contact', '/#contact']];

const Logo = () => (
  <Link to="/" className="logo">
    <img src="/logo.png" alt="" />
    <span>Developer<b><i>&lt;/</i>Chowk</b></span>
  </Link>
);

export default function App() {
  const url = useRoute();
  useTilt();
  const [lang, toggleLang] = useLanguage();
  const [user, setUser] = useState(undefined); // undefined jab tak load ho raha hai
  useEffect(() => { api('/auth/me').then((d) => setUser(d.user), () => setUser(null)); }, []);
  const logout = () => api('/auth/logout', { method: 'POST' }).catch(() => {}).then(() => setUser(null));
  const isAdmin = user?.role === 'superadmin';
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [url.href]);

  let page;
  if (url.pathname === '/') page = <Home />;
  else if (url.pathname === '/account') page = (
    <div className={`wrap section stack-gap${url.searchParams.has('pay') && user && !isAdmin ? '' : ' narrow'}`}>
      <h1>{!user ? 'Your account' : isAdmin ? 'Admin panel' : 'My orders'}</h1>
      {user === undefined ? <p className="muted">Loading…</p> : <>
        {isAdmin ? <Admin /> : <Account payId={url.searchParams.get('pay')} />}
        <button className="btn ghost small" onClick={logout}>Log out</button>
      </>}
    </div>
  );
  else if (url.pathname === '/terms' || url.pathname === '/privacy') page = <Legal key={url.pathname} type={url.pathname.slice(1)} />;
  else if (url.pathname === '/order') page = <Order key={url.search} query={url.searchParams} />;
  else page = <div className="wrap section center"><h1>404: route not found</h1><Link to="/" className="btn">cd ~/home</Link></div>;

  // Login page poori screen leta hai: header aur footer nahi.
  if (url.pathname === '/account' && user === null) {
    return <AuthContext.Provider value={{ user, setUser }}><main><Login /></main></AuthContext.Provider>;
  }

  return (
    <AuthContext.Provider value={{ user, setUser }}>
      <header>
        <nav className="wrap">
          <Logo />
          <div className={`links ${open ? 'open' : ''}`}>
            {LINKS.map(([text, to]) => <Link key={to} to={to} onClick={() => setOpen(false)}>{text}</Link>)}
            <Link to="/account" className="btn small">{!user ? 'Log in' : isAdmin ? 'Admin panel' : 'My orders'}</Link>
            <Link to="/order" className="btn small">Get Started</Link>
          </div>
          <button className="lang" onClick={toggleLang} aria-label={lang === 'en' ? 'हिंदी में देखें' : 'View in English'}>{lang === 'en' ? 'हिंदी' : 'English'}</button>
          <button className="menu" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <LuX /> : <LuMenu />}</button>
        </nav>
      </header>
      <main>{page}</main>
      <footer>
        <div className="wrap foot">
          <div><Logo /><p>Web Development & Coding Hub</p></div>
          <div className="stack"><b>Explore</b><Link to="/#types">Website types</Link><Link to="/#pricing">Pricing</Link><Link to="/order">Start a project</Link></div>
          <div className="stack reach">
            <b>Reach us</b>
            <a href={whatsapp(`Hello ${SITE.name}`)} target="_blank" rel="noreferrer"><LuPhone aria-hidden="true" />{SITE.whatsapp}</a>
            <a href={`mailto:${SITE.email}`}><LuMail aria-hidden="true" />{SITE.email}</a>
            <span><LuMapPin aria-hidden="true" />{SITE.address}</span>
          </div>
        </div>
        <p className="wrap copy">© {new Date().getFullYear()} {SITE.name}. </p>
      </footer>
      <a className="wa" href={whatsapp(`Hello ${SITE.name}, I want a website.`)} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"><FaWhatsapp /></a>
    </AuthContext.Provider>
  );
}