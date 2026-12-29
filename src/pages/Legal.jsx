import { useEffect } from 'react';
import { SITE } from '../config.js';

// Draft text: apne hisaab se check karke badal lena.
const DOCS = {
  terms: ['Terms', [
    'A package covers only the features listed in its plan. Anything extra is quoted before work starts.',
    'Payments are made by UPI and count only after we match them with our transaction history.',
    'Domain and hosting are optional, billed per year and never charged automatically. If not renewed, your website may stop working.',
  ]],
  privacy: ['Privacy Policy', [
    'We collect your name, email, mobile number, order details and the payment reference and screenshot you upload.',
    'We use this information to run your account, deliver your order, verify payments and reply to your messages.',
    'We use one cookie to keep you logged in. Your password is stored only as a hash.',
    'To ask about or delete your information, email us.',
  ]],
};

export default function Legal({ type }) {
  const [title, points] = DOCS[type];
  useEffect(() => { document.title = `${title} | ${SITE.name}`; }, [title]);
  return (
    <div className="wrap section narrow">
      <h1>{title}</h1>
      {points.map((p) => <p key={p} className="legal">{p}</p>)}
      <p className="legal"><a className="text-link" href={`mailto:${SITE.email}`}>{SITE.email}</a></p>
    </div>
  );
}