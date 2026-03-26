import { useState, useEffect, ReactNode } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  ImageIcon,
  Highlighter,
  ScanEye,
  Trophy,
  FlaskConical,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface GuideStep {
  title: string;
  content: ReactNode;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    title: "Welcome to the Fake News Detection Prototype",
    content: (
      <>
        <p>
          This tool helps assess whether a Filipino news article appears{" "}
          <strong>credible</strong> or <strong>potentially misleading</strong>{" "}
          using <strong>Artificial Intelligence (AI)</strong>. It analyzes both
          the written content of the article and supporting details such as the
          source, author, and publication information.
        </p>
        <p>
          The system also shows <strong>AI explanations</strong> to help you
          understand <em>why</em> a particular result was produced — not just
          the final decision. This guide will walk you through how to use the
          system step by step.
        </p>
      </>
    ),
  },
  {
    title: "Step 1: Providing Article Inputs",
    content: (
      <>
        <p>
          Start by pasting the article's <strong>headline</strong> and{" "}
          <strong>main content</strong> into the input fields on the left panel.
          You may also add optional details such as:
        </p>
        <ul>
          <li>Source URL</li>
          <li>Publication date</li>
          <li>Author</li>
          <li>Publisher or news brand</li>
        </ul>
        <p>These details help the system perform a more complete analysis.</p>
        <p>
          If you want to try the system quickly, click the{" "}
          <strong>Sample</strong> button to load an example article
          automatically.
        </p>
      </>
    ),
  },
  {
    title: "Step 2: Waiting for Results",
    content: (
      <>
        <p>
          After clicking <strong>Analyze</strong>, the system begins examining
          the article. It will:
        </p>
        <ol>
          <li>
            Study the <strong>language</strong> used in the text
          </li>
          <li>
            Review available <strong>article details</strong>
          </li>
          <li>
            Prepare <strong>explanation visuals</strong> showing how the AI made
            its decision
          </li>
        </ol>
        <p>
          This process may take a few moments. A loading screen will appear
          while the analysis is in progress.
        </p>
      </>
    ),
  },
  {
    title: "Step 3: Viewing the Verdict & AI Insight",
    content: (
      <>
        <p>
          Once the analysis is complete, a <strong>Verdict Card</strong> will
          appear showing whether the article is classified as:
        </p>
        <ul>
          <li>
            <strong>Credible</strong> — likely trustworthy
          </li>
          <li>
            <strong>Not Credible</strong> — may contain misleading or unreliable
            information
          </li>
        </ul>
        <p>
          You will also see <strong>confidence scores</strong>, indicating how
          certain the AI is about its assessment.
        </p>
        <p>
          Below the verdict, an <strong>AI Insight</strong> provides a short,
          easy-to-read explanation summarizing the possible reasons behind the
          result.
        </p>
      </>
    ),
  },
  {
    title: "Understanding Model-Specific XAI Methods",
    content: (
      <>
        <p className="font-semibold text-foreground">
          Text Analysis — How the AI Read the Article
        </p>
        <p>
          This section shows which parts of the article influenced the AI's
          decision.
        </p>
        <ul>
          <li>
            <strong className="inline-flex items-center gap-1.5">
              <Highlighter className="w-3.5 h-3.5 text-primary" />
              Word Highlighting (Gradient Saliency)
            </strong>
            <br />
            <span className="text-muted-foreground">
              Important words are highlighted to show which parts of the article
              most affected the AI's judgment.
            </span>
          </li>
          <li>
            <strong className="inline-flex items-center gap-1.5">
              <ScanEye className="w-3.5 h-3.5 text-primary" />
              Attention View (Token Importance)
            </strong>
            <br />
            <span className="text-muted-foreground">
              Displays which words the AI focused on more while reading the
              text.
            </span>
          </li>
          <li>
            <strong className="inline-flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-primary" />
              Top Influential Words
            </strong>
            <br />
            <span className="text-muted-foreground">
              A ranked list of words that had the strongest impact on the final
              classification.
            </span>
          </li>
        </ul>
        <p>
          These visualizations help you see what the AI{" "}
          <strong>paid attention to</strong> during analysis.
        </p>
      </>
    ),
  },
  {
    title: "Understanding Model-Agnostic XAI Methods",
    content: (
      <>
        <p className="font-semibold text-foreground">
          Model Explanations — How the Decision Was Formed
        </p>
        <p>
          These explanations help clarify how different pieces of information
          contributed to the result.
        </p>
        <ul>
          <li>
            <strong className="inline-flex items-center gap-1.5">
              <FlaskConical className="w-3.5 h-3.5 text-primary" />
              LIME Explanation (Text Contribution)
            </strong>
            <br />
            <span className="text-muted-foreground">
              The system slightly changes parts of the article and observes how
              the prediction changes. This helps identify which words push the
              result toward <em>Credible</em> or <em>Not Credible</em>.
            </span>
          </li>
          <li>
            <strong className="inline-flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-primary" />
              SHAP Explanation (Metadata Contribution)
            </strong>
            <br />
            <span className="text-muted-foreground">
              Shows how article details — such as source, author, or date —
              influenced the final decision and how much each factor
              contributed.
            </span>
          </li>
        </ul>
        <p>
          These tools make the AI's reasoning more <strong>transparent</strong>{" "}
          and easier to interpret.
        </p>
      </>
    ),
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
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={handleClose}
      />

      <div className="relative z-10 w-full max-w-2xl mx-4 rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          aria-label="Close guide"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-full h-48 bg-muted/50 border-b border-border flex items-center justify-center">
          <div className="flex flex-col items-center gap-2 text-muted-foreground/40">
            <ImageIcon className="w-10 h-10" />
            <span className="text-xs font-medium">
              Guide Image — Step {step + 1}
            </span>
          </div>
        </div>

        <div className="p-6 pb-4">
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

          <div className="relative mb-6">
            <div className="absolute top-0 left-0 right-0 h-6 1bg-gradient-to-b from-card to-transparent z-10 pointer-events-none rounded-t" />
            <div className="text-sm text-muted-foreground leading-relaxed overflow-auto max-h-[200px] guide-content py-2">
              {current.content}
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-6 1bg-gradient-to-t from-card to-transparent z-10 pointer-events-none rounded-b" />
          </div>
        </div>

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
