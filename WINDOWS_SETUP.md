# PayrollSync — Windows Setup Guide

## Prerequisites

- Node.js 20+ (https://nodejs.org)
- Git (optional)

## Quick Start (Windows Native)

```powershell
# 1. Install dependencies
npm install

# 2. Setup database
$env:DATABASE_URL="file:./prisma/dev.db"
npx prisma generate
npx prisma db push

# 3. Seed initial companies (auto-detected from payroll files too)
node scripts/seed.ts

# 4. Start the application
npm run dev
```

Open: http://localhost:3000

## Starting the File Watcher

In a second terminal:

```powershell
$env:WATCH_PATH="D:\"
$env:API_BASE="http://localhost:3000"
node scripts/watcher.mjs
```

The watcher will automatically:
- Monitor `D:\` and all subfolders recursively
- Detect new CSV, XLSX, XLS, TXT files
- Classify as payroll or bank file
- Import, validate and reconcile automatically
- Move processed files to `D:\Processed\` or `D:\Failed\`

## Environment Variables (.env file)

```
DATABASE_URL="file:./prisma/dev.db"
NEXTAUTH_SECRET="your-secret-key-change-this"
NEXTAUTH_URL="http://localhost:3000"
WATCH_PATH="D:\\"
PROCESSED_PATH="D:\\Processed"
FAILED_PATH="D:\\Failed"
DUPLICATES_PATH="D:\\Duplicates"
```

## Supported File Formats

### Payroll Files (auto-detected)
- **DATEV/LODAS format**: `lojo_YYYYMM_CLIENT_COMPANY_*.csv`
  - Semi-colon delimited
  - German number format (1.234,56)
  - Company name in header line 1
  - Month/year in header line 3
  - Column headers on line 5 (Pers.-Nr., Name, Auszahlungsbetrag, etc.)

### Bank Files (auto-detected)
- **Sparkasse CSV**: `*umsatz*.csv`
  - Semi-colon delimited
  - Columns: Auftragskonto, Buchungstag, Buchungstext, Verwendungszweck, Beguenstigter, Kontonummer/IBAN, BIC, Betrag, Waehrung

## Docker Setup

```bash
# Build and run with Docker Compose
PAYROLL_DRIVE_PATH="D:/" docker-compose up -d
```

## Production (PostgreSQL)

Change `.env`:
```
DATABASE_URL="postgresql://user:password@localhost:5432/payroll"
```

Then:
```bash
npx prisma migrate deploy
```

## Login

- Default admin: `admin@payrollsync.local` / `admin123`

## Architecture

```
PayrollSync/
├── app/                    # Next.js App Router pages + API routes
│   ├── page.tsx            # Enterprise dashboard
│   ├── import/             # File import interface
│   ├── payroll/            # Payroll records
│   ├── bank/               # Bank transactions
│   ├── reconciliation/     # Reconciliation center
│   ├── employees/          # Employee directory
│   ├── companies/          # Company management
│   ├── reports/            # Report generation
│   ├── audit/              # Audit trail
│   └── api/                # REST API endpoints
├── lib/
│   ├── engines/
│   │   ├── file-parser.ts          # CSV/XLSX parser with encoding support
│   │   ├── file-classifier.ts      # AI classification (payroll/bank)
│   │   ├── column-detector.ts      # Auto column mapping
│   │   ├── salary-detector.ts      # Salary term + period detection (DE/EN)
│   │   ├── name-matcher.ts         # Fuzzy name matching with confidence
│   │   ├── payroll-importer.ts     # Payroll import engine
│   │   ├── bank-importer.ts        # Bank import engine
│   │   └── reconciliation-engine.ts # AI matching engine
│   └── services/
│       └── ingest-service.ts       # File ingestion orchestrator
├── prisma/
│   ├── schema.prisma               # Database schema (SQLite/PostgreSQL)
│   └── dev.db                      # SQLite database
└── scripts/
    ├── watcher.mjs                 # File system watcher service
    ├── seed.ts                     # Sample company/user seeder
    └── import-samples.mjs          # Sample file importer
```
