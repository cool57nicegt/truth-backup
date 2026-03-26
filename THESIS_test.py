import os
import re


from flask import Flask, request, jsonify
from flask_cors import CORS

import torch
import joblib
from transformers import AutoTokenizer, AutoModelForSequenceClassification

from pathlib import Path

import numpy as np
import pandas as pd
from datetime import datetime
from urllib.parse import urlparse
from lime.lime_text import LimeTextExplainer
import shap

from langdetect import detect, DetectorFactory
DetectorFactory.seed = 0  # make detection deterministic

from google import genai
from google.genai import types
from os import getenv

client = genai.Client(api_key=getenv("GEMINI_API_KEY"),
    http_options=types.HttpOptions(api_version="v1"))

class GeminiExplainer:
    """Helper class to generate human-readable XAI summaries for the thesis."""
    
    @staticmethod
    def generate_summary(data):
        # Variables for the prompt
        verdict = data['label']
        confidence = f"{data['confidence']*100:.2f}%"
        
        # 1. Linguistic Cues (Multimodal Layer 1)
        top_words = [f"{w['word']} (score: {w['score']:.2f})" for w in data.get('top_influential_words', [])[:3]]
        
        # 2. Token-level importance (attention-based)
        tokens = data.get('tokens', [])
        token_importances = data.get('token_importances', [])
        if tokens and token_importances and len(tokens) == len(token_importances):
            token_pairs = list(zip(tokens, token_importances))
            top_tokens = sorted(token_pairs, key=lambda x: abs(x[1]), reverse=True)[:5]
            token_importance_summary = [f"{t[0]} ({t[1]:.3f})" for t in top_tokens]
        else:
            token_importance_summary = []
        
        # 3. Gradient-based saliency
        grad_importances = data.get('grad_token_importances', [])
        if tokens and grad_importances and len(tokens) == len(grad_importances):
            grad_pairs = list(zip(tokens, grad_importances))
            top_grads = sorted(grad_pairs, key=lambda x: abs(x[1]), reverse=True)[:5]
            grad_summary = [f"{t[0]} ({t[1]:.3f})" for t in top_grads]
        else:
            grad_summary = []
        
        # 4. LIME explanation (word-level weights)
        lime_results = data.get('lime_text_explanation', [])
        lime_summary = [f"{item['term']} ({item['weight']:.3f})" for item in lime_results[:5]] if lime_results else []
        
        # 5. Metadata Cues (Multimodal Layer 2)
        meta_xai = data.get('meta_xai', [])
        meta_flags_detailed = [
            f"{m['feature']}: {m['weight']:.3f}" 
            for m in sorted(meta_xai, key=lambda x: abs(x['weight']), reverse=True)
            if abs(m['weight']) > 0.1
        ]
        meta_flags = meta_flags_detailed

        prompt = f"""
                ROLE:
                You are a clear and responsible AI Fact-Checking Assistant.

                GOAL:
                Explain the result in a short, simple way for students and journalism professionals.

                INPUT:
                Verdict: {verdict}
                Confidence: {confidence}
                
                Text Input (for cross-checking XAI signals only):
                Headline: {data.get('headline', 'None')}
                Content: {data.get('content', 'None')}
                
                Text Analysis (Multiple XAI Methods):
                - Key Words: {', '.join(top_words) if top_words else 'None'}
                - Token Importance (Attention): {', '.join(token_importance_summary) if token_importance_summary else 'None'}
                - Gradient Saliency: {', '.join(grad_summary) if grad_summary else 'None'}
                - LIME Explanation: {', '.join(lime_summary) if lime_summary else 'None'}
                FOr LIME context: positive weights mean the word pushes towards the predicted label, negative means it pushes against it.
                
                Metadata Analysis
                Website Signals (SHAP weights): {'; '.join(meta_flags) if meta_flags else 'None'}
                For SHAP context: negative weights mean the feature pushes towards "Credible", positive means it pushes towards "Not Credible".
                
                NOTE: It is possible that either Text Analysis or Metadata Analysis is missing if the input data was not provided. In that case, just explain based on the available signals and not mention the missing part.

                INSTRUCTIONS:
                Write a short explanation in exactly 3-4 sentences synthesizing these multiple XAI signals.

                GUIDELINES:
                - CRITICAL THINKING: Look for patterns across the different methods. Do they agree on certain words or features? Highlight those agreements as stronger signals. If they conflict, note the uncertainty.
                - Use terminology that both non-technical users and journalism professionals would understand.
                - Use plain English.
                - Be neutral and factual.
                - Do NOT exaggerate.
                - Avoid technical terms (no AI jargon, SHAP, attention, etc.).
                - Highlight agreement between multiple models when signals align.
                - Note conflicts when methods disagree.
                - Keep it under 100 words.
                - Make it sound calm and professional.
                - When making the verdict, ensure the label is capitalized and confidence is included as a percentage.
                - IMPORTANT: When explaining text analysis, reference the provided Text Input only to interpret and validate the XAI signals (e.g., to understand what subtokens or words the methods are highlighting). Do not base explanations on the text input directly; rely on the XAI signals as the primary evidence.

                STRUCTURE:
                1. Briefly explain how the wording (combining text analysis methods) influenced the result. (Note: If no text was provided, skip this part and go straight to metadata or verdict.)
                2. Briefly explain how the website or technical signals influenced it (if any). (Note: If no metadata was provided, skip this part.)
                3. State the final verdict and confidence naturally.

                TONE:
                Clear, responsible, and objective — like a newsroom explainer.
                """

        try:
            response = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt
            )
            return response.text.strip()
        except Exception as e:
            # return f"Explanation unavailable: {str(e)}"
            print({str(e)})
            return f"A summarized explanation is not available at the moment. Please try again later."

