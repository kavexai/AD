"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// Language and currency constants
const CURRENCIES = ["NOK", "USD", "EUR"] as const;
const LANGS = ["EN", "NO"] as const;

// Provide a default webhook endpoint. This can be overridden by setting
// NEXT_PUBLIC_KAVEX_WEBHOOK at runtime. When hosting, set this env var
// to a serverless function or external service to collect submissions.
const WEBHOOK =
  (typeof window !== 'undefined' && (window as any).__KVEX_WEBHOOK__) ||
  process.env.NEXT_PUBLIC_KAVEX_WEBHOOK ||
  '/api/audit/submit';

// Internationalized strings for English and Norwegian (Bokmål)
const STRINGS = {
  EN: {
    loss: 'Loss per second',
    welcomeH1: 'You’re entering a private',
    welcomeH1B: 'KAVEX node',
    welcomeP:
      'This system measures how much of your operations still run on repetition — and what can think for itself.',
    start: 'Initialize Audit →',
    who: 'Who are you?',
    industry: 'Which industry?',
    painQ:
      'If your best people were gone for a week — how much would operations slow down?',
    everything: 'Everything',
    half: 'Half',
    little: 'Almost nothing',
    fbAll:
      'Teams choosing this usually lose 20–40% of payroll to repetition.',
    fbHalf: 'That pattern often hides 10–25% repetition.',
    fbLittle: 'Even efficient teams carry 10–20% repetition.',
    teamScale: 'Team scale',
    agents: 'Number of agents',
    salary: 'Monthly salary per agent',
    cont: 'Continue →',
    resultH: 'Cognitive loss detected',
    monthly: 'Monthly cost',
    annual: 'Annual cost',
    recovery: 'Recovery potential',
    proof: 'Teams your size cut 62% repetition within 30 days.',
    finalStep: 'Final Step',
    readiness: 'Cognitive Readiness',
    name: 'Name',
    email: 'Work Email *',
    company: 'Company',
    consent:
      'I consent to be contacted about the report and pilot. Data stored securely.',
    genReport: 'Generate ROI Report (Free)',
    reservePilot: 'Reserve Pilot (20,000 NOK refundable)',
    preparing: 'Your private node is being prepared',
    willSend: "You'll receive your ROI report at",
    profile: 'Your Cognitive Profile',
    readyLbl: 'Readiness',
    recovLbl: 'Recovery Potential',
    teamLbl: 'Team Size',
    back: '← Back',
  },
  NO: {
    loss: 'Tap pr. sekund',
    welcomeH1: 'Du går inn i en privat',
    welcomeH1B: 'KAVEX-node',
    welcomeP:
      'Systemet måler hvor mye av driften som fortsatt styres av repetisjon — og hva som kan tenke selv.',
    start: 'Initialiser audit →',
    who: 'Hvem er du?',
    industry: 'Hvilken bransje?',
    painQ:
      'Hvis de beste folkene dine var borte en uke — hvor mye bremser driften?',
    everything: 'Alt',
    half: 'Halvparten',
    little: 'Nesten ingenting',
    fbAll: 'Team som svarer dette mister ofte 20–40% av lønn til repetisjon.',
    fbHalf: 'Mønsteret skjuler gjerne 10–25% repetisjon.',
    fbLittle: 'Selv effektive team bærer ofte 10–20% repetisjon.',
    teamScale: 'Teamstørrelse',
    agents: 'Antall agenter',
    salary: 'Månedslønn per agent',
    cont: 'Fortsett →',
    resultH: 'Kognitivt tap oppdaget',
    monthly: 'Kostnad per måned',
    annual: 'Kostnad per år',
    recovery: 'Potensiell besparelse',
    proof: 'Team på din størrelse kuttet 62 % repetisjon på 30 dager.',
    finalStep: 'Siste steg',
    readiness: 'Kognitiv beredskap',
    name: 'Navn',
    email: 'Arbeids-epost *',
    company: 'Selskap',
    consent:
      'Jeg samtykker til at KAVEX kan kontakte meg om rapport og pilot. Data lagres sikkert.',
    genReport: 'Generer ROI-rapport (gratis)',
    reservePilot: 'Reserver pilot (20 000 NOK refunderbar)',
    preparing: 'Din private node klargjøres',
    willSend: 'Du mottar ROI-rapport på',
    profile: 'Din kognitive profil',
    readyLbl: 'Beredskap',
    recovLbl: 'Potensiell besparelse',
    teamLbl: 'Teamstørrelse',
    back: '← Tilbake',
  },
} as const;

