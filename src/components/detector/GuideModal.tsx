import { useState, useEffect } from "react";
import { X, ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

interface GuideStep {
  title: string;
  description: string;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    title: "Welcome to the Fake News Detection Prototype",
    description:
      "This tool helps assess whether a Filipino news article appears credible or potentially misleading using Artificial Intelligence (AI). It analyzes both the written content of the article and supporting details such as the source, author, and publication information. \n\nThe system also shows AI explanations to help you understand why a particular result was produced — not just the final decision. This guide will walk you through how to use the system step by step.",
  },
  {
    title: "Step 1: Providing Article Inputs",
    description:
      "Start by pasting the article’s headline and main content into the input fields on the left panel. You may also add optional details such as: Source URL, Publication date, Author, Publisher or news brand. These details help the system perform a more complete analysis. \n\nIf you want to try the system quickly, click the Sample button to load an example article automatically.",
  },
  {
    title: "Step 2: Waiting for Results",
    description:
      "After clicking Analyze, the system begins examining the article. It will first study the language used in the text, review available article details, and then prepare explanation visuals showing how the AI made its decision. This process may take a few moments. A loading screen will appear while the analysis is in progress.",
  },
  {
    title: "Step 3: Viewing the Verdict & AI Insight",
    description:
      "Once the analysis is complete, a Verdict Card will appear showing whether the article is classified as either Credible (likely trustworthy) or Not Credible (may contain misleading or unreliable information). You will also see confidence scores, indicating how certain the AI is about its assessment. Below the verdict, an AI Insight provides a short, easy-to-read explanation summarizing the possible reasons behind the result.",
  },
  {
    title: "Understanding Model-Specific XAI Methods",
    description:
      "Text Analysis (How the AI Read the Article)\n\nThis section shows which parts of the article influenced the AI’s decision.\n\nWord Highlighting (Gradient Saliency)\nImportant words are highlighted to show which parts of the article most affected the AI’s judgment.\n\nAttention View (Token Importance)\nDisplays which words the AI focused on more while reading the text.\n\nTop Influential Words\nA ranked list of words that had the strongest impact on the final classification.\n\nThese visualizations help you see what the AI paid attention to during analysis.",
  },
  {
    title: "Understanding Model-Agnostic XAI Methods",
    description:
      "Model Explanations (How the Decision Was Formed)\n\nThese explanations help clarify how different pieces of information contributed to the result.\n\nLIME Explanation (Text Contribution)\nThe system slightly changes parts of the article and observes how the prediction changes.\nThis helps identify which words push the result toward Credible or Not Credible.\n\nSHAP Explanation (Metadata Contribution)\nShows how article details — such as source, author, or date — influenced the final decision and how much each factor contributed.\nThese tools make the AI’s reasoning more transparent and easier to interpret.",
  },
];

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  initialStep?: number;
}

export const GuideModal = ({
  open,
  onClose,
  initialStep = 0,
}: GuideModalProps) => {
  const [step, setStep] = useState(initialStep);

  // Sync when initialStep changes (e.g. clicking different info buttons)
  useEffect(() => {
    if (open) setStep(initialStep);
  }, [open, initialStep]);

  if (!open) return null;

  const current = GUIDE_STEPS[step];
  const isFirst = step === 0;
  const isLast = step === GUIDE_STEPS.length - 1;

  const handleClose = () => {
    setStep(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Card */}
      <div className="relative z-10 w-full max-w-2xl max-h-2xl mx-4 rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
        {/* Close button */}
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          aria-label="Close guide"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Image placeholder */}
        <div className="w-full h-48 bg-muted/50 border-b border-border flex items-center justify-center">
          <div className="flex flex-col items-center gap-2 text-muted-foreground/40">
            <ImageIcon className="w-10 h-10" />
            <span className="text-xs font-medium">
              Guide Image — Step {step + 1}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 pb-4">
          {/* Step indicator */}
          <div className="flex items-center gap-1.5 mb-3">
            {GUIDE_STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === step
                    ? "w-6 bg-primary"
                    : i < step
                      ? "w-3 bg-primary/40"
                      : "w-3 bg-muted"
                }`}
              />
            ))}
          </div>

          <h3 className="text-lg font-bold font-display mb-3 text-foreground pr-8">
            {current.title}
          </h3>

          <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line mb-6 overflow-auto max-h-[200px]">
            {current.description}
          </p>
        </div>

        {/* Navigation */}
        <div className="px-6 pb-6 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setStep((s) => s - 1)}
            disabled={isFirst}
            className="gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </Button>

          <span className="text-xs text-muted-foreground">
            {step + 1} / {GUIDE_STEPS.length}
          </span>

          {isLast ? (
            <Button size="sm" onClick={handleClose}>
              Got it
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => setStep((s) => s + 1)}
              className="gap-1"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