# Stop words for filtering LIME explanations
STOP_WORDS = set([
    'a', 'an', 'the', 'and', 'or', 'but', 'if', 'while', 'at', 'by', 'for', 'with', 'about', 'against', 'between', 'into', 'through', 'during', 'before', 'after', 'above', 'below', 'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further', 'then', 'once', 'here', 'there', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 's', 't', 'can', 'will', 'just', 'don', 'should', 'now'
])


script_dir = Path(__file__).parent
TEXT_MODEL_PATH = str(script_dir / "model" / "xlm_r")
META_MODEL_PATH = script_dir / "model" / "xgboost_pipeline.joblib"

tokenizer = AutoTokenizer.from_pretrained(TEXT_MODEL_PATH, use_fast=True, local_files_only=True)
text_model = AutoModelForSequenceClassification.from_pretrained(TEXT_MODEL_PATH, local_files_only=True)
meta_model = joblib.load(META_MODEL_PATH)

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
text_model.to(device)

explainer = shap.TreeExplainer(meta_model.named_steps['classifier'])

text_model.eval()

# ===== LIME SETUP FOR TEXT MODEL =====
CLASS_NAMES = [
    text_model.config.id2label[i]
    for i in range(len(text_model.config.id2label))
]

def detect_language(text: str) -> str:
    text = (text or "").strip()
    if len(text) < 20:
        return "unknown"
    try:
        return detect(text)  # e.g. 'en', 'tl'
    except Exception:
        return "unknown"

def predict_text_proba(texts, batch_size: int = 32):
    """
    Helper for LIME: given a list of raw texts, return
    numpy array of class probabilities from the text model.
    """
    texts = list(texts)
    all_probs = []

    for start in range(0, len(texts), batch_size):
        batch_texts = texts[start:start + batch_size]
        enc = tokenizer(
            batch_texts,
            return_tensors="pt",
            padding=True,
            truncation=True,
            max_length=512,
        )
        model_inputs = {k: v.to(device) for k, v in enc.items()}
        with torch.no_grad():
            out = text_model(**model_inputs)
            probs = torch.softmax(out.logits, dim=1)
        all_probs.append(probs.cpu().numpy())

    return np.vstack(all_probs) if all_probs else np.zeros((0, len(CLASS_NAMES)))


lime_text_explainer = LimeTextExplainer(class_names=CLASS_NAMES)

app = Flask(__name__)
CORS(app)

@app.route('/')
def home():
    return jsonify({"message": "Flask API is running. Frontend is served separately on port 8081."})

@app.route("/predict", methods=["POST"])


