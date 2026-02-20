import { PredictionResult } from "@/types/detector";
import { ShieldCheck, ShieldAlert, AlertTriangle, Globe, Layers } from "lucide-react";

interface VerdictCardProps {
  result: PredictionResult;
}

export function VerdictCard({ result }: VerdictCardProps) {
  const isFake = result.label === "Fake";
  const confidencePct = Math.round(result.confidence * 100);
  const isUncertain = result.prediction_state === "uncertain";

  return (
    <div
      className={`rounded-xl border p-6 flex flex-col gap-5 transition-all ${
        isFake
          ? "bg-fake-muted border-fake glow-fake"
          : "bg-real-muted border-real glow-real"
      }`}
    >
      {/* Main verdict */}
      <div className="flex items-center gap-4">
        <div
          className={`w-16 h-16 rounded-full flex items-center justify-center shrink-0 ${
            isFake ? "bg-fake" : "bg-real"
          }`}
        >
          {isFake ? (
            <ShieldAlert className="w-8 h-8 text-fake-foreground" />
          ) : (
            <ShieldCheck className="w-8 h-8 text-real-foreground" />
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

      {/* Confidence bar */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Confidence</span>
          <span className="font-semibold text-foreground">{confidencePct}%</span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 ${
              isFake ? "bg-fake" : "bg-real"
            }`}
            style={{ width: `${confidencePct}%` }}
          />
        </div>
      </div>

      {/* Raw probabilities */}
      {result.text_probabilities && (
        <div className="flex gap-3">
          {Object.entries(result.text_probabilities).map(([cls, prob]) => (
            <div
              key={cls}
              className="flex-1 rounded-lg bg-muted/60 border border-border px-3 py-2 flex flex-col items-center gap-1"
            >
              <span className="text-xs text-muted-foreground">{cls}</span>
              <span
                className={`font-bold font-display text-lg ${
                  cls === "Fake" ? "text-fake" : "text-real"
                }`}
              >
                {(prob * 100).toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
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
            <span className="text-foreground font-medium uppercase">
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
