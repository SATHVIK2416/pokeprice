# Training Guide — Follow-Up Card Classification Model

Step-by-step runbook for training the follow-up ConvNeXt V2 **Atto** classifier,
exporting `card_model_final.pt`, and deploying it to the backend **without hiccups**.

> Scope note: only the **classifier** is trained here. The card localizer is pure
> OpenCV heuristics (`backend/services/card_localizer.py`) and the OCR step is
> pretrained EasyOCR (`backend/services/ocr_verifier.py`) — there is nothing to
> train for either.

---

## 1. TL;DR Quickstart

```bash
# 0) One-time: apply the three mandatory patches in §5 BEFORE training.

# 1) Environment
cd backend && pip install -r requirements.txt && pip install tqdm tensorboard

# 2) Data (skip if training/data already populated — ~22k images on disk)
cd ../training
python fetch_digital_scans.py                # all sets
#   python fetch_digital_scans.py --sets base1,swsh1   # specific sets only

# 3) Smoke test (2–3 min) — must pass before the real run
python train_convnext.py --limit-classes 50 --epochs 2

# 4) Full run
python train_convnext.py                     # defaults: batch 32, 40 epochs

# 5) Watch it
tensorboard --logdir runs

# 6) Deploy (§8)
copy checkpoints\card_model_final.pt ..\backend\model\card_model_final.pt
```

---

## 2. Background & Rationale

- The baseline plan used ConvNeXt V2 **Tiny** (28.6M params, >100 MB checkpoint,
  sluggish CPU inference). Per `opti.md`, the follow-up model scales down to
  **ConvNeXt V2 Atto** (~3.7M params) — near-identical accuracy on a constrained
  dataset like trading cards, but a fraction of the inference latency.
- The trainer is `training/train_convnext.py`: timm `convnextv2_atto`,
  ImageNet-1K pretrained, 224×224 input, CE loss with label smoothing 0.1,
  AdamW (lr 3e-4, wd 0.05), AMP mixed precision, online albumentations
  augmentation with background compositing.
- Ignore stale doc rot: the argparse help says "Tiny" and old docs mention
  EfficientNet — the actual model built is `convnextv2_atto`
  (`train_convnext.py:60`, `MODEL_NAME = "convnextv2_atto"`).

---

## 3. Environment Setup

| Requirement | Notes |
|---|---|
| Python 3.10–3.13 | Repo currently runs 3.13 |
| CUDA GPU (any, ≥6 GB VRAM) | Optional — trainer auto-falls back to CPU (`torch.cuda.is_available()`), but full runs are impractically slow on CPU. Original runs targeted a 12 GB RTX 4070. |
| Deps | `backend/requirements.txt` covers everything (torch, timm, albumentations, opencv, aiohttp/aiofiles for the fetcher). Add `tqdm` + `tensorboard` (commented out in that file). |

```bash
cd "C:\SRM codes\pokeprice\backend"
python -m venv .venv
.venv\Scripts\activate            # Windows
pip install -r requirements.txt tqdm tensorboard
python -c "import torch; print(torch.__version__, torch.cuda.is_available())"
```

If `cuda.is_available()` is `False` on a machine that has a GPU, install a
CUDA-enabled torch wheel (e.g. `pip install torch --index-url https://download.pytorch.org/whl/cu121`).

---

## 4. Dataset

### 4.1 Fetching

`training/fetch_digital_scans.py` downloads clean card scans from TCGdex
(`https://api.tcgdex.net/v2/en`), 8 concurrent downloads, 3 retries each:

```bash
python fetch_digital_scans.py                          # everything (~210 sets)
python fetch_digital_scans.py --sets base1 base2 swsh1 # specific sets (space-separated)
python fetch_digital_scans.py --limit-sets 5           # first 5 sets only
python fetch_digital_scans.py --limit-cards-per-set 10 # sample mode
```

> `--sets` is `nargs="*"` — pass IDs space-separated (`--sets base1 swsh1`),
> **not** comma-separated; the script's own docstring example showing
> `--sets base1,base2` is wrong and would match zero sets.

Writes `training/data/manifest.json` (source, timestamp, per-set counts) —
download metadata only, **not** a label map.

