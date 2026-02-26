import os
import re


from flask import Flask, request, jsonify, render_template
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

# Allow the React dev server (localhost:5173) to call this API
CORS(app, resources={r"/predict": {"origins": "*"}})

@app.route('/')
def home():
    return jsonify({"status": "ok", "message": "Fake news backend running"})


# <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
# Text Classification Prediction
# <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
@app.route("/predict", methods=["POST"])
def predict():
    data = request.get_json()
    text = data.get("content", "").strip()
    metadata = data.get("metadata", {})
    meta_explanations = None

    # Flags for optional XAI methods
    use_lime = bool(data.get("explain_lime", False))

    # Check if inputs are actually provided
    text_available = bool(text)
    
    # Check if metadata has any non-empty fields
    meta_has_content = any([
        metadata.get("url", "").strip(),
        metadata.get("publication_date", "").strip(),
        metadata.get("author", "").strip()
    ])

    if not text_available and not meta_has_content:
        return jsonify({"error": "Please provide either text content or metadata"}), 400

    # ---- TEXT MODEL (if text provided) ----
    if text_available:
        # Use fast tokenizer to get offsets for token->char mapping
        inputs = tokenizer(
            text,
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
            text_probs = torch.softmax(text_outputs.logits, dim=1)[0]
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
            
            # After meta_probs is calculated
            try:
                # We must transform the features first to match the model's expected input
                processed_meta = meta_model.named_steps['preprocessor'].transform(meta_features)
                shap_val = explainer.shap_values(processed_meta)[0]
                
                # Map back to feature names for the UI
                feature_names = ["URL Length", "URL Depth", "Suspicious Chars", "Near Event",
                                "Weekend", "Insecure HTTP", "Missing Author", "Days Since Publication"]
                
                meta_explanations = [
                    {"feature": n, "weight": float(v)} for n, v in zip(feature_names, shap_val)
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
    #    (robust to id2label format)
    # label = text_model.config.id2label[predicted_class]
    # Determine whether the predicted label corresponds to 'fake' (robust to id2label format)
    is_fake_label = False
    try:
        id2label = text_model.config.id2label
        if isinstance(id2label, dict):
            fake_indices = [int(k) for k, v in id2label.items() if "fake" in str(v).lower()]
            is_fake_label = int(predicted_class) in fake_indices
        else:
            is_fake_label = "not credible" in str(label).lower()
    except Exception:
        is_fake_label = "not credible" in str(label).lower()

    # --- LIME explanation for text model (word-level weights) ---
    if text_available and use_lime:
        try:
            exp = lime_text_explainer.explain_instance(
                text,
                predict_text_proba,
                num_features=10,
                labels=[predicted_class],
                distance_metric='cosine',
                num_samples=75,  # higher for better estimates, now safe due to batching
            )
            weights = exp.as_list(label=predicted_class)
            lime_text_explanation = [
                {"term": term, "weight": float(w)} for term, w in weights
            ]
        except Exception as e:
            print(f"DEBUG: LIME text error: {e}")
            lime_text_explanation = None
    # --- Token-level importance (fast approximation using attention) ---
    highlighted_html = None
    token_importances = None
    tokens_list = None
    top_words = None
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

            raw_text = text
            
            # Build character-level highlighting to preserve word boundaries
            char_scores = [0.0] * len(raw_text)
            char_polarity = ['neutral'] * len(raw_text)
            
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
                        if score > 0:
                            char_polarity[pos] = 'positive'
                        elif score < 0 and char_polarity[pos] != 'positive':
                            char_polarity[pos] = 'negative'
            
            # Build HTML by merging consecutive characters with same styling
            html_parts = []
            i = 0
            while i < len(raw_text):
                if char_scores[i] == 0.0:
                    # Non-highlighted character
                    j = i
                    while j < len(raw_text) and char_scores[j] == 0.0:
                        j += 1
                    html_parts.append(raw_text[i:j])
                    i = j
                else:
                    # Highlighted character(s) - merge consecutive
                    score = char_scores[i]
                    polarity = char_polarity[i]
                    j = i
                    while j < len(raw_text) and abs(char_scores[j] - score) < 0.01 and char_polarity[j] == polarity:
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

            highlighted_html = ''.join(html_parts)
            token_importances = [float(x) for x in token_scores]

            # --- Top-N influential words (use token scores directly, mapped to words) ---
            try:
                word_token_map = {}  # word -> list of (token_idx, score)
                for tidx, off in enumerate(offset_mapping):
                    tstart, tend = off
                    if tstart == tend or tidx >= len(token_scores):
                        continue
                    # Extract the actual text for this token (from original raw text)
                    token_text = raw_text[tstart:tend] if tstart < len(raw_text) and tend <= len(raw_text) else ""
                    token_text = token_text.strip().lower()

                    # Normalize: strip surrounding punctuation but keep internal apostrophes/hyphens
                    token_text = re.sub(r"^[^\w'\-]+|[^\w'\-]+$", "", token_text)
                    # Collapse repeated hyphens/underscores
                    token_text = re.sub(r"[-_]{2,}", "-", token_text)

                    # Skip tokens that are empty, punctuation-only, or too short
                    if not token_text:
                        continue
                    if not re.search(r"[A-Za-z0-9]", token_text):
                        continue
                    if len(token_text) < 2:
                        continue

                    if token_text not in word_token_map:
                        word_token_map[token_text] = []
                    word_token_map[token_text].append((tidx, token_scores[tidx]))

                # Aggregate scores per word (use max absolute score for that word)
                top_words = []
                for word, token_list in word_token_map.items():
                    max_score = max(token_list, key=lambda x: abs(x[1]))[1]
                    polarity = 'for' if max_score > 0 else ('against' if max_score < 0 else 'neutral')
                    top_words.append({"word": word.capitalize(), "score": float(max_score), "polarity": polarity})

                # Sort by absolute importance
                top_words.sort(key=lambda x: abs(x['score']), reverse=True)
                top_words = top_words[:15]  # Top 10 only
            except Exception as e:
                print(f"DEBUG: word aggregation error: {e}")
                top_words = None
        except Exception as e:
            print(f"DEBUG: token importance error: {e}")
            print(f"DEBUG: Final response = {top_words}")

        # --- Gradient-based token importance (saliency via ||∂logit/∂embedding||) ---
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
        except Exception as e:
            print(f"DEBUG: gradient-based saliency error: {e}")
            grad_token_importances = None

    return jsonify({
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
        "tokens": tokens_list if text_available else [],
        "token_importances": token_importances if text_available else None,
        "grad_token_importances": grad_token_importances if text_available else None,
        "lime_text_explanation": lime_text_explanation or [], # Default to empty list
        "highlighted_html": highlighted_html or "",
        "top_influential_words": top_words or [],
        "is_fake": is_fake_label,
        "meta_xai": meta_explanations or [] # Default to empty list
    })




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
    # Bind on all interfaces so the frontend can reach it
    app.run(host="0.0.0.0", port=5000, debug=True)
    
 