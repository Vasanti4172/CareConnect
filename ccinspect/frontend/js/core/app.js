import { applyUiLanguage, setGlobalLanguage } from "../services/ui-language.js";

import { initializeAuth } from "../modules/auth.js";
import { initializeDocuments } from "../modules/documents.js";
import { initializeDocumentProcessing } from "../modules/document-processing.js";
import { initializeHealthKnowledge } from "../modules/health-knowledge.js";

import { initializeMedications } from "../modules/medications.js";
import { initializeEmergency, initializePublicEmergency } from "../modules/emergency.js";
import { initializeHealthEducation } from "../modules/health-education.js";
import { initializeRecommendations } from "../modules/recommendations.js";
import { initializeDashboard } from "../modules/dashboard.js";
import { initializeChatbot } from "../modules/chatbot.js";
import { initializeWorker } from "../modules/worker.js";
import { initializeAdmin } from "../modules/admin.js";
import { initializeCareTeamAdmin } from "../modules/care-team-admin.js";
import { initializeCareTeamPatient } from "../modules/care-team-patient.js";

// ============================================
// CARECONNECT - APPLICATION CORE
// Navigation, user profile and module setup
// ============================================

const pageTitles = {
    dashboard: "Dashboard",
    chatbot: "Dhanvi AI HealthBot",
    documents: "Documents",
    symptoms: "Symptoms",
    health: "Health Guidance",
    faqs: "FAQs",
    medications: "Medication Reminders",
    emergency: "Emergency Assistance",
    education: "Health Education",
    recommendations: "Recommendations",
    profile: "Profile",
    "worker-dashboard": "Worker Dashboard",
    "admin-dashboard": "Admin Dashboard",
    "admin-users": "User Management",
    "admin-approvals": "Registration Approvals",
    "admin-assignments": "Patient Assignments",
    "admin-knowledge": "Knowledge Review",
};

// Track the currently displayed page.
let currentPageName = null;

let currentUser = null;

const allowedPagesByRole = {
    patient: [
        "dashboard", "chatbot", "documents", "symptoms", "health",
        "faqs", "medications", "emergency", "education",
        "recommendations", "profile"
    ],
    healthcare_worker: ["worker-dashboard", "profile"],
    admin: [
        "admin-dashboard", "admin-users", "admin-approvals",
        "admin-assignments", "admin-knowledge", "profile"
    ]
};

const defaultPageByRole = {
    patient: "dashboard",
    healthcare_worker: "worker-dashboard",
    admin: "admin-dashboard"
};
// ============================================
// PAGE NAVIGATION
// ============================================


function ensureRoleNavigation(user) {
    const dashboardPage = defaultPageByRole[user.role] || "dashboard";

    // A profile link is common to all roles, but it must stay outside the
    // scrollable role-specific navigation list.
    const sidebar = document.getElementById("sidebar");
    sidebar?.querySelectorAll("#logout-button, .logout-button").forEach((node) => node.remove());

    const profileLink = sidebar?.querySelector('[data-page="profile"]');
    const profileHost = sidebar?.querySelector(".sidebar-profile");
    if (profileLink && profileHost && profileLink.parentElement !== profileHost) {
        profileHost.appendChild(profileLink);
    }

    // Give every non-dashboard module a Back to Dashboard control. Existing
    // buttons are retained; missing ones are added without duplication.
    (allowedPagesByRole[user.role] || []).forEach((pageName) => {
        if (pageName === dashboardPage || pageName === "profile") return;

        const section = document.getElementById(`page-${pageName}`);
        if (!section) return;

        const existing = section.querySelector("[data-role-back-button='true'], .module-back-button, .dhanvi-header-back, [data-go]");
        const hasCorrectBack = [...section.querySelectorAll("[data-go]")].some((button) => button.dataset.go === dashboardPage);
        if (hasCorrectBack) return;

        // Avoid treating unrelated quick links as a back button.
        const backButton = document.createElement("button");
        backButton.type = "button";
        backButton.className = "secondary-button module-back-button";
        backButton.dataset.go = dashboardPage;
        backButton.dataset.roleBackButton = "true";
        backButton.textContent = "← Back to Dashboard";
        section.insertBefore(backButton, section.firstChild);
    });

    // Profile's own back action must resolve to the correct role dashboard.
    const profileSection = document.getElementById("page-profile");
    profileSection?.querySelectorAll("[data-go]").forEach((button) => {
        if (button.dataset.go === "dashboard" || button.classList.contains("profile-back-button")) {
            button.dataset.go = dashboardPage;
            button.classList.add("profile-back-button");
        }
    });
}

