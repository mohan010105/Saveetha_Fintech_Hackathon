import { Router, type IRouter } from "express";
import { ScoreLoanBody } from "@workspace/api-zod";
import { db, auditLogTable } from "@workspace/db";
import { scoreLoan } from "../lib/scoring.js";

const router: IRouter = Router();

router.post("/predict", async (req, res) => {
  const parsed = ScoreLoanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", details: parsed.error });
    return;
  }
  const body = parsed.data;
  const result = scoreLoan({
    income: body.income,
    loanAmount: body.loanAmount,
    creditScore: body.creditScore,
    dti: body.dti,
    age: body.age,
  });

  let id: string | undefined;
  if (body.persist) {
    const [row] = await db
      .insert(auditLogTable)
      .values({
        userId: "officer-1",
        decision: result.decision,
        score: result.score,
        confidence: result.confidence,
        explanation: result.explanation,
        legalName: body.legalName ?? null,
        maskedPan: body.pan ?? null,
        income: body.income,
        loanAmount: body.loanAmount,
        creditScore: body.creditScore,
        dti: body.dti,
        age: body.age,
        gender: body.gender,
        contributions: result.contributions,
      })
      .returning({ id: auditLogTable.id });
    id = row?.id;
  }

  res.json({ ...result, id });
});

export default router;
