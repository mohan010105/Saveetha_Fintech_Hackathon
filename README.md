# Focus-Buddy: Credit AI Explainability Platform

A comprehensive web application for credit officers to score loan applications based on transaction behavior, with full SHAP-style explainability, fairness monitoring across demographic groups, complete audit logging, and transparent model cards.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Getting Started](#getting-started)
- [API Documentation](#api-documentation)
- [Development](#development)
- [Building](#building)
- [Contributing](#contributing)
- [License](#license)

---

## Features

✨ **Core Capabilities**
- 🎯 **Live Loan Scoring** — Real-time debounced scoring with transaction-behavior inputs
- 📊 **SHAP-Style Explainability** — Decision waterfall visualization with detailed contribution breakdown
- ⚖️ **Fairness Monitoring** — Slice-based fairness analysis across demographic groups (gender, age)
- 📋 **Audit Logging** — Complete audit trail of every scoring decision with filtering and sorting
- 🏷️ **Model Card** — Transparent model information including version, metrics, and feature importance
- 🎮 **What-If Analysis** — Interactive sliders for scenario exploration with baseline overlays

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS v4, Framer Motion, Recharts, shadcn/ui |
| **Backend** | Express.js, TypeScript, Deterministic Rule-Based Scoring |
| **Client Library** | React Query (@tanstack/react-query), Orval-generated API client |
| **Database** | PostgreSQL with Drizzle ORM |
| **Monorepo Management** | pnpm workspaces |
| **Build Tools** | TypeScript, Prettier, Vite |

---

## Project Structure

```
Focus-Buddy/
├── artifacts/                          # Production applications
│   ├── api-server/                     # Express API server
│   │   ├── src/
│   │   │   ├── app.ts                  # Express app configuration
│   │   │   ├── index.ts                # Server entry point
│   │   │   ├── lib/
│   │   │   │   ├── logger.ts           # Logging utility
│   │   │   │   ├── modelInfo.ts        # Model information service
│   │   │   │   └── scoring.ts          # Deterministic scoring engine
│   │   │   ├── middlewares/            # Express middlewares
│   │   │   └── routes/
│   │   │       ├── audit.ts            # Audit log endpoints
│   │   │       ├── fairness.ts         # Fairness analysis endpoints
│   │   │       ├── health.ts           # Health check endpoint
│   │   │       ├── index.ts            # Route aggregation
│   │   │       ├── model.ts            # Model info endpoints
│   │   │       └── predict.ts          # Prediction/scoring endpoint
│   │   ├── scripts/
│   │   │   └── seed.ts                 # Database seeding scripts
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── build.mjs
│   │
│   ├── credit-ai/                      # React frontend application
│   │   ├── src/
│   │   │   ├── App.tsx                 # Root component
│   │   │   ├── main.tsx                # Application entry point
│   │   │   ├── index.css               # Global styles
│   │   │   ├── components/
│   │   │   │   ├── AppShell.tsx        # Main app layout
│   │   │   │   ├── ContributionsBar.tsx # Contribution visualization
│   │   │   │   ├── ScoreGauge.tsx      # Score display component
│   │   │   │   ├── Waterfall.tsx       # Explainability waterfall chart
│   │   │   │   └── ui/                 # shadcn/ui components
│   │   │   │       ├── button.tsx
│   │   │   │       ├── card.tsx
│   │   │   │       ├── accordion.tsx
│   │   │   │       └── ...             # Additional UI components
│   │   │   ├── pages/
│   │   │   │   ├── ScoreLoan.tsx       # Main scoring interface
│   │   │   │   ├── AuditLog.tsx        # Audit log view
│   │   │   │   ├── Fairness.tsx        # Fairness analysis view
│   │   │   │   ├── Model.tsx           # Model card view
│   │   │   │   └── not-found.tsx       # 404 page
│   │   │   ├── hooks/
│   │   │   │   ├── use-mobile.tsx      # Mobile detection hook
│   │   │   │   └── use-toast.ts        # Toast notification hook
│   │   │   └── lib/
│   │   │       ├── format.ts           # Formatting utilities
│   │   │       └── utils.ts            # General utilities
│   │   ├── public/                     # Static assets
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── vite.config.ts
│   │   ├── components.json
│   │   └── index.html
│   │
│   └── mockup-sandbox/                 # Mockup preview environment
│       ├── src/
│       │   ├── App.tsx
│       │   ├── main.tsx
│       │   ├── index.css
│       │   ├── components/
│       │   │   ├── mockups/            # Mockup components
│       │   │   └── ui/
│       │   ├── hooks/
│       │   └── lib/
│       ├── package.json
│       ├── tsconfig.json
│       ├── vite.config.ts
│       ├── mockupPreviewPlugin.ts
│       ├── components.json
│       └── index.html
│
├── lib/                                # Shared libraries & configurations
│   ├── api-client-react/               # Generated API client for React
│   │   ├── src/
│   │   │   ├── index.ts                # Client exports
│   │   │   ├── custom-fetch.ts         # Custom fetch wrapper
│   │   │   └── generated/
│   │   │       ├── api.ts              # Generated API methods
│   │   │       └── api.schemas.ts      # Generated TypeScript schemas
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   ├── api-spec/                       # OpenAPI specification
│   │   ├── openapi.yaml                # API specification
│   │   ├── orval.config.ts             # Code generation config
│   │   └── package.json
│   │
│   ├── api-zod/                        # Zod validation schemas
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   └── generated/
│   │   │       ├── api.ts              # Generated Zod schemas
│   │   │       └── types/              # Type definitions
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── db/                             # Database layer
│       ├── src/
│       │   ├── index.ts                # Database exports
│       │   └── schema/
│       │       ├── index.ts            # Schema aggregation
│       │       └── audit.ts            # Audit table schema
│       ├── drizzle.config.ts           # Drizzle ORM config
│       ├── package.json
│       └── tsconfig.json
│
├── scripts/                            # Utility scripts
│   ├── src/
│   │   └── hello.ts                    # Example script
│   ├── post-merge.sh                   # Git post-merge hook
│   ├── package.json
│   └── tsconfig.json
│
├── attached_assets/                    # Documentation & credentials
│   └── ...                             # (Keep sensitive files out of version control)
│
├── Root Configuration Files
│   ├── package.json                    # Workspace root configuration
│   ├── pnpm-workspace.yaml             # pnpm workspace definition
│   ├── pnpm-lock.yaml                  # Lock file (auto-generated)
│   ├── tsconfig.json                   # Root TypeScript config
│   ├── tsconfig.base.json              # Base TypeScript config
│   └── replit.md                       # Replit deployment guide
```

---

## Prerequisites

- **Node.js** (v18 or higher)
- **pnpm** (v8 or higher) — [Install pnpm](https://pnpm.io/installation)
- **PostgreSQL** (v12 or higher)
- **Git**

### Verify Installation

```bash
node --version      # Should be v18+
pnpm --version      # Should be v8+
psql --version      # Should be v12+
```

---

## Installation

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/focus-buddy.git
cd focus-buddy
```

### 2. Install Dependencies

```bash
pnpm install
```

The workspace will automatically install dependencies for all packages using pnpm's workspace features.

### 3. Environment Configuration

Create a `.env` file in the root directory with the following variables:

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/focus_buddy

# API Server
PORT=3000
NODE_ENV=development

# Frontend
VITE_API_URL=http://localhost:3000/api
```

### 4. Database Setup

```bash
cd lib/db
pnpm run migrate          # Run migrations
pnpm run seed             # Seed sample data (optional)
```

---

## Getting Started

### Development Mode

Run all services in development mode:

```bash
pnpm build              # Ensure TypeScript types are built
pnpm dev                # Start all services with hot-reload
```

**Individual Services:**

```bash
# Start API server (port 3000)
pnpm -r --filter api-server run dev

# Start frontend (port 5173)
pnpm -r --filter credit-ai run dev

# Start mockup sandbox (port 5174)
pnpm -r --filter mockup-sandbox run dev
```

### Access the Application

- **Frontend**: http://localhost:5173
- **API Server**: http://localhost:3000
- **Mockup Sandbox**: http://localhost:5174

---

## API Documentation

### Core Endpoints

#### **POST** `/api/predict` — Score a Loan

Request body:
```json
{
  "income": 50000,
  "expenses": 15000,
  "savings": 8000,
  "emi": 5000,
  "creditUtilization": 0.45,
  "missedPayments": 0,
  "persist": true
}
```

Response:
```json
{
  "score": 720,
  "decision": "APPROVE",
  "contributions": {
    "income": 50,
    "savings": 100,
    "emiRatio": -30
  }
}
```

#### **GET** `/api/audit-log` — Retrieve Audit Log

Query parameters:
- `limit` (default: 20)
- `offset` (default: 0)
- `filter` (optional)
- `sortBy` (default: createdAt)

#### **GET** `/api/audit-log/summary` — Get KPIs

Returns KPI cards and 7-day trend data.

#### **GET** `/api/fairness` — Fairness Analysis

Returns slice-based approval rates by demographic group.

#### **GET** `/api/model-info` — Model Card

Returns model metadata, metrics, and feature importance.

---

## Development

### Type Checking

```bash
pnpm typecheck          # Check all TypeScript files
pnpm typecheck:libs     # Check only library files
```

### Code Formatting

```bash
pnpm prettier --write .   # Format all files
```

### Building

```bash
pnpm build              # Build all packages
```

Output directories:
- `artifacts/api-server/dist` — API server bundle
- `artifacts/credit-ai/dist` — Frontend bundle
- `artifacts/mockup-sandbox/dist` — Mockup sandbox bundle

---

## Project Highlights

### Scoring Engine

The deterministic rule-based scoring engine (`lib/scoring.ts`) uses monthly transaction behavior:

**Inputs:**
- `income`, `expenses`, `savings`, `emi`, `creditUtilization` (0..1), `missedPayments` (12-month)

**Derived Ratios:**
- `savingsRatio = savings / income`
- `expenseRatio = expenses / income`
- `emiRatio = emi / income`

**Score Range:** 300–900 (base: 300, clamped)

### Explainability

All decisions include contribution scores showing how each feature influenced the final score — similar to SHAP values.

### Fairness

The system monitors approval rates across demographic slices (gender, age) to identify and flag potential disparities.

---

## Contributing

1. **Create a branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make changes and commit**
   ```bash
   git add .
   git commit -m "feat: describe your changes"
   ```

3. **Push and create a pull request**
   ```bash
   git push origin feature/your-feature-name
   ```

4. **Ensure TypeScript and tests pass**
   ```bash
   pnpm typecheck
   pnpm build
   ```

---

## License

MIT © 2024 Focus-Buddy Contributors

---

## Support

For questions, issues, or feedback, please open an issue on GitHub or contact the development team.

---

**Last Updated:** May 2024
