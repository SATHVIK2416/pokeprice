# Implementation Plan - Hybrid Card Scanning & Matching Pipeline

We are replacing the standard multi-class classifier with an industry-standard **Hybrid Production Pipeline** that scales infinitely (zero-shot) as new sets are released.

## The Hybrid Pipeline Architecture

```mermaid
graph TD
    A[User Image] --> B[Card Detection & Warp]
    B --> C[Perspective Crop]
    C --> D[OCR Engine]
    C --> E[Feature Extractor]
    D --> F[Fuzzy Candidate Filter]
    E --> G[Cosine Similarity Matcher]
    F --> G
    G --> H[Final Card Details & Price]
```

---

## Proposed Pipeline Steps & Enhancements

### Step 1: Card Detection & Perspective Alignment
* **Approach**: Train/use a lightweight object detection model (YOLOv8-obb or YOLOv8-nano) to detect the card boundary or the four corners.
* **Fallback**: Implement a robust OpenCV-based contour detector to identify the quadrilateral boundary of the card when placed on contrasting backgrounds (fast, lightweight, and requires no neural network).
* **Action**: Crop and apply a perspective warp to obtain a standardized, flat `224x224` or `512x512` front-facing rectangle.

### Step 2: OCR Text Extraction (The Fuzzy Candidate Filter)
* **Optimization**: Instead of just the card number (which can be tiny, blurry, or formatted strangely in promo sets), we will extract **both**:
  1. **Card Name** (located at the top-left, very reliable to extract).
  2. **Card Number / Total** (located at the bottom, e.g. `143/198`).
* **Fuzzy Matching**: Since OCR makes character mistakes (e.g. `I` for `1`, `O` for `0`, `B` for `8`), we will use **Levenshtein Distance** (fuzzy string matching) to query the database.
* **Filtering**: This narrows down the candidate pool from **15,000+** cards to **2 to 5** candidates.

### Step 3: Vector Similarity Matching (The Resolver)
* **Feature Extractor**: Use a pre-trained **CLIP (Contrastive Language-Image Pretraining)** model (e.g., `ViT-B/32`) or **DINOv2** from HuggingFace. These models capture global layouts, artwork styles, and holographic styles without needing fine-tuning.
* **Vector Store**: Since the OCR filter narrows down search results to < 10 candidates, we do not need a complex vector database service (like Milvus). We can store vectors directly as standard arrays/binary in the existing **PostgreSQL** database and perform cosine similarity calculations on the database candidates in python using `numpy`.

---

## Detailed Component Breakdown

### 1. Database Schema (`backend/models/card.py`) [NEW]
Define a database model for the master card list fetched from `tcgdex.dev`:
* `id`: unique string ID (e.g. `swsh1-1` or `base1-4`)
* `name`: Card name (e.g. `Charizard`)
* `local_id`: Card number (e.g. `4`)
* `set_id`: e.g. `base1`
* `set_name`: e.g. `Base Set`
* `image_url`: Official clean image URL
* `embedding`: Vector representation (e.g., 512-float array)

### 2. Database Seeding Script (`training/seed_database.py`) [NEW]
* Fetch card metadata from `https://api.tcgdex.net/v2/en/cards`.
* Download high-resolution images for each card.
* Pass images through the feature extractor to compute the 512-dimensional vector embedding.
* Insert all card records and embeddings into the PostgreSQL database.

### 3. Warp & Alignment Module (`backend/utils/warp.py`) [NEW]
* Use OpenCV to detect the card boundary.
* Apply a perspective transform matrix to warp the card into a clean vertical crop.

### 4. OCR & Vector Search Module (`backend/utils/matcher.py`) [NEW]
* Extract text from the warped image using a Python-based OCR library (like `easyocr` or `pytesseract`).
* Perform a fuzzy query in PostgreSQL on Card Name / Number.
* Extract the query image vector embedding.
* Compute cosine similarity against database candidates and return the highest-scoring card.

---

## Verification Plan

### Automated Testing
* Seed a subset of cards (e.g., all cards from `Base Set`).
* Run matching tests on high-res crop images and warped phone photos.
* Measure matching accuracy and execution latency.

---

## Open Questions

> [!IMPORTANT]
> 1. **OCR Library Choice**: Do you want to run OCR on the backend (e.g., `easyocr` or `pytesseract` which is free and self-contained) or do you want to offload OCR to the mobile app/a cloud API (like Google Vision API)? (A local backend library like `easyocr` is free and self-contained).
> 2. **Object Detection**: Should we build a pure OpenCV contour-based warper first (which requires no training and runs instantly), or do you want to train a custom YOLOv8 corner detector on your G14 laptop?
