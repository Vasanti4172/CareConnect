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
import { initializeWorkerContent } from "../modules/worker-content.js";
import { initializeAdminWorkerContent } from "../modules/admin-worker-content.js";
import { initializeAdmin } from "../modules/admin.js";
import { initializeCareTeamAdmin } from "../modules/care-team-admin.js";
import { initializeCareTeamPatient } from "../modules/care-team-patient.js";
import { initializeFacilities } from "../modules/facilities.js";
import { initializeCaregiverNotifications } from "../modules/caregiver-notifications.js";
import { initializeWorkerCarePlan } from "../modules/worker-care-plan.js";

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
    "worker-notifications": "Caregiver Notifications",
    "worker-content": "Health Content",
    "worker-care-plan": "Consultation & Care Plan",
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
    healthcare_worker: [
        "worker-dashboard",
        "worker-notifications",
        "worker-content",
        "worker-care-plan",
        "profile"
    ],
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

    if (currentUser?.preferred_language) {
        applyUiLanguage(currentUser.preferred_language);
    }

    document.getElementById("sidebar")?.classList.remove("open");

    if (pageName === "dashboard") {
        document.dispatchEvent(new Event("careconnect:dashboard-open"));
    } else if (pageName === "worker-notifications") {
        document.dispatchEvent(new Event("careconnect:worker-notifications-open"));
    } else if (pageName === "worker-content") {
        document.dispatchEvent(new Event("careconnect:worker-content-open"));
    } else if (pageName === "worker-care-plan") {
        document.dispatchEvent(new Event("careconnect:worker-care-plan-open"));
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

    // Dashboard quick-action buttons and other data-go links.
    document.querySelectorAll("[data-go]").forEach((button) => {
        button.addEventListener("click", () => {
            showPage(button.dataset.go);
        });
    });

    // Mobile sidebar menu.
    document.getElementById("menu-button")?.addEventListener("click", () => {
        document.getElementById("sidebar")?.classList.toggle("open");
    });

    // Profile avatar toggle:
    // First click  -> My Profile
    // Second click -> Default landing page for role
    // From another page -> My Profile
    const userAvatar = document.getElementById("user-avatar");

    userAvatar?.addEventListener("click", () => {
        if (currentPageName === "profile") {
            showPage(defaultPageByRole[currentUser?.role] || "dashboard");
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
        hi: "हिन्दी"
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
    const sidebarNav = document.querySelector("#sidebar .sidebar-nav");
    const profileNavLink = sidebarNav?.querySelector('[data-page="profile"]');
    if (sidebarNav && profileNavLink) {
        sidebarNav.appendChild(profileNavLink);
    }

    // Remove any legacy sidebar logout control; sign-out belongs only on My Profile.
    document.getElementById("logout-button")?.remove();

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
    const globalLanguageSelect = document.getElementById("global-language-select");
    if (globalLanguageSelect) {
        globalLanguageSelect.value = ["en", "te", "hi"].includes(user.preferred_language)
            ? user.preferred_language
            : "en";
    }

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
            row.append(strong, document.createTextNode(value ?? "Not available"));
            profile.appendChild(row);
        });
    }

    // Dhanvi is currently enabled for patient accounts only.
    const dhanviNav = document.getElementById("dhanvi-nav-link");
    const dhanviShortcut = document.getElementById("dhanvi-dashboard-shortcut");
    const canUseDhanvi = user.role === "patient";
    if (dhanviNav) dhanviNav.classList.toggle("hidden", !canUseDhanvi);
    if (dhanviShortcut) dhanviShortcut.classList.toggle("hidden", !canUseDhanvi);

    const syncedSelectorIds = [
        "symptom-language",
        "faq-language",
        "guidance-language",
        "emergency-language",
        "education-language",
        "recommendation-language",
        "dhanvi-language",
        "translation-language"
    ];

    // Apply saved language globally and persist changes.
    const globalLanguage = document.getElementById("global-language-selector");
    if (globalLanguage) {
        globalLanguage.value = user.preferred_language || "en";
        if (globalLanguage.dataset.initialized !== "true") {
            globalLanguage.dataset.initialized = "true";
            globalLanguage.addEventListener("change", () => {
                user.preferred_language = globalLanguage.value;
                setGlobalLanguage(globalLanguage.value);
                syncedSelectorIds.forEach((id) => {
                    const control = document.getElementById(id);
                    if (control && [...control.options].some((option) => option.value === globalLanguage.value)) {
                        control.value = globalLanguage.value;
                    }
                    control?.dispatchEvent(new Event("change"));
                });
            });
        }
    }

    // Apply the user's saved language to language selectors.
    syncedSelectorIds.forEach((id) => {
        const selector = document.getElementById(id);
        if (selector && [...selector.options].some((option) => option.value === (user.preferred_language || "en"))) {
            selector.value = user.preferred_language || "en";
        }
    });

    // Display default landing page after successful login.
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
        if (appError) {
            appError.textContent =
                "Your account is inactive. Please contact the administrator.";
            appError.classList.remove("hidden");
        }

        document.getElementById("auth-screen")?.classList.remove("hidden");
        document.getElementById("app-screen")?.classList.add("hidden");
        return;
    }

    renderUser(user);

    if (user.role === "patient") {
        initializeDocuments();
        initializeDocumentProcessing();
        initializeHealthKnowledge();
        initializeMedications();
        initializeEmergency();
        initializeFacilities();
        initializeHealthEducation();
        initializeRecommendations();
        initializeDashboard();
        initializeChatbot(user.preferred_language || "en");
        initializeCareTeamPatient();
        initializeCaregiverNotifications("patient");
    } else if (
        user.role === "healthcare_worker" &&
        user.approval_status === "approved"
    ) {
        initializeWorker();
        initializeWorkerContent();
        initializeWorkerCarePlan();
        initializeCaregiverNotifications("healthcare_worker");
    } else if (user.role === "admin") {
        initializeAdmin();
        initializeCareTeamAdmin();
        initializeAdminWorkerContent();
    } else if (user.role === "healthcare_worker") {
        if (appError) {
            appError.textContent =
                "Your account is awaiting administrator approval.";
            appError.classList.remove("hidden");
        }

        showPage("profile");
    }
}