### 4.2 Required structure

```
training/data/
  {set_id}_{Set Name}/
    {card_number}_{Card Name}.png
```

Examples on disk:

```
training/data/base1_Base Set/4_Charizard.png
training/data/xy2_Flashfire/...
```

Accepted extensions: `.png .jpg .jpeg .webp`. Set dirs starting with `.` are
ignored. Unicode-safe loading (`cv2.imdecode(np.fromfile(...))`) handles set
names with apostrophes/spaces (e.g. `2011bw_McDonald's Collection 2011`) —
do not "simplify" those filenames.

### 4.3 Critical dataset characteristic

**~22,020 images → ~22,020 classes, one image per class.** The split
(`train_convnext.py:657-662`) is a random *image-level* 90/10 split, so ~2,200
classes exist **only in validation**. Consequences:

- Validation accuracy measures generalization to *never-seen card classes* —
  expect it to be structurally low. **This is not a bug in your run.**
- A history of exactly this confusion exists: commit `e802566` fixed a
  split issue that produced "zero validation accuracy."
- Judge training health by: loss decreasing on both splits, `train/loss_epoch`
  trending down, and val accuracy being **non-zero and climbing** after warmup.

---

## 5. MANDATORY pre-training fixes (do these first)

These are real defects in `train_convnext.py` today. Training *will run*
without fixing them, but the model *will be worse* and one patch silently
breaks train/inference consistency. Apply all three before the follow-up run.

### Fix A — LR scheduler is never stepped (warmup + cosine are dead code)

The warmup→cosine schedule is constructed at `train_convnext.py:717-728` but
`scheduler.step()` is never called, so LR stays flat at `--lr` forever.

**In the training loop** (the batch loop, right after `scaler.update()` near
line 430 and in the comment block "Step LR" at ~line 764):

```python
# BEFORE (missing entirely)
scaler.step(optimizer)
scaler.update()

# AFTER
scaler.step(optimizer)
scaler.update()
scheduler.step()        # per-batch schedule (SequentialLR is stepped per batch)
```

### Fix B — Train/eval image-size mismatch (384 vs 224)

The photometric transform ends with `A.Resize(384, 384, p=1.0)`
(`train_convnext.py:218`), but `IMAGE_SIZE` / val pipeline / checkpoint /
backend all use **224**. The model trains on 384² tensors and is then inferred
at 224² — a silent accuracy tax.

```python
# BEFORE (line 218, inside build_photometric_transform)
A.Resize(384, 384, p=1.0),

# AFTER — keep every sample at the model's native size
A.Resize(IMAGE_SIZE, IMAGE_SIZE, p=1.0),
```

(If you deliberately want 384² training, you must change `IMAGE_SIZE = 384`
and the checkpoint's `image_size` follows automatically — backend reads
`image_size` from the checkpoint, so either is deployable. Just be consistent.)

### Fix C — `torch.load` on resume breaks on PyTorch ≥ 2.6

`train_convnext.py:737` loads the resume checkpoint without
`weights_only=False`; on torch ≥ 2.6 the new default rejects pickled dicts
(optimizer/scaler state) and resume crashes:

```python
# BEFORE
checkpoint = torch.load(args.resume, map_location=device)

# AFTER
checkpoint = torch.load(args.resume, map_location=device, weights_only=False)
```

(The backend already does this correctly in `classifier.py`.)

### Optional cleanup (non-blocking)

- `from torch.cuda.amp import ...` (line 42) is deprecated on torch ≥ 2.4 —
  it prints a `FutureWarning` but works. Migrate to `torch.amp.autocast("cuda", ...)`
  / `torch.amp.GradScaler("cuda")` whenever convenient.
- Populate `training/backgrounds/` with ~20–50 real photos (playmats, tables,
  shelves) — `.jpg/.png/.webp`. With no folder present the trainer generates 10
  flat solid-color backgrounds, which are a weak proxy for real captures.
- Drop `training/__pycache__/` (contains stale bytecode from deleted scripts).

---

## 6. Training procedure

### 6.1 Smoke test first (always)

```bash
python train_convnext.py --limit-classes 50 --epochs 2 --workers 2
```

