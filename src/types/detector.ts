// Types mirroring the Flask /predict response shape

export interface TopWord {
  word: string;
  score: number;
  polarity: "for" | "against";
}

export interface LimeItem {
  term: string;
  weight: number;
}

export interface ShapItem {
  feature: string;
  weight: number;
}

export interface PredictionResult {
  label: "Fake" | "Real";
  confidence: number;
  detected_language: string;
  language_caution: boolean;
  prediction_state: "normal" | "uncertain";
  text_used: boolean;
  metadata_used: boolean;
  raw_text_prob?: number[];
  raw_meta_prob?: number[];
  text_probabilities?: Record<string, number>;
  is_fake: boolean;
  highlighted_html?: string;
  tokens?: string[];
  token_importances?: number[];
  grad_token_importances?: number[];
  top_influential_words?: TopWord[];
  lime_text_explanation?: LimeItem[];
  meta_xai?: ShapItem[];
}

export interface FormData {
  content: string;
  url: string;
  publication_date: string;
  author: string;
  brand: string;
}

// Sample article for demo
export const SAMPLE_ARTICLE: FormData = {
  content: `The House Committee on Justice on Wednesday dismissed the impeachment complaints filed against President Ferdinand Marcos Jr., finding them insufficient in substance. The same panel found the complaints sufficient in form on Monday. For the first complaint, which was filed last Jan. 19 by lawyer Andre de Jesus, and endorsed by House Deputy Minority Leader and Pusong Pinoy Rep. Jernie Jett Nisay, 42 lawmakers voted to dismiss it, one voted to pass it, and three, from the Makabayan bloc, abstained.`,
  url: "https://www.manilatimes.net/2026/02/05/news/house-panel-dismisses-2-impeachment-complaints-vs-marcos/2271324",
  publication_date: "2026-02-05",
  author: "Reina C. Tolentino",
  brand: "Manila Times",
};

// Mock result for UI testing (no Flask server needed)
export const MOCK_RESULT: PredictionResult = {
  label: "Fake",
  confidence: 0.823,
  detected_language: "en",
  language_caution: false,
  prediction_state: "normal",
  text_used: true,
  metadata_used: true,
  raw_text_prob: [0.177, 0.823],
  raw_meta_prob: [0.41, 0.59],
  text_probabilities: { Real: 0.177, Fake: 0.823 },
  is_fake: true,
  top_influential_words: [
    { word: "dismissed", score: 0.72, polarity: "for" },
    { word: "impeachment", score: 0.61, polarity: "for" },
    { word: "complaint", score: 0.44, polarity: "for" },
    { word: "lawmakers", score: -0.33, polarity: "against" },
    { word: "voted", score: -0.21, polarity: "against" },
  ],
  lime_text_explanation: [
    { term: "dismissed", weight: 0.312 },
    { term: "impeachment", weight: 0.251 },
    { term: "insufficient", weight: 0.198 },
    { term: "complaint", weight: 0.175 },
    { term: "lawmakers", weight: -0.142 },
    { term: "voted", weight: -0.09 },
    { term: "substance", weight: 0.065 },
    { term: "panel", weight: -0.044 },
  ],
  meta_xai: [
    { feature: "URL Length", weight: 0.15 },
    { feature: "URL Depth", weight: 0.22 },
    { feature: "Suspicious Chars", weight: -0.05 },
    { feature: "Near Event", weight: 0.31 },
    { feature: "Weekend", weight: -0.08 },
    { feature: "Insecure HTTP", weight: -0.03 },
    { feature: "Missing Author", weight: -0.12 },
    { feature: "Days Since Publication", weight: 0.18 },
  ],
};
