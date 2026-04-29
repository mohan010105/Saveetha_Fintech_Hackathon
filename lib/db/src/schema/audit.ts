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
  confidence: doublePrecision("confidence").notNull(),
  explanation: text("explanation").notNull(),
  legalName: text("legal_name"),
  maskedPan: text("masked_pan"),
  income: doublePrecision("income").notNull(),
  loanAmount: doublePrecision("loan_amount").notNull(),
  creditScore: doublePrecision("credit_score").notNull(),
  dti: doublePrecision("dti").notNull(),
  age: integer("age").notNull(),
  gender: text("gender").notNull(),
  contributions: jsonb("contributions").notNull(),
});

export type AuditLogRow = typeof auditLogTable.$inferSelect;
export type InsertAuditLog = typeof auditLogTable.$inferInsert;
