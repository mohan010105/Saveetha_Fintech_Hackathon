import { motion } from "framer-motion";
import {
  useGetFairness,
  getGetFairnessQueryKey,
  type FairnessSlice,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPct } from "@/lib/format";

export default function Fairness() {
  const { data, isLoading, error } = useGetFairness({
    query: { queryKey: getGetFairnessQueryKey() },
  });

  return (
    <div className="space-y-8">
      <header>
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl font-semibold tracking-tight"
        >
          Fairness
        </motion.h1>
        <p className="text-sm text-muted-foreground mt-1">
          Approval-rate disparities across demographic and income slices. Lower disparity is better.
        </p>
      </header>

      <div className="grid sm:grid-cols-3 gap-4">
        <SummaryCard
          label="Overall approval rate"
          value={data ? formatPct(data.overallApprovalRate, 1) : null}
          loading={isLoading}
        />
        <SummaryCard
          label="Total decisions"
          value={data ? data.total.toLocaleString("en-IN") : null}
          loading={isLoading}
        />
        <FairnessGauge value={data?.overallFairness ?? null} loading={isLoading} />
      </div>

      {error && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          Could not load fairness report.
        </div>
      )}

      {isLoading && (
        <div className="grid lg:grid-cols-2 gap-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-[260px] rounded-2xl" />
          ))}
        </div>
      )}

      {data && (
        <div className="grid lg:grid-cols-2 gap-4">
          {data.slices.map((slice, i) => (
            <SliceCard key={slice.attribute} slice={slice} index={i} />
          ))}
        </div>
      )}

      {data && data.slices.length === 0 && (
        <div className="glass rounded-2xl p-12 text-center text-muted-foreground">
          Not enough decisions yet to compute fairness slices. Score more applications to populate this view.
        </div>
      )}
    </div>
  );
}

function SliceCard({ slice, index }: { slice: FairnessSlice; index: number }) {
  const max = Math.max(0.01, ...slice.groups.map((g) => g.approvalRate));
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="glass rounded-2xl p-5"
    >
      <div className="flex items-baseline justify-between mb-4">
        <div>
          <div className="text-sm font-semibold">{slice.name}</div>
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground mt-0.5">{slice.attribute}</div>
        </div>
        <div className="text-right">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Disparity</div>
          <div className={`text-sm num ${slice.disparity >= 0.15 ? "text-amber-300" : "text-foreground/90"}`}>
            {formatPct(slice.disparity, 1)}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {slice.groups.map((g) => (
          <div key={g.group}>
            <div className="flex items-baseline justify-between text-xs mb-1.5">
              <span className="capitalize text-foreground/90">{g.group}</span>
              <span className="num text-muted-foreground">
                {g.approved}/{g.total} · {formatPct(g.approvalRate, 1)}
              </span>
            </div>
            <div className="relative h-2.5 rounded-full bg-muted/60 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(g.approvalRate / max) * 100}%` }}
                transition={{ duration: 0.6, delay: 0.1 }}
                className="absolute inset-y-0 left-0 rounded-full"
                style={{
                  background: "linear-gradient(90deg, hsl(255 90% 70%), hsl(175 75% 55%))",
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-4 border-t border-border/70 flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Slice fairness</span>
        <span className="num font-medium">{slice.fairness.toFixed(3)}</span>
      </div>
    </motion.div>
  );
}

function SummaryCard({ label, value, loading }: { label: string; value: string | null; loading: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-2xl p-5"
    >
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-2">
        {loading || value == null ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <span className="text-2xl font-semibold num">{value}</span>
        )}
      </div>
    </motion.div>
  );
}

function FairnessGauge({ value, loading }: { value: number | null; loading: boolean }) {
  const v = value != null && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  const size = 110;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-2xl p-5 flex items-center gap-4"
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--border))" strokeWidth={stroke} opacity={0.5} />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="url(#fair-grad)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: c * (1 - v) }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
          <defs>
            <linearGradient id="fair-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="hsl(255 90% 70%)" />
              <stop offset="100%" stopColor="hsl(175 75% 55%)" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-base font-semibold num">
          {loading || value == null ? "—" : v.toFixed(3)}
        </div>
      </div>
      <div className="flex-1">
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Overall fairness</div>
        <div className="text-xs text-muted-foreground mt-1">
          1.000 means identical approval rates across groups.
        </div>
      </div>
    </motion.div>
  );
}
