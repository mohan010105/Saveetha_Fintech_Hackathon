# Credit AI Explainability

A web app for credit officers to score loan applications with full SHAP-style
explainability, fairness monitoring across demographic groups, an audit log of
every decision, and a transparent model card.

## Stack

- **Monorepo**: pnpm workspace
- **Frontend** (`artifacts/credit-ai`): React + Vite + TypeScript + Tailwind v4,
  framer-motion, recharts, wouter, @tanstack/react-query, shadcn/ui
- **API** (`artifacts/api-server`): Express + TypeScript, deterministic
  explainable scoring model
- **Shared client** (`lib/api-client-react`): generated from
  `lib/api-spec/openapi.yaml` via Orval
- **DB** (`lib/db`): Drizzle ORM on Postgres (`DATABASE_URL` provided)

## Routes (frontend)

- `/` — Score loan: live debounced scoring, what-if sliders, lock-baseline
  ghost overlays, decision waterfall
- `/audit` — Audit log: KPI cards, 7-day trend, filterable & sortable table
  with expandable per-row contributions
- `/fairness` — Fairness report: overall fairness gauge, per-slice
  approval-rate bars (gender, age bucket)
- `/model` — Model card: version, features, metrics, confusion matrix,
  feature importance

## API endpoints

- `POST /api/predict` — score (with `persist:false` for live preview, `true` to
  record to audit log)
- `GET /api/audit-log` — paginated, filtered, sortable
- `GET /api/audit-log/summary` — KPIs + last 7 days
- `GET /api/fairness` — slice disparities
- `GET /api/model-info` — model card data

## Scoring model

Deterministic logistic model in `artifacts/api-server/src/lib/scoring.ts` with
exact additive feature contributions over: income, loan-to-income ratio, credit
score, DTI, and age. Final score = sigmoid(sum of contributions). Base rate =
0.5.

## Database

Single table: `audit_log` (uuid PK, jsonb `contributions`, applicant inputs,
decision metadata). Schema in `lib/db/src/schema/audit.ts`. Seeded with 120
synthetic decisions over the past 14 days, balanced across gender and age
buckets, so all dashboards are populated on first load.

## Theme

Dark by default (`html.dark` set in `main.tsx`). Glassmorphism cards over a
gradient mesh background. Tailwind v4 with HSL palette tokens in
`src/index.css`. No emojis anywhere.

## Auth

Single-user demo — no authentication. Synthetic data only.
