# Credit AI Explainability

A web app for credit officers to score loan applications from **transaction
behaviour**, with full SHAP-style explainability, fairness monitoring across
demographic groups, an audit log of every decision, and a transparent model
card.

## Stack

- **Monorepo**: pnpm workspace
- **Frontend** (`artifacts/credit-ai`): React + Vite + TypeScript + Tailwind v4,
  framer-motion, recharts, wouter, @tanstack/react-query, shadcn/ui
- **API** (`artifacts/api-server`): Express + TypeScript, deterministic
  rule-based scoring engine
- **Shared client** (`lib/api-client-react`): generated from
  `lib/api-spec/openapi.yaml` via Orval
- **DB** (`lib/db`): Drizzle ORM on Postgres (`DATABASE_URL` provided)

## Routes (frontend)

- `/` — Score loan: live debounced scoring, transaction-behaviour inputs,
  what-if sliders, lock-baseline ghost overlays, decision waterfall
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

## Scoring model (transaction-behaviour, v2)

Deterministic rule-based scorecard in `artifacts/api-server/src/lib/scoring.ts`.

Inputs (monthly): `income`, `expenses`, `savings`, `emi`, `creditUtilization`
(0..1), `missedPayments` (12-month count).

Derived ratios: `savingsRatio = savings/income`, `expenseRatio = expenses/income`,
`emiRatio = emi/income`.

Rules (raw score, base 300, clamped 300..900):
- `+100` if `savingsRatio > 0.30`
- `+80`  if `expenseRatio < 0.50`
- `+70`  if `emiRatio < 0.40`
- `+100` if `missedPayments == 0`
- `+80`  if `creditUtilization < 0.30`
- `-150` if `missedPayments > 2`
- `-100` if `creditUtilization > 0.70`
- `-120` if `expenseRatio > 0.80`

Decision: approved iff `rawScore >= 600`.
Normalised score: `(rawScore - 300) / 600 ∈ [0, 1]`, threshold `0.5`.
Contributions are returned in normalised units so they sum **exactly** to
`score - baseRate` (mathematically additive SHAP-style breakdown).

**Demographics (gender, age) are captured for audit/fairness only — never used
in scoring.**

## Database

Single table: `audit_log` (uuid PK, jsonb `contributions`, transaction inputs,
demographic metadata, decision metadata). Schema in `lib/db/src/schema/audit.ts`.
Seeded with 120 synthetic decisions over the past 14 days, balanced across
gender and age buckets, so all dashboards are populated on first load.

Re-seed with: `pnpm dlx tsx artifacts/api-server/src/scripts/seed.ts`.

## Theme

Dark by default (`html.dark` set in `main.tsx`). Glassmorphism cards over a
gradient mesh background. Tailwind v4 with HSL palette tokens in
`src/index.css`. No emojis anywhere.

## Auth

Single-user demo — no authentication. Synthetic data only.
