# BuyBack Operations Portal

A web portal for the Extension Department to register poultry batches, record catching results, verify records, and review operational reports and monthly KPIs.

## Features

- Batch registration and catching data entry
- Catching record verification
- Batch reports and breakdowns
- KPI dashboard with monthly summaries and metric breakdowns
- Google Sheets as the data store
- Username and password sign-in with configurable report-only access

## Tech stack

- Next.js 16 App Router and React 19
- TypeScript
- PostgreSQL (`pg`) or Google Apps Script connected to Google Sheets
- Tailwind CSS 4 and Turbopack

## Requirements

- Node.js 20.9 or newer
- npm
- Access to a configured PostgreSQL database or Google Sheets Apps Script deployment

## Run locally

1. Clone the repository and install dependencies:

   ```bash
   npm ci
   ```

2. Create `.env.local` in the project root. Add the required data store settings and login settings shown below.

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).

The root route opens the login page. After signing in, the app opens the operations portal. You can also visit `/kpi` directly after signing in.

## Environment variables

`.env*` files are ignored by Git. Keep real passwords, API keys, and database credentials out of commits.
