import { sendDhanviMessage } from "../services/chatbot-service.js";
import { listenVoice, speakText, stopSpeaking,stopListening } from "../services/languageService.js";

const $ = (id) => document.getElementById(id);

const welcomeMessages = {
    en: "Hello! I'm Dhanvi, your AI HealthBot. Ask me a general health-awareness question. I can help in English, Telugu and Hindi.",
    te: "నమస్కారం! నేను ధన్వి, మీ AI హెల్త్‌బాట్‌ను. ఆరోగ్య అవగాహనకు సంబంధించిన సాధారణ ప్రశ్న అడగండి. నేను తెలుగు, హిందీ మరియు ఆంగ్లంలో సహాయం చేయగలను.",
    hi: "नमस्ते! मैं धन्वी, आपका AI हेल्थबॉट हूँ। स्वास्थ्य-जागरूकता से जुड़ा सामान्य प्रश्न पूछें।",
    ta: "வணக்கம்! நான் தன்வி. பொதுவான சுகாதார விழிப்புணர்வு கேள்விகளை கேளுங்கள்.",
    ml: "നമസ്കാരം! ഞാൻ ധൻവി. പൊതുവായ ആരോഗ്യ ബോധവൽക്കരണ ചോദ്യങ്ങൾ ചോദിക്കാം."
};

const uiText = {
    en: { welcome: "Welcome", thinking: "Dhanvi is preparing an answer…", input: "Enter your health question…", listening: "Listening… Speak now.", mic: "Start voice input", send: "Send message", unavailable: "Voice input is not available in this browser. Please type your question.", voiceError: "Voice input could not be started.", speak: "Listen to response", stop: "Stop speaking", sources: "Sources", noAudio: "Spoken output is not available for this language on this device." },
    te: { welcome: "స్వాగతం", thinking: "ధన్వి సమాధానం సిద్ధం చేస్తోంది…", input: "మీ ఆరోగ్య ప్రశ్నను నమోదు చేయండి…", listening: "వింటున్నాను… ఇప్పుడు మాట్లాడండి.", mic: "వాయిస్ ఇన్‌పుట్ ప్రారంభించండి", send: "సందేశం పంపండి", unavailable: "ఈ బ్రౌజర్‌లో వాయిస్ ఇన్‌పుట్ అందుబాటులో లేదు. దయచేసి మీ ప్రశ్నను టైప్ చేయండి.", voiceError: "వాయిస్ ఇన్‌పుట్ ప్రారంభించలేకపోయాము.", speak: "సమాధానాన్ని వినండి", stop: "మాట్లాడటం ఆపండి", sources: "మూలాలు", noAudio: "ఈ పరికరంలో తెలుగులో మాట్లాడే సౌకర్యం అందుబాటులో లేదు." },
    hi: { welcome: "स्वागत है", thinking: "धन्वी उत्तर तैयार कर रही है…", input: "अपना स्वास्थ्य प्रश्न लिखें…", listening: "सुन रही हूँ… अब बोलें।", mic: "वॉइस इनपुट शुरू करें", send: "संदेश भेजें", unavailable: "वॉइस इनपुट उपलब्ध नहीं है। कृपया प्रश्न लिखें।", voiceError: "वॉइस इनपुट शुरू नहीं हो सका।", speak: "उत्तर सुनें", stop: "बोलना बंद करें", sources: "स्रोत", noAudio: "आवाज़ उपलब्ध नहीं है." },
    ta: { welcome:"வரவேற்கிறோம்", thinking:"தன்வி பதிலைத் தயாரிக்கிறது…", input:"உங்கள் கேள்வியை உள்ளிடவும்…", listening:"கேட்கிறது… பேசவும்.", mic:"குரல் உள்ளீட்டைத் தொடங்கு", send:"அனுப்பு", unavailable:"குரல் உள்ளீடு இல்லை. கேள்வியை தட்டச்சு செய்யவும்.", voiceError:"குரல் உள்ளீட்டைத் தொடங்க முடியவில்லை.", speak:"பதிலைக் கேளுங்கள்", stop:"நிறுத்து", sources:"ஆதாரங்கள்", noAudio:"குரல் கிடைக்கவில்லை." },
    ml: { welcome:"സ്വാഗതം", thinking:"ധൻവി മറുപടി തയ്യാറാക്കുന്നു…", input:"നിങ്ങളുടെ ചോദ്യം നൽകുക…", listening:"കേൾക്കുന്നു… സംസാരിക്കുക.", mic:"വോയ്സ് ഇൻപുട്ട് ആരംഭിക്കുക", send:"അയയ്ക്കുക", unavailable:"വോയ്സ് ഇൻപുട്ട് ലഭ്യമല്ല. ചോദ്യം ടൈപ്പ് ചെയ്യുക.", voiceError:"വോയ്സ് ഇൻപുട്ട് ആരംഭിക്കാനായില്ല.", speak:"മറുപടി കേൾക്കുക", stop:"നിർത്തുക", sources:"ഉറവിടങ്ങൾ", noAudio:"ശബ്ദം ലഭ്യമല്ല." }
};

