import { Router, type IRouter } from "express";
import { db, auditLogTable } from "@workspace/db";

const router: IRouter = Router();

function ageBucket(age: number): string {
  if (age < 25) return "18-24";
  if (age < 35) return "25-34";
  if (age < 45) return "35-44";
  if (age < 55) return "45-54";
  if (age < 65) return "55-64";
  return "65+";
}

router.get("/fairness", async (_req, res) => {
  const rows = await db
    .select({
      decision: auditLogTable.decision,
      gender: auditLogTable.gender,
      age: auditLogTable.age,
    })
    .from(auditLogTable);

  const total = rows.length;
  const approved = rows.filter((r) => r.decision === "approved").length;
  const overallApprovalRate = total > 0 ? approved / total : 0;

  function buildSlice(
    name: string,
    attribute: string,
    keyOf: (r: (typeof rows)[number]) => string,
    order?: string[],
  ) {
    const map = new Map<string, { total: number; approved: number }>();
    for (const r of rows) {
      const k = keyOf(r);
      const cur = map.get(k) ?? { total: 0, approved: 0 };
      cur.total += 1;
      if (r.decision === "approved") cur.approved += 1;
      map.set(k, cur);
    }
    const groupKeys = order
      ? order.filter((k) => map.has(k))
      : Array.from(map.keys()).sort();
    const groups = groupKeys.map((k) => {
      const v = map.get(k)!;
      return {
        group: k,
        total: v.total,
        approved: v.approved,
        approvalRate: v.total > 0 ? v.approved / v.total : 0,
      };
    });
    const rates = groups.map((g) => g.approvalRate);
    const disparity = rates.length
      ? Math.max(...rates) - Math.min(...rates)
      : 0;
    const fairness = 1 - disparity;
    return { name, attribute, groups, disparity, fairness };
  }

  const slices = [
    buildSlice("By gender", "gender", (r) => r.gender, [
      "female",
      "male",
      "other",
    ]),
    buildSlice("By age bucket", "ageBucket", (r) => ageBucket(r.age), [
      "18-24",
      "25-34",
      "35-44",
      "45-54",
      "55-64",
      "65+",
    ]),
  ];

  const overallFairness =
    slices.length > 0
      ? slices.reduce((s, x) => s + x.fairness, 0) / slices.length
      : 1;

  res.json({
    overallApprovalRate,
    total,
    overallFairness,
    slices,
  });
});

export default router;
