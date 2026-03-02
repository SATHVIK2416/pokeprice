"""
Import Kaggle Pokémon TCG dataset images into the existing data/ directory structure.

Kaggle naming:  {card-name}-{set-slug}-{number}.jpg
Our naming:     {setId}-{number}_{CardName}/official.png

This script maps Kaggle files to the correct set IDs and creates class folders
matching the existing convention. It skips cards whose folders already exist.
"""

import os
import re
import shutil
from PIL import Image

# --- Configuration ---
KAGGLE_BASE = os.path.join(
    os.path.expanduser("~"),
    ".cache", "kagglehub", "datasets", "ellimaaac",
    "pokemon-tcg-all-image-cards", "versions", "2", "Pokemon TCG"
)
DATA_DIR = "data"

# Mapping from Kaggle folder names to our set ID prefixes and slug patterns
# slug_pattern: regex to extract (card_name, number) from the Kaggle filename
SETS_TO_IMPORT = [
    {
        "kaggle_folder": "neo-destiny",
        "set_id": "neo4",
        "slug_pattern": r"^(.+)-neo-destiny-(\d+)\.jpg$",
    },
    {
        "kaggle_folder": "skyridge",
        "set_id": "ecard3",
        "slug_pattern": r"^(.+)-skyridge-sk-(\d+)\.jpg$",
    },
]

def clean_card_name(raw_name: str) -> str:
    """Convert slug like 'dark-ampharos' to 'Dark Ampharos'."""
    return raw_name.replace("-", " ").title()

def safe_folder_name(name: str) -> str:
    """Remove characters that cause filesystem issues."""
    return "".join(c for c in name if c.isalnum() or c in (' ', '-', '_')).strip()

def import_set(config: dict) -> int:
    kaggle_dir = os.path.join(KAGGLE_BASE, config["kaggle_folder"])
    set_id = config["set_id"]
    pattern = re.compile(config["slug_pattern"])

    if not os.path.isdir(kaggle_dir):
        print(f"WARNING: Kaggle folder not found: {kaggle_dir}")
        return 0

    files = sorted(os.listdir(kaggle_dir))
    imported = 0
    skipped = 0

    for fname in files:
        match = pattern.match(fname)
        if not match:
            print(f"  SKIP (no match): {fname}")
            continue

        raw_name, number = match.groups()
        card_name = clean_card_name(raw_name)
        safe_name = safe_folder_name(card_name)
        folder_name = f"{set_id}-{number}_{safe_name}"
        class_dir = os.path.join(DATA_DIR, folder_name)

        # Check if we already have this card
        if os.path.isdir(class_dir) and any(
            f for f in os.listdir(class_dir) if not f.startswith("aug_")
        ):
            skipped += 1
            continue

        # Create folder and copy image as official.png
        os.makedirs(class_dir, exist_ok=True)
        src = os.path.join(kaggle_dir, fname)
        dst = os.path.join(class_dir, "official.png")

        try:
            # Convert JPEG to PNG to match existing convention
            img = Image.open(src).convert("RGB")
            img.save(dst, "PNG")
            imported += 1
            print(f"  Imported: {folder_name}")
        except Exception as e:
            print(f"  ERROR importing {fname}: {e}")

    return imported, skipped

def main():
    print("=== Kaggle Dataset Import ===\n")
    os.makedirs(DATA_DIR, exist_ok=True)

    total_imported = 0
    total_skipped = 0

    for config in SETS_TO_IMPORT:
        set_name = config["kaggle_folder"]
        set_id = config["set_id"]
        print(f"\n--- {set_name} (→ {set_id}) ---")
        imported, skipped = import_set(config)
        total_imported += imported
        total_skipped += skipped
        print(f"  Result: {imported} imported, {skipped} skipped (already exist)")

    print(f"\n=== Done! Total: {total_imported} imported, {total_skipped} skipped ===")

    # Verification: count total classes
    all_classes = [d for d in os.listdir(DATA_DIR) if os.path.isdir(os.path.join(DATA_DIR, d))]
    print(f"Total classes in data/: {len(all_classes)}")

if __name__ == "__main__":
    main()
