# Architecture Optimization Changes

Based on the review of the `Architecture Optimization Plan.md` and the current codebase, here are the necessary changes that need to be implemented:

## 1. Mobile Edge Optimization (Image Resizing)
**Status:** Necessary
**File to modify:** `mobile-app/src/services/apiService.js`

**Details:** 
Currently, the `scanCard` function takes the `imageUri` and uploads the file directly via `FormData` without any preprocessing. If a user takes a high-resolution photo (e.g., 12MP+), the app will attempt to upload a multi-megabyte file, causing significant network latency and potential memory spikes. 
**Action item:** Implement a dimensionally-capped resize (e.g., 1024x1024) using a library like `expo-image-manipulator` prior to uploading the image to the backend.

## 2. Algorithmic Downscaling (ConvNeXt Model Size)
**Status:** Necessary
**File to modify:** `training/train_convnext.py`

**Details:**
On Line 60, the `MODEL_NAME` is currently hardcoded to `"convnextv2_tiny"`. This model variant has ~28.6 million parameters, which is quite heavy for a prototype deployed on a free-tier cloud service or running on a standard CPU.
**Action item:** Change the model variant to `"convnextv2_atto"` (3.7M parameters) or `"convnextv2_femto"` (5.2M parameters) to drastically improve inference times and lower memory consumption while maintaining acceptable accuracy.

## 3. Optical Character Recognition (EasyOCR Refinements)
**Status:** Necessary
**File to modify:** `backend/services/ocr_verifier.py`

**Details:**
The `_get_reader()` function initializes EasyOCR with `gpu=True`, and the `readtext` calls do not utilize an `allowlist`. For a free cloud deployment, relying on `gpu=True` might cause driver initialization errors if CUDA is unavailable. Furthermore, the lack of an `allowlist` slows down the OCR process and allows it to misidentify trading card artwork as obscure text.
**Action item:** 
- Add an `allowlist` (restricting detection to standard alphanumeric characters and basic punctuation) to the `readtext` calls.
- Change initialization to `gpu=False` if deploying to a free cloud tier without GPU access.
