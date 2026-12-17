
import {
    registerUser,
    loginUser,
    getCurrentUser,
    logoutUser
} from "../services/auth-service.js";

import { getToken, apiRequest } from "../config/api.js";

const authScreen = document.getElementById("auth-screen");
const appScreen = document.getElementById("app-screen");

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");

const authHeading = document.getElementById("auth-heading");
const authDescription = document.getElementById("auth-description");
const authSwitchText = document.getElementById("auth-switch-text");
const authSwitchButton = document.getElementById("auth-switch-button");

const authError = document.getElementById("auth-error");
const authSuccess = document.getElementById("auth-success");

const registerRole = document.getElementById("register-role");
const patientFields = document.getElementById("patient-registration-fields");
const workerFields = document.getElementById("worker-registration-fields");
const registrationLocation = document.getElementById("registration-location-fields");

let isRegisterMode = false;
let authenticationCallback = null;

function showMessage(element, message) {
    element.textContent = message;
    element.classList.remove("hidden");
}

function clearMessages() {
    authError.textContent = "";
    authSuccess.textContent = "";

    authError.classList.add("hidden");
    authSuccess.classList.add("hidden");
}

function updateRegistrationFields() {
    const isWorker = registerRole.value === "healthcare_worker";

    patientFields?.classList.toggle("hidden", isWorker);
    workerFields?.classList.toggle("hidden", !isWorker);
    registrationLocation?.classList.toggle("hidden", isWorker);

    // Hidden role-specific controls must not block form submission.
    ["register-state", "register-district", "register-mandal", "register-village"]
        .forEach((id) => {
            const field = document.getElementById(id);
            if (field) field.required = !isWorker;
        });

    const qualification = document.getElementById("register-qualification");
    const serviceArea = document.getElementById("register-service-area");
    if (qualification) qualification.required = isWorker;
    if (serviceArea) serviceArea.required = isWorker;
}

function setAuthMode(registerMode) {
    isRegisterMode = registerMode;
    clearMessages();

    loginForm.classList.toggle("hidden", registerMode);
    registerForm.classList.toggle("hidden", !registerMode);
    document.getElementById("forgot-password-button")?.classList.toggle("hidden", registerMode);
    document.getElementById("password-reset-panel")?.classList.add("hidden");

    authHeading.textContent = registerMode
        ? "Create your account"
        : "Welcome back";

    authDescription.textContent = registerMode
        ? "Register to request access to CareConnect."
        : "Sign in to continue to CareConnect.";

    authSwitchText.textContent = registerMode
        ? "Already have an account?"
        : "Don't have an account?";

    authSwitchButton.textContent = registerMode
        ? "Sign in"
        : "Register";

    if (registerMode) {
        updateRegistrationFields();
    }
}

function setLoading(form, loading) {
    const button = form.querySelector('button[type="submit"]');

    if (!button) return;

    if (!button.dataset.originalText) {
        button.dataset.originalText = button.textContent;
    }

    button.disabled = loading;
    button.textContent = loading
        ? "Please wait..."
        : button.dataset.originalText;
}

function getValue(id) {
    return document.getElementById(id)?.value.trim() || "";
}

function showApplication(user) {
    authScreen.classList.add("hidden");
    appScreen.classList.remove("hidden");

    if (typeof authenticationCallback === "function") {
        authenticationCallback(user);
    }
}

function showAuthentication() {
    appScreen.classList.add("hidden");
    authScreen.classList.remove("hidden");

    setAuthMode(false);
}

function collectRegistrationData() {
    const role = getValue("register-role");
    const isWorker = role === "healthcare_worker";

    const userData = {
        full_name: getValue("register-name"),
        email: getValue("register-email").toLowerCase(),
        mobile_number: getValue("register-mobile"),
        password: document.getElementById("register-password").value,
        role,
        preferred_language: getValue("register-language"),

        state: isWorker ? null : getValue("register-state"),
        district: isWorker ? null : getValue("register-district"),
        mandal: isWorker ? null : getValue("register-mandal"),
        village: isWorker ? null : getValue("register-village"),

        health_information: isWorker
            ? null
            : getValue("register-health-info") || null,

        qualification: isWorker
            ? getValue("register-qualification")
            : null,

        organization: isWorker
            ? getValue("register-organization") || null
            : null,

        service_area: isWorker
            ? getValue("register-service-area")
            : null
    };

    return userData;
}

