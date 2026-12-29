export { PACKAGES } from '../../src/data/packages.js';

export const SETTINGS = {
  domainHosting: {
    enabled: true,
    price: 1000,
    includes: ['Custom domain name', 'Website hosting', 'SSL certificate', 'Website deployment', 'Annual renewal management'],
    ownershipNote: 'The domain should be registered in the business owner’s name so that you keep ownership of it.',
    expiryPolicy: 'Renewal is never charged automatically. If hosting is not renewed by the renewal date, your website and SSL certificate may stop working until you pay and we restore it. If the domain itself lapses, the registrar may release it and someone else could register it.',
  },
  tax: {
    percent: 0,
    note: 'No tax is added unless it is shown as a separate line in your order summary.',
    exclusions: ['Content writing, photography and logo design', 'Paid third-party services such as a payment gateway, SMS or WhatsApp Business API', 'Custom features beyond the listed plan (quoted separately before work starts)'],
  },
  upi: {
    enabled: false, upiId: '', holderName: '', qrFile: null, dynamicQr: true,
    instructions: 'Scan the QR code using your preferred UPI application and complete the payment. After payment, submit your transaction reference number for verification.',
  },
  contact: { email: '', phone: '', whatsapp: '', address: 'Uttar Pradesh, India' },
};