// Helper to clamp a value between 0 and 1
const clamp01 = (x: number) => (isFinite(x) ? Math.max(0, Math.min(1, x)) : 0);

// Format currency according to locale and currency code.
function fmtCurrency(n: number, cur: string) {
  if (!isFinite(n)) return '—';
  try {
    return new Intl.NumberFormat('nb-NO', {
      style: 'currency',
      currency: cur,
      maximumFractionDigits: 0,
    }).format(Math.round(n));
  } catch {
    return `${Math.round(n).toLocaleString('nb-NO')} ${cur}`;
  }
}

// Compute estimates based on input values
function computeEstimates(opts: {
  agents: number;
  monthlySalary: number;
  painShare: number; // 0.25 / 0.5 / 0.75
}) {
  const agents = Number(opts.agents) || 0;
  const monthlySalary = Number(opts.monthlySalary) || 0;
  const painShare = Number(opts.painShare) || 0.5;

  const manualMonthly = agents * monthlySalary;
  const manualAnnual = manualMonthly * 12;
  // Recovery: 40–90% depending on painShare (0.25→40%, 0.75→90%)
  const recoverLow = manualAnnual * (0.4 + painShare * 0.2);
  const recoverHigh = manualAnnual * (0.6 + painShare * 0.3);
  const lossPerSecond = manualAnnual / (22 * 8 * 3600 * 12);
  const readiness = 0.25 + 0.35 * clamp01(painShare) + 0.4 * clamp01(agents / 20);
  return {
    manualMonthly,
    manualAnnual,
    recoverLow,
    recoverHigh,
    lossPerSecond,
    readiness: clamp01(readiness),
  };
}

/** Ambient orb background using motion animation */
const NeuralOrb: React.FC = () => (
  <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(16,185,129,0.10),transparent_55%),linear-gradient(to_bottom,#010b07,black)]" />
    <motion.div
      className="absolute -top-24 -left-24 w-[42vw] h-[42vw] rounded-full bg-emerald-500/15 blur-3xl"
      animate={{ x: [0, 30, -20, 0], y: [0, -25, 40, 0], opacity: [0.35, 0.6, 0.4, 0.35] }}
      transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
    />
    <motion.div
      className="absolute -bottom-24 -right-24 w-[46vw] h-[46vw] rounded-full bg-cyan-400/10 blur-3xl"
      animate={{ x: [0, -25, 25, 0], y: [0, 30, -20, 0], opacity: [0.3, 0.55, 0.4, 0.3] }}
      transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
    />
  </div>
);

/** Card wrapper to apply common card styles */
const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div
    className={
      'relative mx-auto w-full max-w-3xl rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-10 backdrop-blur-md shadow-[0_0_60px_rgba(16,185,129,0.12)] ' +
      (className || '')
    }
  >
    {children}
  </div>
);

/** Stat display for result numbers */
const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-2xl border border-white/10 bg-black/30 p-5">
    <div className="text-xs text-emerald-300/70">{label}</div>
    <div className="mt-2 text-2xl font-semibold text-white">{value}</div>
  </div>
);

/** Input field wrapper for consistent label styling */
const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <label className="block text-sm text-emerald-200/70 mb-2">{label}</label>
    {children}
  </div>
);

