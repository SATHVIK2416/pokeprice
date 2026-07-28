<div align="center">
  <img src="https://upload.wikimedia.org/wikipedia/commons/9/98/International_Pok%C3%A9mon_logo.svg" alt="PokePrice Logo" width="300" />
  <h1>PokePrice</h1>
  <p><strong>The Ultimate Pokémon TCG Scanning & Valuation Engine</strong></p>
  
  <p>
    <img src="https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React Native" />
    <img src="https://img.shields.io/badge/Expo-1B1F23?style=for-the-badge&logo=expo&logoColor=white" alt="Expo" />
    <img src="https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi" alt="FastAPI" />
    <img src="https://img.shields.io/badge/PyTorch-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white" alt="PyTorch" />
    <img src="https://img.shields.io/badge/OpenCV-5C3EE8?style=for-the-badge&logo=opencv&logoColor=white" alt="OpenCV" />
    <img src="https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  </p>
</div>

<br />

## Overview

**PokePrice** is an end-to-end, full-stack application designed to seamlessly identify, authenticate, and value Pokémon Trading Card Game (TCG) cards in real-time. By leveraging state-of-the-art computer vision (CV) and custom-trained machine learning (ML) models, PokePrice empowers collectors to instantly digitize and appraise their collections using nothing but a smartphone camera.

The system is composed of an intuitive **React Native mobile app** and a powerful **FastAPI Python backend** that handles complex image inference, Optical Character Recognition (OCR), and real-time market data aggregation.

---

## Key Features

- **Real-Time Card Scanning**: Instantaneous capture and localization using OpenCV to extract cards from any background.
- **Advanced ML Classification**: Custom-trained PyTorch ConvNeXt V2 Tiny model for highly accurate, lightning-fast card identification.
- **OCR Verification**: Secondary validation via EasyOCR to confirm card set numbers and names, drastically reducing false positives.
- **Live Market Valuations**: Integrates with the Pokémon TCG API and TCGdex to pull up-to-the-minute market pricing data.
- **Secure Authentication**: Robust user authentication and session management powered by Clerk.
- **Cross-Platform Mobile**: Beautiful, responsive, and native-feeling mobile experience built with Expo and React Native.

---

## Architecture & Tech Stack

PokePrice utilizes a modern, decoupled architecture:

<div align="center">
  <img src="./architecture.png" alt="PokePrice Architecture Diagram" width="800" />
</div>

### Mobile Application (`/mobile-app`)
* **Framework**: React Native & Expo (SDK 52)
* **State & Navigation**: Redux Toolkit & React Navigation
* **Auth & Security**: `@clerk/clerk-expo`, Secure Store
* **Media**: Expo Camera & Image Manipulator

### Backend Service (`/backend`)
* **API Framework**: FastAPI & Uvicorn
* **Database**: PostgreSQL with SQLAlchemy ORM
* **Computer Vision**: OpenCV (Localization & Warping), EasyOCR
* **Machine Learning**: PyTorch, `timm` (ConvNeXt V2 Tiny)

### ML Training Pipeline (`/training`)
* Automated digital scan scraping scripts.
* Custom PyTorch training loops for the ConvNeXt model.

---

## Getting Started

Follow these steps to set up the PokePrice environment locally.

### Prerequisites

* Node.js (v18+)
* Python (3.10+)
* PostgreSQL
* A Clerk Account (for Auth keys)

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/pokeprice.git
cd pokeprice
```

### 2. Backend Setup
```bash
cd backend

# Create a virtual environment and activate it
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run database migrations (Ensure PostgreSQL is running)
python migrate_db.py

# Start the FastAPI server
uvicorn app:app --reload
```

### 3. Mobile App Setup
```bash
cd ../mobile-app

# Install dependencies
npm install

# Start the Expo development server
npm start
```
*Note: Use the Expo Go app on your physical device, or run an Android/iOS emulator to test the app.*

---

## Configuration

Both the frontend and backend require specific environment variables to function properly.

### Backend (`/backend/.env`)
Create a `.env` file in the `backend` directory:
```env
DATABASE_URL=postgresql://user:password@localhost:5432/pokeprice
CLERK_SECRET_KEY=sk_test_...
API_KEY_POKEMON_TCG=your_tcg_api_key
```

### Mobile App (`/mobile-app/.env`)
Create a `.env` file in the `mobile-app` directory:
```env
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
EXPO_PUBLIC_API_URL=http://localhost:8000
```

---

## Usage Examples

### Using the API directly (Python Example)
If you want to bypass the mobile app and test the backend scanning engine directly:

```python
import requests

url = "http://localhost:8000/scan"
files = {"file": open("charizard_card.jpg", "rb")}
headers = {"Authorization": "Bearer YOUR_CLERK_TOKEN"}

response = requests.post(url, files=files, headers=headers)
print(response.json())
```
**Expected Response:**
```json
{
  "card_id": "base1-4",
  "name": "Charizard",
  "set": "Base Set",
  "confidence": 0.98,
  "market_price": 350.00
}
```

---

## Contributing

We welcome contributions from the community! To contribute to PokePrice:

1. Fork the repository.
2. Create a new branch for your feature (`git checkout -b feature/AmazingFeature`).
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`).
4. Push to the branch (`git push origin feature/AmazingFeature`).
5. Open a Pull Request.

Please make sure to update tests as appropriate and adhere to the existing coding styles.

---

## License

This project is licensed under the **Creative Commons Attribution-NonCommercial 4.0 International License (CC BY-NC 4.0)**. 
You are free to use, modify, and share this code for personal or educational purposes, but **you may not use this software for any commercial purpose (to make money)**. 

See the [LICENSE](./LICENSE) file for more details.


<div align="center">
  <p>Built by the PokePrice Team</p>
</div>
