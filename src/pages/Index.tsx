import { useState, useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { FormData, PredictionResult } from "@/types/detector";
import { InputPanel } from "@/components/detector/InputPanel";
import { VerdictCard } from "@/components/detector/VerdictCard";
import { ExplanationTabs } from "@/components/detector/ExplanationTabs";
import { GuideModal } from "@/components/detector/GuideModal";
import {
  ShieldHalf,
  Sun,
  Moon,
  Sparkles,
  BookOpen,
  ChevronDown,
  Info,
} from "lucide-react";

const FLASK_URL = "http://localhost:5000"; // ← change to your Flask server URL

const EMPTY_FORM: FormData = {
  headline: "",
  content: "",
  url: "",
  publication_date: "",
  author: "",
  brand: "",
};

function ExplainabilityCollapsible({
  result,
  onInfoClick,
}: {
  result: PredictionResult;
  onInfoClick: () => void;
}) {
  const [open, setOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (!open || !contentRef.current) return;
    const el = contentRef.current;
    // Measure immediately
    setHeight(el.scrollHeight);
    // Also observe size changes (e.g. tab switches)
    const ro = new ResizeObserver(() => setHeight(el.scrollHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  return (
    <div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex-1 justify-center group relative flex items-center gap-3 px-5 py-2.5 rounded-full cursor-pointer transition-all duration-300 fhover:scale-[1.02] factive:scale-[0.98]"
        >
          {/* Animated gradient border */}
          <span className="absolute inset-0 rounded-full p-[2px] overflow-hidden">
            <span
              className="absolute inset-[-50%] animate-spin-slow transition-opacity duration-300"
              style={{
                background:
                  "conic-gradient(from 10deg, hsl(var(--primary)), hsl(var(--accent)), hsl(210 80% 60%), hsl(260 70% 60%), hsl(var(--primary)))",
                animationDuration: "13s",
                animationDelay: "3.5s",
                animationTimingFunction: "ease-in-out",
                animationPlayState: open ? "paused" : "running",
                opacity: open ? 0 : 1,
              }}
            />
          </span>
          {/* Inner background */}
          <span className="absolute inset-[2px] rounded-full bg-background" />

          <span className="relative text-sm font-semibold tracking-wide text-foreground">
            {open ? "Hide model reasoning" : "See why it was flagged"}
          </span>
          <ChevronDown
            className={`relative w-4 h-4 text-muted-foreground transition-transform duration-300 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
        <button
          onClick={onInfoClick}
          className="text-muted-foreground/50 hover:text-primary transition-colors"
          aria-label="Info about explainability"
        >
          <Info className="w-3.5 h-3.5" />
        </button>
      </div>
      <div
        style={{
          maxHeight: open ? height : 0,
          opacity: open ? 1 : 0,
        }}
        className="overflow-hidden transition-all duration-300 ease-in-out"
      >
        <div ref={contentRef} className="pt-4">
          <ExplanationTabs result={result} />
        </div>
      </div>
    </div>
  );
}

const Index = () => {
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideStep, setGuideStep] = useState(0);
  const openGuideAt = (step: number) => {
    setGuideStep(step);
    setGuideOpen(true);
  };
  const { theme, setTheme } = useTheme();

  // Show guide on first visit
  useEffect(() => {
    const seen = localStorage.getItem("guide_seen");
    if (!seen) {
      setGuideOpen(true);
      localStorage.setItem("guide_seen", "1");
    }
  }, []);

  // ─── Uncomment one of the two analyze functions below ───

  // ① REAL: calls your Flask /predict endpoint
  const analyze = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`${FLASK_URL}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headline: form.headline,
          content: form.content,
          metadata: {
            url: form.url,
            publication_date: form.publication_date,
            author: form.author,
            brand: form.brand,
          },
          explain_lime: true,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setResult(data as PredictionResult);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not reach the Flask server.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: keyof FormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="min-h-screen bg-background">
      {/* ── Header ── */}
      <header className="border-b border-border bg-card/60 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center gap-3">
          <ShieldHalf className="w-6 h-6 text-primary" />
          <div className="flex-1 hidden md:block">
            <h1 className="text-lg font-bold font-display leading-none">
              Fake News Detection
            </h1>
            <p className="text-xs text-muted-foreground">
              XLM-R + XGBoost · LIME & SHAP Explainability
            </p>
          </div>
          {/* Guide button */}
          <button
            onClick={() => openGuideAt(0)}
            className="w-9 h-9 rounded-lg flex items-center justify-center border border-border bg-card hover:bg-muted transition-colors"
            aria-label="Open guide"
            title="Open Guide"
          >
            <BookOpen className="w-4 h-4 text-muted-foreground" />
          </button>
          {/* Theme toggle */}
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="w-9 h-9 rounded-lg flex items-center justify-center border border-border bg-card hover:bg-muted transition-colors"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-muted-foreground" />
            ) : (
              <Moon className="w-4 h-4 text-muted-foreground" />
            )}
          </button>
        </div>
      </header>

      {/* ── Main layout ── */}
      <main className="max-w-6xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* ── Left: Input ── */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground font-display">
              Article Input
            </h2>
            <button
              onClick={() => openGuideAt(1)}
              className="text-muted-foreground/50 hover:text-primary transition-colors"
              aria-label="Info about inputs"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <InputPanel
              form={form}
              onChange={handleChange}
              onClear={() => setForm(EMPTY_FORM)}
              onSubmit={analyze}
              loading={loading}
            />
          </div>
        </section>

        {/* ── Right: Results ── */}
        <section className="flex flex-col gap-6">
          {/* Idle state */}
          {!result && !loading && !error && (
            <div className="rounded-xl border border-dashed border-border bg-card/40 p-10 flex flex-col items-center justify-center text-center gap-3 min-h-[200px]">
              <ShieldHalf className="w-10 h-10 text-muted-foreground/40" />
              <p className="text-muted-foreground text-sm">
                Results will appear here after analysis.
              </p>
              <p className="text-xs text-muted-foreground/60">
                Paste an article or load a sample to get started.
              </p>
            </div>
          )}

          {/* Loading skeleton */}
          {loading && (
            <div className="rounded-xl border border-border bg-card p-6 flex flex-col gap-4 animate-pulse">
              <div className="flex gap-4 items-center">
                <div className="w-16 h-16 rounded-full bg-muted" />
                <div className="flex flex-col gap-2">
                  <div className="w-20 h-3 rounded bg-muted" />
                  <div className="w-28 h-7 rounded bg-muted" />
                </div>
              </div>
              <div className="h-2.5 rounded-full bg-muted" />
              <div className="flex gap-3">
                <div className="flex-1 h-14 rounded-lg bg-muted" />
                <div className="flex-1 h-14 rounded-lg bg-muted" />
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="rounded-xl border border-fake/40 bg-fake-muted p-5 text-fake text-sm">
              <strong>Error:</strong> {error}
            </div>
          )}

          {/* Verdict */}
          {result && !loading && (
            <>
              <div className="animate-fade-in" style={{ animationDelay: '0ms', animationFillMode: 'both' }}>
                <div className="flex items-center gap-2 mb-4">
                  <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground font-display">
                    Verdict
                  </h2>
                  <button
                    onClick={() => openGuideAt(3)}
                    className="text-muted-foreground/50 hover:text-primary transition-colors"
                    aria-label="Info about verdict"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                </div>
                <VerdictCard result={result} />
              </div>

              {/* AI Explanation */}
              {result.ai_explanation && (
                <div className="animate-fade-in" style={{ animationDelay: '150ms', animationFillMode: 'both' }}>
                  <div className="flex items-center gap-2 mb-4">
                    <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground font-display">
                      AI Insight
                    </h2>
                    <button
                      onClick={() => openGuideAt(3)}
                      className="text-muted-foreground/50 hover:text-primary transition-colors"
                      aria-label="Info about AI insight"
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="rounded-xl border border-primary/20 bg-primary/5 p-5 pr-[6%] flex gap-3">
                    <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <p className="text-sm text-foreground leading-relaxed text-justify">
                      {result.ai_explanation}
                    </p>
                  </div>
                </div>
              )}

              {/* Explanation tabs — Collapsible */}
              {(result.top_influential_words?.length ||
                result.lime_text_explanation?.length ||
                result.meta_xai?.length ||
                result.grad_token_importances?.length) && (
                <div className="animate-fade-in" style={{ animationDelay: '300ms', animationFillMode: 'both' }}>
                <ExplainabilityCollapsible
                  result={result}
                  onInfoClick={() => openGuideAt(4)}
                />
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-border mt-12 py-6 text-center text-xs text-muted-foreground">
        Thesis Prototype · Fake News Detection System · For academic use only
      </footer>

      {/* Guide modal */}
      <GuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        initialStep={guideStep}
      />
    </div>
  );
};

export default Index;
