import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import {
  useScoreLoan,
  getGetAuditSummaryQueryKey,
  getListAuditLogQueryKey,
  type ScoreLoanRequest,
  type ScoreLoanResponse,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ScoreGauge } from "@/components/ScoreGauge";
import { ContributionsBar } from "@/components/ContributionsBar";
import { Waterfall } from "@/components/Waterfall";
import { clamp, formatINR, formatPct, maskPan, toNumber } from "@/lib/format";

type FormState = {
  pan: string;
  legalName: string;
  dob: string;
  email: string;
  phone: string;
  income: string;
  expenses: string;
  savings: string;
  emi: string;
  creditUtilization: string;
  missedPayments: string;
  age: string;
  gender: "male" | "female" | "other";
};

const DEFAULTS: FormState = {
  pan: "ABCDE1234F",
  legalName: "Aarav Sharma",
  dob: "1992-08-15",
  email: "aarav.sharma@example.com",
  phone: "+91 98765 43210",
  income: "85000",
  expenses: "32000",
  savings: "22000",
  emi: "18000",
  creditUtilization: "0.22",
  missedPayments: "0",
  age: "32",
  gender: "male",
};

function buildPayload(f: FormState): ScoreLoanRequest {
  return {
    legalName: f.legalName || null,
    maskedPan: maskPan(f.pan) || null,
    income: clamp(toNumber(f.income), 0, 1e8),
    expenses: clamp(toNumber(f.expenses), 0, 1e8),
    savings: clamp(toNumber(f.savings), 0, 1e8),
    emi: clamp(toNumber(f.emi), 0, 1e8),
    creditUtilization: clamp(toNumber(f.creditUtilization, 0.3), 0, 1),
    missedPayments: Math.round(clamp(toNumber(f.missedPayments, 0), 0, 99)),
    age: Math.round(clamp(toNumber(f.age, 30), 18, 100)),
    gender: f.gender,
  };
}

type WhatIf = {
  income: number;
  expenses: number;
  savings: number;
  emi: number;
  creditUtilization: number;
  missedPayments: number;
};

