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
      "This tool uses a hybrid machine learning model (XLM-R for text + XGBoost for metadata) to assess the credibility of Filipino news articles. It also provides Explainable AI (XAI) visualizations so you can understand how and why the model reached its conclusion. This guide will walk you through the process step by step.",
  },
  {
    title: "Step 1: Providing Article Inputs",
    description:
      "Start by pasting the article's headline and content into the input fields on the left panel. You can also provide optional metadata such as the source URL, publication date, author, and brand/publisher. Alternatively, click the Sample button to load a pre-filled example article for quick testing.",
  },
  {
    title: "Step 2: Waiting for Results",
    description:
      "After clicking the Analyze button, the system sends the article to the backend for processing. The model performs text classification, metadata analysis, and generates multiple XAI explanations. This may take a moment — a loading skeleton will appear while the system processes your request.",
  },
  {
    title: "Step 3: Viewing the Verdict & AI Insight",
    description:
      'Once complete, a Verdict card shows whether the article is classified as "Credible" (green) or "Not Credible" (red), along with confidence scores from both the text and metadata models. Below the verdict, an AI Insight powered by Gemini provides a brief, plain-language summary explaining how the model likely reached its conclusion.',
  },
  {
    title: "Understanding Model-Specific XAI Methods",
    description:
      "The Text Analysis tab (Model-Specific) contains methods derived from the model's internals:\n\n• Gradient Saliency — Uses backpropagation to compute how much each token influenced the prediction. Highlighted words show which parts of the text the neural network focused on most.\n\n• Token Importance — Based on attention weights from the XLM-R transformer. Shows which tokens received the most attention during classification.\n\n• Top Influential Words — A ranked list of the most impactful words across both headline and content, combining gradient and attention signals.",
  },
  {
    title: "Understanding Model-Agnostic XAI Methods",
    description:
      "The Model Explanations tab (Model-Agnostic) contains methods that work independently of the model's architecture:\n\n• LIME (Local Interpretable Model-Agnostic Explanations) — For the text model. It perturbs the input text and observes how predictions change to identify which words push the result toward Credible or Not Credible.\n\n• SHAP (SHapley Additive Explanations) — For the metadata model. It uses game-theoretic Shapley values to quantify each metadata feature's contribution to the final prediction.",
  },
];

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  initialStep?: number;
}

export const GuideModal = ({ open, onClose, initialStep = 0 }: GuideModalProps) => {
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
