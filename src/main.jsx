import { api } from './api.js';
import { PACKAGES, HOSTING } from './data/packages.js';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

const render = () => createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);

// Admin ke badle hue price website par bhi dikhein. Server na mile to file wale price.
api('/packages').then((d) => {
  for (const p of PACKAGES) {
    const row = d.packages.find((x) => x.code === p.code);
    if (row) Object.assign(p, { price: row.price, advance: row.advance_value });
  }
  HOSTING.price = d.domainHosting.price;
}).catch(() => {}).finally(render);
