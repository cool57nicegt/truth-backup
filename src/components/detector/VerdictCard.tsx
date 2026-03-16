import { useEffect, useRef, useState } from "react";
import { PredictionResult } from "@/types/detector";
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Globe,
  Layers,
  Brain,
  Database,
  ChevronDown,
} from "lucide-react";

interface VerdictCardProps {
  result: PredictionResult;
}

// Half-pie (semicircle) gauge using SVG
function HalfPieGauge({
  confidencePct,
  isFake,
  label,
}: {
  confidencePct: number;
  isFake: boolean;
  label: string;
}) {
  const [animated, setAnimated] = useState(false);
  const R = 54;
  const cx = 70;
  const cy = 70;
  // Semicircle arc: from 180° to 0° (left to right)
  const circumference = Math.PI * R; // half circumference
  const offset = animated
    ? circumference * (1 - confidencePct / 100)
    : circumference;

  useEffect(() => {
    // Start from 0 then animate to value
    const t = setTimeout(() => setAnimated(true), 80);
    return () => clearTimeout(t);
  }, [confidencePct]);

  // Arc path: half circle, left→right
  const arcPath = `M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`;

  return (
    <div className="flex flex-col items-center gap-1">
      <svg
        width="140"
        height="80"
        viewBox="0 0 140 80"
        className="overflow-visible"
      >
        {/* Background track */}
        <path
          d={arcPath}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth="12"
          strokeLinecap="round"
        />
        {/* Animated fill */}
        <path
          d={arcPath}
          fill="none"
          stroke={isFake ? "hsl(var(--fake))" : "hsl(var(--real))"}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 0.9s cubic-bezier(0.4,0,0.2,1)",
          }}
        />
        {/* Center label */}
        <text
          x={cx}
          y={cy - 6}
          textAnchor="middle"
          dominantBaseline="auto"
          fontSize="22"
          fontWeight="bold"
          fontFamily="Space Grotesk, sans-serif"
          fill={isFake ? "hsl(var(--fake))" : "hsl(var(--real))"}
        >
          {confidencePct}%
        </text>
        <text
          x={cx}
          y={cy + 10}
          textAnchor="middle"
          dominantBaseline="hanging"
          fontSize="9"
          fontFamily="Inter, sans-serif"
          fill="hsl(var(--muted-foreground))"
          letterSpacing="1.5"
        >
          CONFIDENCE
        </text>
      </svg>
      {/* Label below */}
      {/* <span
        className={`text-xs font-medium font-display uppercase tracking-widest ${
          isFake ? "text-fake" : "text-real"
        }`}
      >
        {label}
      </span> */}
    </div>
  );
}

// Animated split bar meter — shows Real vs Fake as opposing fills
function ConfidenceMeter({
  realPct,
  fakePct,
  label,
  icon,
  delay = 0,
}: {
  realPct: number;
  fakePct: number;
  label: string;
  icon: React.ReactNode;
  delay?: number;
}) {
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), delay);
    return () => clearTimeout(t);
  }, [delay]);

  const realWidth = animated ? realPct : 0;
  const fakeWidth = animated ? fakePct : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {/* {icon} */}
          <span className="text-sm font-medium text-foreground">{label}</span>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold opacity-80 font-display">
          <span className="text-real">Credible {realPct.toFixed(1)}%</span>
          <span className="text-muted-foreground">·</span>
          <span className="text-fake">Not Credible {fakePct.toFixed(1)}%</span>
        </div>
      </div>
      {/* The bar */}
      <div className="relative h-5 rounded-full overflow-hidden bg-muted/60 border border-border">
        {/* Real fill — grows from left */}
        <div
          className="absolute inset-y-0 left-0 rounded-l-full"
          style={{
            width: `${realWidth}%`,
            background: `linear-gradient(90deg, hsl(var(--real)) 0%, hsl(142 60% 45%) 100%)`,
            transition: "width 1s cubic-bezier(0.34, 1.56, 0.64, 1)",
            boxShadow:
              realWidth > 5
                ? "inset 0 1px 2px rgba(255,255,255,0.3), 2px 0 8px hsl(142 60% 35% / 0.3)"
                : "none",
          }}
        />
        {/* Fake fill — grows from right */}
        <div
          className="absolute inset-y-0 right-0 rounded-r-full"
          style={{
            width: `${fakeWidth}%`,
            background: `linear-gradient(270deg, hsl(var(--fake)) 0%, hsl(0 75% 60%) 100%)`,
            transition: "width 1s cubic-bezier(0.34, 1.56, 0.64, 1)",
            boxShadow:
              fakeWidth > 5
                ? "inset 0 1px 2px rgba(255,255,255,0.3), -2px 0 8px hsl(0 75% 50% / 0.3)"
                : "none",
          }}
        />
        {/* Center divider spark */}
        {animated && (
          <div
            className="absolute inset-y-0 w-0.5 bg-background/80 z-10"
            style={{
              left: `${realWidth}%`,
              transition: "left 1s cubic-bezier(0.34, 1.56, 0.64, 1)",
              boxShadow: "0 0 6px 1px hsl(var(--background) / 0.5)",
            }}
          />
        )}
      </div>
    </div>
  );
}

