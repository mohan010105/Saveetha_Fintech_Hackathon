import { motion } from "framer-motion";
import type { FeatureContribution } from "@workspace/api-client-react";

interface Props {
  contributions: FeatureContribution[];
  ghost?: FeatureContribution[];
}

export function ContributionsBar({ contributions, ghost }: Props) {
  const max = Math.max(
    0.05,
    ...contributions.map((c) => Math.abs(c.contribution)),
    ...(ghost || []).map((c) => Math.abs(c.contribution))
  );

  const ghostMap = new Map((ghost || []).map((g) => [g.feature, g.contribution]));

  return (
    <div className="space-y-3">
      {contributions.map((c, i) => {
        const v = c.contribution;
        const pct = (Math.abs(v) / max) * 100;
        const positive = v >= 0;
        const ghostV = ghostMap.get(c.feature);
        const ghostPct = ghostV != null ? (Math.abs(ghostV) / max) * 100 : null;
        return (
          <div key={c.feature} data-testid={`contrib-${c.feature}`}>
            <div className="flex items-baseline justify-between text-xs mb-1.5">
              <span className="font-medium text-foreground/90">{c.label}</span>
              <span className={`num ${positive ? "text-emerald-300" : "text-rose-300"}`}>
                {positive ? "+" : ""}
                {v.toFixed(3)}
              </span>
            </div>
            <div className="relative h-2.5 rounded-full bg-muted/60 overflow-hidden">
              <div className="absolute inset-y-0 left-1/2 w-px bg-border/80" />
              {ghostPct != null && (
                <div
                  className="absolute top-0 bottom-0 rounded-full opacity-30 ring-1 ring-inset ring-foreground/20"
                  style={{
                    width: `${ghostPct / 2}%`,
                    background: "transparent",
                    left: ghostV! >= 0 ? "50%" : `${50 - ghostPct / 2}%`,
                    borderColor: "hsl(var(--foreground) / 0.4)",
                    borderStyle: "dashed",
                  }}
                />
              )}
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct / 2}%` }}
                transition={{ duration: 0.5, delay: i * 0.04, ease: "easeOut" }}
                className="absolute top-0 bottom-0 rounded-full"
                style={{
                  left: positive ? "50%" : `${50 - pct / 2}%`,
                  background: positive
                    ? "linear-gradient(90deg, hsl(145 65% 55%), hsl(170 80% 55%))"
                    : "linear-gradient(90deg, hsl(0 75% 55%), hsl(20 85% 60%))",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
