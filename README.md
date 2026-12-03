# BuyBack Operations Portal

A web-based operations management portal developed for the Extension Department to register poultry batches, record catching results, verify operational records, and monitor monthly KPIs through interactive dashboards and reports.

## 🌐 Live Demo

**Application:** [Open BuyBack Operations Portal](https://buy-back-app.vercel.app/login)

### Demo Login Credentials

Use the following credentials to explore the application:

| Field | Details |
|---|---|
| Username | `MIS` |
| Password | `MIS123` |
| Access Level | KPIs & Report Only |

*Note: The demo account provides read-only access. Please do not enter confidential or real operational data.*

## Features

- **Batch Registration** – Register and manage poultry batches.
- **Catching Data Entry** – Record catching results and operational details.
- **Record Verification** – Review and verify catching records.
- **Batch Reports** – Generate batch reports and catching breakdowns.
- **KPI Dashboard** – Monitor monthly operational KPIs and performance summaries.
- **Metric Analysis** – Review detailed KPI breakdowns and monthly trends.
- **Data Management** – Google Sheets integration for data storage.
- **User Authentication** – Username and password-based authentication.
- **Role-Based Access** – Configurable report-only access for selected users.

## Technology Stack

- **Frontend:** Next.js 16 (App Router), React 19
- **Language:** TypeScript
- **Styling:** Tailwind CSS 4
- **Database / Data Storage:** PostgreSQL (`pg`) or Google Sheets via Google Apps Script
- **Build Tool:** Turbopack

## Requirements

- Node.js 20.9 or newer
- npm
- Access to a configured PostgreSQL database or Google Apps Script deployment

## Run Locally

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
cd BuyBack_App
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure environment variables

Create a `.env.local` file in the project root and configure the required database/API and authentication settings.

Refer to `.env.example` for the required environment variables.

### 4. Start the development server

```bash
npm run dev
```

### 5. Open the application

Visit [http://localhost:3000](http://localhost:3000).

The root route opens the login page. After authentication, users can access the operations portal and KPI dashboard at `/kpi`.

## Project Purpose

This project aims to streamline poultry batch operations, improve catching record management, simplify operational reporting, and provide better visibility into monthly performance through KPI monitoring.

---

**Developed for:** Extension Department  
**Project:** BuyBack Operations Portal