Verifies end-to-end in minutes: dataset discovery, transforms, AMP, checkpoint
saving, TensorBoard logging. Expect val accuracy > 0 even here (the head is
random, but with Fix A applied warmup + pretrained features usually get a few
hits). If it crashes, fix before continuing — see §10.

### 6.2 Full run

```bash
python train_convnext.py
```

Defaults (`train_convnext.py:55-70` and argparse): batch 32, epochs 40,
lr 3e-4, weight decay 0.05, label smoothing 0.1, 3 warmup epochs, 4 workers,
val split 0.1, seed 42.

Useful variations:

```bash
# More headroom on a 12 GB GPU
python train_convnext.py --batch-size 64 --epochs 50

# CPU-only emergency run (slow — hours/epoch at full dataset)
python train_convnext.py --batch-size 16 --workers 0

# Rough runtime sanity: ~22k images / batch 32 ≈ 620 steps/epoch;
# Atto @ 224² on an RTX 4070 ≈ 1–2 min/epoch with augmentation.
```

### 6.3 Monitoring

```bash
tensorboard --logdir runs
```

Tags written: `train/loss_step`, `train/loss_epoch`, `val/loss`,
`val/accuracy`, final `val/top1_accuracy` / `val/top5_accuracy`.

Healthy signs: train loss falling steadily; val loss falling or flat; val
accuracy non-zero and rising through the cosine decay. Red flags: val loss
rising while train loss falls (overfitting — expected late-run with 1
image/class; the run is fixed-length, no early stopping exists), NaN loss
(reduce `--lr`, check GPU memory), steps/epoch far below expectations
(dataloader bottleneck — raise `--workers`).

### 6.4 Resuming after an interruption

```bash
python train_convnext.py --resume checkpoints/checkpoint_latest.pt
```

Restores model + optimizer + GradScaler state and continues at
`epoch + 1`. Requires Fix C on torch ≥ 2.6. `checkpoint_latest.pt` is
rewritten every epoch, so at most one epoch of progress is lost.

### 6.5 Artifacts produced

| File | Contents | Notes |
|---|---|---|
| `checkpoints/checkpoint_latest.pt` | `epoch, model_state_dict, optimizer_state_dict, scaler_state_dict, classes, model_name, image_size` | every epoch |
| `checkpoints/checkpoint_best.pt` | same | on val-accuracy improvement |
| `checkpoints/card_model_final.pt` | `model_state_dict, classes, model_name, image_size` | written after the **final** epoch — see caveat below |

**Caveat:** the final model is saved from the *last* epoch's weights, not the
best epoch's. If `checkpoint_best.pt` != last epoch (compare logged val
accuracy), export from best instead:

```python
import torch
best = torch.load("checkpoints/checkpoint_best.pt", map_location="cpu", weights_only=False)
final = {
    "model_state_dict": best["model_state_dict"],
    "classes": best["classes"],
    "model_name": best["model_name"],
    "image_size": best["image_size"],
}
torch.save(final, "checkpoints/card_model_final.pt")
```

---

## 7. Backend compatibility contract (do not break these)

The backend (`backend/services/classifier.py:98-149`) rebuilds the model from
the checkpoint. The contract:

| Key | Required | Backend fallback if missing | Danger |
|---|---|---|---|
| `model_state_dict` | yes | — | crash |
| `classes` | yes, non-empty | — | hard `ValueError` |
| `model_name` | yes | `"convnextv2_tiny"` | fallback builds the WRONG architecture → `load_state_dict` crash |
| `image_size` | yes | `384` | mismatch with training → silent accuracy loss |

`save_final_model` already writes all four correctly — just never hand-edit
or strip the dict.

**The class-label format is load-bearing beyond classification.** Labels must
stay `{set_id}-{card_number}_{Card Name}` (e.g. `base1-4_Charizard`):

- `backend/services/pipeline.py` (`_extract_clean_name`) splits on `_`/`-` to
  get the human name and set/number for the price lookup.
- `backend/services/ocr_verifier.py` (`cross_reference`) boosts confidence
  +0.15 on OCR name match and +0.20 on card-number match against that label
  format.
- Renaming or re-formatting class labels silently breaks pricing and OCR boost.

