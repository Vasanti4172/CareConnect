# CareConnect release patch — source changes and setup

This patch is intended to be merged into the existing CareConnect project. It contains only changed/new source files. It does **not** contain or replace `backend/.env`, database files, uploaded medical documents, or the existing document-storage folder.

## 1. Apply the patch

1. Back up the current project folder and database.
2. Extract this patch into the CareConnect project root, preserving the `backend/` and `frontend/` folder structure and allowing the listed source files to be replaced.
3. Do not replace your `.env` files or document storage.

## 2. Install the Python dependencies

From the project root in PowerShell:

```powershell
.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
```

The OCR modules import `google-genai` and `pytesseract`; these are now declared in `requirements.txt`.

### Tesseract fallback requirement

The Python package `pytesseract` is only a wrapper. The Tesseract OCR executable must also be installed on Windows for the fallback path to work. If it is installed in the default location, add/update these values in your existing `backend/.env` (do not replace the rest of that file):

```env
TESSERACT_CMD="C:\Program Files\Tesseract-OCR\tesseract.exe"
TESSERACT_LANG=eng
```

Gemini remains the first OCR provider. Tesseract is attempted only if Gemini fails or returns empty text. Digital/selectable PDF text is extracted directly without either OCR provider. If Tesseract is not installed and Gemini fails, scanned-document processing will return an OCR-unavailable error rather than silently inventing text.

## 3. Apply the PostgreSQL migration

The processing-method column was only 30 characters wide, while the active OCR metadata can be longer. Run both migrations: the first widens the column and creates the worker-content table; the second adds caregiver-alert preferences/tables and password-reset OTP storage.

Run once, after the base CareConnect tables (including `users`) exist:

```powershell
psql -U <your_db_user> -d <your_database_name> -f backend\migrations\20261214_processing_method_width.sql
psql -U <your_db_user> -d <your_database_name> -f backend\migrations\20261214_mandatory_release_features.sql
```

Replace the placeholders with your actual PostgreSQL user and database. Back up the database first. The migration preserves existing records; it does not drop or rewrite patient data.

In development, `Base.metadata.create_all()` creates the new worker-content table, but it does **not** widen an existing `processing_records.extraction_method` column. The SQL migration is still required for an existing database.

## 4. Start CareConnect

Backend (from the project root):

```powershell
.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

Frontend (in a second PowerShell window):

```powershell
python -m http.server 5500 --directory frontend
```

Open `http://127.0.0.1:5500` and API docs at `http://127.0.0.1:8000/docs`.

## 5. PWA and mobile installation (no APK required)

CareConnect is delivered as an installable **Progressive Web App (PWA)**. Once hosted on HTTPS, it can appear on an Android or iPhone home screen with its own app icon and open in a standalone app window. This is the direct mobile-app demonstration path; this patch does not generate an Android APK.

### Install on Android
1. Deploy or expose the frontend through an HTTPS URL. HTTPS is required for service workers and installation; `localhost` / `127.0.0.1` are exceptions only on the same device.
2. Open that HTTPS URL in Chrome on the Android phone.
3. Wait for the page to finish loading and the service worker to register. Use the CareConnect **Install app** prompt if shown, or Chrome menu → **Install app** / **Add to Home screen**.
4. Confirm the CareConnect icon appears on the phone home screen. Open it and check that it launches without the normal browser address bar.
5. Open once while online, then test offline mode. Only the app shell and emergency fallback are expected to work offline.

### Install on iPhone
1. Open the HTTPS URL in Safari.
2. Tap Share → **Add to Home Screen** → Add.
3. Open CareConnect from the new home-screen icon. iOS installation and notification support differ from Android; do not promise Android-style browser notifications on iPhone.

