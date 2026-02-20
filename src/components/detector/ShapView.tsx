import { useEffect, useState } from "react";
import { ShapItem } from "@/types/detector";

interface ShapViewProps {
  items: ShapItem[];
  isFake: boolean;
}

export function ShapView({ items, isFake }: ShapViewProps) {
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    setAnimated(false);
    const t = setTimeout(() => setAnimated(true), 60);
    return () => clearTimeout(t);
  }, [items]);

  if (!items.length)
    return <p className="text-sm text-muted-foreground">No metadata analysis available.</p>;

  const maxAbs = Math.max(...items.map((i) => Math.abs(i.weight)), 0.01);
  const sorted = [...items].sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));

  return (
    <div className="flex flex-col gap-5">
      <p className="text-xs text-muted-foreground">
        SHAP shows how each metadata feature nudges the prediction.
        <span className="text-fake font-medium"> Red bars</span> push toward{" "}
        <strong>Fake</strong>;{" "}
        <span className="text-real font-medium">green bars</span> push toward{" "}
        <strong>Real</strong>.
      </p>

      <div className="flex flex-col gap-3">
        {sorted.map((item, i) => {
          const isSuspicious = item.weight > 0;
          const intensity = Math.min(Math.abs(item.weight) / maxAbs, 1.0);
          const barPct = Math.max(4, Math.round(intensity * 100));

          return (
            <div key={i} className="flex items-center gap-3">
              <span className="w-36 shrink-0 text-right text-sm text-muted-foreground">
                {item.feature}
              </span>
              <div className="flex-1 h-4 rounded bg-muted overflow-hidden">
                <div
                  className={`h-full rounded ${isSuspicious ? "bg-fake" : "bg-real"}`}
                  style={{
                    width: animated ? `${barPct}%` : "0%",
                    transition: `width 0.6s cubic-bezier(0.4,0,0.2,1) ${i * 60}ms`,
                  }}
                />
              </div>
              <span
                className={`w-14 text-xs font-mono font-semibold ${
                  isSuspicious ? "text-fake" : "text-real"
                }`}
              >
                {item.weight > 0 ? "+" : ""}
                {item.weight.toFixed(3)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex gap-4 text-xs text-muted-foreground pt-1">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-fake" /> Pushes toward Fake
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-real" /> Pushes toward Real
        </span>
      </div>
    </div>
  );
}
