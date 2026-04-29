import { motion } from "framer-motion";
import {
  useGetModelInfo,
  getGetModelInfoQueryKey,
  type ConfusionMatrix,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime, formatPct } from "@/lib/format";

export default function Model() {
  const { data, isLoading } = useGetModelInfo({
    query: { queryKey: getGetModelInfoQueryKey() },
  });

  return (
    <div className="space-y-8">
      <header>
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl font-semibold tracking-tight"
        >
          Model card
        </motion.h1>
        <p className="text-sm text-muted-foreground mt-1">
          Transparency about how this model was built, what it uses, and how well it performs.
        </p>
      </header>

      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass rounded-2xl p-6"
      >
        {isLoading || !data ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2">
              <div className="flex items-baseline gap-3">
                <h2 className="text-xl font-semibold tracking-tight">{data.name}</h2>
                <span className="text-xs px-2 py-0.5 rounded-md bg-primary/15 text-primary ring-1 ring-primary/30 num">
                  v{data.version}
                </span>
              </div>
              <div className="text-xs text-muted-foreground mt-1">{data.type}</div>
              <p className="text-sm text-foreground/90 mt-3 leading-relaxed">{data.description}</p>
            </div>
            <div className="md:border-l md:border-border md:pl-6 space-y-3 text-xs">
              <div>
                <div className="uppercase tracking-wider text-muted-foreground">Trained at</div>
                <div className="text-sm text-foreground/90 mt-0.5">{formatDateTime(data.trainedAt)}</div>
              </div>
              <div>
                <div className="uppercase tracking-wider text-muted-foreground">Features used</div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {data.features.map((f) => (
                    <span key={f} className="px-2 py-0.5 rounded-full bg-muted text-foreground/80 ring-1 ring-border text-[11px]">
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </motion.section>

      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {(["accuracy", "precision", "recall", "f1", "rocAuc"] as const).map((key, i) => (
          <MetricCard
            key={key}
            label={key === "rocAuc" ? "ROC AUC" : key.charAt(0).toUpperCase() + key.slice(1)}
            value={data ? data[key] : null}
            loading={isLoading}
            index={i}
          />
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-2xl p-5"
        >
          <h3 className="text-sm font-semibold mb-4">Confusion matrix</h3>
          {isLoading || !data ? (
            <Skeleton className="h-[260px] w-full" />
          ) : (
            <ConfusionMatrixView m={data.confusionMatrix} />
          )}
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="glass rounded-2xl p-5"
        >
          <h3 className="text-sm font-semibold mb-4">Feature importance</h3>
          {isLoading || !data ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-6 w-full" />
              ))}
            </div>
          ) : (
            <ImportanceBars
              items={[...data.featureImportance].sort((a, b) => b.importance - a.importance)}
            />
          )}
        </motion.section>
      </div>
    </div>
  );
}

function MetricCard({ label, value, loading, index }: { label: string; value: number | null; loading: boolean; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className="glass rounded-2xl p-4"
    >
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-2">
        {loading || value == null ? (
          <Skeleton className="h-7 w-16" />
        ) : (
          <span className="text-xl font-semibold num">{value.toFixed(3)}</span>
        )}
      </div>
    </motion.div>
  );
}

function ConfusionMatrixView({ m }: { m: ConfusionMatrix }) {
  const total = m.tp + m.fp + m.tn + m.fn;
  const cell = (label: string, sub: string, value: number, tone: "good" | "bad") => {
    const pct = total > 0 ? value / total : 0;
    return (
      <div
        className={`relative rounded-xl p-4 ring-1 ${
          tone === "good"
            ? "bg-emerald-500/10 ring-emerald-500/30"
            : "bg-rose-500/10 ring-rose-500/30"
        }`}
      >
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className="mt-1 text-2xl font-semibold num">{value}</div>
        <div className="text-xs text-muted-foreground mt-0.5">{sub} · {formatPct(pct, 1)}</div>
      </div>
    );
  };
  return (
    <div className="grid grid-cols-2 gap-3">
      {cell("True positive", "Approved & repaid", m.tp, "good")}
      {cell("False positive", "Approved & defaulted", m.fp, "bad")}
      {cell("False negative", "Rejected, would-have-repaid", m.fn, "bad")}
      {cell("True negative", "Rejected & would-have-defaulted", m.tn, "good")}
    </div>
  );
}

function ImportanceBars({ items }: { items: { feature: string; label?: string; importance: number }[] }) {
  const max = Math.max(0.001, ...items.map((i) => Math.abs(i.importance)));
  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const pct = (item.importance / max) * 100;
        return (
          <div key={item.feature}>
            <div className="flex items-baseline justify-between text-xs mb-1.5">
              <span className="text-foreground/90">{item.label ?? item.feature}</span>
              <span className="num text-muted-foreground">{item.importance.toFixed(3)}</span>
            </div>
            <div className="h-2.5 rounded-full bg-muted/60 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.6, delay: i * 0.04 }}
                className="h-full rounded-full"
                style={{ background: "linear-gradient(90deg, hsl(255 90% 70%), hsl(35 95% 60%))" }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
