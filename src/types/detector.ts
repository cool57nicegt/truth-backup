// Types mirroring the Flask /predict response shape

export interface TopWord {
  word: string;
  score: number;
  polarity: "for" | "against" | "neutral";
  part?: "headline" | "content";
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
  label: string;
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

  // Legacy combined fields
  highlighted_html?: string;
  tokens?: string[];
  token_importances?: number[];
  grad_token_importances?: number[];

  // Separated headline fields
  headline_available?: boolean;
  content_available?: boolean;
  headline?: string;
  content?: string;

  headline_tokens?: string[];
  headline_token_importances?: number[];
  headline_grad_token_importances?: number[];
  headline_highlighted_html?: string;

  content_tokens?: string[];
  content_token_importances?: number[];
  content_grad_token_importances?: number[];
  content_highlighted_html?: string;

  top_influential_words?: TopWord[];
  lime_text_explanation?: LimeItem[];
  meta_xai?: ShapItem[];
  ai_explanation?: string;
}

export interface FormData {
  headline: string;
  content: string;
  url: string;
  publication_date: string;
  author: string;
  brand: string;
}

// Sample articles for demo — add more entries to this array as needed
export const SAMPLE_ARTICLES: { name: string; data: FormData }[] = [
  {
    name: "Impeachment Complaints vs Marcos",
    data: {
      headline: "House panel dismisses 2 impeachment complaints vs Marcos",
      content: `The House Committee on Justice on Wednesday dismissed the impeachment complaints filed against President Ferdinand Marcos Jr., finding them insufficient in substance. The same panel found the complaints sufficient in form on Monday. For the first complaint, which was filed last Jan. 19 by lawyer Andre de Jesus, and endorsed by House Deputy Minority Leader and Pusong Pinoy Rep. Jernie Jett Nisay, 42 lawmakers voted to dismiss it, one voted to pass it, and three, from the Makabayan bloc, abstained.`,
      url: "https://www.manilatimes.net/2026/02/05/news/house-panel-dismisses-2-impeachment-complaints-vs-marcos/2271324",
      publication_date: "2026-02-05",
      author: "Reina C. Tolentino",
      brand: "Manila Times",
    },
  },
  {
    name: "Senator Bato Confirms Harry Roque’s Second Passport Is Authentic!",
    data: {
      headline:
        "Senator Bato Confirms Harry Roque’s Second Passport Is Authentic!",
      content: `In what may be the most airtight forensic analysis since “nasaan ang Pangulo?”, Senator Ronald “Bato” dela Rosa has come forward to confirm the authenticity of former Presidential Spokesperson Harry Roque’s alleged second passport.

      Roque recently took to social media to post a dramatic flat-lay of his cancelled Philippine passport, seemingly in response to swirling rumors that he holds multiple valid passports. The photo, taken under soft lighting and beside a cup of barako coffee, showed a passport with a clear perforation—standard in invalidated documents.

      “Authentic ‘yan kasi may butas!” Senator Bato declared in an exclusive interview with The Adobo Chronicles, pausing dramatically before adding, “Eh di ba lahat ng totoo, may butas din?”

      Pressed on whether the presence of a hole necessarily proves the passport’s authenticity and not, say, a hole punch from National Bookstore, Bato replied, “Ang sindikato ba marunong magbutas? I don’t think so.”

      Political analysts are baffled but entertained. “This could be a new legal standard in the Philippines,” said Atty. Marupok Salvador. “We’re moving from ‘innocent until proven guilty’ to ‘authentic basta may butas.’”

      Meanwhile, Roque has yet to clarify whether he was flexing his expired passport in defense, distraction, or simply nostalgia. “This was the passport I used in The Hague,” he posted, as netizens speculated whether the “second passport” was hidden behind the first in the photo like a Russian nesting doll.

      As of press time, DFA has neither confirmed nor denied the existence of a second, third, or fourth Roque passport. However, an anonymous source hinted that the agency is now considering a new watermark for authentic documents: Senator Bato’s thumbs-up.`,
      url: "http://totally-real-news.blogspot.com/2026/02/secret-tunnel-manila-bay",
      publication_date: "2026-05-27",
      author: "Pol Pinoy",
      brand: "Adobo Chronicles",
    },
  },
  // Add more samples here following the same pattern:
  // {
  //   name: "Short Display Name",
  //   data: { headline: "...", content: "...", url: "...", publication_date: "...", author: "...", brand: "..." },
  // },
];

// Backward compat
export const SAMPLE_ARTICLE: FormData = SAMPLE_ARTICLES[0].data;

// Mock result for UI testing (no Flask server needed)
export const MOCK_RESULT: PredictionResult = {
  label: "Not Credible",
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
  headline_available: true,
  content_available: true,
  headline: "House panel dismisses 2 impeachment complaints vs Marcos",
  content:
    "The House Committee on Justice on Wednesday dismissed the impeachment complaints...",
  top_influential_words: [
    { word: "Dismissed", score: 0.72, polarity: "for", part: "headline" },
    { word: "Impeachment", score: 0.61, polarity: "for", part: "headline" },
    { word: "Complaint", score: 0.44, polarity: "for", part: "content" },
    { word: "Lawmakers", score: -0.33, polarity: "against", part: "content" },
    { word: "Voted", score: -0.21, polarity: "against", part: "content" },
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
