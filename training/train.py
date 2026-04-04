import torch
import torch.nn as nn
import torch.optim as optim
from torchvision import transforms, models
from torch.utils.data import DataLoader, random_split
from dataset import PokemonCardDataset
import os
import copy

def train_model():
    # Configuration
    DATA_DIR = 'data' # Assumes 'data/class_name/image.jpg' structure
    BATCH_SIZE = 32
    NUM_EPOCHS = 10
    LEARNING_RATE = 0.0001
    MODEL_PATH = '../backend/model/card_model.pt'

    # Check if data directory exists
    if not os.path.exists(DATA_DIR):
        print(f"Error: Data directory '{DATA_DIR}' not found. Please create it and add images.")
        return

    # Transforms
    train_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.RandomRotation(10),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    ])
    
    val_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    ])

    # Dataset & Dataloaders
    # Workaround: Create two complete dataset objects so we don't overwrite the transforms.
    full_dataset_train = PokemonCardDataset(DATA_DIR, transform=train_transform)
    full_dataset_val = PokemonCardDataset(DATA_DIR, transform=val_transform)
    
    num_classes = len(full_dataset_train.classes)
    print(f"Found {num_classes} classes: {full_dataset_train.classes}")

    train_size = int(0.8 * len(full_dataset_train))
    val_size = len(full_dataset_train) - train_size
    
    # Use generator for deterministic splits
    generator = torch.Generator().manual_seed(42)
    train_dataset, val_dataset = random_split(full_dataset_train, [train_size, val_size], generator=generator)
    
    # PyTorch's Subset just remembers indices. We can swap the dataset reference safely!
    val_dataset.dataset = full_dataset_val

    train_loader = DataLoader(train_dataset, batch_size=BATCH_SIZE, shuffle=True)
    val_loader = DataLoader(val_dataset, batch_size=BATCH_SIZE, shuffle=False)

    # Model Setup (Transfer Learning with ResNet18)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Training on {device}")

    # Use weights parameter for modern torchvision
    model = models.resnet18(weights=models.ResNet18_Weights.DEFAULT)
    num_ftrs = model.fc.in_features
    model.fc = nn.Linear(num_ftrs, num_classes)
    model = model.to(device)

    criterion = nn.CrossEntropyLoss()
    optimizer = optim.Adam(model.parameters(), lr=LEARNING_RATE)
    
    # Scheduler: Drop learning rate by 10x every 3 epochs
    scheduler = optim.lr_scheduler.StepLR(optimizer, step_size=3, gamma=0.1)

    best_val_acc = 0.0

    # Training Loop
    for epoch in range(NUM_EPOCHS):
        model.train()
        running_loss = 0.0
        
        for i, (inputs, labels) in enumerate(train_loader):
            inputs, labels = inputs.to(device), labels.to(device)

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
                outputs = model(inputs)
                _, predicted = torch.max(outputs.data, 1)
                total += labels.size(0)
                correct += (predicted == labels).sum().item()

        val_acc = 100 * correct / total
        
        # Step the scheduler at the end of epoch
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
                'classes': full_dataset_train.classes,
                'val_acc': best_val_acc
            }, MODEL_PATH)

    print(f"\nTraining Complete! Best Validation Accuracy: {best_val_acc:.2f}%")
    print(f"Best model remains saved at: {MODEL_PATH}")

if __name__ == '__main__':
    train_model()
