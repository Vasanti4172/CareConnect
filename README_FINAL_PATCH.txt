CARECONNECT — FINAL INTEGRATION PATCH
Overlay for the supplied Last.zip baseline. Do not extract into a different/older project.

BEFORE APPLYING
1. Stop both servers.
2. Make one backup copy of your current CareConnect folder.
3. Extract this ZIP into the existing project root (the folder containing backend and frontend).
4. Choose “Replace files in destination” when Windows asks. This patch intentionally replaces only listed files and adds new files.
5. Do not delete your database or existing .env.

BACKEND CONFIGURATION
Open backend/.env (preferred; the backend also supports a legacy project-root .env). If it already exists, keep its current DATABASE_URL, JWT_SECRET_KEY and GROQ_API_KEY. Add these entries (leave provider keys blank until you have them):
  SARVAM_API_KEY=
  SARVAM_STT_MODEL=saaras:v3
  SARVAM_TTS_MODEL=bulbul:v3
  SARVAM_TRANSLATE_MODEL=sarvam-translate:v1
  GOOGLE_VISION_API_KEY=

If backend/.env does not exist, copy backend/.env.example to backend/.env and fill in DATABASE_URL and JWT_SECRET_KEY as well as your existing GROQ_API_KEY. Never put provider keys in frontend files or GitHub.

Sarvam:
- Sign in/create your Sarvam account, create an API key from its dashboard, and place it in backend/.env as SARVAM_API_KEY.
- Check your dashboard for any welcome/initial credits available to your account. Do not assume usage is unlimited or that credits are permanent.
- Saaras is used for STT, Bulbul for TTS, and Sarvam Translate for translation.
- Provider usage, free credits and quotas are account/plan dependent.

Google Cloud Vision:
- In Google Cloud Console, select/create a project, enable Cloud Vision API, configure billing if required, create an API key and restrict it to the Cloud Vision API.
- Place the key in backend/.env as GOOGLE_VISION_API_KEY.
- Cloud OCR is deliberately OFF by default. A patient must tick the explicit consent checkbox before the document is sent to Google Vision.
- Do not upload identifiable patient documents unless you have authorization and appropriate consent. Google Vision is OCR, not a prescription validator. Compare every extracted medicine name, strength, dose, frequency and duration with the original and have a qualified healthcare professional verify it.

INSTALL / RUN (PowerShell)
From the CareConnect project root:
  .venv\Scripts\Activate.ps1
  cd backend
  pip install -r requirements.txt

If backend/.env does not exist:
  Copy-Item .env.example .env
Then edit backend/.env:
  notepad .env

Start backend from project root:
  cd ..
  $env:PYTHONPATH = "$PWD\backend"
  python -m compileall backend\app
  python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000

In a second PowerShell window, from project root:
  python -m http.server 5500 --directory frontend
Open:
  http://127.0.0.1:5500
Swagger:
  http://127.0.0.1:8000/docs

WHAT THIS PATCH INTEGRATES
- Fixes care-team imports that used backend.app.models instead of app.models.
- Admin assignment is now initialized in the Admin UI.
- Patient care-team consent UI is initialized and only lists workers assigned by Admin.
- Patient can grant/revoke profile consent and share/revoke individual documents.
- A patient can grant consent only to an actively assigned worker.
- Worker patient lists and document access require active assignment, active patient consent and individual active document sharing.
- Revoking patient consent or Admin assignment disables existing document shares. Re-granting consent does not silently restore old document shares; patient must share documents again.
- Sarvam authenticated endpoints for STT and TTS; Sarvam translation is primary when configured.
- Dhanvi keeps Groq as the answer generator. Tamil/Malayalam questions are translated to English for approved-source retrieval and the answer is generated in the selected language. The answer includes an AI-translation notice.
- Browser speech is only a fallback where the device/browser provides a compatible voice/recognizer. Text input always remains available.
- Google Cloud Vision document OCR is optional and requires explicit patient consent in the UI. Vision block-confidence is included in the extraction method; low-confidence results are explicitly flagged.
- Global language selector persists the preferred language and translates the main navigation/page headings.
- Registration and Dhanvi support EN/TE/HI/TA/ML language choices.
- Public emergency contact panel is available on the sign-in screen; the emergency endpoint remains public.
- Medication display defensively formats legacy object-shaped values instead of rendering [object Object].
- Adds .gitignore and enforces one administrator account in the admin creation script.

