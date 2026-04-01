"""
Parallel augmentation script — generates 9 synthetic variations per card class.
Uses multiprocessing to dramatically speed up augmentation of large datasets.
"""

import os
import random
import multiprocessing
from PIL import Image, ImageEnhance, ImageFilter

DATA_DIR = 'data'
AUGMENTATIONS_PER_IMAGE = 9


def augment_class(cls):
    class_dir = os.path.join(DATA_DIR, cls)
    images = [f for f in os.listdir(class_dir)
              if f.lower().endswith('.png') and 'aug' not in f]
    if not images:
        return f'SKIP (no source): {cls}'

    existing_aug = [f for f in os.listdir(class_dir) if 'aug_' in f]
    if len(existing_aug) >= AUGMENTATIONS_PER_IMAGE:
        return f'SKIP (done): {cls}'

    # Clean old partial augmentations
    for f in os.listdir(class_dir):
        if 'aug_' in f:
            os.remove(os.path.join(class_dir, f))

    source_image = os.path.join(class_dir, images[0])
    try:
        original = Image.open(source_image).convert('RGB')
        for i in range(AUGMENTATIONS_PER_IMAGE):
            aug_img = original.copy()
            angle = random.uniform(-15, 15)
            aug_img = aug_img.rotate(angle, resample=Image.BICUBIC, expand=False, fillcolor=(0, 0, 0))
            aug_img = ImageEnhance.Brightness(aug_img).enhance(random.uniform(0.7, 1.3))
            aug_img = ImageEnhance.Contrast(aug_img).enhance(random.uniform(0.7, 1.3))
            if random.random() < 0.3:
                aug_img = aug_img.filter(ImageFilter.GaussianBlur(radius=random.uniform(0.5, 1.5)))
            save_path = os.path.join(class_dir, f'aug_{i}_{images[0]}')
            aug_img.save(save_path)
        return f'OK: {cls}'
    except Exception as e:
        return f'ERROR: {cls}: {e}'


def main():
    classes = [d for d in os.listdir(DATA_DIR)
               if os.path.isdir(os.path.join(DATA_DIR, d))]

    print(f"Starting Parallel Augmentation on {len(classes)} classes...")
    workers = max(1, multiprocessing.cpu_count() - 1)
    print(f"Using {workers} worker processes.\n")

    done = skipped = errors = 0
    with multiprocessing.Pool(workers) as pool:
        for i, result in enumerate(pool.imap_unordered(augment_class, classes), 1):
            if result.startswith('OK'):
                done += 1
            elif result.startswith('SKIP'):
                skipped += 1
            else:
                errors += 1
                print(result)

            if i % 500 == 0 or i == len(classes):
                print(f"  [{i}/{len(classes)}] augmented={done} skipped={skipped} errors={errors}")

    print(f"\n=== Augmentation Complete ===")
    print(f"Augmented: {done} | Skipped: {skipped} | Errors: {errors}")


if __name__ == '__main__':
    main()
