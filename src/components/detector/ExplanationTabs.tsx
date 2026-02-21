import { useState } from "react";
import { PredictionResult } from "@/types/detector";
import { LimeView } from "./LimeView";
import { ShapView } from "./ShapView";
import { WordChips } from "./WordChips";
import { GradientSaliency } from "./GradientSaliency";

interface ExplanationTabsProps {
  result: PredictionResult;
}

type Tab = "textxai" | "lime" | "shap";

export function ExplanationTabs({ result }: ExplanationTabsProps) {
  const [active, setActive] = useState<Tab>("textxai");
  const isFake = result.label === "Fake";

  const hasGrad = !!(result.tokens?.length && result.grad_token_importances?.length);
  const hasWords = !!result.top_influential_words?.length;

  const tabs: { id: Tab; label: string; available: boolean }[] = [
    {
      id: "textxai",
      label: "Text Analysis",
      available: hasGrad || hasWords,
    },
    {
      id: "lime",
      label: "LIME",
      available: !!result.lime_text_explanation?.length,
    },
    {
      id: "shap",
      label: "SHAP (Metadata)",
      available: !!result.meta_xai?.length,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Tab bar */}
      <div className="flex gap-1 rounded-lg bg-muted p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => tab.available && setActive(tab.id)}
            disabled={!tab.available}
            className={`flex-1 rounded-md py-2 text-sm font-medium font-display transition-all focus:outline-none ${
              active === tab.id
                ? "bg-card text-foreground shadow-sm"
                : tab.available
                ? "text-muted-foreground hover:text-foreground"
                : "text-muted-foreground/40 cursor-not-allowed"
            }`}
          >
            {tab.label}
            {!tab.available && (
              <span className="ml-1 text-[10px]">(n/a)</span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="rounded-lg border border-border bg-card p-5 min-h-[200px]">
        {active === "textxai" && (
          <div className="flex flex-col gap-6">
            {/* Gradient Saliency first */}
            {hasGrad && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  Gradient Saliency
                </h3>
                <GradientSaliency
                  tokens={result.tokens!}
                  importances={result.grad_token_importances!}
                  isFake={isFake}
                />
              </div>
            )}

            {/* Separator if both exist */}
            {hasGrad && hasWords && (
              <hr className="border-border" />
            )}

            {/* Top Words second */}
            {hasWords && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  Top Influential Words
                </h3>
                <WordChips words={result.top_influential_words!} isFake={isFake} />
              </div>
            )}

            {!hasGrad && !hasWords && (
              <p className="text-sm text-muted-foreground">No text analysis data available.</p>
            )}
          </div>
        )}
        {active === "lime" && result.lime_text_explanation && (
          <LimeView
            items={result.lime_text_explanation}
            isFake={isFake}
            highlightedHtml={result.highlighted_html}
          />
        )}
        {active === "shap" && result.meta_xai && (
          <ShapView items={result.meta_xai} isFake={isFake} />
        )}
      </div>
    </div>
  );
}
