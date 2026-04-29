import {
  pgTable,
  text,
  doublePrecision,
  integer,
  timestamp,
  jsonb,
  uuid,
} from "drizzle-orm/pg-core";

export const auditLogTable = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  userId: text("user_id"),
  decision: text("decision").notNull(),
  score: doublePrecision("score").notNull(),
  rawScore: integer("raw_score").notNull(),
  confidence: doublePrecision("confidence").notNull(),
  explanation: text("explanation").notNull(),
  legalName: text("legal_name"),
  maskedPan: text("masked_pan"),
  income: doublePrecision("income").notNull(),
  expenses: doublePrecision("expenses").notNull(),
  savings: doublePrecision("savings").notNull(),
  emi: doublePrecision("emi").notNull(),
  creditUtilization: doublePrecision("credit_utilization").notNull(),
  missedPayments: integer("missed_payments").notNull(),
  age: integer("age").notNull(),
  gender: text("gender").notNull(),
  contributions: jsonb("contributions").notNull(),
});

export type AuditLogRow = typeof auditLogTable.$inferSelect;
export type InsertAuditLog = typeof auditLogTable.$inferInsert;
