# Dxchange Admin

Standalone administrator mobile app for Dubai Exchange operations.

## Included
- Email/password administrator sign-in (no customer registration)
- Mandatory `admin_users` allowlist check before loading any admin screen
- Operations overview
- KYC review and private document access
- Deposit verification using `admin_process_fund_request`
- Transfer processing using `admin_process_remittance_transfer`
- Payout confirmation using `admin_confirm_manual_payout`

## Configuration
Copy `.env.example` to `.env` and set:
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` (or the project's publishable key)

Never place a Supabase service-role or secret key in this mobile app.

## Run locally
```bash
npm install
npx expo start
```

## Android preview build
1. Create a separate Expo/EAS project for this app.
2. Run `eas init` from this directory and save the new project ID in `app.json` under `expo.extra.eas.projectId`.
3. Configure the two public Supabase environment variables in the EAS project.
4. Run `eas build --platform android --profile preview`.

The app shares the existing Supabase backend with the customer app. Queue access and private document access depend on the existing administrator RLS and Storage policies. Test using an authorised account before distributing the APK.
