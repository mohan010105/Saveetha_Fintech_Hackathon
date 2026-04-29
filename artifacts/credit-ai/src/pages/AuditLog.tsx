import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  useGetAuditSummary,
  useListAuditLog,
  getGetAuditSummaryQueryKey,
  getListAuditLogQueryKey,
  type AuditLogEntry,
  type ListAuditLogParams,
} from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ContributionsBar } from "@/components/ContributionsBar";
import { formatDateTime, formatINR, formatPct } from "@/lib/format";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function AuditLog() {
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [decision, setDecision] = useState<"all" | "approved" | "rejected">("all");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"createdAt" | "score" | "income">("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [expanded, setExpanded] = useState<string | null>(null);

  const params: ListAuditLogParams = useMemo(
    () => ({
      page,
      pageSize,
      decision: decision === "all" ? undefined : decision,
      query: query.trim() || undefined,
      sortBy,
      sortDir,
    }),
    [page, pageSize, decision, query, sortBy, sortDir]
  );

  const summary = useGetAuditSummary({
    query: { queryKey: getGetAuditSummaryQueryKey() },
  });
  const list = useListAuditLog(params, {
    query: { queryKey: getListAuditLogQueryKey(params) },
  });

  const totalPages = list.data ? Math.max(1, Math.ceil(list.data.total / pageSize)) : 1;

  return (
    <div className="space-y-8">
      <header>
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl font-semibold tracking-tight"
        >
          Audit log
        </motion.h1>
        <p className="text-sm text-muted-foreground mt-1">
          Every decision is recorded with its inputs, score, and feature attributions.
        </p>
      </header>

      {/* KPI cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total decisions"
          value={summary.data ? summary.data.total.toLocaleString("en-IN") : null}
          loading={summary.isLoading}
        />
        <KpiCard
          label="Approval rate"
          value={summary.data ? formatPct(summary.data.approvalRate, 1) : null}
          loading={summary.isLoading}
        />
        <KpiCard
          label="Average score"
          value={summary.data ? summary.data.avgScore.toFixed(3) : null}
          loading={summary.isLoading}
        />
        <KpiCard
          label="Last 7 days"
          value={
            summary.data
              ? summary.data.last7Days.reduce((a, d) => a + d.approved + d.rejected, 0).toLocaleString("en-IN")
              : null
          }
          loading={summary.isLoading}
          sub="decisions"
        />
      </div>

      {/* Trend chart */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass rounded-2xl p-5"
      >
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-sm font-semibold">Last 7 days · approved vs rejected</h2>
          <span className="text-xs text-muted-foreground">Daily volume</span>
        </div>
        <div className="h-[220px]">
          {summary.data ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.data.last7Days} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="approved-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(145 65% 55%)" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="hsl(145 65% 55%)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="rejected-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(0 75% 60%)" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="hsl(0 75% 60%)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickLine={false} axisLine={false} width={28} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                />
                <Area type="monotone" dataKey="approved" stroke="hsl(145 65% 60%)" fill="url(#approved-grad)" strokeWidth={2} />
                <Area type="monotone" dataKey="rejected" stroke="hsl(0 75% 65%)" fill="url(#rejected-grad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <Skeleton className="h-full w-full" />
          )}
        </div>
      </motion.section>

      {/* Filters */}
      <section className="glass rounded-2xl p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Search</label>
            <Input
              placeholder="Name or applicant id"
              value={query}
              onChange={(e) => {
                setPage(1);
                setQuery(e.target.value);
              }}
              data-testid="input-audit-search"
            />
          </div>
          <div>
            <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Decision</label>
            <Select
              value={decision}
              onValueChange={(v) => {
                setPage(1);
                setDecision(v as typeof decision);
              }}
            >
              <SelectTrigger className="w-[140px]" data-testid="select-decision">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Sort by</label>
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)}>
              <SelectTrigger className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="createdAt">Timestamp</SelectItem>
                <SelectItem value="score">Score</SelectItem>
                <SelectItem value="income">Income</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Order</label>
            <Select value={sortDir} onValueChange={(v) => setSortDir(v as typeof sortDir)}>
              <SelectTrigger className="w-[120px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="desc">Desc</SelectItem>
                <SelectItem value="asc">Asc</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      {/* Table */}
      <section className="glass rounded-2xl overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground bg-muted/40">
                <th className="px-4 py-3 font-medium">When</th>
                <th className="px-4 py-3 font-medium">Applicant</th>
                <th className="px-4 py-3 font-medium text-right">Income</th>
                <th className="px-4 py-3 font-medium text-right">Sav %</th>
                <th className="px-4 py-3 font-medium text-right">Exp %</th>
                <th className="px-4 py-3 font-medium text-right">Missed</th>
                <th className="px-4 py-3 font-medium">Decision</th>
                <th className="px-4 py-3 font-medium text-right">Raw</th>
              </tr>
            </thead>
            <tbody>
              {list.isLoading &&
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-t border-border">
                    <td colSpan={8} className="px-4 py-3">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}
              {list.data?.items.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">
                    No decisions match these filters yet. Try clearing the search or score a new application.
                  </td>
                </tr>
              )}
              {list.data?.items.map((row) => (
                <RowItem
                  key={row.id}
                  row={row}
                  expanded={expanded === row.id}
                  onToggle={() => setExpanded((cur) => (cur === row.id ? null : row.id))}
                />
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-border text-xs text-muted-foreground">
          <span>
            {list.data ? (
              <>
                Showing {(list.data.items.length === 0 ? 0 : (list.data.page - 1) * list.data.pageSize + 1)}–
                {(list.data.page - 1) * list.data.pageSize + list.data.items.length} of{" "}
                <span className="num text-foreground/90">{list.data.total.toLocaleString("en-IN")}</span>
              </>
            ) : (
              "Loading…"
            )}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || list.isFetching}
              data-testid="button-prev-page"
            >
              Prev
            </Button>
            <span className="num">Page {page} of {totalPages}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || list.isFetching}
              data-testid="button-next-page"
            >
              Next
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function RowItem({
  row,
  expanded,
  onToggle,
}: {
  row: AuditLogEntry;
  expanded: boolean;
  onToggle: () => void;
}) {
  const inc = row.input.income || 0;
  const savRatio = inc > 0 ? row.input.savings / inc : 0;
  const expRatio = inc > 0 ? row.input.expenses / inc : 0;
  const emiRatio = inc > 0 ? row.input.emi / inc : 0;
  return (
    <>
      <tr
        className="border-t border-border hover:bg-muted/30 cursor-pointer"
        onClick={onToggle}
        data-testid={`row-audit-${row.id}`}
      >
        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{formatDateTime(row.createdAt)}</td>
        <td className="px-4 py-3">
          <div className="font-medium">{row.input.legalName ?? "—"}</div>
          <div className="text-xs text-muted-foreground num">{row.input.maskedPan ?? "—"}</div>
        </td>
        <td className="px-4 py-3 text-right num">{formatINR(row.input.income, { compact: true })}</td>
        <td className="px-4 py-3 text-right num">{formatPct(savRatio, 0)}</td>
        <td className="px-4 py-3 text-right num">{formatPct(expRatio, 0)}</td>
        <td className="px-4 py-3 text-right num">{row.input.missedPayments}</td>
        <td className="px-4 py-3">
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide ring-1 ${
              row.decision === "approved"
                ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
                : "bg-rose-500/15 text-rose-300 ring-rose-500/30"
            }`}
          >
            {row.decision}
          </span>
        </td>
        <td className="px-4 py-3 text-right num">{row.rawScore}</td>
      </tr>
      <AnimatePresence initial={false}>
        {expanded && (
          <tr className="border-t border-border/60 bg-muted/20">
            <td colSpan={8} className="px-4 py-4">
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="grid md:grid-cols-2 gap-6 overflow-hidden"
              >
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Explanation</div>
                  <p className="text-sm text-foreground/90">{row.explanation || "—"}</p>
                  <div className="grid grid-cols-3 gap-2 mt-4 text-xs">
                    <Stat label="Expenses" value={formatINR(row.input.expenses, { compact: true })} />
                    <Stat label="Savings" value={formatINR(row.input.savings, { compact: true })} />
                    <Stat label="EMI" value={formatINR(row.input.emi, { compact: true })} />
                    <Stat label="Cred util" value={formatPct(row.input.creditUtilization, 0)} />
                    <Stat label="EMI ratio" value={formatPct(emiRatio, 0)} />
                    <Stat label="Confidence" value={`${(row.confidence * 100).toFixed(1)}%`} />
                    <Stat label="Age" value={String(row.input.age)} />
                    <Stat label="Gender" value={row.input.gender} />
                    <Stat label="Score" value={row.score.toFixed(3)} />
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Feature contributions</div>
                  <ContributionsBar contributions={row.contributions} />
                </div>
              </motion.div>
            </td>
          </tr>
        )}
      </AnimatePresence>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-background/40 ring-1 ring-border px-2.5 py-1.5">
      <div className="text-muted-foreground text-[10px] uppercase tracking-wider">{label}</div>
      <div className="num text-foreground/90 capitalize">{value}</div>
    </div>
  );
}

function KpiCard({ label, value, loading, sub }: { label: string; value: string | null; loading: boolean; sub?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-2xl p-5"
    >
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-2 flex items-baseline gap-2">
        {loading || value == null ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <span className="text-2xl font-semibold num text-foreground">{value}</span>
        )}
        {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
      </div>
    </motion.div>
  );
}
