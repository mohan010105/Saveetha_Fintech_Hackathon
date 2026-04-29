// Transaction-behaviour credit scoring.
//
// Scoring rules (raw, 300..900):
//   start at 300
//   +100  if savings_ratio   > 0.30
//   +80   if expense_ratio   < 0.50
//   +70   if emi_ratio       < 0.40
//   +100  if missed_payments == 0
//   +80   if credit_utilization < 0.30
//   -150  if missed_payments > 2
//   -100  if credit_utilization > 0.70
//   -120  if expense_ratio   > 0.80
//   clamp [300, 900]
//
// Decision: approved iff raw >= 600.
// Normalised score: (raw - 300) / 600 ∈ [0, 1]. Threshold = 0.5.
// Contributions are in normalised units (delta / 600), so they sum to
// (rawScore - 300) / 600 = score (exact, additive SHAP-style breakdown).

const RAW_BASE = 300;
const RAW_RANGE = 600;
const RAW_THRESHOLD = 600;

export const BASE_RATE = 0; // (300 - 300) / 600
export const THRESHOLD = (RAW_THRESHOLD - RAW_BASE) / RAW_RANGE; // 0.5

export const FEATURE_LABELS = {
  savingsRatio: "Savings Ratio",
  expenseRatio: "Expense Ratio",
  emiRatio: "EMI Ratio",
  creditUtilization: "Credit Utilisation",
  missedPayments: "Missed Payments",
} as const;

export interface ScoringInput {
  income: number;
  expenses: number;
  savings: number;
  emi: number;
  creditUtilization: number;
  missedPayments: number;
}

export interface Contribution {
  feature: string;
  label: string;
  value: number;
  contribution: number;
  reasons: string[];
}

export interface ScoringResult {
  score: number;
  rawScore: number;
  decision: "approved" | "rejected";
  confidence: number;
  explanation: string;
  baseRate: number;
  threshold: number;
  contributions: Contribution[];
}

function clamp(x: number, lo: number, hi: number): number {
  if (Number.isNaN(x) || !Number.isFinite(x)) return lo;
  return Math.max(lo, Math.min(hi, x));
}

function safeRatio(num: number, denom: number): number {
  if (!Number.isFinite(num) || !Number.isFinite(denom) || denom <= 0) return 0;
  return num / denom;
}

