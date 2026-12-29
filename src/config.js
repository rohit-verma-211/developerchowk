// Apni details yahan badlo — poori site yahin se padhti hai.
export const SITE = {
  name: 'Developer Chowk',
  whatsapp: '8595733211',
  email: 'developerchowk.com@gmail.com',
  address: 'Delhi, India',
};

export const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
export const whatsapp = (text = '') => `https://wa.me/91${SITE.whatsapp}?text=${encodeURIComponent(text)}`;