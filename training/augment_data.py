import os
import random
from PIL import Image, ImageEnhance,  ImageFilter
import torchvision.transforms as transforms
import shutil

# Configuration
DATA_DIR = 'data'
AUGMENTATIONS_PER_IMAGE = 9 # Resulting in 1 + 9 = 10 images per class

def apply_augmentations(image_path, output_dir, count):
    try:
        original = Image.open(image_path).convert('RGB')
        
        # Define a set of random transforms
        # We want robust transforms: Rotation, Brightness, Contrast, Blur, Perspective
        
        for i in range(count):
            aug_img = original.copy()
            
            # 1. Random Rotation (-15 to 15 degrees)
            angle = random.uniform(-15, 15)
            aug_img = aug_img.rotate(angle, resample=Image.BICUBIC, expand=False, fillcolor=(0,0,0))
            
            # 2. Random Brightness (0.8 to 1.2)
            enhancer = ImageEnhance.Brightness(aug_img)
            aug_img = enhancer.enhance(random.uniform(0.7, 1.3))
            
            # 3. Random Contrast (0.8 to 1.2)
            enhancer = ImageEnhance.Contrast(aug_img)
            aug_img = enhancer.enhance(random.uniform(0.7, 1.3))
            
            # 4. Optional Blur (simulating bad focus)
            if random.random() < 0.3:
                aug_img = aug_img.filter(ImageFilter.GaussianBlur(radius=random.uniform(0.5, 1.5)))

            # Save
            save_path = os.path.join(output_dir, f"aug_{i}_{os.path.basename(image_path)}")
            aug_img.save(save_path)
            
        print(f"Generated {count} variations for {os.path.basename(os.path.dirname(image_path))}")

    except Exception as e:
        print(f"Error augmenting {image_path}: {e}")

def main():
    print("Starting Offline Augmentation...")
    
    if not os.path.exists(DATA_DIR):
        print(f"Directory {DATA_DIR} not found.")
        return

    classes = [d for d in os.listdir(DATA_DIR) if os.path.isdir(os.path.join(DATA_DIR, d))]
    
    for cls in classes:
        class_dir = os.path.join(DATA_DIR, cls)
        
        # Find the official image
        # We assume it's named 'official.png' or just look for the first png
        images = [f for f in os.listdir(class_dir) if f.lower().endswith('.png') and 'aug' not in f]
        
        if not images:
            print(f"No source image found in {cls}")
            continue

        # Check if already augmented
        existing_aug = [f for f in os.listdir(class_dir) if 'aug_' in f]
        if len(existing_aug) >= AUGMENTATIONS_PER_IMAGE:
            # print(f"Skipping {cls}: Already augmented.")
            continue
            
        # Clean up previous augmentations to avoid duplicates if run multiple times
        for f in os.listdir(class_dir):
            if 'aug_' in f:
                os.remove(os.path.join(class_dir, f))
        
        # Generate new ones
        source_image = os.path.join(class_dir, images[0]) # Use the first one found
        apply_augmentations(source_image, class_dir, AUGMENTATIONS_PER_IMAGE)

    print("Augmentation Complete.")

if __name__ == "__main__":
    main()