// ============================================
// PWA INSTALLATION, OFFLINE STATUS AND SERVICE WORKER
// ============================================

let deferredInstallPrompt = null;

function initializePwa() {
    const connectionStatus = document.getElementById("connection-status");
    const installButton = document.getElementById("install-app-button");

    const updateConnectionStatus = () => {
        if (!connectionStatus) return;
        const offline = !navigator.onLine;
        connectionStatus.textContent = offline
            ? "You are offline. The app shell and emergency contact fallback may be available; sign-in, uploads, translation and AI services require a connection."
            : "You are back online.";
        connectionStatus.classList.toggle("hidden", !offline);
    };

    window.addEventListener("online", updateConnectionStatus);
    window.addEventListener("offline", updateConnectionStatus);
    updateConnectionStatus();

    window.addEventListener("beforeinstallprompt", (event) => {
        event.preventDefault();
        deferredInstallPrompt = event;
        if (installButton) installButton.hidden = false;
    });

    installButton?.addEventListener("click", async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        installButton.hidden = true;
    });

    window.addEventListener("appinstalled", () => {
        deferredInstallPrompt = null;
        if (installButton) installButton.hidden = true;
    });

    const secureContext = window.location.protocol === "https:" ||
        ["localhost", "127.0.0.1"].includes(window.location.hostname);
    if (secureContext && "serviceWorker" in navigator) {
        navigator.serviceWorker.register("./service-worker.js", { scope: "./" })
            .catch((error) => console.warn("CareConnect offline support could not be registered:", error));
    }
}

// ============================================
// APPLICATION STARTUP
// ============================================

initializePwa();
initializeNavigation();
initializePublicEmergency();

document.getElementById("global-language-select")?.addEventListener("change", async (event) => {
    const language = event.target.value;
    if (currentUser) currentUser.preferred_language = language;
    await setGlobalLanguage(language);
});

document.getElementById("auth-language-select")?.addEventListener("change", (event) => {
    applyUiLanguage(event.target.value);
});

initializeAuth(initializeApplication);