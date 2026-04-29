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
import { clamp, formatINR, maskPan, toNumber } from "@/lib/format";

type FormState = {
  pan: string;
  legalName: string;
  dob: string;
  email: string;
  phone: string;
  income: string;
  loanAmount: string;
  creditScore: string;
  dti: string;
  age: string;
  gender: "male" | "female" | "other";
};

const DEFAULTS: FormState = {
  pan: "ABCDE1234F",
  legalName: "Aarav Sharma",
  dob: "1992-08-15",
  email: "aarav.sharma@example.com",
  phone: "+91 98765 43210",
  income: "950000",
  loanAmount: "500000",
  creditScore: "720",
  dti: "0.32",
  age: "32",
  gender: "male",
};

function buildPayload(f: FormState): ScoreLoanRequest {
  return {
    legalName: f.legalName || null,
    maskedPan: maskPan(f.pan) || null,
    income: clamp(toNumber(f.income), 0, 5_000_000),
    loanAmount: clamp(toNumber(f.loanAmount), 0, 100_000_000),
    creditScore: clamp(toNumber(f.creditScore, 700), 300, 900),
    dti: clamp(toNumber(f.dti, 0.3), 0, 2),
    age: clamp(toNumber(f.age, 30), 18, 100),
    gender: f.gender,
  };
}

export default function ScoreLoan() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(DEFAULTS);
  const [whatIf, setWhatIf] = useState({
    income: 950000,
    loanAmount: 500000,
    creditScore: 720,
    dti: 0.32,
    age: 32,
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
      income: clamp(whatIf.income, 0, 5_000_000),
      loanAmount: clamp(whatIf.loanAmount, 0, 100_000_000),
      creditScore: clamp(whatIf.creditScore, 300, 900),
      dti: clamp(whatIf.dti, 0, 2),
      age: clamp(whatIf.age, 18, 100),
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
        const res = await fetch("/api/predict", {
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
    effectiveInput.loanAmount,
    effectiveInput.creditScore,
    effectiveInput.dti,
    effectiveInput.age,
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
        description: `Score ${res.score.toFixed(3)} · Confidence ${(res.confidence * 100).toFixed(1)}%`,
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
            Live, explainable scoring. Adjust applicant attributes and see exactly which features moved the decision.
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
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={form.email} onChange={(e) => setF("email", e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" value={form.phone} onChange={(e) => setF("phone", e.target.value)} />
              </div>
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="glass rounded-2xl p-5"
          >
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">Financial profile</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="income">Annual income (₹)</Label>
                <Input id="income" type="number" inputMode="decimal" value={form.income} onChange={(e) => setF("income", e.target.value)} className="num" data-testid="input-income" />
              </div>
              <div>
                <Label htmlFor="loanAmount">Loan amount (₹)</Label>
                <Input id="loanAmount" type="number" inputMode="decimal" value={form.loanAmount} onChange={(e) => setF("loanAmount", e.target.value)} className="num" data-testid="input-loanamount" />
              </div>
              <div>
                <Label htmlFor="creditScore">Credit score (300–900)</Label>
                <Input id="creditScore" type="number" inputMode="numeric" value={form.creditScore} onChange={(e) => setF("creditScore", e.target.value)} className="num" data-testid="input-creditscore" />
              </div>
              <div>
                <Label htmlFor="dti">DTI ratio (0–2)</Label>
                <Input id="dti" type="number" step="0.01" inputMode="decimal" value={form.dti} onChange={(e) => setF("dti", e.target.value)} className="num" data-testid="input-dti" />
              </div>
              <div>
                <Label htmlFor="age">Age</Label>
                <Input id="age" type="number" inputMode="numeric" value={form.age} onChange={(e) => setF("age", e.target.value)} className="num" data-testid="input-age" />
              </div>
              <div>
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
              </div>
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
                    <div className="text-muted-foreground">Loan amount</div>
                    <div className="num text-base mt-0.5">{formatINR(toNumber(form.loanAmount), { compact: true })}</div>
                  </div>
                  <div className="rounded-lg bg-background/40 ring-1 ring-border p-3">
                    <div className="text-muted-foreground">Income</div>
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
                <Label htmlFor="whatif" className="cursor-pointer">Override applicant values</Label>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4">
              <SliderRow label="Income" min={100000} max={5000000} step={10000} value={whatIf.income} onChange={(v) => setWhatIf((s) => ({ ...s, income: v }))} format={(v) => formatINR(v, { compact: true })} testId="slider-income" />
              <SliderRow label="Loan amount" min={50000} max={5000000} step={10000} value={whatIf.loanAmount} onChange={(v) => setWhatIf((s) => ({ ...s, loanAmount: v }))} format={(v) => formatINR(v, { compact: true })} testId="slider-loan" />
              <SliderRow label="Credit score" min={300} max={900} step={1} value={whatIf.creditScore} onChange={(v) => setWhatIf((s) => ({ ...s, creditScore: v }))} format={(v) => v.toString()} testId="slider-credit" />
              <SliderRow label="DTI" min={0} max={2} step={0.01} value={whatIf.dti} onChange={(v) => setWhatIf((s) => ({ ...s, dti: v }))} format={(v) => v.toFixed(2)} testId="slider-dti" />
              <SliderRow label="Age" min={18} max={80} step={1} value={whatIf.age} onChange={(v) => setWhatIf((s) => ({ ...s, age: v }))} format={(v) => v.toString()} testId="slider-age" />
            </div>
          </motion.section>
        </div>
      </div>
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
