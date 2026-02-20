import { ShapItem } from "@/types/detector";

interface ShapViewProps {
  items: ShapItem[];
  isFake: boolean;
}

export function ShapView({ items, isFake }: ShapViewProps) {
  if (!items.length) return <p className="text-sm text-muted-foreground">No metadata analysis available.</p>;

  const maxAbs = Math.max(...items.map((i) => Math.abs(i.weight)), 0.01);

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
        {items
          .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
          .map((item, i) => {
            const isSuspicious = item.weight > 0;
            const intensity = Math.min(Math.abs(item.weight) * 5, 1.0);
            const barPct = Math.max(4, Math.round(intensity * 100));

            return (
              <div key={i} className="flex items-center gap-3">
                {/* Feature name */}
                <span className="w-36 shrink-0 text-right text-sm text-muted-foreground">
                  {item.feature}
                </span>

                {/* Bar track */}
                <div className="flex-1 h-4 rounded bg-muted overflow-hidden">
                  <div
                    className={`h-full rounded transition-all duration-500 ${
                      isSuspicious ? "bg-fake" : "bg-real"
                    }`}
                    style={{ width: `${barPct}%` }}
                  />
                </div>

                {/* Value */}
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

      {/* Legend */}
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