export function scoreLoan(input: ScoringInput): ScoringResult {
  const income = clamp(input.income, 0, 1e9);
  const expenses = clamp(input.expenses, 0, 1e9);
  const savings = clamp(input.savings, 0, 1e9);
  const emi = clamp(input.emi, 0, 1e9);
  const cu = clamp(input.creditUtilization, 0, 1);
  const missed = clamp(input.missedPayments, 0, 99);

  const savingsRatio = safeRatio(savings, income);
  const expenseRatio = safeRatio(expenses, income);
  const emiRatio = safeRatio(emi, income);

  type Bucket = {
    feature: keyof typeof FEATURE_LABELS;
    value: number;
    points: number;
    reasons: string[];
  };

  const buckets: Record<keyof typeof FEATURE_LABELS, Bucket> = {
    savingsRatio: { feature: "savingsRatio", value: savingsRatio, points: 0, reasons: [] },
    expenseRatio: { feature: "expenseRatio", value: expenseRatio, points: 0, reasons: [] },
    emiRatio: { feature: "emiRatio", value: emiRatio, points: 0, reasons: [] },
    creditUtilization: { feature: "creditUtilization", value: cu, points: 0, reasons: [] },
    missedPayments: { feature: "missedPayments", value: missed, points: 0, reasons: [] },
  };

  // Positive rules
  if (savingsRatio > 0.3) {
    buckets.savingsRatio.points += 100;
    buckets.savingsRatio.reasons.push("Savings ratio above 30% (+100)");
  } else {
    buckets.savingsRatio.reasons.push("Savings ratio at or below 30% (no bonus)");
  }

  if (expenseRatio < 0.5) {
    buckets.expenseRatio.points += 80;
    buckets.expenseRatio.reasons.push("Expense ratio below 50% (+80)");
  }

  if (emiRatio < 0.4) {
    buckets.emiRatio.points += 70;
    buckets.emiRatio.reasons.push("EMI ratio below 40% (+70)");
  } else {
    buckets.emiRatio.reasons.push("EMI ratio at or above 40% (no bonus)");
  }

  if (missed === 0) {
    buckets.missedPayments.points += 100;
    buckets.missedPayments.reasons.push("No missed payments in last 12 months (+100)");
  }

  if (cu < 0.3) {
    buckets.creditUtilization.points += 80;
    buckets.creditUtilization.reasons.push("Credit utilisation below 30% (+80)");
  }

  // Penalty rules
  if (missed > 2) {
    buckets.missedPayments.points -= 150;
    buckets.missedPayments.reasons.push(`${missed} missed payments — heavy penalty (-150)`);
  } else if (missed > 0) {
    buckets.missedPayments.reasons.push(`${missed} missed payment(s) recorded`);
  }

  if (cu > 0.7) {
    buckets.creditUtilization.points -= 100;
    buckets.creditUtilization.reasons.push("Credit utilisation above 70% (-100)");
  }

  if (expenseRatio > 0.8) {
    buckets.expenseRatio.points -= 120;
    buckets.expenseRatio.reasons.push("Expense ratio above 80% (-120)");
  } else if (expenseRatio >= 0.5) {
    buckets.expenseRatio.reasons.push("Expense ratio between 50% and 80% (no bonus)");
  }

  const order: Array<keyof typeof FEATURE_LABELS> = [
    "savingsRatio",
    "expenseRatio",
    "emiRatio",
    "creditUtilization",
    "missedPayments",
  ];

  const totalPoints = order.reduce((s, k) => s + buckets[k].points, 0);
  const rawClamped = clamp(RAW_BASE + totalPoints, RAW_BASE, RAW_BASE + RAW_RANGE);
  // Distribute clamping evenly so contributions sum *exactly* to score - baseRate.
  const usableTotalPoints = rawClamped - RAW_BASE;
  const adjustment =
    totalPoints !== 0 && totalPoints !== usableTotalPoints
      ? usableTotalPoints / totalPoints
      : 1;

  const contributions: Contribution[] = order.map((key) => {
    const b = buckets[key];
    const adjustedPoints = b.points * adjustment;
    return {
      feature: b.feature,
      label: FEATURE_LABELS[key],
      value: roundFor(key, b.value),
      contribution: round3(adjustedPoints / RAW_RANGE),
      reasons: b.reasons,
    };
  });

  const score = round4(
    contributions.reduce((s, c) => s + c.contribution, BASE_RATE),
  );
  const decision = score >= THRESHOLD ? "approved" : "rejected";
  const confidence = round4(Math.min(1, Math.abs(score - THRESHOLD) * 2));

  const explanation = buildExplanation(decision, contributions, rawClamped);

  return {
    score,
    rawScore: Math.round(rawClamped),
    decision,
    confidence,
    explanation,
    baseRate: BASE_RATE,
    threshold: THRESHOLD,
    contributions,
  };
}

function round3(x: number): number {
  return Math.round(x * 1000) / 1000;
}
function round4(x: number): number {
  return Math.round(x * 10000) / 10000;
}
function roundFor(key: keyof typeof FEATURE_LABELS, v: number): number {
  if (key === "missedPayments") return Math.round(v);
  return Math.round(v * 10000) / 10000;
}

function buildExplanation(
  decision: "approved" | "rejected",
  contributions: Contribution[],
  rawScore: number,
): string {
  const sorted = [...contributions].sort(
    (a, b) => Math.abs(b.contribution) - Math.abs(a.contribution),
  );
  const top = sorted.slice(0, 3).filter((c) => Math.abs(c.contribution) > 1e-6);
  const phrase = (c: Contribution) => {
    if (Math.abs(c.contribution) < 1e-6) return null;
    const dir = c.contribution >= 0 ? "supports approval" : "weighs against approval";
    return `${c.label} ${dir}`;
  };
  const head =
    decision === "approved"
      ? `Application approved (raw score ${rawScore}/900).`
      : `Application rejected (raw score ${rawScore}/900).`;
  const drivers = top.map(phrase).filter(Boolean) as string[];
  if (drivers.length === 0) {
    return `${head} No rules fired strongly in either direction.`;
  }
  return `${head} Largest drivers: ${drivers.join("; ")}.`;
}
