import { motion } from "framer-motion";
import type { FeatureContribution } from "@workspace/api-client-react";

interface Props {
  baseRate: number;
  contributions: FeatureContribution[];
  finalScore: number;
  threshold?: number;
}

export function Waterfall({
  baseRate,
  contributions,
  finalScore,
  threshold = 0.5,
}: Props) {
  // Linear score-space waterfall: each contribution is an additive delta in
  // [0, 1] units. Running stays in score space; no logit transform needed.
  let running = baseRate;
  const steps = contributions.map((c) => {
    const from = running;
    running += c.contribution;
    return {
      label: c.label ?? c.feature,
      from,
      to: running,
      delta: c.contribution,
    };
  });

  const allValues = [
    baseRate,
    finalScore,
    ...steps.map((s) => s.from),
    ...steps.map((s) => s.to),
  ];
  const minV = Math.min(0, ...allValues);
  const maxV = Math.max(1, ...allValues);
  const range = Math.max(0.01, maxV - minV);

  const W = 640;
  const H = 220;
  const padL = 80;
  const padR = 80;
  const padT = 16;
  const padB = 28;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const cols = steps.length + 2;
  const colW = innerW / cols;
  const yScale = (v: number) => padT + innerH - ((v - minV) / range) * innerH;

  return (
    <div className="w-full overflow-x-auto scrollbar-thin">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[640px]" style={{ height: H }}>
        <defs>
          <linearGradient id="wf-pos" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(145 65% 55%)" />
            <stop offset="100%" stopColor="hsl(170 80% 55%)" />
          </linearGradient>
          <linearGradient id="wf-neg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(0 75% 55%)" />
            <stop offset="100%" stopColor="hsl(20 85% 60%)" />
          </linearGradient>
        </defs>

        {/* Threshold gridline */}
        <line
          x1={padL}
          x2={W - padR}
          y1={yScale(threshold)}
          y2={yScale(threshold)}
          stroke="hsl(var(--border))"
          strokeDasharray="3 4"
          opacity={0.7}
        />
        <text
          x={padL - 6}
          y={yScale(threshold) + 4}
          textAnchor="end"
          fontSize="10"
          fill="hsl(var(--muted-foreground))"
        >
          {threshold.toFixed(2)}
        </text>

        {/* Base bar */}
        {(() => {
          const x = padL + colW * 0.2;
          const w = colW * 0.6;
          const yTop = yScale(baseRate);
          const yZero = yScale(0);
          return (
            <g>
              <motion.rect
                initial={{ height: 0, y: yZero }}
                animate={{ height: Math.max(2, yZero - yTop), y: yTop }}
                transition={{ duration: 0.5 }}
                x={x}
                width={w}
                fill="hsl(var(--muted))"
                stroke="hsl(var(--border))"
                rx={4}
              />
              <text
                x={x + w / 2}
                y={yTop - 6}
                textAnchor="middle"
                fontSize="10"
                fill="hsl(var(--foreground))"
                className="num"
              >
                {baseRate.toFixed(3)}
              </text>
              <text
                x={x + w / 2}
                y={H - 8}
                textAnchor="middle"
                fontSize="10"
                fill="hsl(var(--muted-foreground))"
              >
                Base
              </text>
            </g>
          );
        })()}

        {/* Step bars */}
        {steps.map((s, i) => {
          const x = padL + colW * (i + 1) + colW * 0.2;
          const w = colW * 0.6;
          const yHi = yScale(Math.max(s.from, s.to));
          const yLo = yScale(Math.min(s.from, s.to));
          const positive = s.delta >= 0;
          const showDelta = Math.abs(s.delta) > 1e-4;
          return (
            <g key={i}>
              <motion.rect
                initial={{ opacity: 0, y: yHi + (yLo - yHi) / 2, height: 0 }}
                animate={{ opacity: 1, y: yHi, height: Math.max(2, yLo - yHi) }}
                transition={{ duration: 0.4, delay: 0.2 + i * 0.07 }}
                x={x}
                width={w}
                fill={positive ? "url(#wf-pos)" : "url(#wf-neg)"}
                rx={4}
                opacity={showDelta ? 1 : 0.35}
              />
              <text
                x={x + w / 2}
                y={yHi - 6}
                textAnchor="middle"
                fontSize="10"
                fill={positive ? "hsl(145 65% 65%)" : "hsl(0 75% 70%)"}
                className="num"
              >
                {showDelta ? `${positive ? "+" : ""}${s.delta.toFixed(3)}` : "0"}
              </text>
              <text
                x={x + w / 2}
                y={H - 8}
                textAnchor="middle"
                fontSize="10"
                fill="hsl(var(--muted-foreground))"
              >
                {s.label.length > 12 ? s.label.slice(0, 11) + "…" : s.label}
              </text>
            </g>
          );
        })}

        {/* Final bar */}
        {(() => {
          const x = padL + colW * (steps.length + 1) + colW * 0.2;
          const w = colW * 0.6;
          const yTop = yScale(finalScore);
          const yZero = yScale(0);
          const positive = finalScore >= threshold;
          return (
            <g>
              <motion.rect
                initial={{ height: 0, y: yZero }}
                animate={{ height: Math.max(2, yZero - yTop), y: yTop }}
                transition={{ duration: 0.6, delay: 0.2 + steps.length * 0.07 }}
                x={x}
                width={w}
                fill={positive ? "hsl(145 65% 50% / 0.85)" : "hsl(0 75% 55% / 0.85)"}
                stroke={positive ? "hsl(145 65% 65%)" : "hsl(0 75% 70%)"}
                rx={4}
              />
              <text
                x={x + w / 2}
                y={yTop - 6}
                textAnchor="middle"
                fontSize="10"
                fill="hsl(var(--foreground))"
                className="num"
              >
                {finalScore.toFixed(3)}
              </text>
              <text
                x={x + w / 2}
                y={H - 8}
                textAnchor="middle"
                fontSize="10"
                fill="hsl(var(--muted-foreground))"
              >
                Final
              </text>
            </g>
          );
        })()}
      </svg>
    </div>
  );
}
