# Dubai Exchange Android app

Native Expo / React Native Android application. This app is kept in `android-app/` and does not replace the existing website.

## Connected backend

Uses the existing Supabase project and existing tables: `profiles`, `wallet_accounts`, `kyc_submissions`, `beneficiaries`, `fx_rates`, `remittance_transfers`, `wallet_transactions`, and `fund_requests`.

## Local setup

1. Install Node.js 20+ and the latest Expo tooling.
2. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to the existing project's URL and public/anon key. Never use a service-role key in the app.
3. Run `npm install` inside `android-app/`.
4. Run `npx expo start` and open it with Expo Go on an Android device.

## Build an installable APK

1. Run `npx eas-cli login` and `npx eas-cli build:configure` inside `android-app/`.
2. Allow EAS to assign a project ID; this updates `app.json`.
3. Run `npx eas-cli build --platform android --profile preview`.
4. Download the APK from the EAS build page and install it on an Android phone.

The APK build requires the owner's Expo/EAS account and signing credentials. No signing credentials or secret backend keys are stored in this repository.

## Important operational safeguards

- Transfers are submitted as pending requests. The app does not deduct wallet funds or mark transfers paid.
- Deposits remain pending until an administrator verifies them. The app does not credit a wallet directly.
- KYC and beneficiary submissions use the existing Supabase tables and storage bucket names.
- Final exchange rates must exist as active rows in `fx_rates`; otherwise the app blocks transfer submission.
- Administrator payout and wallet adjustments remain in the secured admin workflow, not exposed as customer actions.
