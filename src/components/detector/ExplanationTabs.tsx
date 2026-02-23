import { useState } from "react";
import { PredictionResult } from "@/types/detector";
import { LimeView } from "./LimeView";
import { ShapView } from "./ShapView";
import { WordChips } from "./WordChips";
import { GradientSaliency } from "./GradientSaliency";
import { Heading, FileText } from "lucide-react";

interface ExplanationTabsProps {
  result: PredictionResult;
}

type Tab = "textxai" | "lime" | "shap";

export function ExplanationTabs({ result }: ExplanationTabsProps) {
  const [active, setActive] = useState<Tab>("textxai");
  const isFake = result.is_fake || result.label === "Fake" || result.label === "Not Credible";

  // Determine availability of separated headline/content data
  const hasHeadlineGrad = !!(result.headline_tokens?.length && result.headline_grad_token_importances?.length);
  const hasContentGrad = !!(result.content_tokens?.length && result.content_grad_token_importances?.length);
  // Fallback to legacy combined fields
  const hasLegacyGrad = !hasHeadlineGrad && !hasContentGrad && !!(result.tokens?.length && result.grad_token_importances?.length);

  const hasGrad = hasHeadlineGrad || hasContentGrad || hasLegacyGrad;
  const hasWords = !!result.top_influential_words?.length;

  // Split top words by part
  const headlineWords = result.top_influential_words?.filter(w => w.part === "headline") ?? [];
  const contentWords = result.top_influential_words?.filter(w => w.part === "content") ?? [];
  const untaggedWords = result.top_influential_words?.filter(w => !w.part) ?? [];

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

            {/* ── Headline Section ── */}
            {(hasHeadlineGrad || headlineWords.length > 0) && (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <Heading className="w-4 h-4 text-primary" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Headline
                  </h3>
                </div>

                {hasHeadlineGrad && (
                  <div>
                    <p className="text-[11px] text-muted-foreground/70 mb-2">Gradient Saliency</p>
                    <GradientSaliency
                      tokens={result.headline_tokens!}
                      importances={result.headline_grad_token_importances!}
                      isFake={isFake}
                    />
                  </div>
                )}

                {headlineWords.length > 0 && (
                  <div>
                    <p className="text-[11px] text-muted-foreground/70 mb-2">Top Influential Words</p>
                    <WordChips words={headlineWords} isFake={isFake} />
                  </div>
                )}
              </div>
            )}

            {/* Separator between headline and content */}
            {(hasHeadlineGrad || headlineWords.length > 0) && (hasContentGrad || contentWords.length > 0) && (
              <hr className="border-border" />
            )}

            {/* ── Content Section ── */}
            {(hasContentGrad || contentWords.length > 0) && (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Content
                  </h3>
                </div>

                {hasContentGrad && (
                  <div>
                    <p className="text-[11px] text-muted-foreground/70 mb-2">Gradient Saliency</p>
                    <GradientSaliency
                      tokens={result.content_tokens!}
                      importances={result.content_grad_token_importances!}
                      isFake={isFake}
                    />
                  </div>
                )}

                {contentWords.length > 0 && (
                  <div>
                    <p className="text-[11px] text-muted-foreground/70 mb-2">Top Influential Words</p>
                    <WordChips words={contentWords} isFake={isFake} />
                  </div>
                )}
              </div>
            )}

            {/* ── Legacy / untagged fallback ── */}
            {hasLegacyGrad && (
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

            {untaggedWords.length > 0 && !headlineWords.length && !contentWords.length && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  Top Influential Words
                </h3>
                <WordChips words={untaggedWords} isFake={isFake} />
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
