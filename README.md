# Developer Chowk

React + Vite (frontend), Express (server/), PostgreSQL (Supabase).

## Render par deploy
1. Supabase mein **naya project** banao (MediWeb wala database mat use karna, table names same hain).
   Connect > Session pooler ka connection string copy karo.
2. Code GitHub par daalo. Render > New > Web Service.
3. Build command: `npm install --include=dev && npm run build && npm run db:init`
   Start command: `npm start`
4. Environment variables:
   - `DATABASE_URL`, `JWT_SECRET` (32+ characters), `ADMIN_EMAIL`, `ADMIN_PASSWORD` (10+ characters)
   - `NODE_ENV=production`, `TRUST_PROXY=1`, `NODE_VERSION=22`
5. Deploy ke baad `/account` par admin login karo, Settings mein UPI ID daalkar enable karo.

## Computer par chalana
`.env.example` ko `.env` naam se copy karke bharo, phir:

    npm install
    npm run db:init
    npm run server     # terminal 1
    npm run dev        # terminal 2

## Files
- `src/config.js` - naam, WhatsApp number, email, address
- `src/data/packages.js` - package features (price admin panel se badalta hai)
- `src/hindi.js` - Hindi text