function showPage(pageName) {
    if (!currentUser) return;

    const allowedPages = allowedPagesByRole[currentUser.role] || [];

    if (!allowedPages.includes(pageName)) {
        pageName = defaultPageByRole[currentUser.role] || "dashboard";
    }

    if (!pageTitles[pageName]) {
        console.error("[CareConnect] Unknown page:", pageName);
        return;
    }

    document.querySelectorAll(".page-section").forEach((section) => {
        section.classList.add("hidden");
        section.hidden = true;
    });

    const selectedPage = document.getElementById(
        pageName.startsWith("page-") ? pageName : `page-${pageName}`
    );

    if (!selectedPage) {
        console.error(`[CareConnect] Page not found: ${pageName}`);
        return;
    }

    selectedPage.classList.remove("hidden");
    selectedPage.hidden = false;

    currentPageName = pageName;

    document.querySelectorAll(".nav-link").forEach((link) => {
        link.classList.toggle("active", link.dataset.page === pageName);
    });

    const heading = document.getElementById("page-heading");

    if (heading) {
        heading.textContent = pageTitles[pageName];
        heading.parentElement?.classList.toggle("hidden", pageName === "chatbot");
    }
    if (currentUser?.preferred_language) applyUiLanguage(currentUser.preferred_language);

    document.getElementById("sidebar")?.classList.remove("open");

    if (pageName === "dashboard") {
        document.dispatchEvent(new Event("careconnect:dashboard-open"));
    }
}



// ============================================
// NAVIGATION EVENT LISTENERS
// ============================================

function initializeNavigation() {

    // Sidebar navigation.
    document.querySelectorAll(".nav-link").forEach((button) => {
        button.addEventListener("click", () => {
            showPage(button.dataset.page);
        });
    });

    // Delegated handling also supports role-aware Back to Dashboard buttons
    // that are added after the application has initialized.
    document.addEventListener("click", (event) => {
        const button = event.target.closest?.("[data-go]");
        if (!button) return;
        showPage(button.dataset.go);
    });

    // Mobile sidebar menu.
    document.getElementById("menu-button")?.addEventListener("click", () => {
        document.getElementById("sidebar")?.classList.toggle("open");
    });

    // Profile avatar toggle:
    // First click  -> My Profile
    // Second click -> Dashboard
    // From another page -> My Profile
    const userAvatar = document.getElementById("user-avatar");

    userAvatar?.addEventListener("click", () => {

        if (currentPageName === "profile") {
            showPage("dashboard");
        } else {
            showPage("profile");
        }

    });
}


// ============================================
// DISPLAY LANGUAGE AND ROLE LABELS
// ============================================

function getLanguageLabel(language) {
    const languages = {
        en: "English",
        te: "తెలుగు",
        hi: "हिन्दీ"
    };

    return languages[language] || "Not available";
}

function getRoleLabel(role) {
    const roles = {
        patient: "Patient",
        healthcare_worker: "Healthcare Worker",
        admin: "Administrator"
    };

    return roles[role] || "Not available";
}


// ============================================
// RENDER LOGGED-IN USER INFORMATION
// ============================================

