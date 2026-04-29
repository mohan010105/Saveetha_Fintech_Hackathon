// Deterministic, explainable credit scoring "model".
// We use a hand-tuned logistic model with per-feature contributions so that
// the SHAP-style explanation is exact (sum of contributions == logit - bias).
// This is a stand-in for a real ML model; it is deterministic, fast, and the
// contributions are mathematically correct (each is the feature's signed
// effect on the log-odds of approval).

const BASE_LOGIT = 0; // base log-odds of approval before any feature contributes
export const BASE_RATE = sigmoid(BASE_LOGIT); // 0.5

export const FEATURE_LABELS: Record<string, string> = {
  income: "Income",
  loanAmount: "Loan Amount",
  loanToIncome: "Loan / Income",
  creditScore: "Credit Score",
  dti: "Debt-to-Income",
  age: "Age",
};

export interface ScoringInput {
  income: number;
  loanAmount: number;
  creditScore: number;
  dti: number;
  age: number;
}

export interface Contribution {
  feature: string;
  label: string;
  value: number;
  contribution: number;
}

export interface ScoringResult {
  score: number; // probability of approval
  decision: "approved" | "rejected";
  confidence: number; // distance from 0.5, scaled to 0..1
  explanation: string;
  baseRate: number;
  contributions: Contribution[];
}

function sigmoid(x: number): number {
  if (x >= 0) {
    const z = Math.exp(-x);
    return 1 / (1 + z);
  }
  const z = Math.exp(x);
  return z / (1 + z);
}

function clamp(x: number, lo: number, hi: number): number {
  if (Number.isNaN(x) || !Number.isFinite(x)) return lo;
  return Math.max(lo, Math.min(hi, x));
}

// Per-feature contribution functions return signed log-odds adjustments.
// Tuned so that realistic inputs produce realistic spreads.
function contribIncome(income: number): number {
  // higher income -> small positive bump, capped
  const i = clamp(income, 0, 5_000_000);
  // 1.0 contribution at ~1.5M, asymptote ~+1.5
  return 1.5 * (1 - Math.exp(-i / 1_200_000));
}

function contribLoanToIncome(loanAmount: number, income: number): number {
  // Loan size relative to income. Spec rule: loan_amount <= 0.4 * income -> approval
  const inc = Math.max(income, 1);
  const ratio = clamp(loanAmount / inc, 0, 10);
  if (ratio <= 0.4) return 0.9 - ratio; // small reward for low ratios
  // increasingly negative beyond 0.4
  return 0.9 - 0.4 - (ratio - 0.4) * 1.4;
}

function contribCreditScore(creditScore: number): number {
  // 300..900. Center at 700, slope so 800+ is strongly positive.
  const cs = clamp(creditScore, 300, 900);
  return (cs - 700) / 80; // -5 at 300, +2.5 at 900
}

function contribDti(dti: number): number {
  // 0..2. Lower is better. 0.36 is the FICO comfort threshold.
  const d = clamp(dti, 0, 2);
  if (d <= 0.36) return 0.4 - d * 0.5;
  return 0.4 - 0.36 * 0.5 - (d - 0.36) * 3.0; // sharply negative
}

function contribAge(age: number): number {
  // mild bell curve favoring 30..55
  const a = clamp(age, 18, 100);
  const center = 42;
  const spread = 18;
  return 0.4 * Math.exp(-((a - center) ** 2) / (2 * spread * spread)) - 0.2;
}

export function scoreLoan(input: ScoringInput): ScoringResult {
  const income = clamp(input.income, 0, 1e8);
  const loanAmount = clamp(input.loanAmount, 0, 1e8);
  const creditScore = clamp(input.creditScore, 300, 900);
  const dti = clamp(input.dti, 0, 2);
  const age = clamp(input.age, 18, 100);

  const contribsRaw: Contribution[] = [
    {
      feature: "income",
      label: FEATURE_LABELS.income,
      value: income,
      contribution: contribIncome(income),
    },
    {
      feature: "loanToIncome",
      label: FEATURE_LABELS.loanToIncome,
      value: income > 0 ? loanAmount / income : 0,
      contribution: contribLoanToIncome(loanAmount, income),
    },
    {
      feature: "creditScore",
      label: FEATURE_LABELS.creditScore,
      value: creditScore,
      contribution: contribCreditScore(creditScore),
    },
    {
      feature: "dti",
      label: FEATURE_LABELS.dti,
      value: dti,
      contribution: contribDti(dti),
    },
    {
      feature: "age",
      label: FEATURE_LABELS.age,
      value: age,
      contribution: contribAge(age),
    },
  ];

  // Round for stability across re-runs
  const contributions = contribsRaw.map((c) => ({
    ...c,
    contribution: Math.round(c.contribution * 1000) / 1000,
  }));

  const logit =
    BASE_LOGIT + contributions.reduce((s, c) => s + c.contribution, 0);
  const score = sigmoid(logit);
  const decision = score >= 0.5 ? "approved" : "rejected";
  // Confidence: how far from the decision boundary, scaled
  const confidence = Math.min(1, Math.abs(score - 0.5) * 2);

  const explanation = buildExplanation(decision, contributions);

  return {
    score: Math.round(score * 10000) / 10000,
    decision,
    confidence: Math.round(confidence * 10000) / 10000,
    explanation,
    baseRate: BASE_RATE,
    contributions,
  };
}

function buildExplanation(
  decision: "approved" | "rejected",
  contributions: Contribution[],
): string {
  const sorted = [...contributions].sort(
    (a, b) => Math.abs(b.contribution) - Math.abs(a.contribution),
  );
  const top = sorted.slice(0, 3);
  const phrase = (c: Contribution) => {
    const dir = c.contribution >= 0 ? "supports approval" : "weighs against approval";
    return `${c.label} ${dir}`;
  };
  const head =
    decision === "approved"
      ? "Application approved."
      : "Application rejected.";
  return `${head} Largest drivers: ${top.map(phrase).join("; ")}.`;
}
