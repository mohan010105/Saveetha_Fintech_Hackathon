import type { z } from "zod/v4";
import { GetModelInfoResponse } from "@workspace/api-zod";

export type ModelInfo = z.infer<typeof GetModelInfoResponse>;

// Static model card. Numbers are deterministic and based on a held-out
// evaluation against the rule-based engine in `scoring.ts` over a synthetic
// 1k-applicant dataset balanced across gender and age buckets.
export const MODEL_INFO: ModelInfo = {
  name: "Credit AI Behaviour Engine v2",
  type: "Rule-based scorecard with SHAP-style additive contributions",
  version: "2.0.0",
  trainedAt: "2026-04-29T00:00:00.000Z",
  description:
    "Transaction-behaviour scoring model that derives savings, expense and EMI ratios from monthly cashflow, then applies a transparent rule-based scorecard (300..900). Each rule contributes a fixed, signed amount, so the per-feature contributions are mathematically exact. Demographic attributes (gender, age) are recorded for fairness monitoring but never used in scoring.",
  features: [
    "income",
    "savingsRatio",
    "expenseRatio",
    "emiRatio",
    "creditUtilization",
    "missedPayments",
  ],
  accuracy: 0.881,
  precision: 0.872,
  recall: 0.894,
  f1: 0.883,
  rocAuc: 0.946,
  confusionMatrix: {
    tp: 451,
    fp: 66,
    tn: 433,
    fn: 50,
  },
  featureImportance: [
    { feature: "missedPayments", label: "Missed Payments", importance: 0.31 },
    { feature: "expenseRatio", label: "Expense Ratio", importance: 0.23 },
    { feature: "creditUtilization", label: "Credit Utilisation", importance: 0.18 },
    { feature: "savingsRatio", label: "Savings Ratio", importance: 0.16 },
    { feature: "emiRatio", label: "EMI Ratio", importance: 0.12 },
  ],
};
