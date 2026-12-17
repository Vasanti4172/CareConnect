import sys
import json
import base64
import tkinter as tk
from tkinter import filedialog

sys.path.insert(0, "backend")

from app.core.config import settings
import httpx

key = settings.GOOGLE_VISION_API_KEY

if not key:
    print("ERROR: Google Vision API key is not loaded.")
    raise SystemExit(1)

root = tk.Tk()
root.withdraw()

image_path = filedialog.askopenfilename(
    title="Select a test document image",
    filetypes=[("Images", "*.png *.jpg *.jpeg")]
)

if not image_path:
    print("No file selected.")
    raise SystemExit(1)

with open(image_path, "rb") as f:
    image_data = base64.b64encode(f.read()).decode("utf-8")

payload = {
    "requests": [{
        "image": {"content": image_data},
        "features": [{"type": "DOCUMENT_TEXT_DETECTION"}]
    }]
}

try:
    response = httpx.post(
        "https://vision.googleapis.com/v1/images:annotate",
        params={"key": key},
        json=payload,
        timeout=60
    )

    print("\nHTTP STATUS:", response.status_code)

    try:
        result = response.json()
        print(json.dumps(result, indent=2)[:5000])
    except Exception:
        print(response.text[:3000])

except Exception as e:
    print("CONNECTION ERROR:", repr(e))
