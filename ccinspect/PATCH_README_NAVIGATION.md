# CareConnect — Sidebar Navigation Correction

This is a focused correction for the remaining sidebar/navigation issues. Apply it on top of the previously applied `CareConnect_Final_Corrections_Patch.zip`.

## Files included
- `frontend/index.html`
- `frontend/css/worker-admin.css`
- `frontend/js/core/app.js`
- `frontend/js/modules/auth.js`

## Exact behaviour
1. My Profile is no longer a child of the scrollable role navigation list. It is rendered in a dedicated bottom account section below the role-specific links.
2. The sidebar has a deterministic flex-column layout. The role navigation scrolls independently and the profile section stays at the bottom.
3. Legacy `#logout-button` / `.logout-button` controls inside the sidebar are removed at application initialization. The HTML sidebar no longer contains a logout button.
4. Logout is bound only to `#profile-logout-button` on My Profile.
5. Every non-dashboard module available to the signed-in role gets a Back to Dashboard button if one is missing. Existing buttons are retained, and the target is role-specific (`dashboard`, `worker-dashboard`, or `admin-dashboard`).
6. The My Profile Back to Dashboard control also resolves to the signed-in role's dashboard.

## Apply
1. Back up the current project.
2. Extract this ZIP into the project root, replacing only the four listed files.
3. Confirm the frontend server is serving this same project folder.
4. Hard refresh with `Ctrl + Shift + R` (or clear the site's cached files) and sign out/in once.

No backend changes or database migration are required.

## Validation boundary
JavaScript syntax and HTML parsing checks passed for the included files. Verify the actual sidebar in the local browser for patient, healthcare-worker and admin accounts. The healthcare-worker role currently has one registered dashboard page (`worker-dashboard`); its patient list and shared-document content are sections within that dashboard rather than separate sidebar pages. The automatic back-button logic covers any additional worker module pages if they exist in the served HTML.
