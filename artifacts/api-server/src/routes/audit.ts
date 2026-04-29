import { Router, type IRouter } from "express";
import { ListAuditLogQueryParams } from "@workspace/api-zod";
import { db, auditLogTable, type AuditLogRow } from "@workspace/db";
import { and, desc, asc, eq, ilike, or, sql, count } from "drizzle-orm";

const router: IRouter = Router();

function rowToEntry(row: AuditLogRow) {
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    userId: row.userId,
    decision: row.decision as "approved" | "rejected",
    score: row.score,
    rawScore: row.rawScore,
    confidence: row.confidence,
    explanation: row.explanation,
    input: {
      legalName: row.legalName,
      maskedPan: row.maskedPan,
      income: row.income,
      expenses: row.expenses,
      savings: row.savings,
      emi: row.emi,
      creditUtilization: row.creditUtilization,
      missedPayments: row.missedPayments,
      age: row.age,
      gender: row.gender as "male" | "female" | "other",
    },
    contributions: row.contributions as Array<{
      feature: string;
      label?: string;
      value: number;
      contribution: number;
      reasons?: string[];
    }>,
  };
}

router.get("/audit-log", async (req, res) => {
  const parsed = ListAuditLogQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid query", details: parsed.error });
    return;
  }
  const {
    page = 1,
    pageSize = 20,
    decision,
    query,
    sortBy = "createdAt",
    sortDir = "desc",
  } = parsed.data;

  const filters = [];
  if (decision) filters.push(eq(auditLogTable.decision, decision));
  if (query && query.trim().length > 0) {
    const q = `%${query.trim()}%`;
    filters.push(
      or(
        ilike(auditLogTable.legalName, q),
        ilike(auditLogTable.maskedPan, q),
        ilike(auditLogTable.id, q),
      )!,
    );
  }
  const where = filters.length ? and(...filters) : undefined;

  const sortCol =
    sortBy === "score"
      ? auditLogTable.score
      : sortBy === "income"
      ? auditLogTable.income
      : auditLogTable.createdAt;
  const orderBy = sortDir === "asc" ? asc(sortCol) : desc(sortCol);

  const offset = (page - 1) * pageSize;

  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(auditLogTable)
      .where(where)
      .orderBy(orderBy)
      .limit(pageSize)
      .offset(offset),
    db.select({ c: count() }).from(auditLogTable).where(where),
  ]);

  res.json({
    items: rows.map(rowToEntry),
    page,
    pageSize,
    total: totalRows[0]?.c ?? 0,
  });
});

router.get("/audit-log/summary", async (_req, res) => {
  const totals = await db
    .select({
      total: count(),
      approved: sql<number>`sum(case when ${auditLogTable.decision} = 'approved' then 1 else 0 end)`,
      rejected: sql<number>`sum(case when ${auditLogTable.decision} = 'rejected' then 1 else 0 end)`,
      avgScore: sql<number>`coalesce(avg(${auditLogTable.score}), 0)`,
    })
    .from(auditLogTable);

  const t = totals[0] ?? { total: 0, approved: 0, rejected: 0, avgScore: 0 };
  const total = Number(t.total) || 0;
  const approved = Number(t.approved) || 0;
  const rejected = Number(t.rejected) || 0;
  const avgScore = Number(t.avgScore) || 0;
  const approvalRate = total > 0 ? approved / total : 0;

  // Last 7 days (including today)
  const days: { date: string; approved: number; rejected: number }[] = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    days.push({
      date: d.toISOString().slice(0, 10),
      approved: 0,
      rejected: 0,
    });
  }
  const dayRows = await db
    .select({
      date: sql<string>`to_char(date_trunc('day', ${auditLogTable.createdAt}), 'YYYY-MM-DD')`,
      decision: auditLogTable.decision,
      c: count(),
    })
    .from(auditLogTable)
    .where(sql`${auditLogTable.createdAt} >= now() - interval '7 days'`)
    .groupBy(
      sql`to_char(date_trunc('day', ${auditLogTable.createdAt}), 'YYYY-MM-DD')`,
      auditLogTable.decision,
    );
  for (const r of dayRows) {
    const day = days.find((d) => d.date === r.date);
    if (!day) continue;
    if (r.decision === "approved") day.approved += Number(r.c);
    else if (r.decision === "rejected") day.rejected += Number(r.c);
  }

  const recentRows = await db
    .select()
    .from(auditLogTable)
    .orderBy(desc(auditLogTable.createdAt))
    .limit(5);

  res.json({
    total,
    approved,
    rejected,
    approvalRate,
    avgScore,
    last7Days: days,
    recent: recentRows.map(rowToEntry),
  });
});

export default router;