function renderUser(user) {
    currentUser = user;
    document.querySelectorAll("[data-role]").forEach((link) => {
    link.hidden = link.dataset.role !== user.role;
});
    const name = user.full_name || "Patient";
    const language = getLanguageLabel(user.preferred_language);

    // Dashboard welcome message.
    const welcomeName = document.getElementById("welcome-name");

    if (welcomeName) {
        welcomeName.textContent = name;
    }

    // Header user name.
    const headerName = document.getElementById("header-user-name");

    if (headerName) {
        headerName.textContent = name;
    }

    // Profile avatar initial.
    const avatar = document.getElementById("user-avatar");

    if (avatar) {
        avatar.textContent = name.charAt(0).toUpperCase();
    }

    // Profile information.
    const profile = document.getElementById("profile-details");

    if (profile) {

        const fields = [
            ["Full name", name],
            ["Email address", user.email],
            ["Account type", getRoleLabel(user.role)],
            ["Preferred language", language],
            ["Account status", user.is_active ? "Active" : "Inactive"],
            [
    "Approval status",
    user.role === "admin"
        ? "Administrator"
        : user.approval_status === "approved"
            ? "Approved"
            : user.approval_status === "rejected"
                ? "Rejected"
                : "Awaiting administrator approval"
],
[
    "Contact verification",
    user.is_verified ? "Verified" : "Not verified"
]
        ];

        profile.replaceChildren();

        const heading = document.createElement("h2");
        heading.textContent = "Account information";

        profile.appendChild(heading);

        fields.forEach(([label, value]) => {

            const row = document.createElement("p");
            const strong = document.createElement("strong");

            strong.textContent = `${label}: `;

            row.append(
                strong,
                document.createTextNode(value ?? "Not available")
            );

            profile.appendChild(row);
        });
    }

    // Dhanvi is currently enabled for patient accounts only.
    const dhanviNav = document.getElementById("dhanvi-nav-link");
    const dhanviShortcut = document.getElementById("dhanvi-dashboard-shortcut");
    const canUseDhanvi = user.role === "patient";
    if (dhanviNav) dhanviNav.classList.toggle("hidden", !canUseDhanvi);
    if (dhanviShortcut) dhanviShortcut.classList.toggle("hidden", !canUseDhanvi);

    // Apply saved language globally and persist changes.
    const globalLanguage = document.getElementById("global-language-selector");
    if (globalLanguage) {
        globalLanguage.value = user.preferred_language || "en";
        if (globalLanguage.dataset.initialized !== "true") {
            globalLanguage.dataset.initialized = "true";
            globalLanguage.addEventListener("change", () => {
                user.preferred_language = globalLanguage.value;
                setGlobalLanguage(globalLanguage.value);
                ["symptom-language","faq-language","guidance-language","emergency-language","education-language","recommendation-language","dhanvi-language","translation-language"].forEach(id => {
                    const control = document.getElementById(id);
                    if (control && [...control.options].some(option => option.value === globalLanguage.value)) control.value = globalLanguage.value;
                    control?.dispatchEvent(new Event("change"));
                });
            });
        }
    }

    // Apply the user's saved language to language selectors.
    const languageSelectors = [
        "symptom-language",
        "faq-language",
        "guidance-language",
        "emergency-language",
        "education-language",
        "recommendation-language", "dhanvi-language", "translation-language"
    ];

    languageSelectors.forEach((id) => {

        const selector = document.getElementById(id);

        if (selector) {
            if ([...selector.options].some(option => option.value === (user.preferred_language || "en"))) selector.value = user.preferred_language || "en";
        }
    });

    // Display dashboard after successful login.
    showPage(defaultPageByRole[user.role] || "dashboard");
}


// ============================================
// INITIALIZE APPLICATION MODULES
// ============================================



function initializeApplication(user) {
    currentUser = user;

    const appError = document.getElementById("app-error");
    if (appError) {
        appError.textContent = "";
        appError.classList.add("hidden");
    }

    if (!user.is_active) {
        const appError = document.getElementById("app-error");

        if (appError) {
            appError.textContent =
                "Your account is inactive. Please contact the administrator.";
            appError.classList.remove("hidden");
        }

        document.getElementById("auth-screen")?.classList.remove("hidden");
        document.getElementById("app-screen")?.classList.add("hidden");
        return;
    }

    ensureRoleNavigation(user);
    renderUser(user);

    if (user.role === "patient") {
    initializeDocuments();
    initializeDocumentProcessing();
    initializeHealthKnowledge();
    initializeMedications();
    initializeEmergency();
    initializeHealthEducation();
    initializeRecommendations();
    initializeDashboard();
    initializeChatbot(user.preferred_language || "en");
    initializeCareTeamPatient();

} else if (
    user.role === "healthcare_worker" &&
    user.approval_status === "approved"
) {
    initializeWorker();

} else if (user.role === "admin") {
    initializeAdmin();
    initializeCareTeamAdmin();

} else if (user.role === "healthcare_worker") {
    const appError = document.getElementById("app-error");

    if (appError) {
        appError.textContent =
            "Your account is awaiting administrator approval.";
        appError.classList.remove("hidden");
    }

    showPage("profile");
}
}



// ============================================
// APPLICATION STARTUP
// ============================================

initializeNavigation();
initializePublicEmergency();

initializeAuth(initializeApplication);
