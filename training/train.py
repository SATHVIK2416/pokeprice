import torch
import torch.nn as nn
import torch.optim as optim
from torchvision import transforms, models
from torchvision.transforms import v2
from torch.utils.data import DataLoader, random_split
from dataset import PokemonCardDataset
import os

def train_model():
    # Configuration
    DATA_DIR = 'data' # Assumes 'data/class_name/image.jpg' structure
    BATCH_SIZE = 32
    # Because we removed the 10x offline generation, the dataset size is naturally smaller.
    # We increase the number of epochs to give the model the exact same total amount of dynamic training!
    NUM_EPOCHS = 100 
    LEARNING_RATE = 0.0001
    MODEL_PATH = '../backend/model/card_model.pt'

    # Check if data directory exists
    if not os.path.exists(DATA_DIR):
        print(f"Error: Data directory '{DATA_DIR}' not found. Please create it and add images.")
        return

    # Base transforms just mathematically prepare the image tensor for memory. Runs natively on CPU loaders.
    base_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor()
    ])
    
    # Dataset & Dataloaders. Notice we just use one split now since GPU handles the unique transforms dynamically!
    full_dataset = PokemonCardDataset(DATA_DIR, transform=base_transform)
    
    num_classes = len(full_dataset.classes)
    print(f"Found {num_classes} classes: {full_dataset.classes}")

    # Because there is only 1 'official.png' image per card folder right now, 
    # we CANNOT do an 80/20 random split! If we split it, 20% of the Pokemon cards
    # are completely hidden from the model during training, making them impossible to guess.
    # Instead, we will train on 100% of the cards using heavy GPU augmentations,
    # and validate on 100% of the cards using clean, unaugmented scans.
    
    train_dataset = full_dataset
    val_dataset = full_dataset # Same source, but handled differently by GPU transforms below

    # Added pin_memory=True and num_workers=2 to explicitly accelerate PyTorch disk-to-GPU bandwidth 
    train_loader = DataLoader(train_dataset, batch_size=BATCH_SIZE, shuffle=True, pin_memory=True, num_workers=2)
    val_loader = DataLoader(val_dataset, batch_size=BATCH_SIZE, shuffle=False, pin_memory=True, num_workers=2)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Training on {device}")

    # 🔥 The true GPU Augmentation Engine! These modifiers execute strictly on the GPU VRAM natively.
    gpu_train_transforms = v2.Compose([
        v2.RandomRotation(15),
        v2.ColorJitter(brightness=0.3, contrast=0.3),
        v2.RandomApply([v2.GaussianBlur(kernel_size=3)], p=0.3),
        v2.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    ])

    gpu_val_transforms = v2.Compose([
        v2.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    ])

    # Model Setup (Transfer Learning with Heavyweight EfficientNet_V2_S)
    model = models.efficientnet_v2_s(weights=models.EfficientNet_V2_S_Weights.DEFAULT)
    
    # EfficientNet uses a standard 'classifier' block containing a Dropout and a Linear layer
    num_ftrs = model.classifier[1].in_features
    model.classifier[1] = nn.Linear(num_ftrs, num_classes)
    model = model.to(device)

    criterion = nn.CrossEntropyLoss()
    optimizer = optim.Adam(model.parameters(), lr=LEARNING_RATE)
    
    # Scheduler: Drop learning rate by 10x every 30 epochs (since Epochs is now 100)
    scheduler = optim.lr_scheduler.StepLR(optimizer, step_size=30, gamma=0.1)

    best_val_acc = 0.0

    # Training Loop
    for epoch in range(NUM_EPOCHS):
        model.train()
        running_loss = 0.0
        
        for i, (inputs, labels) in enumerate(train_loader):
            # Load clean memory to GPU
            inputs, labels = inputs.to(device), labels.to(device)
            
            # Intercept: Augment live inside the GPU VRAM extremely fast
            inputs = gpu_train_transforms(inputs)

            optimizer.zero_grad()
            outputs = model(inputs)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()

            running_loss += loss.item() * inputs.size(0)
            
            if (i + 1) % 10 == 0:
                print(f' Epoch {epoch+1} Batch {i+1}/{len(train_loader)} Loss: {loss.item():.4f}')

        epoch_loss = running_loss / len(train_dataset)
        print(f'Epoch {epoch+1}/{NUM_EPOCHS} Loss: {epoch_loss:.4f}')

        # Validation
        model.eval()
        correct = 0
        total = 0
        with torch.no_grad():
            for inputs, labels in val_loader:
                inputs, labels = inputs.to(device), labels.to(device)
                
                # Apply standardization live on GPU
                inputs = gpu_val_transforms(inputs)
                
                outputs = model(inputs)
                _, predicted = torch.max(outputs.data, 1)
                total += labels.size(0)
                correct += (predicted == labels).sum().item()

        val_acc = 100 * correct / total
        
        current_lr = scheduler.get_last_lr()[0]
        scheduler.step()
        
        print(f'Validation Accuracy: {val_acc:.2f}% | Next LR: {scheduler.get_last_lr()[0]:.6f}')

        # Save Model Checkpoint if improved
        if val_acc >= best_val_acc:
            print(f"🌟 Accuracy improved from {best_val_acc:.2f}% to {val_acc:.2f}%. Saving new best model...")
            best_val_acc = val_acc
            
            os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
            torch.save({
                'model_state_dict': model.state_dict(),
                'classes': full_dataset.classes,
                'val_acc': best_val_acc
            }, MODEL_PATH)

    print(f"\nTraining Complete! Best Validation Accuracy: {best_val_acc:.2f}%")
    print(f"Best model remains saved at: {MODEL_PATH}")

if __name__ == '__main__':
    train_model()