def predict():
    DEFAULT_TEMPERATURE = 3.5  # Higher temperature to soften probabilities for better XAI signal extraction 
    
    data = request.get_json()
    headline = data.get("headline", "").strip()
    content = data.get("content", "").strip()
    metadata = data.get("metadata", {})
    meta_explanations = None

    # Flags for optional XAI methods
    use_lime = bool(data.get("explain_lime", False))

    # Check if inputs are actually provided
    headline_available = bool(headline)
    content_available = bool(content)
    text_available = headline_available or content_available
    
    # Combine headline and content for prediction with a separator
    if headline_available and content_available:
        combined_text = headline + " </s> " + content
        sep_idx = len(headline) + 1  # Position of '</s>' start
        sep_end_idx = sep_idx + 5    # Position after '</s> '
    elif headline_available:
        combined_text = headline
        sep_idx = None
        sep_end_idx = None
    else:
        combined_text = content
        sep_idx = None
        sep_end_idx = None
    
    # Detect language of the input text (if any)
    detected_lang = detect_language(combined_text) if text_available else "unknown"

    # Check if metadata has any non-empty fields
    meta_has_content = any([
        metadata.get("url", "").strip(),
        metadata.get("publication_date", "").strip(),
        metadata.get("author", "").strip()
    ])

    if not text_available and not meta_has_content:
        return jsonify({"error": "Please provide either text content (headline or content) or metadata"}), 400

    # ---- TEXT MODEL (if text provided) ----
    if text_available:
        # Use fast tokenizer to get offsets for token->char mapping
        inputs = tokenizer(
            combined_text,
            return_tensors="pt",
            truncation=True,
            padding=True,
            max_length=512,
            return_offsets_mapping=True
        )

        # Move model inputs to device (exclude offset mapping)
        model_inputs = {k: v.to(device) for k, v in inputs.items() if k != "offset_mapping"}

        # Original model outputs (we will also request attentions when needed)
        with torch.no_grad():
            text_outputs = text_model(**model_inputs)
            text_probs = torch.softmax(text_outputs.logits / DEFAULT_TEMPERATURE, dim=1)[0]
            print(f"DEBUG: text_probs = {text_probs}")
    else:
        text_probs = None

    # ---- METADATA MODEL (if metadata provided) ----
    if meta_has_content:
        try:
            raw_meta = metadata
            print(f"DEBUG: raw_meta = {raw_meta}")
            meta_features = build_metadata_vector(raw_meta)
            print(f"DEBUG: meta_features = {meta_features}")
            print(f"DEBUG: meta_features shape = {meta_features.shape}")
            meta_probs_np = meta_model.predict_proba(meta_features)[0]
            print(f"DEBUG: meta_probs = {meta_probs_np}")
            meta_probs = torch.tensor(meta_probs_np, dtype=torch.float32, device=device)
            meta_available = True
            
            # ===== SHAP EXPLANATION FOR METADATA MODEL =====
            
            
            # PICKS THE HIGHEST BUCKET VALUE FOR DAYS SINCE PUBLICATION
            # try:
            #     # 1. Transform features to get the numeric matrix used by XGBoost
            #     preprocessor = meta_model.named_steps['preprocessor']
            #     processed_meta = preprocessor.transform(meta_features)
                
            #     # 2. Extract actual one-hot encoded feature names (e.g., 'cat__Days_..._0-7')
            #     ohe_feature_names = preprocessor.get_feature_names_out()
                
            #     # 3. Calculate SHAP values for this specific instance
            #     shap_val = explainer.shap_values(processed_meta)[0]
                
            #     # 4. Identify the "Active" bucket for the publication date
            #     # This finds the string (e.g., '0-7') from the input DataFrame
            #     active_bucket_val = meta_features['Days_Since_Publication_Bucket'].iloc[0]
            #     active_feature_target = f"Days_Since_Publication_Bucket_{active_bucket_val}"
                
            #     # Define mapping for cleaner UI labels
            #     display_map = {
            #         "URL_Length": "URL Length",
            #         "URL_Hierarchy_Depth": "URL Depth",
            #         "Suspicious_Char_Count": "Suspicious Chars",
            #         "Published_Near_Event": "Near Event",
            #         "Is_Weekend": "Weekend",
            #         "Is_HTTP_Insecure": "Insecure HTTP",
            #         "Missing_Author": "Missing Author"
            #     }

            #     meta_explanations = []
            #     for name, val in zip(ohe_feature_names, shap_val):
            #         # Strip the 'cat__' or 'remainder__' prefix from the feature name
            #         clean_name = name.split('__')[-1]
                    
            #         if "Days_Since_Publication_Bucket" in clean_name:
            #             # Logic: Only show the score for the bucket the article actually belongs to
            #             if clean_name == active_feature_target:
            #                 label = f"Days Since Published ({active_bucket_val} days)"
            #                 meta_explanations.append({"feature": label, "weight": float(val)})
            #             else:
            #                 # Skip weights for buckets that are 0 (inactive) to avoid UI clutter
            #                 continue
            #         else:
            #             # Map other metadata features to their human-friendly names
            #             label = display_map.get(clean_name, clean_name)
            #             meta_explanations.append({"feature": label, "weight": float(val)})

            #     # Optional: Sort by absolute weight so most important features appear first
            #     meta_explanations.sort(key=lambda x: abs(x['weight']), reverse=True)

            # except Exception as e:
            #     print(f"SHAP Internal Error: {e}")
            #     meta_explanations = None
            
            
            # ADDITIVE SHAP VALUES FOR DAYS SINCE PUBLICATION
            try:
                # 1. Transform features
                preprocessor = meta_model.named_steps['preprocessor']
                processed_meta = preprocessor.transform(meta_features)
                
                # 2. Get the actual feature names after transformation (One-Hot names)
                # This handles the expansion of categories into multiple columns
                ohe_feature_names = preprocessor.get_feature_names_out()
                
                # 3. Get SHAP values
                shap_val = explainer.shap_values(processed_meta)[0]
                
                # 4. Map and Aggregate
                # We want to group all "Days_Since_Publication_Bucket_..." values into one
                temp_explanations = {}
                for name, val in zip(ohe_feature_names, shap_val):
                    # Clean the name (remove 'remainder__' or 'cat__' prefixes from pipeline)
                    clean_name = name.split('__')[-1]
                    
                    # If it's part of the bucket category, sum it into one key
                    if "Days_Since_Publication_Bucket" in clean_name:
                        display_name = "Days Since Published"
                    else:
                        # Map internal names to your preferred UI names
                        display_map = {
                            "URL_Length": "URL Length",
                            "URL_Hierarchy_Depth": "URL Depth",
                            "Suspicious_Char_Count": "Suspicious Chars",
                            "Published_Near_Event": "Near Event",
                            "Is_Weekend": "Weekend",
                            "Is_HTTP_Insecure": "Insecure HTTP",
                            "Missing_Author": "Missing Author"
                        }
                        display_name = display_map.get(clean_name, clean_name)
                    
                    temp_explanations[display_name] = temp_explanations.get(display_name, 0) + float(val)

                # 5. Convert dict back to the list format your UI expects
                meta_explanations = [
                    {"feature": k, "weight": v} for k, v in temp_explanations.items()
                ]

            except Exception as e:
                print(f"SHAP Error: {e}")
                meta_explanations = None

        except Exception as e:
            # fallback if metadata model fails
            print(f"DEBUG: Exception in metadata processing: {e}")
            import traceback
            traceback.print_exc()
            meta_probs = None
            meta_available = False
    else:
        meta_probs = None
        meta_available = False

    # Container for additional XAI signals
    grad_token_importances = None
    lime_text_explanation = None

    # ---- LATE FUSION ----
    if text_available and meta_available:
        # Both models available: blend them
        alpha = 0.70
        final_probs = alpha * text_probs + (1 - alpha) * meta_probs
    elif text_available:
        # Only text available
        final_probs = text_probs
    elif meta_available:
        # Only metadata available
        final_probs = meta_probs
    else:
        return jsonify({"error": "Could not process inputs"}), 400

    # 1. Define your mapping manually since config.json is empty
    # IMPORTANT: Check your training notes. 
    # Usually: 0 = Real, 1 = Fake (or vice versa). 
    # I will assume 0 = Real, 1 = Fake for this snippet.
    mapping = {0: "Credible", 1: "Not Credible"}
    
    predicted_class = torch.argmax(final_probs).item()
    label = mapping.get(predicted_class, f"LABEL_{predicted_class}")
    confidence = final_probs[predicted_class].item()

    print(f"DEBUG: final_probs = {final_probs}")
    print(f"DEBUG: predicted_class = {predicted_class}")

    # 2. Determine whether the predicted label corresponds to 'fake'
    #    Use the explicit mapping we defined above.
    is_fake_label = mapping.get(predicted_class, "").lower() == "not credible"

    # 3. Language-aware confidence handling (bias mitigation)
    #    Only meaningful when the current prediction is "Fake".
    fake_prob = float(confidence) if is_fake_label else None

    FAKE_THRESHOLD_EN = 0.50
    FAKE_THRESHOLD_TL = 0.95
    FAKE_THRESHOLD_OTHER = 0.60

    prediction_state = "normal"
    language_caution = False

    if fake_prob is not None:
        lang = (detected_lang or "unknown").lower()
        if lang in ("tl", "fil", "tl_ph", "fil_ph"):
            # Always show bias caution for Tagalog when prediction is Fake
            language_caution = True
            # Require higher confidence to treat "Fake" as strong (uncertain state)
            if fake_prob < FAKE_THRESHOLD_TL:
                prediction_state = "uncertain"
        elif lang.startswith("en"):
            if fake_prob < FAKE_THRESHOLD_EN:
                prediction_state = "uncertain"
                print(f"DEBUG: Prediction state = {prediction_state}")
        else:
            if fake_prob < FAKE_THRESHOLD_OTHER:
                prediction_state = "uncertain"

    # --- LIME explanation for text model (word-level weights) ---
    if text_available and use_lime:
        try:
            exp = lime_text_explainer.explain_instance(
                combined_text,
                predict_text_proba,
                num_features=10,
                labels=[predicted_class],
                distance_metric='cosine',
                num_samples=75,  # higher for better estimates, now safe due to batching
            )
            weights = exp.as_list(label=predicted_class)
            lime_text_explanation = [
                {"term": term, "weight": float(w)} for term, w in weights
                if term.lower() not in STOP_WORDS
            ]
        except Exception as e:
            print(f"DEBUG: LIME text error: {e}")
            lime_text_explanation = None
    # --- Token-level importance (fast approximation using attention) ---
    highlighted_html = None
    token_importances = None
    tokens_list = None
    top_words = None
    headline_highlighted_html = None
    content_highlighted_html = None
    headline_token_importances = None
    content_token_importances = None
    headline_tokens = None
    content_tokens = None
    
    if text_available:
        try:
            offset_mapping = inputs.get("offset_mapping")[0].tolist()
            input_ids = inputs["input_ids"][0].tolist()
            tokens = tokenizer.convert_ids_to_tokens(input_ids)
            tokens_list = tokens

            # Get attention weights for importance estimation (faster than re-inference)
            model_inputs_copy = {k: v.to(device) for k, v in inputs.items() if k != "offset_mapping"}
            with torch.no_grad():
                outputs = text_model(**model_inputs_copy, output_attentions=True)
                attentions = outputs.attentions  # Tuple of attention tensors per layer

            # Aggregate attention from last layer, focusing on [CLS] token interactions
            if attentions:
                last_attention = attentions[-1][0]  # Shape: (num_heads, seq_len, seq_len)
                cls_attention = last_attention[:, 0, :].mean(dim=0)  # Average attention TO each token FROM [CLS]
                token_scores = cls_attention.cpu().tolist()
            else:
                # Fallback: uniform scores if no attention available
                token_scores = [1.0 / len(tokens)] * len(tokens)

            abs_scores = [abs(s) for s in token_scores]
            max_abs = max(abs_scores) if any(abs_scores) else 1.0
            
            # Compute percentile threshold: only highlight top 35% of tokens
            sorted_abs = sorted(abs_scores)
            threshold_idx = int(len(sorted_abs) * 0.35)  # 35th percentile = top 65%
            threshold = sorted_abs[threshold_idx] if threshold_idx < len(sorted_abs) else 0.0
            
            norm_scores = [abs(s) / max_abs for s in token_scores]

            raw_text = combined_text
            
            # Helper function to determine which part a character belongs to
            def get_text_part(char_idx):
                """Returns 'headline', 'content', or None for separator"""
                if headline_available and content_available:
                    if char_idx < sep_idx:
                        return 'headline'
                    elif char_idx < sep_end_idx:
                        return None  # Separator
                    else:
                        return 'content'
                elif headline_available:
                    return 'headline'
                else:
                    return 'content'
            
            # Build character-level highlighting to preserve word boundaries
            char_scores = [0.0] * len(raw_text)
            char_polarity = ['neutral'] * len(raw_text)
            char_part = [None] * len(raw_text)
            
            for idx, (off, score) in enumerate(zip(offset_mapping, token_scores)):
                start, end = off
                if start == end or start >= len(raw_text) or end > len(raw_text):
                    continue
                
                # Extract token text and skip punctuation-only tokens
                token_text = raw_text[start:end].strip()
                if not re.search(r'[A-Za-z0-9]', token_text):
                    # Punctuation only - skip highlighting
                    continue
                
                if abs(score) >= threshold:
                    for pos in range(start, end):
                        char_scores[pos] = max(char_scores[pos], abs(score))
                        part = get_text_part(pos)
                        if part is not None:  # Don't mark separator
                            char_part[pos] = part
                        if score > 0:
                            char_polarity[pos] = 'positive'
                        elif score < 0 and char_polarity[pos] != 'positive':
                            char_polarity[pos] = 'negative'
            
            # Helper function to build HTML from char_scores and text
            def build_highlighted_html(text_segment, start_idx, end_idx):
                """Build HTML for a specific text segment"""
                html_parts = []
                i = start_idx
                while i < end_idx:
                    if char_scores[i] == 0.0:
                        # Non-highlighted character
                        j = i
                        while j < end_idx and char_scores[j] == 0.0:
                            j += 1
                        html_parts.append(raw_text[i:j])
                        i = j
                    else:
                        # Highlighted character(s) - merge consecutive
                        score = char_scores[i]
                        polarity = char_polarity[i]
                        j = i
                        while j < end_idx and abs(char_scores[j] - score) < 0.01 and char_polarity[j] == polarity:
                            j += 1
                        
                        norm = score / max_abs if max_abs > 0 else 0
                        if polarity == 'positive':
                            if is_fake_label:
                                # If prediction is FAKE, important words should be RED
                                color = f'rgba(220,20,60,{0.1 + 0.8*norm})' 
                            else:
                                # If prediction is REAL, important words should be GREEN
                                color = f'rgba(34,139,34,{0.1 + 0.8*norm})'
                        else:
                            color = f'rgba(100,100,100,{0.05 + 0.15*norm})'   # Gray for opposing
                        
                        safe_span = f"<span style=\"background:{color}; padding:0 2px; border-radius:2px;\">{raw_text[i:j]}</span>"
                        html_parts.append(safe_span)
                        i = j
                
                return ''.join(html_parts)
            
            # Build separate highlighted HTML for headline and content
            if headline_available:
                headline_highlighted_html = build_highlighted_html(headline, 0, len(headline))
            
            if content_available:
                content_start = sep_end_idx if (headline_available and content_available) else 0
                content_highlighted_html = build_highlighted_html(content, content_start, len(raw_text))
            
            token_importances = [float(x) for x in token_scores]
            
            # Helper to get token importances for a specific part
            def get_importances_for_part(part_name):
                """Get token importances filtered for a specific part (headline or content)"""
                importances = []
                for idx, (off, score) in enumerate(zip(offset_mapping, token_scores)):
                    start, end = off
                    if start == end or start >= len(raw_text) or end > len(raw_text):
                        continue
                    
                    # Check if this token belongs to the requested part
                    mid_point = (start + end) // 2
                    token_part = get_text_part(mid_point)
                    
                    if token_part == part_name:
                        importances.append(float(score))
                
                return importances if importances else None
            
            # Helper to get tokens for a specific part
            def get_tokens_for_part(part_name):
                """Get token strings filtered for a specific part (headline or content)"""
                part_tokens = []
                for idx, (token, off) in enumerate(zip(tokens, offset_mapping)):
                    start, end = off
                    if start == end or start >= len(raw_text) or end > len(raw_text):
                        continue
                    
                    mid_point = (start + end) // 2
                    token_part = get_text_part(mid_point)
                    
                    if token_part == part_name:
                        part_tokens.append(token)
                
                return part_tokens if part_tokens else None
            
            headline_token_importances = get_importances_for_part('headline') if headline_available else None
            content_token_importances = get_importances_for_part('content') if content_available else None
            headline_tokens = get_tokens_for_part('headline') if headline_available else None
            content_tokens = get_tokens_for_part('content') if content_available else None

            # --- Top-N influential words (group subwords into full words) ---
            try:
                word_token_map = {}  # full_word -> list of (token_idx, score, part)
                
                # Group tokens into full words for SentencePiece (XLM-R)
                current_word = ""
                current_tokens = []
                current_part = None
                
                for tidx, (token, off) in enumerate(zip(tokens, offset_mapping)):
                    tstart, tend = off
                    if tstart == tend or tidx >= len(token_scores):
                        continue
                    
                    token_text = raw_text[tstart:tend] if tstart < len(raw_text) and tend <= len(raw_text) else ""
                    mid_point = (tstart + tend) // 2
                    token_part = get_text_part(mid_point)
                    
                    # Skip separator tokens
                    if token_part is None:
                        if current_word and current_tokens:
                            word_token_map[current_word] = (current_tokens, current_part)
                        current_word = ""
                        current_tokens = []
                        current_part = None
                        continue
                    
                    # For SentencePiece, '▁' indicates word start
                    if token.startswith('▁'):
                        # Start of new word
                        if current_word and current_tokens:
                            # Save previous word
                            word_token_map[current_word] = (current_tokens, current_part)
                        # Start new word
                        current_word = token_text
                        current_tokens = [(tidx, token_scores[tidx])]
                        current_part = token_part
                    else:
                        # Continuation of current word
                        if current_word:
                            current_word += token_text
                            current_tokens.append((tidx, token_scores[tidx]))
            
                # Don't forget the last word
                if current_word and current_tokens:
                    word_token_map[current_word] = (current_tokens, current_part)
                
                # Now aggregate scores per full word
                top_words = []
                for word, (token_list, part) in word_token_map.items():
                    word = word.strip().lower()
                    # Normalize: strip surrounding punctuation but keep internal
                    word = re.sub(r"^[^\w'\-]+|[^\w'\-]+$", "", word)
                    # Collapse repeated hyphens/underscores
                    word = re.sub(r"[-_]{2,}", "-", word)
                    
                    # Skip empty, punctuation-only, or too short words
                    if not word or not re.search(r"[A-Za-z0-9]", word) or len(word) < 2:
                        continue
                    
                    # Aggregate: use max absolute score
                    max_score = max(token_list, key=lambda x: abs(x[1]))[1]
                    polarity = 'for' if max_score > 0 else ('against' if max_score < 0 else 'neutral')
                    top_words.append({
                        "word": word.capitalize(), 
                        "score": float(max_score), 
                        "polarity": polarity,
                        "part": part  # Track which part this word comes from
                    })

                # Sort by absolute importance
                top_words.sort(key=lambda x: abs(x['score']), reverse=True)
                top_words = top_words[:15]  # Top 15
            except Exception as e:
                print(f"DEBUG: word aggregation error: {e}")
                top_words = None
        except Exception as e:
            print(f"DEBUG: token importance error: {e}")
            print(f"DEBUG: Final response = {top_words}")

        # --- Gradient-based token importance (saliency via ||∂logit/∂embedding||) ---
        grad_token_importances = None
        headline_grad_token_importances = None
        content_grad_token_importances = None
        
        try:
            # Reuse the same tokenization as attention-based explanation
            grad_inputs = {
                "input_ids": inputs["input_ids"],
                "attention_mask": inputs["attention_mask"],
            }

            # Move to device
            input_ids_grad = grad_inputs["input_ids"].to(device)
            attention_mask_grad = grad_inputs["attention_mask"].to(device)

            # Get embeddings with gradient tracking
            embeddings = text_model.get_input_embeddings()(input_ids_grad)
            embeddings.requires_grad_(True)
            embeddings.retain_grad()

            # Forward pass using embeddings so we can differentiate w.r.t them
            outputs_grad = text_model(
                inputs_embeds=embeddings,
                attention_mask=attention_mask_grad,
            )
            logits_grad = outputs_grad.logits

            # Use the predicted class logit for saliency
            target_idx = torch.argmax(logits_grad, dim=1)
            target_logit = logits_grad[0, target_idx]

            text_model.zero_grad()
            if embeddings.grad is not None:
                embeddings.grad.zero_()

            target_logit.backward()

            # Gradient norm per token (L2) as importance
            token_grads = embeddings.grad[0]  # (seq_len, hidden_dim)
            grad_scores = token_grads.norm(dim=1)  # (seq_len,)

            # Normalize to [0, 1] for easier visualization on the frontend
            max_grad = grad_scores.max().item() if grad_scores.numel() > 0 else 1.0
            if max_grad == 0:
                max_grad = 1.0
            grad_scores = grad_scores / max_grad

            grad_token_importances = [float(v) for v in grad_scores.detach().cpu()]
            
            # Recalculate using gradient scores instead
            try:
                grad_importances_headline = []
                grad_importances_content = []
                
                for idx, (off, score) in enumerate(zip(offset_mapping, grad_scores.detach().cpu().tolist())):
                    start, end = off
                    if start == end or start >= len(raw_text) or end > len(raw_text):
                        continue
                    
                    mid_point = (start + end) // 2
                    token_part = get_text_part(mid_point)
                    
                    if token_part == 'headline':
                        grad_importances_headline.append(float(score))
                    elif token_part == 'content':
                        grad_importances_content.append(float(score))
                
                headline_grad_token_importances = grad_importances_headline if grad_importances_headline else None
                content_grad_token_importances = grad_importances_content if grad_importances_content else None
            except Exception as e:
                print(f"DEBUG: gradient filtering error: {e}")
                
        except Exception as e:
            print(f"DEBUG: gradient-based saliency error: {e}")
            grad_token_importances = None


    response_data = {
        "label": label,
        "confidence": round(confidence, 4),
        "raw_text_prob": text_probs.tolist() if text_available else None,
        "raw_meta_prob": meta_probs.tolist() if meta_available else None,
        "text_probabilities": {
            text_model.config.id2label[i]: float(text_probs[i])
            for i in range(len(text_probs))
        } if text_available else None,
        "text_used": text_available,
        "metadata_used": meta_available,
        
        # Legacy combined fields (for backward compatibility)
        "tokens": tokens_list if text_available else [],
        "token_importances": token_importances if text_available else None,
        "grad_token_importances": grad_token_importances if text_available else None,
        "highlighted_html": headline_highlighted_html or content_highlighted_html or "",
        
        # New separated fields for headline and content
        "headline_available": headline_available,
        "content_available": content_available,
        "headline": headline if headline_available else None,
        "content": content if content_available else None,
        
        # Headline visualizations
        "headline_tokens": headline_tokens if headline_available else None,
        "headline_token_importances": headline_token_importances if headline_available else None,
        "headline_grad_token_importances": headline_grad_token_importances if headline_available else None,
        "headline_highlighted_html": headline_highlighted_html or "",
        
        # Content visualizations
        "content_tokens": content_tokens if content_available else None,
        "content_token_importances": content_token_importances if content_available else None,
        "content_grad_token_importances": content_grad_token_importances if content_available else None,
        "content_highlighted_html": content_highlighted_html or "",
        
        "lime_text_explanation": lime_text_explanation or [],  # Default to empty list
        "top_influential_words": top_words or [],
        "is_fake": is_fake_label,
        "meta_xai": meta_explanations or [],  # Default to empty list
        "detected_language": detected_lang,
        "fake_probability": fake_prob,
        "prediction_state": prediction_state,
        "language_caution": language_caution,
    }
    
    response_data["ai_explanation"] = GeminiExplainer.generate_summary(response_data)

    return jsonify(response_data)