export default function ScoreLoan() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(DEFAULTS);
  const [whatIf, setWhatIf] = useState<WhatIf>({
    income: 85000,
    expenses: 32000,
    savings: 22000,
    emi: 18000,
    creditUtilization: 0.22,
    missedPayments: 0,
  });
  const [whatIfActive, setWhatIfActive] = useState(false);
  const [lockedBaseline, setLockedBaseline] = useState<ScoreLoanResponse | null>(null);
  const [livePreview, setLivePreview] = useState<ScoreLoanResponse | null>(null);
  const [previewing, setPreviewing] = useState(false);

  const persistMutation = useScoreLoan();

  const effectiveInput = useMemo(() => {
    const base = buildPayload(form);
    if (!whatIfActive) return base;
    return {
      ...base,
      income: clamp(whatIf.income, 0, 1e8),
      expenses: clamp(whatIf.expenses, 0, 1e8),
      savings: clamp(whatIf.savings, 0, 1e8),
      emi: clamp(whatIf.emi, 0, 1e8),
      creditUtilization: clamp(whatIf.creditUtilization, 0, 1),
      missedPayments: Math.round(clamp(whatIf.missedPayments, 0, 99)),
    };
  }, [form, whatIf, whatIfActive]);

  // Live, debounced preview
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => {
    const handle = setTimeout(async () => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      setPreviewing(true);
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}api/predict`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...effectiveInput, persist: false }),
          signal: ac.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: ScoreLoanResponse = await res.json();
        if (!ac.signal.aborted) {
          setLivePreview(data);
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          // ignore — keep last preview
        }
      } finally {
        if (!ac.signal.aborted) setPreviewing(false);
      }
    }, 300);
    return () => clearTimeout(handle);
  }, [
    effectiveInput.income,
    effectiveInput.expenses,
    effectiveInput.savings,
    effectiveInput.emi,
    effectiveInput.creditUtilization,
    effectiveInput.missedPayments,
    effectiveInput.gender,
  ]);

  const handlePersist = async () => {
    try {
      const res = await persistMutation.mutateAsync({
        data: { ...buildPayload(form), persist: true },
      });
      setLivePreview(res);
      setLockedBaseline(res);
      toast({
        title: res.decision === "approved" ? "Decision recorded: Approved" : "Decision recorded: Rejected",
        description: `Raw score ${res.rawScore}/900 · Confidence ${(res.confidence * 100).toFixed(1)}%`,
      });
      queryClient.invalidateQueries({ queryKey: getGetAuditSummaryQueryKey() });
      queryClient.invalidateQueries({ queryKey: getListAuditLogQueryKey() });
    } catch (err) {
      toast({
        title: "Could not record decision",
        description: (err as Error).message,
        variant: "destructive",
      });
    }
  };

  const setF = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const incomeNum = toNumber(form.income);
  const savingsRatio = incomeNum > 0 ? toNumber(form.savings) / incomeNum : 0;
  const expenseRatio = incomeNum > 0 ? toNumber(form.expenses) / incomeNum : 0;
  const emiRatio = incomeNum > 0 ? toNumber(form.emi) / incomeNum : 0;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <motion.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl font-semibold tracking-tight text-balance"
          >
            Loan decisioning
          </motion.h1>
          <p className="text-sm text-muted-foreground mt-1">
            Live, explainable scoring from transaction behaviour. Adjust monthly cashflow and repayment history to see exactly which rules moved the decision.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className={`text-xs px-2 py-1 rounded-md ring-1 ${previewing ? "bg-primary/10 text-primary ring-primary/30" : "bg-muted text-muted-foreground ring-border"}`}>
            {previewing ? "Re-scoring…" : "Up to date"}
          </div>
          <Button
            onClick={handlePersist}
            disabled={persistMutation.isPending}
            data-testid="button-generate-decision"
          >
            {persistMutation.isPending ? "Recording…" : "Generate Decision"}
          </Button>
        </div>
      </header>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Left form */}
        <div className="lg:col-span-2 space-y-4">
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-5"
          >
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">Applicant identity</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label htmlFor="pan">PAN</Label>
                <Input
                  id="pan"
                  value={form.pan}
                  onChange={(e) => setF("pan", e.target.value.toUpperCase())}
                  placeholder="ABCDE1234F"
                  className="num"
                  data-testid="input-pan"
                />
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  Sent as <span className="num text-foreground/80">{maskPan(form.pan) || "—"}</span>
                </p>
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="legalName">Legal name</Label>
                <Input
                  id="legalName"
                  value={form.legalName}
                  onChange={(e) => setF("legalName", e.target.value)}
                  data-testid="input-legalname"
                />
              </div>
              <div>
                <Label htmlFor="dob">Date of birth</Label>
                <Input id="dob" type="date" value={form.dob} onChange={(e) => setF("dob", e.target.value)} />
              </div>
              <div>
                <Label htmlFor="age">Age</Label>
                <Input id="age" type="number" inputMode="numeric" value={form.age} onChange={(e) => setF("age", e.target.value)} className="num" data-testid="input-age" />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={form.email} onChange={(e) => setF("email", e.target.value)} />
              </div>
              <div>
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" value={form.phone} onChange={(e) => setF("phone", e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Label>Gender</Label>
                <RadioGroup
                  value={form.gender}
                  onValueChange={(v) => setF("gender", v as FormState["gender"])}
                  className="flex gap-4 mt-2"
                >
                  {(["female", "male", "other"] as const).map((g) => (
                    <div key={g} className="flex items-center gap-2">
                      <RadioGroupItem value={g} id={`gender-${g}`} />
                      <Label htmlFor={`gender-${g}`} className="capitalize cursor-pointer">{g}</Label>
                    </div>
                  ))}
                </RadioGroup>
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  Captured for fairness monitoring only — never used in scoring.
                </p>
              </div>
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="glass rounded-2xl p-5"
          >
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">Transaction behaviour (monthly)</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="income">Income (₹)</Label>
                <Input id="income" type="number" inputMode="decimal" value={form.income} onChange={(e) => setF("income", e.target.value)} className="num" data-testid="input-income" />
              </div>
              <div>
                <Label htmlFor="expenses">Expenses (₹)</Label>
                <Input id="expenses" type="number" inputMode="decimal" value={form.expenses} onChange={(e) => setF("expenses", e.target.value)} className="num" data-testid="input-expenses" />
              </div>
              <div>
                <Label htmlFor="savings">Savings (₹)</Label>
                <Input id="savings" type="number" inputMode="decimal" value={form.savings} onChange={(e) => setF("savings", e.target.value)} className="num" data-testid="input-savings" />
              </div>
              <div>
                <Label htmlFor="emi">EMI (₹)</Label>
                <Input id="emi" type="number" inputMode="decimal" value={form.emi} onChange={(e) => setF("emi", e.target.value)} className="num" data-testid="input-emi" />
              </div>
              <div>
                <Label htmlFor="creditUtilization">Credit utilisation (0–1)</Label>
                <Input id="creditUtilization" type="number" step="0.01" min="0" max="1" inputMode="decimal" value={form.creditUtilization} onChange={(e) => setF("creditUtilization", e.target.value)} className="num" data-testid="input-cu" />
              </div>
              <div>
                <Label htmlFor="missedPayments">Missed payments (12 mo)</Label>
                <Input id="missedPayments" type="number" min="0" inputMode="numeric" value={form.missedPayments} onChange={(e) => setF("missedPayments", e.target.value)} className="num" data-testid="input-missed" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 mt-4 text-xs">
              <DerivedStat label="Savings ratio" value={formatPct(savingsRatio, 0)} good={savingsRatio > 0.3} />
              <DerivedStat label="Expense ratio" value={formatPct(expenseRatio, 0)} good={expenseRatio < 0.5} bad={expenseRatio > 0.8} />
              <DerivedStat label="EMI ratio" value={formatPct(emiRatio, 0)} good={emiRatio < 0.4} />
            </div>
          </motion.section>
        </div>

        {/* Right results */}
        <div className="lg:col-span-3 space-y-4">
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-6"
          >
            <div className="grid md:grid-cols-2 gap-6 items-center">
              <div className="flex justify-center">
                {livePreview ? (
                  <ScoreGauge
                    score={livePreview.score}
                    decision={livePreview.decision}
                    confidence={livePreview.confidence}
                  />
                ) : (
                  <Skeleton className="h-[180px] w-[220px] rounded-2xl" />
                )}
              </div>
              <div className="space-y-3">
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Reasoning</div>
                {livePreview ? (
                  <p className="text-sm leading-relaxed text-foreground/90 text-balance" data-testid="text-explanation">
                    {livePreview.explanation || "—"}
                  </p>
                ) : (
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-4 w-4/6" />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                  <div className="rounded-lg bg-background/40 ring-1 ring-border p-3">
                    <div className="text-muted-foreground">Raw score</div>
                    <div className="num text-base mt-0.5">{livePreview ? `${livePreview.rawScore} / 900` : "—"}</div>
                  </div>
                  <div className="rounded-lg bg-background/40 ring-1 ring-border p-3">
                    <div className="text-muted-foreground">Monthly income</div>
                    <div className="num text-base mt-0.5">{formatINR(toNumber(form.income), { compact: true })}</div>
                  </div>
                </div>
              </div>
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="glass rounded-2xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold">Feature contributions</h3>
              <div className="flex items-center gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <Switch
                    id="lock"
                    checked={!!lockedBaseline}
                    onCheckedChange={(checked) => setLockedBaseline(checked ? livePreview : null)}
                    data-testid="switch-lock-baseline"
                  />
                  <Label htmlFor="lock" className="cursor-pointer">Lock baseline</Label>
                </div>
              </div>
            </div>
            {livePreview ? (
              <ContributionsBar
                contributions={livePreview.contributions}
                ghost={lockedBaseline?.contributions}
              />
            ) : (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-6 w-full" />
                ))}
              </div>
            )}
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass rounded-2xl p-6"
          >
            <h3 className="text-sm font-semibold mb-4">Decision waterfall</h3>
            {livePreview ? (
              <Waterfall
                baseRate={livePreview.baseRate}
                contributions={livePreview.contributions}
                finalScore={livePreview.score}
                threshold={livePreview.threshold}
              />
            ) : (
              <Skeleton className="h-[220px] w-full" />
            )}
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="glass rounded-2xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold">What-if analysis</h3>
              <div className="flex items-center gap-2 text-xs">
                <Switch id="whatif" checked={whatIfActive} onCheckedChange={setWhatIfActive} data-testid="switch-whatif" />
                <Label htmlFor="whatif" className="cursor-pointer">Override transaction values</Label>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4">
              <SliderRow label="Income" min={10000} max={500000} step={1000} value={whatIf.income} onChange={(v) => setWhatIf((s) => ({ ...s, income: v }))} format={(v) => formatINR(v, { compact: true })} testId="slider-income" />
              <SliderRow label="Expenses" min={0} max={500000} step={1000} value={whatIf.expenses} onChange={(v) => setWhatIf((s) => ({ ...s, expenses: v }))} format={(v) => formatINR(v, { compact: true })} testId="slider-expenses" />
              <SliderRow label="Savings" min={0} max={500000} step={1000} value={whatIf.savings} onChange={(v) => setWhatIf((s) => ({ ...s, savings: v }))} format={(v) => formatINR(v, { compact: true })} testId="slider-savings" />
              <SliderRow label="EMI" min={0} max={500000} step={1000} value={whatIf.emi} onChange={(v) => setWhatIf((s) => ({ ...s, emi: v }))} format={(v) => formatINR(v, { compact: true })} testId="slider-emi" />
              <SliderRow label="Credit utilisation" min={0} max={1} step={0.01} value={whatIf.creditUtilization} onChange={(v) => setWhatIf((s) => ({ ...s, creditUtilization: v }))} format={(v) => formatPct(v, 0)} testId="slider-cu" />
              <SliderRow label="Missed payments" min={0} max={6} step={1} value={whatIf.missedPayments} onChange={(v) => setWhatIf((s) => ({ ...s, missedPayments: v }))} format={(v) => v.toString()} testId="slider-missed" />
            </div>
          </motion.section>
        </div>
      </div>
    </div>
  );
}

function DerivedStat({
  label,
  value,
  good,
  bad,
}: {
  label: string;
  value: string;
  good?: boolean;
  bad?: boolean;
}) {
  const tone = bad
    ? "ring-rose-500/40 bg-rose-500/10 text-rose-200"
    : good
    ? "ring-emerald-500/40 bg-emerald-500/10 text-emerald-200"
    : "ring-border bg-background/40 text-foreground/80";
  return (
    <div className={`rounded-md ring-1 px-2.5 py-1.5 ${tone}`}>
      <div className="text-[10px] uppercase tracking-wider opacity-80">{label}</div>
      <div className="num text-sm mt-0.5">{value}</div>
    </div>
  );
}

function SliderRow({
  label,
  min,
  max,
  step,
  value,
  onChange,
  format,
  testId,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
  testId: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>
        <span className="num text-xs text-foreground/90">{format(value)}</span>
      </div>
      <Slider
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={(vals) => onChange(vals[0] ?? value)}
        data-testid={testId}
      />
    </div>
  );
}
