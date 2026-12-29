import { useEffect, useState } from 'react';
import { LuArrowRight, LuBadgeIndianRupee, LuSmartphone, LuCodeXml, LuQrCode, LuLayoutDashboard, LuLifeBuoy } from 'react-icons/lu';
import { api } from '../api.js';
import { SITE, inr, whatsapp } from '../config.js';
import { TYPES, GROUPS } from '../data/types.js';
import { PACKAGES } from '../data/packages.js';
import { Link } from '../router.jsx';
import Section from '../components/Section.jsx';
import Pricing from '../components/Pricing.jsx';

const CODE = [
  [['k', 'import'], [' { build } '], ['k', 'from'], [' '], ['s', "'developer-chowk'"], [';']],
  [],
  [['k', 'const'], [' website = '], ['f', 'build'], ['({']],
  [['  type: '], ['s', "'your business'"], [',']],
  [['  mobile: '], ['n', 'true'], [',']],
  [['  whatsapp: '], ['n', 'true'], [',']],
  [['  startingAt: '], ['n', '799']],
  [['});']],
  [],
  [['c', '// your shop, now online 🚀']],
];

const WHY = [
  [LuBadgeIndianRupee, 'Affordable plans', 'One-time website fee from ₹799. Domain and hosting stay optional.'],
  [LuSmartphone, 'Mobile first', 'Built to read well on the phones your customers use.'],
  [LuCodeXml, 'Clean code', 'A website made around your work, ready to grow with it.'],
  [LuQrCode, 'QR code included', 'Print it at your counter or card so people reach your site.'],
  [LuLayoutDashboard, 'Admin dashboard', 'Manage content and enquiries yourself (top plan).'],
  [LuLifeBuoy, 'Technical support', 'Message us on WhatsApp when something needs fixing.'],
];

const STEPS = [
  ['git init', 'Pick a package', 'Choose a plan, plus domain + hosting if you want it.'],
  ['git add .', 'Share your details', 'Tell us about your work and the pages you need.'],
  ['git commit', 'Pay the advance', 'We confirm the scope, then you pay the advance.'],
  ['git push', 'Go live', 'Review the website, pay the balance and launch.'],
];

const FAQ = [
  ['Which types of websites do you build?', 'E-commerce, service, corporate, portfolio, blog, news, e-learning, SaaS, booking, job portal, community and food ordering websites.'],
  ['Is every feature of a big website included in the price?', 'No. The price covers the features listed in the plan. Anything beyond that, such as a payment gateway or complex custom logic, is discussed and quoted before work starts.'],
  ['Is domain and hosting included in the package price?', 'No. It is a separate optional service billed per year.'],
  ['How do I pay?', 'By UPI. A payment counts only after we have matched it with our transaction history.'],
  ['What happens if hosting expires?', 'Nothing is auto-charged. If it is not renewed, your site may go offline until it is.'],
];

function ContactForm() {
  const send = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    api('/contact', { method: 'POST', body: d }).catch(() => {}); // admin panel mein bhi save
    window.open(whatsapp(`Hello ${SITE.name}\nName: ${d.name}\nContact: ${d.contact}\n\n${d.message}`), '_blank', 'noopener');
  };
  return (
    <form className="card form narrow" onSubmit={send}>
      <label>Your name<input name="name" required minLength={2} /></label>
      <label>Mobile number or email<input name="contact" required minLength={5} /></label>
      <label>Message<textarea name="message" rows={4} required minLength={5} /></label>
      <button className="btn">Send on WhatsApp</button>
      <p className="muted small-text">This opens WhatsApp with your message filled in. Press send there.</p>
    </form>
  );
}

export default function Home() {
  const [group, setGroup] = useState('All');
  useEffect(() => { document.title = `${SITE.name} | Web Development & Coding Hub`; }, []);
  const types = TYPES.filter((t) => group === 'All' || t.group === group);
  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <p className="tag">&gt; web development & coding hub<span className="cursor">_</span></p>
            <h1>Any website you need, <span>built at one chowk.</span></h1>
            <p className="lead">Online store, business profile, portfolio, booking or blog — Developer Chowk designs and codes it for you, starting at {inr(PACKAGES[0].price)}.</p>
            <div className="actions">
              <Link className="btn" to="/order">Start your project <LuArrowRight /></Link>
              <Link className="btn ghost" to="/#types">Explore 12 website types</Link>
            </div>
          </div>
          <div className="scene">
          <img className="float-logo" src="/logo.png" alt="" />
          <div className="window code">
            <div className="bar"><i /><i /><i /><span>website.js</span></div>
            <pre>{CODE.map((line, i) => (
              <code key={i} style={{ animationDelay: `${i * 0.12}s` }}><u>{i + 1}</u>{line.map((part, j) => (part.length === 2 ? <span key={j} className={part[0]}>{part[1]}</span> : part[0]))}</code>
            ))}</pre>
          </div>
          </div>
        </div>
      </section>

      <Section id="types" tag="websites" title="Choose what you want to build" intro="Twelve kinds of websites. Pick one and start your order.">
        <div className="tabs">{GROUPS.map((g) => <button key={g} aria-pressed={g === group} onClick={() => setGroup(g)}>{g}</button>)}</div>
        <div className="grid three">
          {types.map((t) => {
            const plan = PACKAGES.find((p) => p.code === t.plan);
            return (
              <article key={t.slug} className="card type">
                <div className="row"><t.Icon className="icon" /><span className="chip">{t.group}</span></div>
                <h3>{t.name}</h3>
                <p>{t.desc}</p>
                <p className="muted small-text">e.g. {t.examples}</p>
                <p className="from">from <b>{inr(plan.price)}</b></p>
                <div className="row">
                  <Link to={`/order?plan=${t.plan}&type=${t.slug}`} className="btn small ghost">Order</Link>
                </div>
              </article>
            );
          })}
        </div>
      </Section>

      <Section id="why" tag="why us" title="Why Developer Chowk?">
        <div className="grid three">{WHY.map(([Icon, title, text]) => <div key={title} className="card"><Icon className="icon" /><h3>{title}</h3><p className="muted">{text}</p></div>)}</div>
      </Section>

      <Section id="pricing" tag="pricing" title="Simple packages" intro="Domain and hosting are always a separate choice.">
        <Pricing />
      </Section>

      <Section id="how" tag="process" title="How it works">
        <ol className="grid four steps">{STEPS.map(([cmd, t, d]) => <li key={cmd} className="card"><code>$ {cmd}</code><h3>{t}</h3><p className="muted">{d}</p></li>)}</ol>
      </Section>

      <Section id="faq" tag="faq" title="Frequently asked questions">
        <div className="narrow">{FAQ.map(([q, a]) => <details key={q} className="card"><summary>{q}</summary><p className="muted">{a}</p></details>)}</div>
      </Section>

      <Section id="contact" tag="contact" title="Let's talk about your website">
        <ContactForm />
      </Section>
    </>
  );
}
