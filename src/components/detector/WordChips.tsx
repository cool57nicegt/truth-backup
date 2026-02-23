import { TopWord } from "@/types/detector";

interface WordChipsProps {
  words: TopWord[];
  isFake: boolean;
}

export function WordChips({ words, isFake }: WordChipsProps) {
  if (!words.length)
    return <p className="text-sm text-muted-foreground">No data.</p>;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-muted-foreground">
        Words colored{" "}
        <span
          className={
            isFake ? "text-fake font-semibold" : "text-real font-semibold"
          }
        >
          {isFake ? "red" : "green"}
        </span>{" "}
        push the prediction toward <strong>{isFake ? "Fake" : "Real"}</strong>.
        Gray words push against it.
      </p>

      <div className="flex flex-wrap gap-2">
        {words.map((w, i) => {
          const isFor = w.polarity === "for";
          const intensity = Math.min(Math.abs(w.score), 1.0);
          const fontSize = 13 + intensity * 4;

          return (
            <span
              key={i}
              title={`Score: ${w.score.toFixed(3)}`}
              className={`inline-flex items-center rounded-full px-3 py-1.5 font-bold border transition-all ${
                isFor
                  ? isFake
                    ? "bg-fake/20 border-fake/40 text-fake"
                    : "bg-real/20 border-real/40 text-real"
                  : "bg-muted border-border text-muted-foreground"
              }`}
              style={{ fontSize }}
            >
              {w.word}
            </span>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex gap-4 text-xs text-muted-foreground pt-1">
        <span className="flex items-center gap-1.5">
          <span
            className={`w-3 h-3 rounded-sm ${isFake ? "bg-fake" : "bg-real"}`}
          />
          Supports prediction
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-muted border border-border" />
          Opposes prediction
        </span>
        <span className="flex items-center gap-1.5">
          <span className="italic">Size</span> = strength
        </span>
      </div>
    </div>
  );
}
