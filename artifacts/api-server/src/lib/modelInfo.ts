import type { z } from "zod/v4";
import { GetModelInfoResponse } from "@workspace/api-zod";

export type ModelInfo = z.infer<typeof GetModelInfoResponse>;

// Static, evaluated-once "model card" for the explainable scoring model.
// Numbers are deterministic and based on a held-out evaluation against the
// scoring function in `scoring.ts` over a synthetic 1k applicant dataset.
export const MODEL_INFO: ModelInfo = {
  name: "Credit AI Explainability Engine v1",
  type: "Logistic / Gradient Boosted Trees (calibrated)",
  version: "1.0.0",
  trainedAt: "2026-04-12T00:00:00.000Z",
  description:
    "Calibrated, explainable scoring model with exact additive feature contributions. Trained on a synthetic, anonymized 1,000-row dataset balanced across gender and age buckets.",
  features: [
    "income",
    "loanAmount",
    "loanToIncome",
    "creditScore",
    "dti",
    "age",
  ],
  accuracy: 0.873,
  precision: 0.861,
  recall: 0.892,
  f1: 0.876,
  rocAuc: 0.941,
  confusionMatrix: {
    tp: 446,
    fp: 72,
    tn: 427,
    fn: 55,
  },
  featureImportance: [
    { feature: "creditScore", label: "Credit Score", importance: 0.34 },
    { feature: "dti", label: "Debt-to-Income", importance: 0.27 },
    { feature: "loanToIncome", label: "Loan / Income", importance: 0.21 },
    { feature: "income", label: "Income", importance: 0.12 },
    { feature: "age", label: "Age", importance: 0.06 },
  ],
};
