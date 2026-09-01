import os
import json
import hashlib
import requests
import uuid
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Safety Configuration
MAX_IMAGE_GENERATIONS = 10
CURRENT_GENERATION_COUNT = 0

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CACHE_FILE = os.path.join(BASE_DIR, "data", "image_cache.json")
IMAGE_SAVE_DIR = os.path.join(BASE_DIR, "data", "images")

# Ensure directories exist
os.makedirs(IMAGE_SAVE_DIR, exist_ok=True)

# Azure Configuration
from dotenv import load_dotenv
load_dotenv()

AZURE_ENDPOINT = os.environ.get("AZURE_IMAGE_ENDPOINT", "")
AZURE_API_KEY = os.environ.get("AZURE_IMAGE_API_KEY", "")

def load_cache():
    if os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except:
            return {}
    return {}

def save_cache(cache):
    with open(CACHE_FILE, "w", encoding="utf-8") as f:
        json.dump(cache, f, indent=4)

def get_image_history() -> list:
    cache = load_cache()
    history = []
    for prompt_hash, filename in cache.items():
        if os.path.exists(os.path.join(IMAGE_SAVE_DIR, filename)):
            history.append({
                "hash": prompt_hash,
                "url": f"/images/{filename}"
            })
    return history

def download_image(image_url: str, filename: str) -> bool:
    try:
        res = requests.get(image_url, stream=True, timeout=15)
        res.raise_for_status()
        filepath = os.path.join(IMAGE_SAVE_DIR, filename)
        with open(filepath, 'wb') as f:
            for chunk in res.iter_content(1024):
                f.write(chunk)
        return True
    except Exception as e:
        print(f"Failed to download image: {e}")
        return False

def generate_ad_image(user_prompt: str, title: str = "", offer_type: str = "", offer_value: str = "", segment: str = "") -> dict:
    global CURRENT_GENERATION_COUNT
    
    # Construct predefined template prompt
    engineered_prompt = (
        "Create a professional, high-end e-commerce promotional advertising image. "
        "The image should have a sleek, modern aesthetic suitable for a premium digital marketing campaign. "
    )
    if title:
        engineered_prompt += f"The core theme revolves around '{title}'. "
        
    if offer_type == "Percentage Discount" and offer_value:
        engineered_prompt += f"Visually imply a major sale or {offer_value}% discount. "
    elif offer_type == "Flat Amount Off" and offer_value:
        engineered_prompt += f"Visually imply a major sale with ₹{offer_value} off. "
    elif offer_type == "Buy 1 Get 1 Free (BOGO)":
        engineered_prompt += "Visually imply a 'Buy One Get One Free' promotional deal. "
    elif offer_type == "Free Shipping":
        engineered_prompt += "Visually imply a 'Free Shipping' or fast delivery promotion (e.g. shipping boxes in motion). "

    if segment:
        engineered_prompt += f"Target audience vibe: {segment}. "
        
    engineered_prompt += f"Specific visual elements requested: {user_prompt}. "
    engineered_prompt += "IMPORTANT: Do NOT include any actual readable text, words, or letters in the image. Focus purely on stunning visuals, abstract concepts, or product placement."

    # 1. Hash the engineered prompt to check cache
    prompt_hash = hashlib.md5(engineered_prompt.encode('utf-8')).hexdigest()
    
    cache = load_cache()
    if prompt_hash in cache:
        # Check if file still exists
        filename = cache[prompt_hash]
        if os.path.exists(os.path.join(IMAGE_SAVE_DIR, filename)):
            return {"status": "success", "cached": True, "image_url": f"/images/{filename}"}

    # 2. Check Safety Limit
    if CURRENT_GENERATION_COUNT >= MAX_IMAGE_GENERATIONS:
        return {"status": "error", "message": f"Safety limit reached. Maximum {MAX_IMAGE_GENERATIONS} generations allowed per session."}
        
    # 3. Call Azure API
    headers = {
        "api-key": AZURE_API_KEY,
        "Content-Type": "application/json"
    }
    payload = {
        "prompt": engineered_prompt,
        "n": 1,
        "size": "1024x1024"
    }
    
    try:
        logger.info(f"Sending request to Azure endpoint: {AZURE_ENDPOINT}")
        logger.info(f"Payload: {payload}")
        
        res = requests.post(AZURE_ENDPOINT, headers=headers, json=payload, timeout=60)
        
        if not res.ok:
            logger.error(f"Azure API Error! Status: {res.status_code}, Response: {res.text}")
            res.raise_for_status()
        
        data = res.json()
        
        logger.info("Azure API request successful. Processing response...")
        
        if "data" in data and len(data["data"]) > 0:
            item = data["data"][0]
            filename = f"{uuid.uuid4().hex}.png"
            filepath = os.path.join(IMAGE_SAVE_DIR, filename)
            
            success = False
            if "url" in item:
                logger.info(f"Downloading generated image from URL to {filename}...")
                success = download_image(item["url"], filename)
            elif "b64_json" in item:
                import base64
                logger.info(f"Decoding base64 image and saving to {filename}...")
                try:
                    with open(filepath, "wb") as f:
                        f.write(base64.b64decode(item["b64_json"]))
                    success = True
                except Exception as e:
                    logger.error(f"Failed to decode base64 image: {e}")
                    
            if success:
                # Update Cache
                cache[prompt_hash] = filename
                save_cache(cache)
                
                # Increment Safety Counter
                CURRENT_GENERATION_COUNT += 1
                
                logger.info("Image successfully saved and cached.")
                return {"status": "success", "cached": False, "image_url": f"/images/{filename}"}
            else:
                logger.error("Azure returned image, but saving it locally failed.")
                return {"status": "error", "message": "Azure returned image, but failed to save locally."}
        else:
            logger.error(f"Invalid response format from Azure: {data}")
            return {"status": "error", "message": "Invalid response format from Azure."}
            
    except Exception as e:
        logger.error(f"Exception during Azure API request: {e}", exc_info=True)
        return {"status": "error", "message": f"Azure API request failed: {str(e)}"}