LANGUAGE / CONTENT LIMITS — IMPORTANT
- The global selector localizes the main navigation and page headings. It does not yet translate every sentence, form label or all text across every page.
- Dhanvi uses the existing approved/source-verified medical knowledge base. Existing reviewed content is available in its current supported languages (English/Telugu/Hindi). Tamil/Malayalam Dhanvi lookup requires Sarvam translation to search the English source content; its generated answer is AI-translated, not clinically reviewed.
- Symptoms, FAQs, health guidance, health education and recommendations are not automatically translated into Tamil/Malayalam. Existing language-specific content remains governed by its review status.
- Emergency instructions in Tamil/Malayalam deliberately fall back to English with a notice because reviewed translations are not present in the supplied baseline.
- MyMemory is only a fallback for English-to-Telugu/Hindi. Sarvam is required for other translation pairs.
- Telugu/Tamil/Malayalam voice and STT depend on a configured Sarvam key, browser microphone permission, supported audio format, internet and available account quota. A missing provider key must not prevent text chat.
- No third-party provider key is included in this ZIP.

DATABASE / SECURITY
- No new SQLAlchemy tables are added by this patch; it uses the PatientAssignment, WorkerPatientAccess and MedicalDocumentShare tables already present in Last.zip.
- Development startup uses Base.metadata.create_all. Do not delete the database.
- This is a local prototype patch, not a production security certification. Keep patient documents out of Git. If storage files are real patient data, remove them from the project and repository after making a secure backup. If they were already committed, remove them from Git tracking (git rm --cached) and rotate any exposed credentials.
- The patch .gitignore does not remove files already tracked by Git.

FINAL SMOKE TEST — RUN ONCE AFTER EXTRACTION
A. Startup
1. Activate venv, run compileall, start backend.
2. Confirm Swagger loads and the app starts without import errors.
3. Start frontend and sign in.

B. Roles and consent
1. Register a patient and a healthcare worker.
2. Create the one Admin with backend/create_admin.py if not already created.
3. Approve the worker in Admin.
4. Admin assigns that worker to the patient.
5. Patient grants profile access; confirm worker sees only that assigned patient.
6. Patient shares one test document; confirm worker can open only that document.
7. Revoke the document share; confirm it is blocked.
8. Revoke profile consent; confirm all document access is blocked.
9. Re-grant consent; confirm old documents are NOT shared until explicitly shared again.
10. Remove assignment as Admin; confirm worker access is blocked.

C. Language and Dhanvi
1. Change global language; confirm navigation and page headings change and preference persists after logout/login.
2. Test Dhanvi text in English, Telugu and Hindi using existing approved content.
3. With SARVAM_API_KEY configured, test Tamil and Malayalam input and answer.
4. Test STT and TTS for each target language. If a provider call fails, confirm text input/output remains available and the UI displays an actionable message.

D. Documents
1. Upload a demo printed prescription and process with cloud OCR unchecked.
2. Use a separate demo handwritten sample, tick Google Cloud Vision consent and process.
3. Verify every extracted medicine field manually. Do not treat OCR output as a prescription or dose recommendation.

E. Patient modules
1. Add/edit/delete a medication reminder and confirm all times display as HH:MM, not [object Object].
2. Open emergency information while logged out and confirm the Call 112 link is available.
3. Recheck existing patient modules: symptoms, guidance, FAQs, education and recommendations.

Only after this consolidated test passes should the project move to PWA and Flutter/mobile readiness.