Other invariants: ImageNet normalization
(`mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]`) on both sides; the
localizer feeds the classifier a 500×700 RGB array which the backend
square-resizes to `image_size` — training's 5:7 aspect crop/`CARD_ASPECT_RATIO`
augmentation matches this, keep it.

---

## 8. Deploying the new model

```bash
# Backend loads model/card_model_final.pt relative to backend/ (config.py:18)
copy "training\checkpoints\card_model_final.pt" "backend\model\card_model_final.pt"
```

The pipeline is a lazy singleton — **restart the backend** to pick up the new
file. Then verify:

```bash
cd backend && uvicorn app:app --port 8000

# Health (public) — confirms the model loaded
curl http://localhost:8000/scan/health
# → {"status":"ok","model_loaded":true,"model_classes":22020,...}

# Model info (requires auth since the security hardening)
curl -H "Authorization: Bearer <clerk-token>" http://localhost:8000/scan/model-info
# → confirms model_name=convnextv2_atto, image_size=224, num_classes

# End-to-end: POST a real card photo through /scan and check
# card.name / predictions / price all resolve.
```

Rollback = copy the previous `card_model_final.pt` back and restart. Keep the
old file — e.g. `backend/model/card_model_<date>.pt.bak` — before overwriting.

---

## 9. Suggested hyperparameters (follow-up run)

| Knob | Value | Why |
|---|---|---|
| model | `convnextv2_atto` (default) | per `opti.md` — Tiny's 28.6M params unnecessary |
| image size | 224 everywhere (after Fix B) | Atto native; matches backend |
| batch size | 32 (64 if ≥12 GB VRAM) | |
| epochs | 40 | cosine decays to ~0 by the end (with Fix A active) |
| lr | 3e-4 | ConvNeXt fine-tune default |
| weight decay | 0.05 | ConvNeXt paper default |
| label smoothing | 0.1 | |
| workers | 4 (Windows: keep ≥0; spawn-safe, `__main__` guard present) | |
| seed | 42 | note `cudnn.benchmark=True` makes runs non-bit-reproducible |

Future architectural hardening (not for this run): stratified/class-aware
split so every class appears in train (e.g. duplicate-with-augmentation or a
set-level holdout), a proper test script with confusion-matrix output, and
real background photos in `training/backgrounds/`.

---

## 10. Troubleshooting

| Symptom | Cause / Fix |
|---|---|
| `FileNotFoundError` on data dir | Run from `training/`, or pass `--data-dir` explicitly. |
| Some set folders skipped | Dirs starting with `.` or files not in `{png,jpg,jpeg,webp}` are ignored by design. |
| UnicodeDecodeError / imread failures on `McDonald's` folders | Don't replace the `cv2.imdecode(np.fromfile(...))` loading — it exists for Unicode Windows paths. |
| DataLoader workers hang/crash on Windows | Keep the `if __name__ == "__main__":` guard; try `--workers 0` to isolate, then raise. |
| CUDA out of memory | Lower `--batch-size` (16 → 8); close other GPU apps; 224² Atto fits in <4 GB at batch 32. |
| NaN loss | LR too high for the batch size (esp. with AMP); halve `--lr`; verify Fix A didn't double-step the scheduler. |
| Val accuracy near zero after several epochs | Expected to be *low* (unseen-class split, §4.3) but not zero — if exactly 0, check Fix B and that `classes` count > 0 in logs. |
| Resume crashes with pickle/weights_only error | Fix C (§5). |
| Backend `ValueError: Checkpoint does not contain 'classes'` | You exported a bare state_dict; re-export with all four keys (§7). |
| Backend builds `convnextv2_tiny` and crashes in `load_state_dict` | `model_name` key missing from checkpoint — re-export properly. |
| EasyOCR tries to init CUDA on a CPU host | Set `OCR_GPU=False` / `USE_GPU=False` in `backend/.env` (per `opti.md`, explicitly disable GPU for OCR on free-tier CPU hosting). |
| Slow inference in demos | Confirm fp16 is active (`/scan/model-info` → `fp16_enabled: true` on CUDA); keep Atto; mobile side caps uploads at 1024×1024 (see `IMAGE_CONFIG` in the app). |
