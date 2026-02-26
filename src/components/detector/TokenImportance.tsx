import { useEffect, useState } from "react";

interface TokenImportanceProps {
  tokens: string[];
  importances: number[];
  isFake: boolean;
}

export function TokenImportance({
  tokens,
  importances,
  isFake,
}: TokenImportanceProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 80);
    return () => clearTimeout(t);
  }, []);

  if (!tokens.length) {
    return (
      <p className="text-sm text-muted-foreground">
        No token importance data available.
      </p>
    );
  }

  const max = Math.max(...importances.map(Math.abs), 1e-9);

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
        Attention-based token importance — brighter = more attention from the
        model.
      </p>

      <div
        className="flex flex-wrap gap-[0px] leading-relaxed transition-opacity duration-500"
        style={{ opacity: visible ? 1 : 0 }}
      >
        {filtered.map((t, i) => {
          const norm = t.score / max;
          const alpha = Math.pow(norm, 1);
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
              title={`Attention: ${t.score.toFixed(4)}`}
              className="inline hover:ring-2 hover:ring-offset-1 hover:ring-primary hover:rounded hover:z-50 cursor-pointer px-[2px] py-[1px] text-[15px] transition-all duration-500"
              style={{
                backgroundColor: bg,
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
          Low attention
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
          High attention
        </span>
      </div>
    </div>
  );
}