// Smooth collapsible section
function CollapsibleSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (contentRef.current) {
      setHeight(contentRef.current.scrollHeight);
    }
  }, [open, children]);

  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 w-full group cursor-pointer"
      >
        <p className="text-xs uppercase tracking-widest text-muted-foreground font-display">
          {title}
        </p>
        <ChevronDown
          className={`w-4 h-4 text-muted-foreground transition-transform duration-300 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      <div
        style={{
          maxHeight: open ? height : 0,
          opacity: open ? 1 : 0,
        }}
        className="overflow-hidden transition-all duration-300 ease-in-out"
      >
        <div ref={contentRef}>{children}</div>
      </div>
    </div>
  );
}

export function VerdictCard({ result }: VerdictCardProps) {
  const isFake =
    result.is_fake ||
    result.label === "Fake" ||
    result.label === "Not Credible";
  const confidencePct = Math.round(result.confidence * 100);
  const isUncertain = result.prediction_state === "uncertain";

  // Derive per-model probabilities
  const textReal = result.raw_text_prob ? result.raw_text_prob[0] * 100 : null;
  const textFake = result.raw_text_prob ? result.raw_text_prob[1] * 100 : null;
  const metaReal = result.raw_meta_prob ? result.raw_meta_prob[0] * 100 : null;
  const metaFake = result.raw_meta_prob ? result.raw_meta_prob[1] * 100 : null;

  const showBreakdown =
    (result.text_used && textReal !== null) ||
    (result.metadata_used && metaReal !== null);

  return (
    <div
      className={`rounded-xl bg-card border p-6 flex flex-col gap-5 transition-all duration-500 ${
        isFake
          ? "hover:bg-fake-muted hover:border-fake hover:glow-fake"
          : "hover:bg-real-muted hover:border-real hover:glow-real"
      }`}
    >
      {/* Main verdict + gauge row */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <div
            className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 ${
              isFake ? "bg-fake" : "bg-real"
            }`}
          >
            {isFake ? (
              <ShieldAlert className="w-7 h-7 text-fake-foreground" />
            ) : (
              <ShieldCheck className="w-7 h-7 text-real-foreground" />
            )}
          </div>

          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground font-display mb-1">
              Prediction
            </p>
            <h2
              className={`text-4xl font-bold font-display ${
                isFake ? "text-fake" : "text-real"
              }`}
            >
              {result.label}
            </h2>
          </div>
        </div>

        {/* Half-pie gauge */}
        <HalfPieGauge
          confidencePct={confidencePct}
          isFake={isFake}
          label={result.label}
        />
      </div>

      {/* Confidence Breakdown — Collapsible */}
      {showBreakdown && (
        <CollapsibleSection title="Confidence Breakdown">
          <div className="space-y-3 pt-2">
            {result.text_used && textReal !== null && textFake !== null && (
              <ConfidenceMeter
                realPct={textReal}
                fakePct={textFake}
                label="XLM-R (Text)"
                icon={<Brain className="w-4 h-4 text-primary" />}
                delay={100}
              />
            )}
            {result.metadata_used && metaReal !== null && metaFake !== null && (
              <ConfidenceMeter
                realPct={metaReal}
                fakePct={metaFake}
                label="XGBoost (Metadata)"
                icon={<Database className="w-4 h-4 text-primary" />}
                delay={300}
              />
            )}
          </div>
        </CollapsibleSection>
      )}

      {/* Models used */}
      <div className="flex items-center gap-2 flex-wrap">
        <Layers className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">Models used:</span>
        {result.text_used && (
          <span className="text-xs bg-primary/15 text-primary border border-primary/25 rounded-full px-2 py-0.5">
            Text (XLM-R)
          </span>
        )}
        {result.metadata_used && (
          <span className="text-xs bg-primary/15 text-primary border border-primary/25 rounded-full px-2 py-0.5">
            Metadata (XGBoost)
          </span>
        )}
      </div>

      {/* Language detection */}
      {result.detected_language && (
        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <Globe className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>
            Detected language:{" "}
            <span className="text-xs bg-primary/15 text-primary border border-primary/25 rounded-full px-2 py-0.5 uppercase">
              {result.detected_language}
            </span>
          </span>
        </div>
      )}

      {/* Uncertainty warning */}
      {isUncertain && (
        <div className="flex items-start gap-2 rounded-lg bg-warning-muted border border-warning px-3 py-2.5 text-xs text-warning">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            This article is near the decision boundary. The system is uncertain
            and recommends human review.
          </span>
        </div>
      )}

      {/* Language caution (Tagalog bias) */}
      {result.language_caution && (
        <div className="flex items-start gap-2 rounded-lg bg-warning-muted border border-warning px-3 py-2.5 text-xs text-warning">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            For Tagalog / Filipino content, this model may be biased toward
            predicting 'Fake'. Please interpret with caution — treat this as a
            preliminary signal, not a final verdict.
          </span>
        </div>
      )}
    </div>
  );
}
