# Dubai Exchange — Website Starter

A responsive Vite + React website concept for a Dubai-based currency exchange and international remittance brand.

## Included
- Premium dark / gold responsive landing page
- AED conversion calculator with sample reference rates
- Destination currency selector
- Transfer tracking demo interface
- Login and send-transfer preview modals
- Admin operations dashboard preview
- Vercel configuration

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
npm run preview
```

## Deploy to Vercel
1. Import this GitHub repository into Vercel.
2. Keep the framework preset as **Vite**.
3. Use `npm run build` as the build command and `dist` as the output directory.
4. Deploy.

## Important launch requirements
This repository is a **frontend prototype**, not a live remittance platform. Currency rates are illustrative sample values and must be replaced with a licensed, reliable FX-rate source and approved pricing logic. Login, customer onboarding, KYC/AML checks, beneficiary management, transfer tracking, admin access, notifications and payments are visual/demo interfaces only. No real transfers or payments are processed.

Before accepting customers or funds, connect a secure backend, identity and compliance workflows, approved banking/payment partners, audit logging, role-based admin access, privacy/terms disclosures and security monitoring. Have all regulatory and legal requirements reviewed for the operating entity and jurisdictions.

## Project structure
- `src/App.jsx` — page and demo interactions
- `src/styles.css` — responsive visual design
- `src/main.jsx` — React entry point
- `vercel.json` — Vercel build configuration
