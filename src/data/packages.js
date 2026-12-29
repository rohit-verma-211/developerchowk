export const PACKAGES = [
  {
    code: 'starter', name: 'Starter Website', file: 'starter.js', price: 799, advance: 500,
    tagline: 'A clean online identity for freelancers, shops and local services.',
    features: ['Professional information website', 'Your name / brand and logo', 'About and services sections', 'Address and contact details', 'Photo or work gallery', 'Enquiry via WhatsApp button', 'Mobile-responsive design', 'QR code linking to your website'],
  },
  {
    code: 'content', name: 'Website + Content Manager', file: 'manager.js', price: 1999, advance: 1000, popular: true,
    tagline: 'For catalogues, menus and blogs that change often.',
    features: ['Everything in Starter Website', 'Product / service / post listing', 'Add, edit and delete items', 'Categories for your listings', 'Availability or publish status', 'Search on your website', 'Last-updated date', 'Simple management screen'],
  },
  {
    code: 'admin', name: 'Website + Admin Dashboard', file: 'dashboard.js', price: 4999, advance: 1000,
    tagline: 'For businesses that run orders, bookings or members online.',
    features: ['Everything in Starter Website', 'Secure admin login', 'Complete admin dashboard', 'Content and listing management', 'Business profile management', 'Dashboard analytics', 'Update history', 'Customer enquiry management', 'Website content management'],
  },
];

export const HOSTING = {
  price: 1000,
  includes: ['Custom domain name', 'Website hosting', 'SSL certificate', 'Website deployment', 'Annual renewal management'],
  ownership: 'The domain should be registered in your name so that you keep ownership of it.',
  expiry: 'Renewal is never charged automatically. If hosting is not renewed by the renewal date, your website and SSL certificate may stop working until you pay and we restore it. If the domain itself lapses, the registrar may release it and someone else could register it.',
};

export const EXCLUSIONS = [
  'Content writing, photography and logo design',
  'Paid third-party services: payment gateway, SMS, WhatsApp Business API',
  'Custom features beyond the listed plan (quoted separately before work starts)',
];

export const quote = (pkg, wantsHosting) => {
  const total = pkg.price + (wantsHosting ? HOSTING.price : 0);
  return { total, advance: Math.min(pkg.advance, total), balance: total - Math.min(pkg.advance, total) };
};
