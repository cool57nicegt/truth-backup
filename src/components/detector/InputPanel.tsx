import { useState, useRef, useEffect } from "react";
import { FormData, SAMPLE_ARTICLES } from "@/types/detector";
import {
  Newspaper,
  Link,
  Calendar,
  User,
  Tag,
  Sparkles,
  Heading,
  ChevronDown,
  X,
} from "lucide-react";

interface InputPanelProps {
  form: FormData;
  onChange: (field: keyof FormData, value: string) => void;
  onClear: () => void;
  onSubmit: () => void;
  loading: boolean;
}

export function InputPanel({
  form,
  onChange,
  onClear,
  onSubmit,
  loading,
}: InputPanelProps) {
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const loadSample = (index: number) => {
    const sample = SAMPLE_ARTICLES[index].data;
    (Object.keys(sample) as (keyof FormData)[]).forEach((key) => {
      onChange(key, sample[key]);
    });
    setShowDropdown(false);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Article Text */}
      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground font-display">
          {/* <Newspaper className="w-4 h-4 text-primary" /> */}
          ARTICLE Text
        </label>
        <input
          type="text"
          value={form.headline}
          onChange={(e) => onChange("headline", e.target.value)}
          placeholder="Paste the article headline…"
          className="w-full rounded-lg bg-muted border border-border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
        />

        <textarea
          value={form.content}
          onChange={(e) => onChange("content", e.target.value)}
          rows={7}
          placeholder="Paste the full news article text here…"
          className="w-full rounded-lg bg-muted border border-border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground resize-y focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
        />
      </div>

      {/* Metadata */}
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground font-display">
          Article Metadata{" "}
          <span className="normal-case font-normal">(optional)</span>
        </p>
        <div className="rounded-lg border border-border bg-muted/50 p-4 flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* URL */}
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Link className="w-3.5 h-3.5" /> Article URL
              </label>
              <input
                type="url"
                value={form.url}
                onChange={(e) => onChange("url", e.target.value)}
                placeholder="https://example.com/news/..."
                className="w-full rounded-md bg-input border border-border px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>

            {/* Date */}
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="w-3.5 h-3.5" /> Publication Date
              </label>
              <input
                type="date"
                value={form.publication_date}
                onChange={(e) => onChange("publication_date", e.target.value)}
                className="w-full rounded-md bg-input border border-border px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>

            {/* Author */}
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <User className="w-3.5 h-3.5" /> Author
              </label>
              <input
                type="text"
                value={form.author}
                onChange={(e) => onChange("author", e.target.value)}
                placeholder="e.g., Juan Dela Cruz"
                className="w-full rounded-md bg-input border border-border px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>

            {/* Brand */}
            {/* <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Tag className="w-3.5 h-3.5" /> News Brand / Source
              </label>
              <input
                type="text"
                value={form.brand}
                onChange={(e) => onChange("brand", e.target.value)}
                placeholder="e.g., Manila Times"
                className="w-full rounded-md bg-input border border-border px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div> */}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex md:flex-row flex-col gap-3">
        <button
          onClick={onSubmit}
          disabled={
            loading ||
            (!form.headline.trim() && !form.content.trim() && !form.url.trim())
          }
          className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground font-semibold font-display py-3 px-6 transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-primary/50"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 rounded-full border-2 border-primary-foreground border-t-transparent animate-spin" />
              Analyzing…
            </>
          ) : (
            "Analyze Article"
          )}
        </button>
        <button
          onClick={onClear}
          disabled={loading || (!form.headline && !form.content && !form.url && !form.author && !form.publication_date)}
          className="flex items-center gap-1.5 rounded-lg border border-border bg-muted text-muted-foreground hover:text-destructive hover:border-destructive/50 font-medium py-3 px-4 text-sm transition-all focus:outline-none focus:ring-2 focus:ring-destructive/50 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <X className="w-4 h-4" />
          <span className="hidden md:inline">Clear</span>
        </button>

        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setShowDropdown((v) => !v)}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-muted text-muted-foreground hover:text-foreground hover:border-primary/50 font-medium py-3 px-4 text-sm transition-all focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-40"
          >
            <Sparkles className="w-4 h-4" />
            <span className="hidden md:inline">Sample</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          {showDropdown && (
            <div className="absolute right-0 bottom-full mb-1 w-64 rounded-lg border border-border bg-popover shadow-lg z-50 py-1">
              {SAMPLE_ARTICLES.map((sample, i) => (
                <button
                  key={i}
                  onClick={() => loadSample(i)}
                  className="w-full text-left px-4 py-2.5 text-sm text-popover-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                >
                  {sample.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
