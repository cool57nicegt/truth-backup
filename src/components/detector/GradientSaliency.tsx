import { useEffect, useState } from "react";

interface GradientSaliencyProps {
  tokens: string[];
  importances: number[];
  isFake: boolean;
}

export function GradientSaliency({
  tokens,
  importances,
  isFake,
}: GradientSaliencyProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 80);
    return () => clearTimeout(t);
  }, []);

  if (!tokens.length) {
    return (
      <p className="text-sm text-muted-foreground">
        No gradient data available.
      </p>
    );
  }

  const max = Math.max(...importances.map(Math.abs), 1e-9);

  // Filter out special tokens like <s>, </s>, <pad>
  const filtered = tokens
    .map((tok, i) => ({ token: tok, score: importances[i] ?? 0 }))
    .filter(
      (t) =>
        !["<s>", "</s>", "<pad>", "[CLS]", "[SEP]", "[PAD]"].includes(
          t.token,
        ) && t.token.trim().length > 0,
    );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">
        Token-level gradient saliency — brighter = more influential on the
        prediction.
      </p>

      <div
        className="flex flex-wrap gap-[0px] leading-relaxed transition-opacity duration-500"
        style={{ opacity: visible ? 1 : 0 }}
      >
        {filtered.map((t, i) => {
          // 1. Calculate base normalization
          const norm = t.score / max;

          // 2. APPLY THE CONTRAST CURVE:
          // Instead of (0.08 + norm * 0.82), we use Math.pow.
          // Power of 2 means a score of 0.2 becomes 0.04 (almost invisible)
          // while a score of 0.9 stays bright at 0.81.
          const alpha = Math.pow(norm, 1);

          // 3. THRESHOLDING:
          // Only show the background if the importance is high enough.
          // This removes the "light green box" from unimportant words.
          const hasHighlight = norm > 0.2;

          const bg = hasHighlight
            ? isFake
              ? `rgba(220,38,38,${alpha})`
              : `rgba(22,163,74,${alpha})`
            : "transparent";

          const display = t.token.replace(/^▁/, " ").replace(/^##/, "");

          return (
            <span
              key={i}
              title={`Gradient: ${t.score.toFixed(4)}`}
              // Removed font-mono to match the natural text look in your photo
              className="inline rounded px-[2px] py-[1px] text-[15px] transition-all duration-500"
              style={{
                backgroundColor: bg,
                // Contrast check: switch to white text if the highlight is very dark
                color: norm > 0.6 ? "white" : "inherit",
                transform: visible ? "scale(1)" : "scale(0.85)",
                transitionDelay: `${i * 4}ms`,
              }}
            >
              {display}
            </span>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex gap-4 text-xs text-muted-foreground pt-1">
        <span className="flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-sm"
            style={{
              backgroundColor: isFake
                ? "rgba(220,38,38,0.25)"
                : "rgba(22,163,74,0.25)",
            }}
          />
          Low importance
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-sm"
            style={{
              backgroundColor: isFake
                ? "rgba(220,38,38,0.9)"
                : "rgba(22,163,74,0.9)",
            }}
          />
          High importance
        </span>
      </div>
    </div>
  );
}
