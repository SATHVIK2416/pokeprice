import requests
import os
import time
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from io import BytesIO

# Configuration
API_KEY = "056c689c-529f-4a26-9259-9b42c55deefc"
output_dir = "data"
SET_QUERY = 'set.name:"Neo Revelation"' # Search by name to avoid ID issues

headers = {
    "X-Api-Key": API_KEY
}

def download_image(card):
    try:
        card_id = card['id']
        name = card['name']
        image_url = card['images']['large']
        
        # Create folder for this class (using ID to be unique)
        # We replace special chars to avoid FS issues
        safe_name = "".join([c for c in name if c.isalnum() or c in (' ', '-', '_')]).strip()
        folder_name = f"{card_id}_{safe_name}"
        class_dir = os.path.join(output_dir, folder_name)
        os.makedirs(class_dir, exist_ok=True)
        
        # Filename
        img_path = os.path.join(class_dir, "official.png")
        
        if os.path.exists(img_path):
            print(f"Skipping {card_id} (already exists)")
            return

        response = requests.get(image_url)
        if response.status_code == 200:
            img = Image.open(BytesIO(response.content))
            img.save(img_path)
            print(f"Downloaded: {folder_name}")
        else:
            print(f"Failed to download image for {card_id}")
            
    except Exception as e:
        print(f"Error processing {card.get('id', 'unknown')}: {e}")

def main():
    print(f"Starting download from Pokémon TCG API...")
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)

    page = 1
    total_cards = 0
    
    while True:
        print(f"Fetching page {page}...")
        try:
            params = {
                "page": page,
                "pageSize": 10,
                "q": SET_QUERY 
            }
            for attempt in range(5):
                with requests.Session() as session: # Use session for better connection handling
                    response = session.get("https://api.pokemontcg.io/v2/cards", headers=headers, params=params)
                
                if response.status_code == 200:
                    break
                elif response.status_code == 504:
                    wait_time = (attempt + 1) * 20
                    print(f"504 Timeout. Retrying in {wait_time}s...")
                    time.sleep(wait_time)
                else:
                    print(f"API Request Failed: {response.status_code}")
                    print(f"Response: {response.text[:200]}")
                    break
            else:
                # If loop finishes without break, we failed all retries
                print("Failed after 5 retries. Skipping page.")
                break

            if response.status_code != 200:
                break
                
            data = response.json()
            
            cards = data.get('data', [])
            if not cards:
                break
            
            # Download images in parallel
            with ThreadPoolExecutor(max_workers=8) as executor:
                executor.map(download_image, cards)
            
            total_cards += len(cards)
            
            # Check if we've reached the end
            # if len(cards) < params["pageSize"]:
            #     break
            pass
                
            page += 1
            
        except Exception as e:
            print(f"API Error: {e}")
            break

    print(f"Download complete! Total cards: {total_cards}")
    print(f"Data saved to: {os.path.abspath(output_dir)}")
    print("Note: Since we only have 1 official image per card, you'll need heavy augmentation or more data for robust training.")

if __name__ == "__main__":
    main()
