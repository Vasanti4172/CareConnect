
import os
import mimetypes
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv("backend/.env")

api_key = os.getenv("GEMINI_API_KEY")
model = os.getenv("GEMINI_OCR_MODEL", "gemini-3.6-flash")

if not api_key:
    raise RuntimeError("GEMINI_API_KEY is missing.")

import tkinter as tk
from tkinter import filedialog

root = tk.Tk()
root.withdraw()

image_path = filedialog.askopenfilename(
    title="Select prescription image",
    filetypes=[
        ("Supported images", "*.png *.jpg *.jpeg"),
        ("All files", "*.*")
    ]
)

if not image_path:
    raise SystemExit("No image selected.")
path = Path(image_path)

if not path.is_file():
    raise FileNotFoundError(path)

mime_type, _ = mimetypes.guess_type(str(path))

if mime_type not in ("image/jpeg", "image/png"):
    raise ValueError("Only JPG and PNG are supported in this test.")

image_bytes = path.read_bytes()

client = genai.Client(api_key=api_key)

prompt = """
Transcribe this prescription image.

For every medicine, return:
- Exact visible medicine name
- Strength
- Dosage
- Frequency
- Duration
- Timing instructions

For every field, classify it as:
CLEAR, UNCERTAIN, or NOT_VISIBLE.

Rules:
1. Never guess handwriting.
2. Do not replace an unclear medicine name with a likely medicine.
3. Do not infer dosage or frequency from common prescriptions.
4. Preserve the original written text where possible.
5. If two readings are possible, list both as uncertain.
6. Do not create a medication schedule.
7. This is transcription only, not medical advice.

At the end, list all unclear portions that require
confirmation by a qualified healthcare professional.
"""

try:
    response = client.models.generate_content(
        model=model,
        contents=[
            types.Part.from_bytes(
                data=image_bytes,
                mime_type=mime_type
            ),
            prompt
        ],
        config=types.GenerateContentConfig(
            temperature=0,
            max_output_tokens=2000
        )
    )

    print("\nMODEL:", model)
    print("\n===== OCR RESULT =====\n")
    print(response.text or "No text returned.")

except Exception as exc:
    print("\nGEMINI REQUEST FAILED")
    print("Error type:", type(exc).__name__)
    print("Error:", str(exc))