# Extract Metadata Features 

# URL Based Features
def extract_url_features(url):
    if not url:
        return {
            "URL_Length": 0,
            "URL_Hierarchy_Depth": 0,
            "Suspicious_Char_Count": 0,
            "Is_HTTP_Insecure": 0
        }

    parsed = urlparse(url)
    path = parsed.path

    url_no_scheme = url.split("://", 1)[-1]

    suspicious_char_count = len(
        re.findall(r"[^\w\-./]", url_no_scheme)
    )

    return {
        "URL_Length": len(url),
        "URL_Hierarchy_Depth": path.count("/"),
        "Suspicious_Char_Count": suspicious_char_count,
        "Is_HTTP_Insecure": 1 if parsed.scheme == "http" else 0
    }



# Date Based Features
IMPORTANT_EVENTS = {
    # ===== 2016 =====
    "2016_National_Election": datetime(2016, 5, 9),
    "Duterte_Inauguration": datetime(2016, 6, 30),
    "War_on_Drugs_Launched": datetime(2016, 7, 1),
    "Super_Typhoon_Lawin": datetime(2016, 10, 19),

    # ===== 2017 =====
    "CPP_NPA_Ceasefire_Ends": datetime(2017, 2, 1),
    "Surigao_Earthquake": datetime(2017, 2, 10),
    "Marawi_Siege_Start": datetime(2017, 5, 23),
    "Mindanao_Martial_Law_Declared": datetime(2017, 5, 23),
    "2017_SONA": datetime(2017, 7, 24),
    "Marawi_Siege_End": datetime(2017, 10, 23),
    "ASEAN_Summit_Manila_2017": datetime(2017, 11, 13),

    # ===== 2018 =====
    "TRAIN_Law_Effectivity": datetime(2018, 1, 1),
    "2018_Barangay_Elections": datetime(2018, 5, 14),
    "Maya1_Nanosatellite_Launch": datetime(2018, 8, 10),
    "NAIA_Xiamen_Runway_Incident": datetime(2018, 8, 16),
    "Chief_Justice_Sereno_Removal": datetime(2018, 5, 11),
    "Isulan_Bombing": datetime(2018, 8, 28),
    "Typhoon_Ompong_Landfall": datetime(2018, 9, 15),
    "2018_SONA": datetime(2018, 7, 23)
}

