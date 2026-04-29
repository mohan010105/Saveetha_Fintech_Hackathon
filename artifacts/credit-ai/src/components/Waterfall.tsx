import { motion } from "framer-motion";
import type { FeatureContribution } from "@workspace/api-client-react";

interface Props {
  baseRate: number;
  contributions: FeatureContribution[];
  finalScore: number;
}

function sigmoid(x: number): number {
  if (!Number.isFinite(x)) return 0.5;
  if (x >= 0) {
    const z = Math.exp(-x);
    return 1 / (1 + z);
  }
  const z = Math.exp(x);
  return z / (1 + z);
}

function logit(p: number): number {
  const c = Math.max(1e-6, Math.min(1 - 1e-6, p));
  return Math.log(c / (1 - c));
}

export function Waterfall({ baseRate, contributions, finalScore }: Props) {
  const startLogit = logit(baseRate);
  let running = startLogit;
  const steps = contributions.map((c) => {
    const from = running;
    running += c.contribution;
    return {
      label: c.label,
      from,
      to: running,
      fromP: sigmoid(from),
      toP: sigmoid(running),
      delta: c.contribution,
    };
  });

  const allValues = [
    baseRate,
    finalScore,
    ...steps.map((s) => s.fromP),
    ...steps.map((s) => s.toP),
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

        {/* Gridline at 0.5 */}
        <line
          x1={padL}
          x2={W - padR}
          y1={yScale(0.5)}
          y2={yScale(0.5)}
          stroke="hsl(var(--border))"
          strokeDasharray="3 4"
          opacity={0.6}
        />
        <text
          x={padL - 6}
          y={yScale(0.5) + 4}
          textAnchor="end"
          fontSize="10"
          fill="hsl(var(--muted-foreground))"
        >
          0.5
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
                animate={{ height: yZero - yTop, y: yTop }}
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
          const yHi = yScale(Math.max(s.fromP, s.toP));
          const yLo = yScale(Math.min(s.fromP, s.toP));
          const positive = s.delta >= 0;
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
              />
              <text
                x={x + w / 2}
                y={yHi - 6}
                textAnchor="middle"
                fontSize="10"
                fill={positive ? "hsl(145 65% 65%)" : "hsl(0 75% 70%)"}
                className="num"
              >
                {positive ? "+" : ""}
                {s.delta.toFixed(3)}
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
          const positive = finalScore >= 0.5;
          return (
            <g>
              <motion.rect
                initial={{ height: 0, y: yZero }}
                animate={{ height: yZero - yTop, y: yTop }}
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
