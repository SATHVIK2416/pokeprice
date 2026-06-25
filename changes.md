# PokéPrice Classification Transition & Changes

## 1. Project Objective
The main objective is to implement a production-grade card classification system (supporting **22,020 individual card classes**, e.g., `base1-4_Charizard`) using **online (on-the-fly) synthetic augmentation** inside the PyTorch data loader rather than pre-generating 45.7 GB of augmented image files on disk. 

---

## 2. Completed Changes

### Codebase Cleanup & Disk Space Recovery
* **Deleted 8 Obsolete Scripts**: Cleaned up the `training/` directory by deleting redundant files (`augment_data.py`, `augment_parallel.py`, `download_data.py`, `import_kaggle.py`, `dataset.py`, `train.py`, `test_model.py`, `debug_user_image.py`).
* **Deleted Old Checkpoint**: Removed `backend/model/card_model.pt` (an old ResNet18 model).
* **Removed Offline Dataset**: Completely deleted `training/data_synthetic/` to reclaim **45.7 GB** of disk space.
* **Deleted Offline Generator**: Removed `training/generate_synthetic_dataset.py` as it is replaced by the online data loader.

### Online Augmentation Setup
* **Created Online Loader (`training/train_convnext.py`)**: Modified the PyTorch dataset to:
  1. Load clean 2D digital scans directly from `training/data/` on the fly.
  2. Dynamically apply random perspective warps, rotations, and scale adjustments (using `Albumentations`).
  3. Crop and composite the warped cards onto background textures in memory. If the `training/backgrounds` directory is empty, it uses 10 dynamically generated fallback textures (solid colors/gradients resembling carpets/wood/mats).
  4. Inject environmental effects (glare, shadows, noise, compression artifacts) dynamically per batch.
* **Fixed Data Loader Label Bug**: Patched the dataset `__getitem__` method to return `self.class_to_idx[label]` (integer) rather than the string `label` to prevent the DataLoader from crashing during collation.

### Database Initialization
* **Created Database Tables**: Connected to the PostgreSQL database (`postgresql://pokeprice_user:pokeprice_pass123@localhost:5433/pokeprice_db`) using the backend's local virtual environment and ran metadata initialization to verify and create all tables (`cards`, `prices`, `scan_logs`, `users`, `token_blacklist`).

### Backend Pipeline Alignment
* **Updated `/scan` Endpoint (`backend/routes/scan.py`)**: Adapted the card identity parser to split the class label (e.g., `base1-4_Charizard`) into:
  - `set_name` = `"base1"`
  - `card_number` = `"4"`
  - `name` = `"Charizard"`
* **Enhanced OCR Cross-Referencing (`backend/services/ocr_verifier.py`)**: Updated the matcher to extract set numbers (like `card_number_in_set`) and match them against the set number portion of the predicted class labels to apply a confidence boost (+20%).

### Mobile App Integration
* **API Service (`mobile-app/src/services/apiService.js`)**: Ensured response parsing correctly maps `response.card.name`, `response.card.set_name`, `response.card.card_number`, and `response.price.market_usd` from the backend schema.

## 3. File Audit & Verification (Completed)
- **`train_convnext.py`**: Verified the dynamic class parsing (`setid-cardnumber_cardname`) matches the dataset directory and file structures. Verified the dataloader uses `Albumentations` for on-the-fly transformations and dynamically generates/loads background overlays. No further modifications required.
- **`backend/services/classifier.py`**: Verified the ConvNeXt V2 inference wrapper correctly initializes, loads `model_state_dict` and `classes` from the `.pt` file, and computes top-k confidence scores.
- **`backend/routes/scan.py` & `backend/services/pipeline.py`**: Verified the class label parsing accurately splits labels into `set_name`, `card_number`, and `name`. The `_extract_clean_name` handles `-` and `_` perfectly for downstream `price_service` lookups.
- **`backend/config.py`**: Verified `MODEL_PATH` resolves `model/card_model_final.pt` accurately, expecting the output from the training pipeline.

**Conclusion:** The codebase is fully synchronized. It is 100% ready for online augmentation and training.

---

## 4. Pending Tasks (To Be Executed under User Direction)

### Model Training
* Run `train_convnext.py` to train the model on the RTX 4070 GPU.
  ```powershell
  backend\.venv\Scripts\python.exe training/train_convnext.py
  ```

### Backend Deployment & Integration
* Copy the trained model checkpoint (`card_model_final.pt` generated in `training/checkpoints/`) into `backend/model/`.
* Launch the FastAPI backend server:
  ```powershell
  uvicorn app:app --reload --host 0.0.0.0 --port 8000
  ```
* Verify the endpoints using the mobile app or manual HTTP client.
