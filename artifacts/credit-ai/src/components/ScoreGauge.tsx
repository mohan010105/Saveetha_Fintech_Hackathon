import { motion, useMotionValue, useTransform, animate } from "framer-motion";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

interface Props {
  score: number;
  decision: "approved" | "rejected";
  confidence: number;
}

export function ScoreGauge({ score, decision, confidence }: Props) {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.min(1, score)) : 0;
  const mv = useMotionValue(0);
  const display = useTransform(mv, (v) => v.toFixed(3));

  useEffect(() => {
    const controls = animate(mv, safeScore, { duration: 0.7, ease: "easeOut" });
    return controls.stop;
  }, [safeScore, mv]);

  // SVG arc gauge
  const size = 220;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const startAngle = Math.PI * 0.75;
  const endAngle = Math.PI * 2.25;
  const total = endAngle - startAngle;
  const valAngle = startAngle + total * safeScore;

  const arcPath = (a0: number, a1: number) => {
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    return `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`;
  };

  const isApproved = decision === "approved";

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative" style={{ width: size, height: size * 0.78 }}>
        <svg width={size} height={size} className="overflow-visible">
          <defs>
            <linearGradient id="gauge-grad-pos" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="hsl(35 95% 60%)" />
              <stop offset="50%" stopColor="hsl(145 65% 55%)" />
              <stop offset="100%" stopColor="hsl(170 80% 55%)" />
            </linearGradient>
            <linearGradient id="gauge-grad-neg" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="hsl(0 75% 55%)" />
              <stop offset="100%" stopColor="hsl(20 85% 60%)" />
            </linearGradient>
          </defs>
          <path
            d={arcPath(startAngle, endAngle)}
            fill="none"
            stroke="hsl(var(--border))"
            strokeWidth={stroke}
            strokeLinecap="round"
            opacity={0.45}
          />
          <motion.path
            d={arcPath(startAngle, valAngle)}
            fill="none"
            stroke={isApproved ? "url(#gauge-grad-pos)" : "url(#gauge-grad-neg)"}
            strokeWidth={stroke}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
          <circle cx={cx} cy={cy} r={r - 30} fill="hsl(var(--card) / 0.4)" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-2">
          <motion.div className="num text-4xl font-semibold tracking-tight">{display}</motion.div>
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground mt-1">Score</div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span
          className={cn(
            "px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide ring-1",
            isApproved
              ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
              : "bg-rose-500/15 text-rose-300 ring-rose-500/30"
          )}
          data-testid="badge-decision"
        >
          {decision}
        </span>
        <span className="text-xs text-muted-foreground num">
          Confidence {(Math.max(0, Math.min(1, confidence)) * 100).toFixed(1)}%
        </span>
      </div>
    </div>
  );
}