let selectedLanguage = "en";
let conversation = [];
let isSending = false;
let isListening = false;
let activeSpeakerButton = null;

function appendMessage(role, text, options = {}) {
    const thread = $("dhanvi-chat-thread");
    if (!thread) return;

    const row = document.createElement("div");
    row.className = `dhanvi-message-row ${role === "user" ? "user" : "assistant"}`;

    const avatar = document.createElement("div");
    avatar.className = `dhanvi-message-avatar ${role === "user" ? "user-avatar-icon" : "bot-avatar-icon"}`;
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = role === "user" ? "👤" : "✦";

    const bubble = document.createElement("div");
    bubble.className = `dhanvi-message-bubble ${role === "user" ? "user-bubble" : "assistant-bubble"}`;

    if (role === "assistant") {
        const label = document.createElement("strong");
        label.className = "dhanvi-message-label";
        label.textContent = options.welcome ? uiText[selectedLanguage].welcome : "Dhanvi";
        bubble.appendChild(label);
    }

    const content = document.createElement("p");
    content.className = "dhanvi-message-text";
    content.textContent = text;
    bubble.appendChild(content);

    if (options.translationNotice) {
        const notice = document.createElement("p");
        notice.className = "dhanvi-translation-notice";
        notice.textContent = options.translationNotice;
        bubble.appendChild(notice);
    }

    if (Array.isArray(options.sources) && options.sources.length) {
        const sourceWrap = document.createElement("div");
        sourceWrap.className = "dhanvi-sources";
        const sourceTitle = document.createElement("span");
        sourceTitle.textContent = `${uiText[selectedLanguage].sources}: `;
        sourceWrap.appendChild(sourceTitle);

        options.sources.forEach((source, index) => {
            if (!source || !source.title) return;
            if (index > 0) sourceWrap.appendChild(document.createTextNode(" · "));
            if (source.url && /^https:\/\//i.test(source.url)) {
                const link = document.createElement("a");
                link.href = source.url;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                link.textContent = source.title;
                sourceWrap.appendChild(link);
            } else {
                sourceWrap.appendChild(document.createTextNode(source.title));
            }
        });
        bubble.appendChild(sourceWrap);
    }

    if (role === "assistant" && !options.welcome && !options.typing) {
        const controls = document.createElement("div");
        controls.className = "dhanvi-message-controls";
        const speaker = document.createElement("button");
        speaker.type = "button";
        speaker.className = "dhanvi-speaker-button";
        speaker.textContent = "🔊";
        speaker.setAttribute("aria-label", uiText[selectedLanguage].speak);
        speaker.title = uiText[selectedLanguage].speak;
        const messageLanguage = selectedLanguage;

speaker.addEventListener("click", async () => {
    if (activeSpeakerButton === speaker) {
        stopSpeaking();
        activeSpeakerButton = null;
        speaker.textContent = "🔊";
        speaker.title = uiText[messageLanguage].speak;
        return;
    }

    if (activeSpeakerButton) {
        stopSpeaking();
        activeSpeakerButton.textContent = "🔊";
        activeSpeakerButton.title =
            uiText[messageLanguage].speak;
    }

    activeSpeakerButton = speaker;
    speaker.textContent = "⏹";
    speaker.title = uiText[messageLanguage].stop;

    try {
        await speakText(text, messageLanguage);
    } catch (error) {
        showStatus(error.message, "error");
    } finally {
        if (activeSpeakerButton === speaker) {
            activeSpeakerButton = null;
            speaker.textContent = "🔊";
            speaker.title = uiText[messageLanguage].speak;
        }
    }
});

controls.appendChild(speaker);
        bubble.appendChild(controls);
    }

    row.append(avatar, bubble);
    thread.appendChild(row);
    thread.scrollTop = thread.scrollHeight;
    return row;
}

function showStatus(message, type = "info") {
    const status = $("dhanvi-chat-status");
    if (!status) return;
    status.textContent = message;
    status.className = `dhanvi-chat-status ${type}`;
    status.hidden = !message;
}

function setBusy(busy) {
    isSending = busy;

    const send = $("dhanvi-send-button");
    const input = $("dhanvi-message-input");
    const mic = $("dhanvi-voice-button");
    const clear = $("dhanvi-clear-input-button");
    const newChat = $("dhanvi-clear-button");

    if (send) send.disabled = busy;
    if (input) input.disabled = busy;
    if (mic) mic.disabled = busy || isListening;
    if (clear) clear.disabled = busy;
    if (newChat) newChat.disabled = busy;
}