### Test from your development PC on a phone
`http://127.0.0.1:5500` on the PC is not the phone's localhost, and a plain LAN `http://192.168...` address is not a secure PWA origin. Use a temporary HTTPS tunnel for a short demo or deploy to a proper HTTPS host. If using separate temporary frontend and backend HTTPS tunnel URLs:
- Add the frontend HTTPS origin to `FRONTEND_ORIGINS` in `backend/.env`.
- Before the `app.js` module script in `frontend/index.html`, set `window.CARECONNECT_API_BASE_URL` to the backend tunnel's `/api/v1` URL.
- Keep this temporary tunnel private to your test, use test accounts/sample documents only, and do not expose real patient data or a development database to the public internet.

For a separate API host, the configuration line looks like this (replace it with the real HTTPS API URL):

```html
<script>window.CARECONNECT_API_BASE_URL = "https://your-backend-host.example/api/v1";</script>
```

For a permanent release, serve the frontend over HTTPS and proxy `/api/v1` to FastAPI on the same origin where possible. The backend CORS allow-list must include the frontend origin.

The service worker caches the app shell and the public emergency-information response only. It does not cache private patient data. Offline mode provides the app shell and a minimal emergency fallback with India's 112 number; login, facility lookup, document uploads, OCR, AI, translation, caregiver sync, and database actions still require connectivity.

If your college explicitly requires an `.apk`, a separate Android packaging step (for example, a Trusted Web Activity or Capacitor wrapper) is needed after the HTTPS PWA is deployed. Installing the PWA from Chrome is sufficient to demonstrate the mobile app experience when an APK is not explicitly required.

## 6. Release behaviour and limitations

- **Documents:** digital PDF extraction → Gemini OCR for scanned/image pages → local Tesseract fallback only when Gemini fails/returns empty. Processing failures are logged in the backend terminal. OCR and machine translation must be checked against the original document; no medication schedule is generated from OCR.
- **Medication reminders:** browser notifications require the user to enable permission and CareConnect to remain open. A dose can be manually marked “Missed” after the configured overdue period; CareConnect does not decide this automatically. A patient-recorded missed dose can create a consented in-app caregiver alert.
- **Emergency assistance:** public pre-login access has a visible 112 call action and results target. Emergency data can be cached for offline display. Nearby facility search is available online using device location and OpenStreetMap data; results may be incomplete or outdated.
- **Healthcare worker content:** approved workers can submit source-referenced educational material. It remains private until an administrator approves and publishes it. Patients receive only approved/published submissions. Admin approval is a publication review, not clinical certification.
- **Accounts:** existing public patient/worker registration, admin approval, admin account creation, activation/deactivation, assignments, patient consent and document sharing remain in place. Password reset supports email OTP when SMTP is configured. It does not verify mobile numbers or send SMS; do not represent mobile contact verification as completed unless the relevant verification is actually implemented.
- **Flutter:** this patch completes the responsive installable PWA path; a separate Flutter native application is not included.

## 7. Mandatory features: caregiver alerts, facilities and email OTP

