# Training Migration Instructions
This directory contains the scripts needed to train the model on a GPU-enabled machine.

> **Tip**: When copying this folder, you do **not** need the `__pycache__` folder (it contains compiled files that will be regenerated).

## 1. Setup Environment
Ensure Python 3.8+ is installed. Install the required libraries:

```bash
pip install torch torchvision requests pillow
```

## 2. Get the Data
If you did not copy the `data/` folder (it's large), you can re-download the clean official images:

```bash
python download_data.py
```

*Note: This script downloads about ~300 images. For better training, run augmentation:*

```bash
python augment_data.py
```

## 3. Train the Model
Run the training script. It will use the GPU automatically if CUDA is detected.

```bash
python train.py
```

## 4. Retrieve the Model
The script saves the model to `../backend/model/card_model.pt`.
- If you copied only the `training` folder, verify where the model is saved.
- You might need to check if the script successfully created the `../backend/model` directory.
- Copy the resulting `card_model.pt` back to your main laptop/project.