export default function KavexPhantomAudit() {
  const [lang, setLang] = useState<(typeof LANGS)[number]>('EN');
  const S = STRINGS[lang];
  const [currency, setCurrency] = useState<(typeof CURRENCIES)[number]>('NOK');

  // Step index: 0–6 (0: welcome, 1: identity, 2: pain, 3: team, 4: result, 5: final, 6: success)
  const [step, setStep] = useState(0);
  const [data, setData] = useState({
    role: '',
    industry: '',
    painShare: 0 as 0 | 0.25 | 0.5 | 0.75,
    agents: '',
    monthlySalary: '',
    firstName: '',
    email: '',
    company: '',
    consent: false,
  });
  const [accLoss, setAccLoss] = useState(0);
  const [submitted, setSubmitted] = useState<null | 'report' | 'pilot'>(null);

  // Compute metrics when relevant data changes
  const estimates = useMemo(
    () =>
      computeEstimates({
        agents: Number(data.agents) || 0,
        monthlySalary: Number(data.monthlySalary) || 0,
        painShare: Number(data.painShare) || 0.5,
      }),
    [data.agents, data.monthlySalary, data.painShare]
  );

  // Automatically move from identity step to pain step after both selections
  useEffect(() => {
    if (step === 1 && data.role && data.industry) {
      const t = setTimeout(() => setStep(2), 600);
      return () => clearTimeout(t);
    }
  }, [data.role, data.industry, step]);

  // Live loss ticker increments each second during interactive steps
  useEffect(() => {
    if (step === 0 || !estimates.lossPerSecond) return;
    const id = setInterval(() => setAccLoss((v) => v + estimates.lossPerSecond), 1000);
    return () => clearInterval(id);
  }, [step, estimates.lossPerSecond]);

  // Progress percentage for progress bar (max step considered 5)
  const progress = Math.round((Math.min(step, 5) / 5) * 100);
  const readinessPct = Math.round(estimates.readiness * 100);
  const canPilot = estimates.readiness >= 0.6;

  async function submit(action: 'report' | 'pilot') {
    const payload = {
      action,
      state: {
        ...data,
        currency,
        lang,
      },
      estimates: {
        manualMonthly: estimates.manualMonthly,
        manualAnnual: estimates.manualAnnual,
        recoverLow: estimates.recoverLow,
        recoverHigh: estimates.recoverHigh,
        readiness: estimates.readiness,
        lossPerSecond: estimates.lossPerSecond,
      },
      ts: new Date().toISOString(),
    };
    try {
      await fetch(WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      setSubmitted(action);
      setStep(6);
    } catch {
      alert('Submit failed. Please try again.');
    }
  }

  // Screen animation variants for AnimatePresence
  const screenAnim = {
    initial: { opacity: 0, y: 18, scale: 0.98 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -18, scale: 0.98 },
    transition: { duration: 0.35, ease: 'easeInOut' },
  };

  return (
    <div className="relative min-h-[100dvh] bg-black text-white overflow-hidden">
      <NeuralOrb />
      {/* Top bar: back button and toggles */}
      <div className="fixed inset-x-0 top-0 z-40 flex items-center justify-between px-4 py-4">
        <div className="pointer-events-auto">
          {step > 0 && step < 6 && (
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white/80 hover:bg-white/10"
            >
              {S.back}
            </button>
          )}
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 p-1">
            {CURRENCIES.map((c) => (
              <button
                key={c}
                onClick={() => setCurrency(c)}
                className={
                  'px-3 py-1 rounded-lg text-xs ' +
                  (currency === c
                    ? 'bg-emerald-500/30 text-white shadow-[0_0_12px_#10b98155]'
                    : 'text-white/70 hover:bg-white/10')
                }
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 p-1">
            {LANGS.map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={
                  'px-3 py-1 rounded-lg text-xs ' +
                  (lang === l
                    ? 'bg-emerald-500/30 text-white shadow-[0_0_12px_#10b98155]'
                    : 'text-white/70 hover:bg-white/10')
                }
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Loss ticker in top-left during audit steps */}
      {step >= 1 && step < 6 && (
        <div className="fixed top-4 left-4 z-40 rounded-xl border border-white/10 bg-black/50 px-4 py-3 backdrop-blur">
          <div className="text-[11px] text-emerald-200/70">{S.loss}</div>
          <div className="text-lg font-semibold text-red-400">
            {fmtCurrency(estimates.lossPerSecond, currency)}
          </div>
        </div>
      )}

      {/* Progress bar */}
      <div className="fixed inset-x-0 top-16 z-30 px-4">
        <div className="mx-auto w-full max-w-3xl h-1 rounded-full bg-white/10 overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-emerald-500"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.6, ease: 'easeInOut' }}
          />
        </div>
      </div>

      {/* Main content container */}
      <div className="container mx-auto px-4 py-28">
        <Card>
          <AnimatePresence mode="wait" initial={false}>
            {/* Step 0: Welcome */}
            {step === 0 && (
              <motion.div key="s0" {...screenAnim} className="text-center">
                <div className="relative mb-8 h-28 w-28 mx-auto rounded-full bg-emerald-400/20">
                  <div className="absolute inset-0 rounded-full bg-emerald-400/30 blur-2xl animate-pulse" />
                  <div className="absolute inset-2 rounded-full bg-emerald-500/40" />
                </div>
                <h1 className="text-4xl sm:text-5xl font-light tracking-tight">
                  {S.welcomeH1}
                  <br />
                  <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
                    {S.welcomeH1B}
                  </span>
                </h1>
                <p className="mt-4 text-emerald-100/70 max-w-xl mx-auto">{S.welcomeP}</p>
                <button
                  onClick={() => setStep(1)}
                  className="mt-8 inline-flex items-center justify-center rounded-2xl px-6 py-4 font-medium text-black shadow-[0_0_25px_#10b98155] bg-gradient-to-r from-emerald-400 via-emerald-500 to-cyan-400 hover:shadow-[0_0_35px_#10b98177] transition-transform hover:scale-[1.02]"
                >
                  {S.start}
                </button>
              </motion.div>
            )}

            {/* Step 1: Identity */}
            {step === 1 && (
              <motion.div key="s1" {...screenAnim}>
                <h2 className="text-3xl font-light">{S.who}</h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  {[
                    'Founder',
                    'CEO',
                    'COO',
                    'Head of Support',
                    'Head of CX',
                    'Operations Manager',
                    'Other',
                  ].map((r) => (
                    <button
                      key={r}
                      onClick={() => setData((d) => ({ ...d, role: r }))}
                      className={
                        'px-4 py-2 rounded-xl border transition-all ' +
                        (data.role === r
                          ? ' bg-emerald-500/20 border-emerald-400/40 text-white shadow-[0_0_18px_#10b98155]'
                          : ' bg-white/5 border-white/10 text-white/80 hover:bg-white/10')
                      }
                    >
                      {r}
                    </button>
                  ))}
                </div>
                {data.role && (
                  <>
                    <h2 className="mt-10 text-3xl font-light">{S.industry}</h2>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {[
                        { k: 'ecom', l: 'E-commerce' },
                        { k: 'saas', l: 'SaaS' },
                        { k: 'fintech', l: 'Fintech' },
                        { k: 'logistics', l: 'Logistics' },
                        { k: 'b2b', l: 'B2B Services' },
                        { k: 'other', l: 'Other' },
                      ].map((x) => (
                        <button
                          key={x.k}
                          onClick={() => setData((d) => ({ ...d, industry: x.k }))}
                          className={
                            'px-4 py-2 rounded-xl border transition-all ' +
                            (data.industry === x.k
                              ? ' bg-emerald-500/20 border-emerald-400/40 text-white shadow-[0_0_18px_#10b98155]'
                              : ' bg-white/5 border-white/10 text-white/80 hover:bg-white/10')
                          }
                        >
                          {x.l}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </motion.div>
            )}

            {/* Step 2: Pain Mirror */}
            {step === 2 && (
              <motion.div key="s2" {...screenAnim}>
                <h2 className="text-3xl font-light">{S.painQ}</h2>
                <div className="mt-5 space-y-4">
                  {[
                    { k: 0.75 as const, l: S.everything, fb: S.fbAll },
                    { k: 0.5 as const, l: S.half, fb: S.fbHalf },
                    { k: 0.25 as const, l: S.little, fb: S.fbLittle },
                  ].map((o) => (
                    <button
                      key={o.k}
                      type="button"
                      onClick={() => {
                        setData((d) => ({ ...d, painShare: o.k }));
                        setTimeout(() => setStep(3), 700);
                      }}
                      className={
                        'w-full text-left p-5 rounded-2xl border transition-all ' +
                        (data.painShare === o.k
                          ? ' bg-emerald-500/20 border-emerald-400/40'
                          : ' bg-white/5 border-white/10 hover:bg-white/10')
                      }
                    >
                      <div className="text-xl font-medium">{o.l}</div>
                      {data.painShare === o.k && (
                        <div className="mt-1 text-sm text-emerald-200/70">{o.fb}</div>
                      )}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Step 3: Team Scale */}
            {step === 3 && (
              <motion.div key="s3" {...screenAnim}>
                <h2 className="text-3xl font-light">{S.teamScale}</h2>
                <div className="mt-6 grid sm:grid-cols-2 gap-5">
                  <Field label={S.agents}>
                    <input
                      inputMode="numeric"
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-3 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                      value={data.agents}
                      onChange={(e) => setData((d) => ({ ...d, agents: e.target.value }))}
                      placeholder="10"
                    />
                  </Field>
                  <Field label={S.salary}>
                    <input
                      inputMode="numeric"
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-3 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                      value={data.monthlySalary}
                      onChange={(e) => setData((d) => ({ ...d, monthlySalary: e.target.value }))}
                      placeholder="35000"
                    />
                  </Field>
                </div>
                <div className="mt-6 text-right">
                  <button
                    disabled={
                      !(Number(data.agents) >= 1) || !(Number(data.monthlySalary) >= 5000)
                    }
                    onClick={() => setStep(4)}
                    className="inline-flex items-center justify-center rounded-2xl px-6 py-4 font-medium text-black shadow-[0_0_25px_#10b98155] bg-gradient-to-r from-emerald-400 via-emerald-500 to-cyan-400 hover:shadow-[0_0_35px_#10b98177] transition-transform hover:scale-[1.02] disabled:opacity-50"
                  >
                    {S.cont}
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 4: Results */}
            {step === 4 && (
              <motion.div key="s4" {...screenAnim}>
                <h2 className="text-3xl font-light">{S.resultH}</h2>
                <div className="mt-5 grid sm:grid-cols-3 gap-5">
                  <Stat label={S.monthly} value={fmtCurrency(estimates.manualMonthly, currency)} />
                  <Stat label={S.annual} value={fmtCurrency(estimates.manualAnnual, currency)} />
                  <Stat label={S.recovery} value={`${fmtCurrency(estimates.recoverHigh / 12, currency)}/mo`} />
                </div>
                <div className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-100/80">
                  ✓ {S.proof}
                </div>
                <div className="mt-6 text-right">
                  <button
                    onClick={() => setStep(5)}
                    className="inline-flex items-center justify-center rounded-2xl px-6 py-4 font-medium text-black shadow-[0_0_25px_#10b98155] bg-gradient-to-r from-emerald-400 via-emerald-500 to-cyan-400 hover:shadow-[0_0_35px_#10b98177] transition-transform hover:scale-[1.02]"
                  >
                    {S.cont}
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 5: Final capture */}
            {step === 5 && (
              <motion.div key="s5" {...screenAnim}>
                <h2 className="text-3xl font-light">{S.finalStep}</h2>
                <div className="mt-6 text-center">
                  <div className="text-6xl font-light">{readinessPct}%</div>
                  <div className="text-sm text-emerald-200/70">{S.readiness}</div>
                </div>
                <div className="mt-6 grid sm:grid-cols-2 gap-5">
                  <Field label={S.name}>
                    <input
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-3 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                      value={data.firstName}
                      onChange={(e) => setData((d) => ({ ...d, firstName: e.target.value }))}
                      placeholder="John Doe"
                    />
                  </Field>
                  <Field label={S.email}>
                    <input
                      type="email"
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-3 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                      value={data.email}
                      onChange={(e) => setData((d) => ({ ...d, email: e.target.value }))}
                      placeholder="john@company.com"
                    />
                  </Field>
                  <Field label={S.company}>
                    <input
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-3 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                      value={data.company}
                      onChange={(e) => setData((d) => ({ ...d, company: e.target.value }))}
                      placeholder="Acme Corp"
                    />
                  </Field>
                </div>
                <div className="mt-4 flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-4">
                  <input
                    id="consent"
                    type="checkbox"
                    checked={data.consent}
                    onChange={(e) => setData((d) => ({ ...d, consent: e.target.checked }))}
                    className="mt-1"
                  />
                  <label htmlFor="consent" className="text-sm text-emerald-200/80">
                    {S.consent}
                  </label>
                </div>
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    disabled={!data.email || !data.consent}
                    onClick={() => submit('report')}
                    className="inline-flex items-center justify-center rounded-2xl px-6 py-4 font-medium text-black shadow-[0_0_25px_#10b98155] bg-gradient-to-r from-emerald-400 via-emerald-500 to-cyan-400 hover:shadow-[0_0_35px_#10b98177] transition-transform hover:scale-[1.02] disabled:opacity-50"
                  >
                    {S.genReport}
                  </button>
                  {canPilot && (
                    <button
                      disabled={!data.email || !data.consent}
                      onClick={() => submit('pilot')}
                      className="inline-flex items-center justify-center rounded-2xl px-6 py-4 font-medium border border-white/15 text-white/90 bg-white/5 hover:bg-white/10 transition-all disabled:opacity-50"
                    >
                      {S.reservePilot}
                    </button>
                  )}
                </div>
              </motion.div>
            )}

            {/* Step 6: Success */}
            {step === 6 && (
              <motion.div key="s6" {...screenAnim}>
                <div className="text-center">
                  <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-emerald-500/20 grid place-items-center">
                    <div className="text-4xl">✓</div>
                  </div>
                  <h3 className="text-3xl font-light">{S.preparing}</h3>
                  <p className="mt-2 text-emerald-100/70">
                    {S.willSend}{' '}
                    <span className="font-semibold text-white">{data.email}</span>.
                  </p>
                </div>
                <div className="mt-8 grid sm:grid-cols-3 gap-5">
                  <Stat label={S.readyLbl} value={`${readinessPct}%`} />
                  <Stat
                    label={S.recovLbl}
                    value={`${fmtCurrency(estimates.recoverHigh / 12, currency)}/mo`}
                  />
                  <Stat label={S.teamLbl} value={`${Number(data.agents) || 0}`} />
                </div>
                <div className="mt-6 text-sm text-emerald-200/70">
                  While you wait, see how a 15-agent team cut 72% costs →{' '}
                  <a className="underline" href="/case/15-agents">
                    Open Case
                  </a>
                  .
                </div>
                {submitted && (
                  <div className="mt-4 text-xs text-emerald-300/70">
                    Submitted action: <span className="font-semibold">{submitted}</span>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Footer: progress and accumulated loss */}
          <div className="mt-6 w-full">
            <div className="flex items-center justify-between text-xs text-emerald-300/70">
              <div>Neural Sync: {progress}%</div>
              <div>
                Ongoing loss:{' '}
                <span className="font-semibold text-emerald-200">
                  {fmtCurrency(accLoss, currency)}
                </span>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

// Basic tests for computeEstimates – run automatically when loaded
(() => {
  const test = computeEstimates({ agents: 10, monthlySalary: 35000, painShare: 0.5 });
  if (test.manualMonthly !== 350000) {
    console.warn('Test failed: manualMonthly');
  }
  if (test.manualAnnual !== 4200000) {
    console.warn('Test failed: manualAnnual');
  }
})();