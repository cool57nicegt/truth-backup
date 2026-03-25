import { useState } from "react";
import { PredictionResult } from "@/types/detector";
import { LimeView } from "./LimeView";
import { ShapView } from "./ShapView";
import { WordChips } from "./WordChips";
import { GradientSaliency } from "./GradientSaliency";
import { TokenImportance } from "./TokenImportance";
import { Heading, FileText, Highlighter, ScanEye, Trophy, FlaskConical, BarChart3 } from "lucide-react";

interface ExplanationTabsProps {
  result: PredictionResult;
}

type Tab = "textxai" | "modelxai";
type TextSubView = "gradient" | "attention";

export function ExplanationTabs({ result }: ExplanationTabsProps) {
  const [active, setActive] = useState<Tab>("textxai");
  const [textSubView, setTextSubView] = useState<TextSubView>("gradient");
  const isFake =
    result.is_fake ||
    result.label === "Fake" ||
    result.label === "Not Credible";

  // Gradient saliency data
  const hasHeadlineGrad = !!(
    result.headline_tokens?.length &&
    result.headline_grad_token_importances?.length
  );
  const hasContentGrad = !!(
    result.content_tokens?.length &&
    result.content_grad_token_importances?.length
  );
  const hasLegacyGrad =
    !hasHeadlineGrad &&
    !hasContentGrad &&
    !!(result.tokens?.length && result.grad_token_importances?.length);
  const hasGrad = hasHeadlineGrad || hasContentGrad || hasLegacyGrad;

  // Token importance (attention-based) data
  const hasHeadlineAttn = !!(
    result.headline_tokens?.length && result.headline_token_importances?.length
  );
  const hasContentAttn = !!(
    result.content_tokens?.length && result.content_token_importances?.length
  );
  const hasLegacyAttn =
    !hasHeadlineAttn &&
    !hasContentAttn &&
    !!(result.tokens?.length && result.token_importances?.length);
  const hasAttn = hasHeadlineAttn || hasContentAttn || hasLegacyAttn;

  const hasWords = !!result.top_influential_words?.length;

  // Split top words by part
  const headlineWords =
    result.top_influential_words?.filter((w) => w.part === "headline") ?? [];
  const contentWords =
    result.top_influential_words?.filter((w) => w.part === "content") ?? [];
  const untaggedWords =
    result.top_influential_words?.filter((w) => !w.part) ?? [];

  const hasLime = !!result.lime_text_explanation?.length;
  const hasShap = !!result.meta_xai?.length;

  const tabs: { id: Tab; label: string; available: boolean }[] = [
    {
      id: "textxai",
      label: "Model-Specific",
      available: hasGrad || hasAttn || hasWords,
    },
    {
      id: "modelxai",
      label: "Model-Agnostic",
      available: hasLime || hasShap,
    },
  ];

  // Render headline + content sections for a given visualization type
  const renderTextSections = (view: TextSubView) => {
    const isGradient = view === "gradient";

    const headlineTokens = result.headline_tokens;
    const contentTokens = result.content_tokens;
    const headlineScores = isGradient
      ? result.headline_grad_token_importances
      : result.headline_token_importances;
    const contentScores = isGradient
      ? result.content_grad_token_importances
      : result.content_token_importances;

    const hasHeadline = !!(headlineTokens?.length && headlineScores?.length);
    const hasContent = !!(contentTokens?.length && contentScores?.length);

    // Legacy fallback
    const legacyTokens = result.tokens;
    const legacyScores = isGradient
      ? result.grad_token_importances
      : result.token_importances;
    const hasLegacy =
      !hasHeadline &&
      !hasContent &&
      !!(legacyTokens?.length && legacyScores?.length);

    const Component = isGradient ? GradientSaliency : TokenImportance;

    return (
      <div className="flex flex-col gap-5">
        {hasHeadline && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Heading className="w-3.5 h-3.5 text-primary" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Headline
              </span>
            </div>
            <Component
              tokens={headlineTokens!}
              importances={headlineScores!}
              isFake={isFake}
            />
          </div>
        )}

        {hasHeadline && hasContent && <hr className="border-border" />}

        {hasContent && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-primary" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Content
              </span>
            </div>
            <Component
              tokens={contentTokens!}
              importances={contentScores!}
              isFake={isFake}
            />
          </div>
        )}

        {hasLegacy && (
          <Component
            tokens={legacyTokens!}
            importances={legacyScores!}
            isFake={isFake}
          />
        )}

        {!hasHeadline && !hasContent && !hasLegacy && (
          <p className="text-sm text-muted-foreground italic">
            No data available for this view.
          </p>
        )}
      </div>
    );
  };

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
            {!tab.available && <span className="ml-1 text-[10px]">(n/a)</span>}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="rounded-lg border border-border bg-card p-5 min-h-[200px]">
        {/* ===== TEXT ANALYSIS TAB ===== */}
        {active === "textxai" && (
          <div className="flex flex-col gap-5">
            {/* Sub-view toggle (swipe-style pills) */}
            {(hasGrad || hasAttn) && (
              <div className="flex flex-col gap-1">
                <div className="inline-flex self-start rounded-full bg-muted p-0.5 border border-border">
                  {hasGrad && (
                    <button
                      onClick={() => setTextSubView("gradient")}
                      className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all inline-flex items-center gap-1.5 ${
                        textSubView === "gradient"
                          ? "bg-card text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Highlighter className="w-3.5 h-3.5" />
                      Gradient Saliency
                    </button>
                  )}
                  {hasAttn && (
                    <button
                      onClick={() => setTextSubView("attention")}
                      className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all inline-flex items-center gap-1.5 ${
                        textSubView === "attention"
                          ? "bg-card text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <ScanEye className="w-3.5 h-3.5" />
                      Token Importance
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground/60">
                  {textSubView === "gradient"
                    ? "Gradient-based saliency measures how much each token's embedding affects the model output via backpropagation."
                    : "Attention-based importance shows which tokens the model focused on most during its final prediction layer."}
                </p>
              </div>
            )}

            {/* Visualization */}
            {renderTextSections(textSubView)}

            {/* Top Influential Words */}
            {hasWords && (
              <>
                <hr className="border-border" />
                <div className="flex flex-col gap-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground inline-flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" />
                    Top Influential Words
                  </h3>

                  {headlineWords.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <Heading className="w-3.5 h-3.5 text-primary" />
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Headline
                        </span>
                      </div>
                      <WordChips words={headlineWords} isFake={isFake} />
                    </div>
                  )}

                  {contentWords.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 text-primary" />
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Content
                        </span>
                      </div>
                      <WordChips words={contentWords} isFake={isFake} />
                    </div>
                  )}

                  {untaggedWords.length > 0 &&
                    !headlineWords.length &&
                    !contentWords.length && (
                      <WordChips words={untaggedWords} isFake={isFake} />
                    )}
                </div>
              </>
            )}

            {!hasGrad && !hasAttn && !hasWords && (
              <p className="text-sm text-muted-foreground">
                No text analysis data available.
              </p>
            )}
          </div>
        )}

        {/* ===== MODEL EXPLANATIONS TAB (LIME + SHAP) ===== */}
        {active === "modelxai" && (
          <div className="flex flex-col gap-6">
            {hasLime && (
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground inline-flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5" />
                  LIME — Text Model (XLM-R)
                </h3>
                <LimeView
                  items={result.lime_text_explanation!}
                  isFake={isFake}
                  highlightedHtml={result.highlighted_html}
                />
              </div>
            )}

            {hasLime && hasShap && <hr className="border-border" />}

            {hasShap && (
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground inline-flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5" />
                  SHAP — Metadata Model (XGBoost)
                </h3>
                <ShapView items={result.meta_xai!} isFake={isFake} />
              </div>
            )}

            {!hasLime && !hasShap && (
              <p className="text-sm text-muted-foreground">
                No model explanation data available.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
