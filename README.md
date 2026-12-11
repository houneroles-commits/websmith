# Websmith — International Website Marketplace & Escrow Platform

Websmith is a two-sided marketplace where clients post website projects and admin-vetted developers apply, get hired, build the site in real-time project rooms, and get paid through Stripe Connect escrow.

## Architecture
- **Frontend (`client/`)**: React 19 + Vite + Tailwind CSS v4 + React Router. Strict three-color identity (`#1C1C1E` Charcoal, `#FAF7F2` Warm White, `#FF5A1F` Performance Orange) with full light/dark mode, `Fraunces` display typography + `Plus Jakarta Sans` body + `JetBrains Mono` metrics.
- **Backend (`server/`)**: Node.js + Express + `ws` WebSockets + Zod validation + Helmet + Rate Limiting + CSRF protection + AES-256-GCM encryption helpers + Stripe Connect & Escrow service.
- **Database**: PostgreSQL (`pg` Pool when `DATABASE_URL` is configured, or embedded PostgreSQL via `@electric-sql/pglite` locally with zero external setup).

## Quick Start

1. **Copy environment config:**
   ```bash
   cp .env.example .env
   ```
2. **Install dependencies:**
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```
3. **Run migrations & seed demo data:**
   ```bash
   npm run migrate
   npm run seed
   ```
4. **Start API + WebSocket server & Vite frontend:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:4000`

## Demo Accounts (Password: `Password123!`)
- **Client**: `client@websmith.dev` (Elena Vance, Vance Architecture Studio)
- **Developer (Vetted)**: `dev@websmith.dev` (Marcus Lindqvist, Stockholm)
- **Developer (Pending Vetting)**: `pending@websmith.dev` (Liam O'Connor, Dublin)
- **Admin**: `admin@websmith.dev` (Claire Moreau, Websmith Ops)
- **Promo Codes**: `FORGE15` (15% off), `WELCOME100` ($100 off)

## Running Tests
```bash
npm test
```