async function sendMessage(text) {
    const input = $("dhanvi-message-input");
    const message = (text || input?.value || "").trim();

    if (!message || isSending || isListening) return;

    // Keep only previously successful conversation messages.
    const previousHistory = conversation.slice(-6);

    appendMessage("user", message);

    if (input) input.value = "";

    setBusy(true);
    showStatus(uiText[selectedLanguage].thinking, "loading");

    try {
        const result = await sendDhanviMessage({
            message,
            language: selectedLanguage,
            history: previousHistory
        });

        const answer = result.answer ||
            "I couldn't prepare an answer. Please try again.";

        appendMessage("assistant", answer, {
            sources: result.sources,
            translationNotice: result.translation_notice
        });

        // Store only successful exchanges.
        conversation.push(
            { role: "user", content: message },
            { role: "assistant", content: answer }
        );

        // Retain at most six conversation turns.
        conversation = conversation.slice(-12);

        showStatus("");

    } catch (error) {
        showStatus(
            error.message ||
            "Dhanvi is temporarily unavailable. Please try again.",
            "error"
        );
    } finally {
        setBusy(false);
        input?.focus();
    }
}
function clearMessageInput() {
    const input = $("dhanvi-message-input");

    if (!input || isSending) return;

    input.value = "";
    showStatus("");
    input.focus();
}

function resetConversation() {
    conversation = [];
    const thread = $("dhanvi-chat-thread");
    if (thread) thread.replaceChildren();
    appendMessage("assistant", welcomeMessages[selectedLanguage], { welcome: true });
    showStatus("");
}

function updateLanguage(language) {
    selectedLanguage = ["en", "te", "hi", "ta", "ml"].includes(language) ? language : "en";

    const input = $("dhanvi-message-input");

    if (input) {
        input.placeholder = uiText[selectedLanguage].input;

        input.lang = {
            en: "en-IN", te: "te-IN", hi: "hi-IN", ta: "ta-IN", ml: "ml-IN"
        }[selectedLanguage];
    }

    const mic = $("dhanvi-voice-button");

    if (mic) {
        mic.setAttribute("aria-label", uiText[selectedLanguage].mic);
        mic.title = uiText[selectedLanguage].mic;
    }

    const send = $("dhanvi-send-button");

    if (send) {
        send.setAttribute("aria-label", uiText[selectedLanguage].send);
        send.title = uiText[selectedLanguage].send;
    }

    const clear = $("dhanvi-clear-input-button");

    if (clear) {
        clear.setAttribute("aria-label", "Clear message");
        clear.title = "Clear typed message";
    }
}


async function startVoiceInput() {
    // Second click: stop the active recording.
    if (isListening) {
        showStatus("Finishing voice input…", "loading");
        stopListening();
        return;
    }

    if (isSending) return;

    isListening = true;

    const button = $("dhanvi-voice-button");
    const input = $("dhanvi-message-input");
    const clear = $("dhanvi-clear-input-button");
    const send = $("dhanvi-send-button");

    if (button) {
        button.classList.add("listening");
        button.textContent = "■";
        button.setAttribute("aria-label", "Stop voice input");
        button.title = "Stop voice input";
        button.disabled = false;
    }

    if (clear) clear.disabled = true;
    if (send) send.disabled = true;

    showStatus(uiText[selectedLanguage].listening, "loading");

    try {
        const transcript = await listenVoice(selectedLanguage);

        if (!transcript?.trim()) {
            showStatus(
                "No speech was detected. Please try again.",
                "error"
            );
            return;
        }

        const existingText = input?.value.trim() || "";
        const combinedText = existingText
            ? `${existingText} ${transcript.trim()}`
            : transcript.trim();

        if (combinedText.length > 1000) {
            showStatus(
                "Your message is too long. Please shorten it to 1,000 characters.",
                "error"
            );
            return;
        }

        if (input) {
            input.value = combinedText;
            input.focus();
        }

        showStatus("");

    } catch (error) {
        showStatus(
            error.message || uiText[selectedLanguage].voiceError,
            "error"
        );

    } finally {
        isListening = false;

        if (button) {
            button.classList.remove("listening");
            button.textContent = "🎙";
            button.setAttribute("aria-label", uiText[selectedLanguage].mic);
            button.title = uiText[selectedLanguage].mic;
            button.disabled = false;
        }

        if (clear) clear.disabled = false;
        if (send) send.disabled = false;
    }
}

export function initializeChatbot(defaultLanguage = "en") {
    const form = $("dhanvi-chat-form");
    if (!form || form.dataset.initialized === "true") return;
    form.dataset.initialized = "true";

    const languageSelect = $("dhanvi-language");
    updateLanguage(defaultLanguage);
    if (languageSelect) {
        languageSelect.value = selectedLanguage;
        languageSelect.addEventListener("change", () => updateLanguage(languageSelect.value));
    }

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        sendMessage();
    });

    $("dhanvi-voice-button")?.addEventListener("click", startVoiceInput);

$("dhanvi-clear-input-button")?.addEventListener(
    "click",
    clearMessageInput
);

$("dhanvi-clear-button")?.addEventListener(
    "click",
    resetConversation
);

    document.addEventListener("careconnect:language-changed", (event) => {
        const language = event.detail?.language;
        const selector = $("dhanvi-language");
        if (language && selector && [...selector.options].some(option => option.value === language)) {
            selector.value = language;
            updateLanguage(language);
        }
    });
    resetConversation();
}