- Patient-to-worker caregiver alerts use the existing assigned-worker relationship and active patient consent. Patients must separately enable alerts for each worker. Patients can send a help request; recording a dose as Missed also creates an alert. Workers see an inbox and browser notifications while CareConnect is open. This is not SMS or background push, and no family-caregiver role is added.
- Nearby facilities use browser geolocation and OpenStreetMap community data via the Overpass API. Results can be incomplete or outdated; call before travelling. The lookup requires internet and permission; offline emergency mode still offers the 112 fallback.
- Password reset uses six-digit email OTP, 10-minute expiry, one-minute resend cooldown and five attempts. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_FROM` in the existing `backend/.env`. Gmail requires a 2-step-verification App Password. This does not verify mobile numbers and does not send SMS. SMS requires a real gateway and applicable Indian DLT/template compliance; no fake SMS capability is included.

## 8. Focused final verification checklist

### Document processing
- [ ] Upload a selectable-text PDF and process it. Confirm the method is `pdf_text` and no OCR provider is reported.
- [ ] Upload a scanned PDF/image. Confirm Gemini is attempted first and the notice names the actual provider.
- [ ] Temporarily use an invalid Gemini key in a test environment with Tesseract installed; confirm the method includes `tesseract_fallback`.
- [ ] Confirm a long extraction-method value saves successfully after applying the PostgreSQL migration.
- [ ] Confirm a failed OCR/database operation marks the document failed and the backend terminal contains the exception traceback.
- [ ] Open document A, create a summary, then open document B. Confirm A's summary and speech state are cleared.
- [ ] Repeat simplify/translate/analyze and confirm old result cards do not remain mixed with the latest result.
- [ ] Verify extracted text, translation, simplified text, summary and speech against the original document. Do not rely on OCR for medication decisions.

### Medication and emergency
- [ ] Create, edit and delete a schedule; record Taken and Skipped.
- [ ] Leave a due dose unrecorded for 30 minutes and confirm it is labelled overdue and can be manually marked Missed.
- [ ] Enable browser notifications and confirm the generic reminder appears while the app is open.
- [ ] Log out and confirm the previous account's reminder timer is cleared.
- [ ] Open the login page without signing in and confirm Call 112 is visible.
- [ ] Open emergency assistance online, then test offline fallback after the service worker has activated.

### Caregiver alerts and nearby facilities
- [ ] Patient grants profile access and separately enables caregiver alerts for the assigned worker.
- [ ] Patient sends a help request; only the enabled assigned worker receives it.
- [ ] Patient records a dose as Missed; a caregiver alert is created. Taken/Skipped do not create missed-dose alerts.
- [ ] Worker sees alert, marks it read, and browser notification appears when permitted.
- [ ] Patient disables alerts; subsequent alerts are not delivered.
- [ ] On mobile, allow location and find nearby facilities; test map/directions links and the no-network fallback.

### Email OTP reset
- [ ] Configure SMTP in backend/.env and restart backend.
- [ ] Request email OTP, confirm correct code resets password, and incorrect/expired code is rejected.
- [ ] Sign in with new password.

### Worker/admin
- [ ] Register a healthcare worker publicly and confirm login is blocked while approval is pending.
- [ ] Approve the worker from Admin; sign in as that worker.
- [ ] Confirm the worker sees only assigned patients who granted consent and only explicitly shared documents.
- [ ] Submit worker educational content and confirm it is pending and not visible to patients.
- [ ] Approve/publish it as Admin; confirm it appears in patient Health Education.
- [ ] Reject another submission and confirm it remains unpublished.
- [ ] Confirm a worker with submitted content is archived rather than hard-deleted by Admin account removal.
- [ ] Confirm My Profile is the final sidebar entry for all roles and Log out exists only on My Profile.

### PWA and responsive layout
- [ ] Confirm manifest and icons load without 404 errors.
- [ ] Confirm service worker registers in a secure context.
- [ ] Install the PWA and launch it in standalone mode.
- [ ] Test narrow mobile viewport, navigation menu, profile and module layouts.
- [ ] Go offline and confirm the app shell plus emergency 112 fallback work; confirm private/clinical operations show a connectivity failure instead of pretending to succeed.

## Validation performed while preparing this patch

- Python syntax compilation passed for all backend Python files.
- Node syntax checks passed for all frontend JavaScript files and the service worker.
- HTML parsed with no duplicate element IDs.
- PWA manifest JSON validated and all precache paths were checked to exist.
- SQLAlchemy metadata successfully created all tables in an in-memory SQLite check; `processing_records.extraction_method` is `VARCHAR(120)`.
- Worker-content schema validation and published-content feed integration were checked with an in-memory SQLite database.

A live PostgreSQL migration, browser interaction test, Gemini request, Tesseract executable test and PWA installation test still need to be run in your local project environment. Static checks are not a substitute for those runtime tests.
