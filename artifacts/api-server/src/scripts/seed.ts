// Seed the audit_log with 120 synthetic transaction-based applicants spread
// across the past 14 days, balanced across gender and age buckets so the
// dashboards have signal on first load.
//
// Run with: pnpm --filter @workspace/api-server exec tsx src/scripts/seed.ts

import { db, auditLogTable } from "@workspace/db";
import { scoreLoan } from "../lib/scoring.js";

type Gender = "male" | "female" | "other";

const FIRST_NAMES = [
  "Aarav","Vivaan","Aditya","Vihaan","Arjun","Sai","Reyansh","Krishna","Ishaan","Rohan",
  "Aanya","Diya","Saanvi","Aadhya","Anika","Myra","Pari","Riya","Ira","Kiara",
  "Kabir","Aryan","Dev","Rudra","Yug","Aarush","Atharv","Shaurya","Vivaan","Veer",
  "Tara","Meera","Sara","Avni","Niharika","Aditi","Naina","Anvi","Pihu","Zara",
];
const LAST_NAMES = [
  "Sharma","Verma","Iyer","Reddy","Kumar","Singh","Patel","Mehta","Nair","Joshi",
  "Khan","Das","Kapoor","Gupta","Malhotra","Bose","Pillai","Chopra","Bhatia","Rao",
];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function pick<T>(arr: T[], r: () => number): T {
  return arr[Math.floor(r() * arr.length)]!;
}
function clamp(x: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, x));
}
function maskedPan(seed: number) {
  const tail = String(1000 + Math.floor(seed * 9000)).padStart(4, "0");
  return `XXXXX${tail}X`;
}

function ageFor(bucket: string, r: () => number): number {
  switch (bucket) {
    case "18-24": return 18 + Math.floor(r() * 7);
    case "25-34": return 25 + Math.floor(r() * 10);
    case "35-44": return 35 + Math.floor(r() * 10);
    case "45-54": return 45 + Math.floor(r() * 10);
    case "55-64": return 55 + Math.floor(r() * 10);
    default: return 65 + Math.floor(r() * 10);
  }
}

async function main() {
  const r = rng(20260429);

  await db.delete(auditLogTable);

  const buckets = ["18-24","25-34","35-44","45-54","55-64","65+"];
  const genders: Gender[] = ["female","male","other"];
  const officers = ["officer-1","officer-2","officer-3","officer-7"];

  const rows: Array<typeof auditLogTable.$inferInsert> = [];

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  for (let i = 0; i < 120; i++) {
    const gender = genders[i % genders.length]!;
    const bucket = buckets[i % buckets.length]!;
    const age = ageFor(bucket, r);

    // Income centred around 60k INR/month with spread
    const income = Math.round(20_000 + r() * 180_000);

    // Behaviour profiles: roughly 55% healthy, 25% borderline, 20% stressed
    const profileRoll = r();
    let expenseRatio: number;
    let savingsRatio: number;
    let emiRatio: number;
    let cu: number;
    let missed: number;
    if (profileRoll < 0.55) {
      // healthy
      expenseRatio = 0.30 + r() * 0.18;
      savingsRatio = 0.20 + r() * 0.30;
      emiRatio = 0.05 + r() * 0.30;
      cu = r() * 0.35;
      missed = r() < 0.85 ? 0 : 1;
    } else if (profileRoll < 0.80) {
      // borderline
      expenseRatio = 0.50 + r() * 0.25;
      savingsRatio = 0.05 + r() * 0.18;
      emiRatio = 0.30 + r() * 0.20;
      cu = 0.30 + r() * 0.35;
      missed = r() < 0.6 ? 0 : Math.floor(r() * 3);
    } else {
      // stressed
      expenseRatio = 0.70 + r() * 0.25;
      savingsRatio = r() * 0.10;
      emiRatio = 0.40 + r() * 0.30;
      cu = 0.55 + r() * 0.45;
      missed = 1 + Math.floor(r() * 4);
    }

    expenseRatio = clamp(expenseRatio, 0, 1.2);
    savingsRatio = clamp(savingsRatio, 0, 1);
    emiRatio = clamp(emiRatio, 0, 1.2);
    cu = clamp(cu, 0, 1);

    const expenses = Math.round(expenseRatio * income);
    const savings = Math.round(savingsRatio * income);
    const emi = Math.round(emiRatio * income);

    const result = scoreLoan({
      income,
      expenses,
      savings,
      emi,
      creditUtilization: Math.round(cu * 1000) / 1000,
      missedPayments: missed,
    });

    const created = new Date(
      now - Math.floor(r() * 14 * dayMs) - Math.floor(r() * dayMs * 0.5),
    );
    const first = pick(FIRST_NAMES, r);
    const last = pick(LAST_NAMES, r);

    rows.push({
      createdAt: created,
      userId: pick(officers, r),
      decision: result.decision,
      score: result.score,
      rawScore: result.rawScore,
      confidence: result.confidence,
      explanation: result.explanation,
      legalName: `${first} ${last}`,
      maskedPan: maskedPan(r()),
      income,
      expenses,
      savings,
      emi,
      creditUtilization: Math.round(cu * 1000) / 1000,
      missedPayments: missed,
      age,
      gender,
      contributions: result.contributions,
    });
  }

  // Insert in batches
  const batch = 60;
  for (let i = 0; i < rows.length; i += batch) {
    await db.insert(auditLogTable).values(rows.slice(i, i + batch));
  }

  // Quick sanity log
  const approved = rows.filter((r) => r.decision === "approved").length;
  console.log(
    `Seeded ${rows.length} rows: ${approved} approved, ${rows.length - approved} rejected`,
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
