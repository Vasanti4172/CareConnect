# CareConnect — Consolidated UI, Registration and Medical Document Fixes

This patch is built on top of the previously supplied `CareConnect_Consolidated_Patch.zip` and the `Current.zip` source archive. It preserves the earlier admin user-management, approvals, assignment, role-specific registration, patient consent and worker sharing changes, then applies the fixes listed below.

## Included fixes

### 1. Role-based sidebar and profile navigation
- Admin and healthcare-worker dashboards are the first visible sidebar destinations for their respective roles.
- My Profile is moved to the bottom of every role's sidebar.
- Admin subpages (Users, Approvals, Assignments and Knowledge Review) have a consistent **Back to Dashboard** button.
- My Profile retains its Back to Dashboard action; the application resolves it to the correct role dashboard.
- The sidebar logout control is removed. Logout is now available from My Profile for patient, worker and admin accounts.

### 2. Admin health-content review
- The admin knowledge list now returns complete entry content instead of only IDs and status metadata.
- View full content displays English, Telugu, Hindi and other available translations, lists, warnings, actions and source references in readable form.
- Edit content provides language-specific text areas for localized content and editable fields for keywords/source data.
- Saving edits automatically unpublishes the entry and returns it to review status. It must be reviewed again before publication.
- Editing clears the previous source-verification timestamp. The admin must use **Confirm sources rechecked** after checking the listed references, then approve and publish.
- Existing clinical/source-verification restrictions remain in place; this patch does not allow an admin to bypass them.

### 3. Unique email and mobile registration
- Public registration and admin-created accounts check both email and mobile number.
- Email checks are case-insensitive.
- Mobile numbers are validated as 10-digit Indian mobile numbers beginning 6–9.
- Admin profile edits also reject an email or mobile number already used by another account.
- The `users` model now declares a unique mobile-number constraint.
- A PostgreSQL migration is included at `backend/migrations/20261214_unique_user_contacts.sql`. Existing databases are not altered automatically by SQLAlchemy `create_all`.

**Before testing registration:** run the SQL migration in the CareConnect PostgreSQL database. The script intentionally stops if existing duplicate emails (ignoring case) or mobile numbers are found. Review and resolve those accounts manually; it never deletes or rewrites user records automatically.

### 4. Medical document OCR
- Digital PDFs use selectable text extraction directly.
- Image uploads and scanned/handwritten PDF pages use Google Cloud Vision `DOCUMENT_TEXT_DETECTION` automatically.
- There is no Tesseract fallback. If Google Vision is not configured or unavailable, the operation reports a clear service error instead of silently using local Tesseract OCR.
- The previous UI code looked for a `use-cloud-ocr` checkbox that did not exist in the HTML. That meant `false` was sent and the Tesseract path was selected. The checkbox dependency is removed.
- The extraction result explains whether native PDF text or Google Vision OCR was used and warns users to verify handwritten medicine names, strengths, frequency and duration.

**Google Vision key:** the uploaded `Current.zip` contained an empty `backend/.env`. Keep your real local `.env` file. Confirm it contains `GOOGLE_VISION_API_KEY=...` on your machine. Never share the key in chat or include it in a ZIP. Google Cloud Vision API access/billing must also be enabled for that key.

### 5. Medical document summary and voice
- Adds `POST /documents/{document_id}/summary`.
- Generates a concise extractive summary from the extracted text without inventing a diagnosis or medication instructions.
- The summary can be returned in the selected language using the existing translation provider.
- Adds **Create concise summary** and **Listen to summary / Stop speaking** controls in the document workspace.
- Voice uses the existing Sarvam/browser speech service and only reads the short summary, not the entire document.

## Database migration steps

1. Back up the PostgreSQL database.
2. Open pgAdmin Query Tool for the CareConnect database.
3. Review duplicates before applying the migration:

```sql
SELECT mobile_number, COUNT(*)
FROM users
WHERE mobile_number IS NOT NULL
GROUP BY mobile_number
HAVING COUNT(*) > 1;

SELECT lower(email) AS normalized_email, COUNT(*)
FROM users
GROUP BY lower(email)
HAVING COUNT(*) > 1;
```

4. Resolve any duplicates manually. Keep the correct account and update or remove only test/invalid accounts after confirming their linked records.
5. Execute `backend/migrations/20261214_unique_user_contacts.sql`.

Do not skip this migration on an existing database: `Base.metadata.create_all()` does not add a new unique constraint to an already existing table.

## Apply

1. Back up `CareConnect_MERGED`.
2. Extract this patch into the project root (the folder containing `backend` and `frontend`) and allow file replacement.
3. Keep your existing `backend/.env`, PostgreSQL database and `backend/storage/` unchanged.
4. Apply the SQL migration as described above.
5. Confirm the local `.env` contains `GOOGLE_VISION_API_KEY` if you want scanned/handwritten OCR.
6. Hard-refresh the browser (`Ctrl + F5`) after restarting the backend and frontend.

## Changed files

- `backend/app/models/user.py`
- `backend/app/routers/auth.py`
- `backend/app/routers/admin.py`
- `backend/app/routers/processing.py`
- `backend/app/schemas/auth.py`
- `backend/app/schemas/worker_admin.py`
- `backend/app/schemas/processing.py`
- `backend/app/services/document_processor.py`
- `backend/app/services/document_summary.py` (new)
- `backend/requirements.txt`
- `backend/migrations/20261214_unique_user_contacts.sql` (new)
- `frontend/index.html`
- `frontend/css/worker-admin.css`
- `frontend/js/modules/auth.js`
- `frontend/js/modules/admin.js`
- `frontend/js/modules/document-processing.js`
- `frontend/js/services/document-service.js`

No `.env`, uploaded documents, database files, or user data are included in this patch.

## Validation boundary

Static syntax and schema checks can be run on this patch. Live Google Vision, Sarvam voice, PostgreSQL uniqueness migration, account registration, admin content editing and browser navigation must be tested in the user's local environment after applying the patch. This README does not claim those live integrations have already passed.
