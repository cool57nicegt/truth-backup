import { useState } from "react";
import { PredictionResult } from "@/types/detector";
import { LimeView } from "./LimeView";
import { ShapView } from "./ShapView";
import { WordChips } from "./WordChips";

interface ExplanationTabsProps {
  result: PredictionResult;
}

type Tab = "words" | "lime" | "shap";

export function ExplanationTabs({ result }: ExplanationTabsProps) {
  const [active, setActive] = useState<Tab>("words");
  const isFake = result.label === "Fake";

  const tabs: { id: Tab; label: string; available: boolean }[] = [
    {
      id: "words",
      label: "Top Words",
      available: !!result.top_influential_words?.length,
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
        {active === "words" && result.top_influential_words && (
          <WordChips words={result.top_influential_words} isFake={isFake} />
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
        {active === "words" && !result.top_influential_words && (
          <p className="text-sm text-muted-foreground">No word data available.</p>
        )}
      </div>
    </div>
  );
}