def bucket_days_since_publication(days):
    """Categorizes 'Days_Since_Publication' into predefined buckets used during training."""
    if days <= 7:
        return '0-7'
    elif days <= 30:
        return '8-30'
    elif days <= 180:
        return '31-180'
    else:
        return '181+'


def extract_date_features(pub_date_str):
    if not pub_date_str:
        return {
            "Is_Weekend": 0,
            "Published_Near_Event": 0,
            "Days_Since_Publication_Bucket": '181+'
        }

    pub_date = datetime.strptime(pub_date_str, "%Y-%m-%d")

    is_weekend = 1 if pub_date.weekday() >= 5 else 0

    near_event = any(
        abs((pub_date - event).days) <= 3
        for event in IMPORTANT_EVENTS.values()
    )

    days_since = (datetime.now() - pub_date).days
    bucket_str = bucket_days_since_publication(days_since)

    return {
        "Is_Weekend": is_weekend,
        "Published_Near_Event": int(near_event),
        "Days_Since_Publication_Bucket": bucket_str
    }

# Author Based Features
def extract_author_features(author):
    if not author:
        return {"Missing_Author": 1}
    return {"Missing_Author": 1 if not author.strip() else 0}


def build_metadata_vector(raw_meta):
    """Return a single-row DataFrame matching the feature names/types used during training.

    Specifically, `Days_Since_Publication_Bucket` is returned as a categorical string
    (e.g. '0-7', '8-30', '31-180', '181+').
    """

    features = {}

    features.update(extract_url_features(raw_meta.get("url")))
    features.update(extract_date_features(raw_meta.get("publication_date")))
    features.update(extract_author_features(raw_meta.get("author")))

    # Only include if used in training
    # features.update(extract_brand_features(raw_meta.get("brand")))

    row = {
        "URL_Length": features.get("URL_Length", 0),
        "URL_Hierarchy_Depth": features.get("URL_Hierarchy_Depth", 0),
        "Suspicious_Char_Count": features.get("Suspicious_Char_Count", 0),
        "Missing_Author": features.get("Missing_Author", 0),
        "Published_Near_Event": features.get("Published_Near_Event", 0),
        "Is_Weekend": features.get("Is_Weekend", 0),
        "Is_HTTP_Insecure": features.get("Is_HTTP_Insecure", 0),
        "Days_Since_Publication_Bucket": features.get("Days_Since_Publication_Bucket", '181+')
    }

    df = pd.DataFrame([row])
    return df




if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
    
 