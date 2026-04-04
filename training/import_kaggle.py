"""
Import ALL Pokémon TCG card images from Kaggle dataset into the existing data/ structure.

Kaggle naming examples:
  charizard-base-set-4.jpg          -> base-set/
  dark-raichu-base-set-2-83.jpg     -> base-set-2/
  bounce-energy-skyridge-sk-142.jpg -> skyridge/
  pikachu-151-26.jpg                -> 151/
  erika-gym-heroes-16.jpg           -> gym-heroes/

Our folder format: {setSlug}-{number}_{CardName}/official.png

Algorithm:
  - For each set folder, convert set slug to a key (e.g. "gym-heroes" -> "gym-heroes")
  - For each file, strip the set slug + trailing number to get card name and number
  - Create folder: {setSlug}-{number}_{CardName}/official.png
  - Skip if folder already exists with an official image
"""

import os
import re
import shutil
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
import kagglehub

print("Downloading dataset from Kaggle...")
path = kagglehub.dataset_download("ellimaaac/pokemon-tcg-all-image-cards")
KAGGLE_BASE = os.path.join(path, "Pokemon TCG")
DATA_DIR = "data"


def parse_filename(filename: str, set_slug: str):
    """
    Parse a Kaggle image filename to extract (card_name, card_number).

    Strategies tried in order:
    1. Exact slug match: '{card-name}-{set-slug}-{number}.jpg'
    2. Slug with prefix code: '{card-name}-{set-slug}-{code}-{number}.jpg'  (e.g. sk-, dp-, hgss-)
    3. Short-name match: take last token as number, everything else as name (fallback)
    """
    stem = os.path.splitext(filename)[0]  # remove .jpg

    # Escape the set slug for regex (it may contain hyphens)
    escaped_slug = re.escape(set_slug)

    # Strategy 1: {name}-{slug}-{number}  e.g. charizard-base-set-4
    m = re.match(rf'^(.+)-{escaped_slug}-(\w+)$', stem)
    if m:
        return m.group(1), m.group(2)

    # Strategy 2: {name}-{slug}-{code}-{number}  e.g. bounce-energy-skyridge-sk-142
    # (already handled by strategy 1 if slug includes the prefix)

    # Strategy 3: fallback — last token is number, rest is name
    parts = stem.rsplit('-', 1)
    if len(parts) == 2 and parts[1].isdigit():
        return parts[0], parts[1]

    # Can't parse
    return None, None


def clean_card_name(raw: str) -> str:
    """Convert 'dark-raichu' -> 'Dark Raichu'"""
    return raw.replace('-', ' ').title()


def safe_name(name: str) -> str:
    """Remove filesystem-unsafe characters."""
    return "".join(c for c in name if c.isalnum() or c in (' ', '-', '_')).strip()


def import_file(args):
    src, class_dir = args
    if os.path.isdir(class_dir) and any(
        f for f in os.listdir(class_dir) if not f.startswith('aug_')
    ):
        return 'skip'
    try:
        os.makedirs(class_dir, exist_ok=True)
        dst = os.path.join(class_dir, 'official.png')
        img = Image.open(src).convert('RGB')
        img.save(dst, 'PNG')
        return 'import'
    except Exception as e:
        return f'error:{e}'


def import_set(set_slug: str):
    kaggle_dir = os.path.join(KAGGLE_BASE, set_slug)
    files = sorted(f for f in os.listdir(kaggle_dir)
                   if f.lower().endswith(('.jpg', '.jpeg', '.png')))

    tasks = []
    unparsed = []

    for fname in files:
        raw_name, number = parse_filename(fname, set_slug)
        if raw_name is None:
            unparsed.append(fname)
            continue

        card_name = clean_card_name(raw_name)
        folder_name = f"{set_slug}-{number}_{safe_name(card_name)}"
        class_dir = os.path.join(DATA_DIR, folder_name)
        src = os.path.join(kaggle_dir, fname)
        tasks.append((src, class_dir))

    imported = skipped = errors = 0
    with ThreadPoolExecutor(max_workers=6) as ex:
        for result in ex.map(import_file, tasks):
            if result == 'import':
                imported += 1
            elif result == 'skip':
                skipped += 1
            else:
                errors += 1

    return imported, skipped, errors, len(unparsed)


def main():
    os.makedirs(DATA_DIR, exist_ok=True)

    all_sets = sorted(os.listdir(KAGGLE_BASE))
    # Sets already fully handled
    already_done = {
        'neo-destiny', 'skyridge',    # imported individually last session
    }
    # Skip lookup: sets whose data already exists under different naming (our API IDs)
    # We'll still try to import them; the skip logic handles duplicates
    sets_to_process = [s for s in all_sets if os.path.isdir(os.path.join(KAGGLE_BASE, s))]

    print(f"=== Import All Kaggle Sets ===")
    print(f"Processing {len(sets_to_process)} sets...\n")

    total_imported = total_skipped = total_errors = total_unparsed = 0

    for i, set_slug in enumerate(sets_to_process, 1):
        imported, skipped, errors, unparsed = import_set(set_slug)
        total_imported += imported
        total_skipped += skipped
        total_errors += errors
        total_unparsed += unparsed

        status = f"+{imported} new" if imported else "all exist"
        print(f"[{i:3}/{len(sets_to_process)}] {set_slug:<50} {status} | skip={skipped} err={errors} unparsed={unparsed}")

    print(f"\n=== Done ===")
    print(f"Imported:  {total_imported}")
    print(f"Skipped:   {total_skipped} (already exist)")
    print(f"Errors:    {total_errors}")
    print(f"Unparsed:  {total_unparsed} (filename pattern unclear)")

    all_classes = [d for d in os.listdir(DATA_DIR) if os.path.isdir(os.path.join(DATA_DIR, d))]
    print(f"\nTotal classes in data/: {len(all_classes)}")


if __name__ == '__main__':
    main()