export function initializeAuth(onAuthenticated) {
    authenticationCallback = onAuthenticated;


    const resetPanel=document.getElementById("password-reset-panel");
    const requestResetForm=document.getElementById("password-reset-request-form");
    const confirmResetForm=document.getElementById("password-reset-confirm-form");
    const resetStatus=document.getElementById("password-reset-status");
    document.getElementById("forgot-password-button")?.addEventListener("click",()=>{resetPanel?.classList.remove("hidden");loginForm.classList.add("hidden");registerForm.classList.add("hidden");document.getElementById("reset-email").value=getValue("login-email");});
    document.getElementById("password-reset-cancel")?.addEventListener("click",()=>{resetPanel?.classList.add("hidden");setAuthMode(false);});
    requestResetForm?.addEventListener("submit",async e=>{e.preventDefault();resetStatus.textContent="Sending code...";try{await apiRequest("/auth/password-reset/request",{method:"POST",body:JSON.stringify({email:getValue("reset-email")})});confirmResetForm.classList.remove("hidden");resetStatus.textContent="If the account exists, a code has been sent to its registered email. It expires in 10 minutes.";}catch(err){resetStatus.textContent=err.message||"Unable to send reset code.";}});
    confirmResetForm?.addEventListener("submit",async e=>{e.preventDefault();resetStatus.textContent="Updating password...";try{await apiRequest("/auth/password-reset/confirm",{method:"POST",body:JSON.stringify({email:getValue("reset-email"),otp:getValue("reset-otp"),new_password:document.getElementById("reset-new-password").value})});confirmResetForm.reset();confirmResetForm.classList.add("hidden");requestResetForm.reset();resetStatus.textContent="Password updated. Return to sign in.";}catch(err){resetStatus.textContent=err.message||"Unable to reset password.";}});

    authSwitchButton.addEventListener("click", () => {
        setAuthMode(!isRegisterMode);
    });

    // Change registration fields based on selected account type.
    registerRole?.addEventListener("change", updateRegistrationFields);

    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        clearMessages();
        setLoading(loginForm, true);

        const email = getValue("login-email");
        const password = document.getElementById("login-password").value;

        try {
            const user = await loginUser({ email, password });

            loginForm.reset();
            showApplication(user);
        } catch (error) {
            showMessage(
                authError,
                error.message || "Unable to sign in. Please check your details."
            );
        } finally {
            setLoading(loginForm, false);
        }
    });

    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        clearMessages();

        if (!registerForm.reportValidity()) {
            return;
        }

        const userData = collectRegistrationData();

        // Additional client-side mobile validation.
        if (!/^[6-9]\d{9}$/.test(userData.mobile_number)) {
            showMessage(
                authError,
                "Enter a valid 10-digit Indian mobile number."
            );
            return;
        }

        setLoading(registerForm, true);

        try {
            await registerUser(userData);

            registerForm.reset();

            document.getElementById("login-email").value = userData.email;

            updateRegistrationFields();
            setAuthMode(false);

            showMessage(
                authSuccess,
                "Your registration has been submitted successfully. " +
                "Your account is pending administrator approval. " +
                "You can sign in after it is approved."
            );
        } catch (error) {
            showMessage(
                authError,
                error.message || "Registration failed. Please try again."
            );
        } finally {
            setLoading(registerForm, false);
        }
    });

    const handleLogout = () => {
        logoutUser();
        document.dispatchEvent(new Event("careconnect:logout"));
        showAuthentication();
    };

    document.getElementById("profile-logout-button")?.addEventListener("click", handleLogout);
    // Backward compatibility if an older cached page still contains the sidebar button.
    document.getElementById("logout-button")?.addEventListener("click", handleLogout);

    // Restore the authenticated session after a page refresh.
    if (getToken()) {
        getCurrentUser()
            .then((user) => showApplication(user))
            .catch(() => {
                logoutUser();
                showAuthentication();
            });
    } else {
        showAuthentication();
    }
}
