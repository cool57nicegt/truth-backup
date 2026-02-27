import { useEffect, useState } from "react";
import { LimeItem } from "@/types/detector";

interface LimeViewProps {
  items: LimeItem[];
  isFake: boolean;
  highlightedHtml?: string;
}

export function LimeView({ items, isFake, highlightedHtml }: LimeViewProps) {
  const [animated, setAnimated] = useState(false);
  const maxAbs = Math.max(...items.map((e) => Math.abs(e.weight)), 1e-4);
  const allNearZero = maxAbs < 1e-4;

  useEffect(() => {
    setAnimated(false);
    const t = setTimeout(() => setAnimated(true), 60);
    return () => clearTimeout(t);
  }, [items]);

  const sorted = [...items].sort(
    (a, b) => Math.abs(b.weight) - Math.abs(a.weight),
  );

  return (
    <div className="flex flex-col gap-5">
      <p className="text-xs text-muted-foreground">
        LIME perturbs the text and measures how each word changes the
        prediction.
        <span
          className={
            isFake ? " text-fake font-medium" : " text-real font-medium"
          }
        >
          {" "}
          Positive weights
        </span>{" "}
        push toward <strong>{isFake ? "Fake" : "Real"}</strong>;
        <span className="text-muted-foreground font-medium">
          {" "}
          negative weights
        </span>{" "}
        push against.
      </p>

      {allNearZero ? (
        <p className="text-sm text-muted-foreground italic">
          No single word had a strong individual effect. The model's decision is
          spread across many small cues.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {sorted.map((item, i) => {
            const norm = Math.abs(item.weight) / maxAbs;
            const barPct = Math.round(norm * 100);
            const isPositive = item.weight >= 0;

            return (
              <div key={i} className="flex items-center gap-3">
                <span className="w-32 shrink-0 text-right text-sm text-foreground truncate">
                  {item.term}
                </span>
                <div className="flex-1 h-5 rounded bg-muted overflow-hidden relative">
                  <div
                    className={`h-full rounded ${
                      isPositive
                        ? isFake
                          ? "bg-fake"
                          : "bg-real"
                        : "bg-muted-foreground/50"
                    }`}
                    style={{
                      width: animated ? `${barPct}%` : "0%",
                      transition: `width 0.6s cubic-bezier(0.4,0,0.2,1) ${i * 50}ms`,
                    }}
                  />
                </div>
                <span
                  className={`w-16 text-xs font-mono ${
                    isPositive
                      ? isFake
                        ? "text-fake"
                        : "text-real"
                      : "text-muted-foreground"
                  }`}
                >
                  {item.weight > 0 ? "+" : ""}
                  {item.weight.toFixed(3)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* {highlightedHtml && (
        <div className="mt-2 rounded-lg border border-border bg-muted p-4">
          <p className="text-xs uppercase tracking-widest text-muted-foreground font-display mb-3">
            Highlighted Text
          </p>
          <div
            className="text-sm text-foreground leading-relaxed"
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        </div>
      )} */}
    </div>
  );
}
