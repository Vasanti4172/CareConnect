# CareConnect — Render deployment and release notes

## What this release changes

- Adds a single-origin deployment: FastAPI serves the frontend/PWA and `/api/v1` from the same Render web service.
- Removes the hard-coded Cloudflare quick-tunnel URL. The browser uses `/api/v1` on the deployed origin.
- Adds a global English / తెలుగు / हिन्दी selector. It updates the current page without a reload, synchronizes the feature language selectors and saves the signed-in user's preference.
- Keeps Health Education and Recommendations data in the selected language when reviewed translations exist. Worker-submitted content remains in its submitted language if a reviewed translation is not available; the UI labels this clearly.
- Makes symptom Listen / Stop controls visible.
- Adds a medication-specific caregiver alert, distinct from the general emergency help request.
- Protects nearby facility lookup with patient authentication and adds multiple OpenStreetMap Overpass provider fallbacks plus a recently cached fallback.
- Improves document extraction, translation, summary presentation and translated-text voice playback.
- Keeps the original 112 emergency action singular and displays additional ambulance contacts separately.
- Keeps Worker Dashboard, Caregiver Notifications and Health Content as separate worker pages.
- Adds Render Docker deployment files and PWA cache updates.

## Important deployment limits — read before publishing

This is a student-project demonstration deployment, not a production medical-record hosting environment.

1. Render Free web services sleep after 15 minutes without inbound traffic and take about a minute to wake.
2. Render Free web-service filesystems are ephemeral. Uploaded patient documents stored on the local filesystem can disappear after a restart, redeploy or spin-down.
3. Render Free Postgres expires 30 days after creation. This project therefore expects an external PostgreSQL connection such as Neon Free. Neon Free currently includes 1 GB of database storage per project and 100 compute-unit-hours per month; its compute scales to zero after five minutes of inactivity. These free-plan limits can change.
4. This release does not connect document uploads to durable object storage. Do not upload real patient records to the public demo. Use dummy/sample documents only until durable private object storage, backups, access controls and a suitable privacy/security review are completed.
5. The free hosting and free AI/speech API allowances can change. Dhanvi, cloud OCR and Sarvam features need their corresponding provider credentials and are subject to provider quotas and availability.
6. The concise prescription summary repeats lines detected in the extracted document. It does not create a dose, interpret uncertain handwriting or replace a prescription. The original extracted text remains available separately for comparison. Machine-translated summaries can be inaccurate, so verify medicine names, strengths and instructions against the original prescription before acting on them.

## Before pushing to GitHub

The uploaded archive contained a backend `.env` and files under `backend/storage/documents/`. They are deliberately excluded from this release package.

- Keep your existing local `backend/.env` in your working project; do not overwrite it with `.env.example`.
- Do not commit `.env`, `backend/.env`, database dumps, or uploaded medical documents.
- If any real key was previously committed to a public or shared Git repository, rotate it with the provider and remove it from repository history. Deleting the file in a later commit does not remove the old secret from Git history.
- Use only dummy patient data in public demonstrations.

## Deploy as one Render service

### 1. Create a free PostgreSQL database

Create a PostgreSQL project on Neon (or another PostgreSQL provider), then copy its connection string. It should look like a PostgreSQL URL and include SSL mode if the provider requires it.

The backend automatically selects the installed Psycopg 3 driver for `postgres://` and `postgresql://` URLs.

### 2. Push this project to GitHub

Extract this release package into a clean project folder, review `.gitignore`, and push the project to a GitHub repository. Do not copy your `.env` or patient document files into the repository.

### 3. Create the Render service

1. Sign in to Render and choose **New → Blueprint**.
2. Connect the GitHub repository containing `render.yaml`.
3. Review the `careconnect` web service and deploy it.
4. When Render asks for `DATABASE_URL`, paste the external PostgreSQL connection string.
5. Render generates `JWT_SECRET_KEY`. Keep it private.
6. Add provider secrets in the Render Environment page if the relevant features are required:
   - `GEMINI_API_KEY` — Gemini OCR; if absent, local Tesseract fallback is used for image/scanned-page OCR.
   - `GROQ_API_KEY` — Dhanvi AI HealthBot.
   - `SARVAM_API_KEY` — Sarvam translation / speech provider integrations.
   - `SMTP_*` — optional password-reset email delivery. Render Free blocks outbound SMTP ports 25, 465 and 587, so SMTP-based email OTP will not work on the free web service unless an HTTPS email-provider integration is added.
7. Wait for the service health check at `/api/v1/health` to pass.

The same Render URL serves both the CareConnect frontend and API. Open the root URL (not `/docs`) to use the app. `/docs` remains available for API testing.

### 4. Automatic updates after a Git push

The Blueprint enables automatic deploys. Once the Render service is connected to the GitHub branch, each push to that branch triggers a new deployment.

```powershell
git add .
git commit -m "Update CareConnect"
git push origin main
```

If you use a branch other than `main`, select that same branch in Render.

## Local development

Keep your real `backend/.env` locally. In one PowerShell terminal:

```powershell
cd C:\Users\user\Projects\CareConnect_MERGED
.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

In a second terminal:

```powershell
cd C:\Users\user\Projects\CareConnect_MERGED
python -m http.server 5500 --directory frontend
```

Open `http://127.0.0.1:5500`. The frontend uses the local FastAPI server on port 8000 during local development.

## PWA / mobile demonstration

- Deploy first and open the HTTPS Render URL on Android Chrome.
- Use Chrome's menu → **Install app** or **Add to Home screen**.
- On iPhone, open the HTTPS URL in Safari → **Share** → **Add to Home Screen**.
- The PWA caches its app shell and a limited emergency fallback. Login, database requests, uploads, OCR, translation, AI and live nearby-facility lookups need connectivity.
- The free Render backend can take about a minute to wake after idle time. Open the URL a little before the demonstration.

## Final test checklist

Test with dummy accounts and dummy files:

- Patient: registration approval, login, dashboard, document upload, OCR extraction, medical-term analysis, simplification, translation, concise summary, summary/translation Listen and Stop.
- Patient: symptoms and FAQs in English/Telugu/Hindi, visible symptom speaker control, Health Education, Recommendations, medication reminders and browser notifications.
- Patient: general caregiver help request and medication-specific caregiver alert; verify each appears as a distinct event for the assigned worker with caregiver alerts enabled.
- Patient: nearby facilities only after login; test location permission granted/denied and provider fallback.
- Patient: emergency page shows one Call 112 action and separate ambulance contacts (where present).
- Worker: patient list, Caregiver Notifications and Health Content are separate sidebar pages; check Back to Dashboard on both modules.
- Admin: user management, registration approvals, assignments and knowledge review; check every non-dashboard page's Back to Dashboard button.
- Mobile: test narrow-screen layout, language selector, sidebar, document actions, voice buttons and PWA install.
- Offline: verify only the app shell and limited emergency fallback; do not expect login, uploads or API-backed modules to work offline.

A passing static check is not a substitute for a live Render deployment test with the database and provider credentials configured.
