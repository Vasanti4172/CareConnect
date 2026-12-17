import { apiRequest, getToken } from "../config/api.js";

const LANGUAGE_NAMES = { en: "English", te: "తెలుగు", hi: "हिन्दी" };

const NAV = {
    dashboard: { en: "Dashboard", te: "డాష్‌బోర్డ్", hi: "डैशबोर्ड" },
    chatbot: { en: "Dhanvi AI HealthBot", te: "ధన్వి AI ఆరోగ్య సహాయకురాలు", hi: "धन्वी AI हेल्थबॉट" },
    documents: { en: "My Documents", te: "నా వైద్య పత్రాలు", hi: "मेरे चिकित्सा दस्तावेज़" },
    symptoms: { en: "Symptoms", te: "లక్షణాలు", hi: "लक्षण" },
    health: { en: "Health Guidance", te: "ఆరోగ్య మార్గదర్శకం", hi: "स्वास्थ्य मार्गदर्शन" },
    faqs: { en: "FAQs", te: "తరచుగా అడిగే ప్రశ్నలు", hi: "अक्सर पूछे जाने वाले प्रश्न" },
    medications: { en: "Medication Reminders", te: "మందుల రిమైండర్లు", hi: "दवा रिमाइंडर" },
    emergency: { en: "Emergency Assistance", te: "అత్యవసర సహాయం", hi: "आपातकालीन सहायता" },
    education: { en: "Health Education", te: "ఆరోగ్య విద్య", hi: "स्वास्थ्य शिक्षा" },
    recommendations: { en: "Recommendations", te: "సిఫార్సులు", hi: "सुझाव" },
    profile: { en: "My Profile", te: "నా ప్రొఫైల్", hi: "मेरी प्रोफ़ाइल" },
    worker: { en: "Worker Dashboard", te: "ఆరోగ్య కార్యకర్త డాష్‌బోర్డ్", hi: "स्वास्थ्यकर्मी डैशबोर्ड" },
    notifications: { en: "Caregiver Notifications", te: "సంరక్షకుల నోటిఫికేషన్లు", hi: "देखभालकर्ता सूचनाएँ" },
    content: { en: "Health Content", te: "ఆరోగ్య సమాచారం", hi: "स्वास्थ्य सामग्री" },
    admin: { en: "Admin Dashboard", te: "అడ్మిన్ డాష్‌బోర్డ్", hi: "एडमिन डैशबोर्ड" },
    users: { en: "User Management", te: "వినియోగదారుల నిర్వహణ", hi: "उपयोगकर्ता प्रबंधन" },
    approvals: { en: "Registration Approvals", te: "నమోదు ఆమోదాలు", hi: "पंजीकरण अनुमोदन" },
    assignments: { en: "Patient Assignments", te: "రోగి కేటాయింపులు", hi: "मरीज़ असाइनमेंट" },
    knowledge: { en: "Knowledge Review", te: "ఆరోగ్య సమాచార సమీక్ష", hi: "स्वास्थ्य जानकारी की समीक्षा" }
};

const UI = {
    "Healthcare for everyone.": ["అందరికీ ఆరోగ్య సేవలు.", "सभी के लिए स्वास्थ्य सेवा।"],
    "Ask Dhanvi": ["ధన్విని అడగండి", "धन्वी से पूछें"],
    "Your AI HealthBot": ["మీ AI ఆరోగ్య సహాయకుడు", "आपका AI हेल्थबॉट"],
    "Child healthcare": ["పిల్లల ఆరోగ్య సంరక్షణ", "बच्चों की स्वास्थ्य देखभाल"],
    "Elderly care": ["వృద్ధుల సంరక్షణ", "बुज़ुर्गों की देखभाल"],
    "Maternal health": ["మాతృ ఆరోగ్యం", "मातृ स्वास्थ्य"],
    "General health": ["సాధారణ ఆరోగ్యం", "सामान्य स्वास्थ्य"],
    "Choose a question or search to view relevant information.": ["సంబంధిత సమాచారం చూడటానికి ప్రశ్నను ఎంచుకోండి లేదా వెతకండి.", "संबंधित जानकारी देखने के लिए प्रश्न चुनें या खोजें।"],
    "Learn about everyday health awareness, hygiene and prevention.": ["రోజువారీ ఆరోగ్య అవగాహన, పరిశుభ్రత మరియు నివారణ గురించి తెలుసుకోండి.", "दैनिक स्वास्थ्य जागरूकता, स्वच्छता और बचाव के बारे में जानें।"],
    "Simple health information to help you understand symptoms, warning signs and when to seek medical care.": ["లక్షణాలు, హెచ్చరిక సంకేతాలు మరియు వైద్య సహాయం ఎప్పుడు పొందాలో అర్థం చేసుకోవడానికి సులభమైన ఆరోగ్య సమాచారం.", "लक्षण, चेतावनी संकेत और चिकित्सा सहायता कब लें, यह समझने के लिए आसान स्वास्थ्य जानकारी।"],
    "Your healthcare team is assigned by the CareConnect administrator. You can view your assigned worker's details here.": ["మీ ఆరోగ్య బృందాన్ని CareConnect నిర్వాహకుడు కేటాయిస్తారు. మీకు కేటాయించిన కార్యకర్త వివరాలను ఇక్కడ చూడవచ్చు.", "आपकी स्वास्थ्य टीम CareConnect व्यवस्थापक द्वारा तय की जाती है। यहाँ अपने निर्धारित स्वास्थ्यकर्मी का विवरण देखें।"],
    "🎙 Speak your question": ["🎙 మీ ప్రశ్నను మాట్లాడండి", "🎙 अपना प्रश्न बोलें"],
    "Digital PDFs use selectable text directly. Scanned pages and images use the configured Gemini OCR service, with local Tesseract as a fallback when available. Handwriting may be misread; always compare medicine names, strengths and instructions with the original document.": ["డిజిటల్ PDFలలో ఎంపిక చేయగల టెక్స్ట్ నేరుగా తీసుకుంటారు. స్కాన్ చేసిన పేజీలు మరియు చిత్రాల కోసం Gemini OCR ఉపయోగిస్తారు; అందుబాటులో ఉంటే Tesseract ప్రత్యామ్నాయంగా పనిచేస్తుంది. చేతిరాత తప్పుగా చదవబడవచ్చు; మందుల పేర్లు, బలం మరియు సూచనలను అసలు పత్రంతో తప్పనిసరిగా సరిపోల్చండి.", "डिजिटल PDF से चयन योग्य टेक्स्ट सीधे लिया जाता है। स्कैन किए गए पृष्ठों और चित्रों के लिए Gemini OCR और उपलब्ध होने पर Tesseract का उपयोग होता है। हस्तलिखित टेक्स्ट गलत पढ़ा जा सकता है; दवा का नाम, ताकत और निर्देश मूल दस्तावेज़ से अवश्य मिलाएँ।"],
    "Your health information, made easier to understand.": ["మీ ఆరోగ్య సమాచారాన్ని సులభంగా అర్థం చేసుకోండి.", "आपकी स्वास्थ्य जानकारी, अब आसानी से समझें।"],
    "Access your medical documents and health information in a language you understand.": ["మీకు అర్థమయ్యే భాషలో వైద్య పత్రాలు మరియు ఆరోగ్య సమాచారాన్ని పొందండి.", "अपनी समझ की भाषा में चिकित्सा दस्तावेज़ और स्वास्थ्य जानकारी पाएँ।"],
    "Welcome back": ["తిరిగి స్వాగతం", "वापसी पर स्वागत है"],
    "Sign in to continue to CareConnect.": ["CareConnect కొనసాగించడానికి సైన్ ఇన్ చేయండి.", "CareConnect जारी रखने के लिए साइन इन करें।"],
    "Sign in": ["సైన్ ఇన్", "साइन इन करें"],
    "Forgot password?": ["పాస్‌వర్డ్ మర్చిపోయారా?", "पासवर्ड भूल गए?"],
    "Reset your password": ["మీ పాస్‌వర్డ్‌ను రీసెట్ చేయండి", "अपना पासवर्ड रीसेट करें"],
    "Registered email address": ["నమోదు చేసిన ఇమెయిల్ చిరునామా", "पंजीकृत ईमेल पता"],
    "Send email OTP": ["ఇమెయిల్ OTP పంపండి", "ईमेल OTP भेजें"],
    "6-digit OTP": ["6 అంకెల OTP", "6 अंकों का OTP"],
    "New password": ["కొత్త పాస్‌వర్డ్", "नया पासवर्ड"],
    "Update password": ["పాస్‌వర్డ్ నవీకరించండి", "पासवर्ड अपडेट करें"],
    "Back to sign in": ["సైన్ ఇన్‌కు తిరిగి వెళ్లండి", "साइन इन पर वापस जाएँ"],
    "Email address": ["ఇమెయిల్ చిరునామా", "ईमेल पता"],
    "Password": ["పాస్‌వర్డ్", "पासवर्ड"],
    "Full name": ["పూర్తి పేరు", "पूरा नाम"],
    "Mobile number": ["మొబైల్ నంబర్", "मोबाइल नंबर"],
    "10-digit Indian mobile number.": ["10 అంకెల భారతీయ మొబైల్ నంబర్.", "10 अंकों का भारतीय मोबाइल नंबर।"],
    "Minimum 8 characters.": ["కనీసం 8 అక్షరాలు.", "कम से कम 8 अक्षर।"],
    "Account type": ["ఖాతా రకం", "खाता प्रकार"],
    "Preferred language": ["ఇష్టమైన భాష", "पसंदीदा भाषा"],
    "State": ["రాష్ట్రం", "राज्य"],
    "District": ["జిల్లా", "ज़िला"],
    "Mandal": ["మండలం", "मंडल"],
    "Village / Town": ["గ్రామం / పట్టణం", "गाँव / शहर"],
    "Location details": ["ప్రాంత వివరాలు", "स्थान का विवरण"],
    "Basic health information": ["ప్రాథమిక ఆరోగ్య సమాచారం", "बुनियादी स्वास्थ्य जानकारी"],
    "Optional. Share only details that help your care team understand your needs.": ["ఐచ్ఛికం. మీ సంరక్షణ బృందానికి అవసరమైన వివరాలను మాత్రమే పంచుకోండి.", "वैकल्पिक। केवल वही जानकारी साझा करें जो आपकी देखभाल टीम के लिए उपयोगी हो।"],
    "Health conditions, allergies or other relevant information": ["ఆరోగ్య సమస్యలు, అలర్జీలు లేదా ఇతర సంబంధిత సమాచారం", "स्वास्थ्य समस्याएँ, एलर्जी या अन्य ज़रूरी जानकारी"],
    "Professional information": ["వృత్తి వివరాలు", "पेशेवर जानकारी"],
    "Qualification": ["అర్హత", "योग्यता"],
    "Organization / Institution": ["సంస్థ / ఆసుపత్రి", "संगठन / संस्थान"],
    "Service area": ["సేవల ప్రాంతం", "सेवा क्षेत्र"],
    "Account approval required": ["ఖాతా ఆమోదం అవసరం", "खाते की स्वीकृति आवश्यक है"],
    "Your registration goes to the CareConnect administrator for review. You can sign in once approved.": ["మీ నమోదు CareConnect నిర్వాహకుడి సమీక్షకు వెళ్తుంది. ఆమోదం తర్వాత సైన్ ఇన్ చేయవచ్చు.", "आपका पंजीकरण CareConnect व्यवस्थापक की समीक्षा के लिए जाएगा। स्वीकृति के बाद साइन इन कर सकते हैं।"],
    "Submit registration": ["నమోదు సమర్పించండి", "पंजीकरण भेजें"],
    "Don't have an account?": ["ఖాతా లేదా?", "खाता नहीं है?"],
    "Register": ["నమోదు", "रजिस्टर करें"],
    "Need emergency help?": ["అత్యవసర సహాయం కావాలా?", "आपातकालीन सहायता चाहिए?"],
    "For immediate danger in India, call the nationwide emergency number.": ["భారతదేశంలో తక్షణ ప్రమాదం ఉంటే జాతీయ అత్యవసర నంబర్‌కు కాల్ చేయండి.", "भारत में तत्काल खतरे की स्थिति में राष्ट्रीय आपातकालीन नंबर पर कॉल करें।"],
    "Additional emergency contacts will appear here when available.": ["అదనపు అత్యవసర సంప్రదింపు నంబర్లు అందుబాటులో ఉన్నప్పుడు ఇక్కడ కనిపిస్తాయి.", "अतिरिक्त आपातकालीन संपर्क उपलब्ध होने पर यहाँ दिखेंगे।"],
    "← Back to Dashboard": ["← డాష్‌బోర్డ్‌కు తిరిగి వెళ్లండి", "← डैशबोर्ड पर वापस जाएँ"],
    "Your health information stays private.": ["మీ ఆరోగ్య సమాచారం గోప్యంగా ఉంటుంది.", "आपकी स्वास्थ्य जानकारी निजी रहती है।"],
    "Install app": ["యాప్ ఇన్‌స్టాల్ చేయండి", "ऐप इंस्टॉल करें"],
    "YOUR HEALTH, YOUR WAY": ["మీ ఆరోగ్యం, మీ విధంగా", "आपका स्वास्थ्य, आपकी पसंद"],
    "Welcome,": ["స్వాగతం,", "स्वागत है,"],
    "Understand your medical information with confidence.": ["మీ వైద్య సమాచారాన్ని నమ్మకంగా అర్థం చేసుకోండి.", "अपनी चिकित्सा जानकारी को भरोसे के साथ समझें।"],
    "Your health workspace": ["మీ ఆరోగ్య కార్యస్థలం", "आपका स्वास्थ्य कार्यक्षेत्र"],
    "Choose a service to continue.": ["కొనసాగించడానికి ఒక సేవను ఎంచుకోండి.", "आगे बढ़ने के लिए एक सेवा चुनें।"],
    "Medical documents": ["వైద్య పత్రాలు", "चिकित्सा दस्तावेज़"],
    "Upload and manage reports, prescriptions and discharge summaries.": ["రిపోర్టులు, ప్రిస్క్రిప్షన్లు మరియు డిశ్చార్జ్ సారాంశాలను అప్‌లోడ్ చేసి నిర్వహించండి.", "रिपोर्ट, प्रिस्क्रिप्शन और डिस्चार्ज सारांश अपलोड और प्रबंधित करें।"],
    "Open documents": ["పత్రాలు తెరవండి", "दस्तावेज़ खोलें"],
    "Symptoms awareness": ["లక్షణాల అవగాహన", "लक्षणों की जानकारी"],
    "Explore general information about symptoms and warning signs.": ["లక్షణాలు మరియు హెచ్చరిక సంకేతాల గురించి సాధారణ సమాచారం తెలుసుకోండి.", "लक्षणों और चेतावनी संकेतों के बारे में सामान्य जानकारी देखें।"],
    "Explore symptoms": ["లక్షణాలను చూడండి", "लक्षण देखें"],
    "Read health-awareness information and prevention guidance.": ["ఆరోగ్య అవగాహన మరియు నివారణ మార్గదర్శకాలను చదవండి.", "स्वास्थ्य जागरूकता और बचाव संबंधी मार्गदर्शन पढ़ें।"],
    "Explore guidance": ["మార్గదర్శకం చూడండి", "मार्गदर्शन देखें"],
    "View and manage your personally entered medication schedules.": ["మీరు నమోదు చేసిన మందుల షెడ్యూళ్లను చూడండి మరియు నిర్వహించండి.", "अपने द्वारा दर्ज दवा कार्यक्रम देखें और प्रबंधित करें।"],
    "View schedules": ["షెడ్యూళ్లను చూడండి", "कार्यक्रम देखें"],
    "Health FAQs": ["ఆరోగ్య తరచుగా అడిగే ప్రశ్నలు", "स्वास्थ्य संबंधी प्रश्न"],
    "Find answers to common health-awareness questions.": ["సాధారణ ఆరోగ్య ప్రశ్నలకు సమాధానాలు కనుగొనండి.", "सामान्य स्वास्थ्य प्रश्नों के उत्तर पाएँ।"],
    "Explore FAQs": ["ప్రశ్నలను చూడండి", "प्रश्न देखें"],
    "Access emergency contact information and safety guidance.": ["అత్యవసర సంప్రదింపు వివరాలు మరియు భద్రతా మార్గదర్శకాలను పొందండి.", "आपातकालीन संपर्क और सुरक्षा मार्गदर्शन पाएँ।"],
    "View assistance": ["సహాయం చూడండి", "सहायता देखें"],
    "Today's medication schedule": ["ఈరోజు మందుల షెడ్యూల్", "आज की दवा सूची"],
    "Your saved schedules for today.": ["ఈరోజు కోసం మీ సేవ్ చేసిన షెడ్యూళ్లు.", "आज के लिए आपके सहेजे गए कार्यक्रम।"],
    "Manage schedules": ["షెడ్యూళ్లను నిర్వహించండి", "कार्यक्रम प्रबंधित करें"],
    "Recent documents": ["ఇటీవలి పత్రాలు", "हाल के दस्तावेज़"],
    "Your recently uploaded medical documents.": ["మీరు ఇటీవల అప్‌లోడ్ చేసిన వైద్య పత్రాలు.", "आपके हाल ही में अपलोड किए गए चिकित्सा दस्तावेज़।"],
    "View all": ["అన్నీ చూడండి", "सभी देखें"],
    "Your documents will appear here.": ["మీ పత్రాలు ఇక్కడ కనిపిస్తాయి.", "आपके दस्तावेज़ यहाँ दिखेंगे।"],
    "My medical documents": ["నా వైద్య పత్రాలు", "मेरे चिकित्सा दस्तावेज़"],
    "Securely upload and manage your medical information.": ["మీ వైద్య సమాచారాన్ని సురక్షితంగా అప్‌లోడ్ చేసి నిర్వహించండి.", "अपनी चिकित्सा जानकारी सुरक्षित रूप से अपलोड और प्रबंधित करें।"],
    "Upload a document": ["పత్రాన్ని అప్‌లోడ్ చేయండి", "दस्तावेज़ अपलोड करें"],
    "Supported formats: PDF, PNG, JPG and JPEG. Maximum size: 5 MB.": ["అనుమతించబడిన ఫార్మాట్‌లు: PDF, PNG, JPG, JPEG. గరిష్ఠ పరిమాణం: 5 MB.", "समर्थित फ़ॉर्मेट: PDF, PNG, JPG और JPEG। अधिकतम आकार: 5 MB।"],
    "Document category": ["పత్రం రకం", "दस्तावेज़ श्रेणी"],
    "Prescription": ["ప్రిస్క్రిప్షన్", "प्रिस्क्रिप्शन"],
    "Discharge summary": ["డిశ్చార్జ్ సారాంశం", "डिस्चार्ज सारांश"],
    "Medical report": ["వైద్య నివేదిక", "चिकित्सा रिपोर्ट"],
    "Other": ["ఇతర", "अन्य"],
    "Choose document": ["పత్రాన్ని ఎంచుకోండి", "दस्तावेज़ चुनें"],
    "Upload document": ["పత్రాన్ని అప్‌లోడ్ చేయండి", "दस्तावेज़ अपलोड करें"],
    "Uploaded documents": ["అప్‌లోడ్ చేసిన పత్రాలు", "अपलोड किए गए दस्तावेज़"],
    "Only documents belonging to your account are shown.": ["మీ ఖాతాకు చెందిన పత్రాలు మాత్రమే చూపబడతాయి.", "केवल आपके खाते के दस्तावेज़ दिखाए जाते हैं।"],
    "DOCUMENT WORKSPACE": ["పత్రాల విభాగం", "दस्तावेज़ कार्यक्षेत्र"],
    "Close": ["మూసివేయండి", "बंद करें"],
    "Extract text / OCR": ["టెక్స్ట్ తీసుకోండి / OCR", "टेक्स्ट निकालें / OCR"],
    "Identify medical information": ["వైద్య సమాచారాన్ని గుర్తించండి", "चिकित्सा जानकारी पहचानें"],
    "Simplify text": ["టెక్స్ట్‌ను సులభం చేయండి", "टेक्स्ट सरल करें"],
    "Translate extracted text / summary": ["తీసిన టెక్స్ట్ / సారాంశాన్ని అనువదించండి", "निकाले गए टेक्स्ट / सारांश का अनुवाद करें"],
    "Translate": ["అనువదించండి", "अनुवाद करें"],
    "Create concise summary": ["సంక్షిప్త సారాంశం రూపొందించండి", "संक्षिप्त सारांश बनाएँ"],
    "🔊 Listen to summary": ["🔊 సారాంశం వినండి", "🔊 सारांश सुनें"],
    "Understand Your Symptoms": ["మీ లక్షణాలను అర్థం చేసుకోండి", "अपने लक्षणों को समझें"],
    "What are you experiencing?": ["మీకు ఏ సమస్య కనిపిస్తోంది?", "आपको क्या परेशानी हो रही है?"],
    "Search using a symptom or choose a common topic below.": ["లక్షణాన్ని టైప్ చేయండి లేదా క్రింద సాధారణ అంశాన్ని ఎంచుకోండి.", "लक्षण लिखें या नीचे दिए गए सामान्य विषय चुनें।"],
    "Enter a symptom or health topic": ["లక్షణం లేదా ఆరోగ్య అంశాన్ని నమోదు చేయండి", "लक्षण या स्वास्थ्य विषय लिखें"],
    "Search": ["వెతకండి", "खोजें"],
    "Common topics": ["సాధారణ అంశాలు", "सामान्य विषय"],
    "Health information": ["ఆరోగ్య సమాచారం", "स्वास्थ्य जानकारी"],
    "Information is for awareness and does not replace professional medical advice.": ["ఈ సమాచారం అవగాహన కోసం మాత్రమే; వైద్య నిపుణుల సలహాకు ప్రత్యామ్నాయం కాదు.", "यह जानकारी जागरूकता के लिए है और पेशेवर चिकित्सा सलाह का विकल्प नहीं है।"],
    "Explore health guidance": ["ఆరోగ్య మార్గదర్శకాలను చూడండి", "स्वास्थ्य मार्गदर्शन देखें"],
    "Select your language and explore available topics.": ["మీ భాషను ఎంచుకుని అందుబాటులో ఉన్న అంశాలను చూడండి.", "अपनी भाषा चुनें और उपलब्ध विषय देखें।"],
    "Frequently Asked Questions": ["తరచుగా అడిగే ప్రశ్నలు", "अक्सर पूछे जाने वाले प्रश्न"],
    "Find simple answers to common health questions.": ["సాధారణ ఆరోగ్య ప్రశ్నలకు సులభమైన సమాధానాలు కనుగొనండి.", "सामान्य स्वास्थ्य प्रश्नों के आसान उत्तर पाएँ।"],
    "What would you like to know?": ["మీరు ఏమి తెలుసుకోవాలనుకుంటున్నారు?", "आप क्या जानना चाहते हैं?"],
    "Choose your language and ask a health-related question.": ["మీ భాషను ఎంచుకుని ఆరోగ్య సంబంధిత ప్రశ్న అడగండి.", "अपनी भाषा चुनें और स्वास्थ्य से जुड़ा प्रश्न पूछें।"],
    "Enter your question": ["మీ ప్రశ్నను నమోదు చేయండి", "अपना प्रश्न लिखें"],
    "Search answers": ["సమాధానాలను వెతకండి", "उत्तर खोजें"],
    "Common questions": ["సాధారణ ప్రశ్నలు", "सामान्य प्रश्न"],
    "Answers": ["సమాధానాలు", "उत्तर"],
    "Manage schedules using the instructions provided by your healthcare professional.": ["మీ ఆరోగ్య నిపుణుడు ఇచ్చిన సూచనల ప్రకారం మందుల షెడ్యూళ్లను నిర్వహించండి.", "अपने स्वास्थ्यकर्मी के निर्देशों के अनुसार दवा कार्यक्रम प्रबंधित करें।"],
    "Add a medication schedule": ["మందుల షెడ్యూల్ జోడించండి", "दवा का कार्यक्रम जोड़ें"],
    "Medicine name": ["మందు పేరు", "दवा का नाम"],
    "Instructions (optional)": ["సూచనలు (ఐచ్ఛికం)", "निर्देश (वैकल्पिक)"],
    "Reminder times": ["రిమైండర్ సమయాలు", "रिमाइंडर समय"],
    "Enter times in 24-hour format, separated by commas. Example: 08:00, 14:00, 20:00.": ["సమయాలను 24 గంటల ఫార్మాట్‌లో కామాలతో వేరు చేసి నమోదు చేయండి. ఉదాహరణ: 08:00, 14:00, 20:00.", "समय 24-घंटे के फ़ॉर्मेट में कॉमा से अलग करके लिखें। उदाहरण: 08:00, 14:00, 20:00।"],
    "Start date": ["ప్రారంభ తేదీ", "शुरू होने की तारीख"],
    "End date (optional)": ["ముగింపు తేదీ (ఐచ్ఛికం)", "समाप्ति तिथि (वैकल्पिक)"],
    "Save schedule": ["షెడ్యూల్ సేవ్ చేయండి", "कार्यक्रम सहेजें"],
    "Enable reminders on this device": ["ఈ పరికరంలో రిమైండర్‌లను ప్రారంభించండి", "इस डिवाइस पर रिमाइंडर चालू करें"],
    "Daily medication activity": ["రోజువారీ మందుల వివరాలు", "दैनिक दवा गतिविधि"],
    "Choose a date to view each scheduled dose and record its status.": ["ప్రతి మోతాదు వివరాలు చూడటానికి తేదీని ఎంచుకుని స్థితిని నమోదు చేయండి.", "हर निर्धारित खुराक देखने और उसकी स्थिति दर्ज करने के लिए तारीख चुनें।"],
    "Select date": ["తేదీ ఎంచుకోండి", "तारीख चुनें"],
    "Your medication schedules": ["మీ మందుల షెడ్యూళ్లు", "आपके दवा कार्यक्रम"],
    "Medication history": ["మందుల చరిత్ర", "दवा इतिहास"],
    "Review previously recorded medication activity.": ["గతంలో నమోదు చేసిన మందుల వివరాలను చూడండి.", "पहले दर्ज की गई दवा गतिविधि देखें।"],
    "Emergency assistance": ["అత్యవసర సహాయం", "आपातकालीन सहायता"],
    "Need urgent help?": ["తక్షణ సహాయం కావాలా?", "तत्काल सहायता चाहिए?"],
    "Call 112": ["112కు కాల్ చేయండి", "112 पर कॉल करें"],
    "Nearby healthcare facilities": ["సమీప ఆరోగ్య కేంద్రాలు", "आस-पास के स्वास्थ्य केंद्र"],
    "Use your device location to find mapped hospitals and clinics nearby.": ["మీ పరికరం లొకేషన్ ఉపయోగించి సమీప ఆసుపత్రులు మరియు క్లినిక్‌లను కనుగొనండి.", "अपने डिवाइस की लोकेशन से आस-पास के अस्पताल और क्लिनिक खोजें।"],
    "Find facilities near me": ["నా దగ్గర ఆరోగ్య కేంద్రాలను కనుగొనండి", "मेरे पास स्वास्थ्य केंद्र खोजें"],
    "Contact your caregiver": ["మీ సంరక్షకుడిని సంప్రదించండి", "अपने देखभालकर्ता से संपर्क करें"],
    "Send a help request": ["సహాయం కోరండి", "सहायता अनुरोध भेजें"],
    "Health education": ["ఆరోగ్య విద్య", "स्वास्थ्य शिक्षा"],
    "Explore information for maternal health, child healthcare and older adults.": ["మాతృ ఆరోగ్యం, పిల్లల ఆరోగ్యం మరియు వృద్ధుల సంరక్షణ గురించి తెలుసుకోండి.", "मातृ स्वास्थ्य, बच्चों की देखभाल और बुज़ुर्गों के स्वास्थ्य की जानकारी देखें।"],
    "Choose a topic": ["అంశాన్ని ఎంచుకోండి", "विषय चुनें"],
    "All topics": ["అన్ని అంశాలు", "सभी विषय"],
    "Explore topics": ["అంశాలను చూడండి", "विषय देखें"],
    "Explore topic": ["అంశాన్ని చూడండి", "विषय देखें"],
    "Key points": ["ముఖ్యమైన విషయాలు", "मुख्य बातें"],
    "When to seek medical help": ["వైద్య సహాయం ఎప్పుడు పొందాలి", "चिकित्सा सहायता कब लें"],
    "Information sources": ["సమాచార వనరులు", "जानकारी के स्रोत"],
    "Reference source": ["సూచన మూలం", "संदर्भ स्रोत"],
    "Original content language": ["అసలు కంటెంట్ భాష", "मूल सामग्री की भाषा"],
    "Sources": ["మూలాలు", "स्रोत"],
    "Warning signs": ["హెచ్చరిక సంకేతాలు", "चेतावनी संकेत"],
    "What to do": ["ఏం చేయాలి", "क्या करें"],
    "This information is specifically about children.": ["ఈ సమాచారం ప్రత్యేకంగా పిల్లల కోసం.", "यह जानकारी विशेष रूप से बच्चों के लिए है।"],
    "Translation status: pending language review.": ["అనువాదం భాషా సమీక్ష కోసం వేచి ఉంది.", "अनुवाद भाषा समीक्षा की प्रतीक्षा में है।"],
    "General health-awareness information only. It is not a diagnosis or a substitute for advice from a qualified healthcare professional.": ["ఇది సాధారణ ఆరోగ్య అవగాహన సమాచారం మాత్రమే. ఇది వ్యాధి నిర్ధారణ లేదా అర్హత కలిగిన వైద్య నిపుణుడి సలహాకు ప్రత్యామ్నాయం కాదు.", "यह केवल सामान्य स्वास्थ्य जागरूकता जानकारी है। यह निदान या योग्य स्वास्थ्यकर्मी की सलाह का विकल्प नहीं है।"],
    "🔊 Listen": ["🔊 వినండి", "🔊 सुनें"],
    "■ Stop": ["■ ఆపండి", "■ रोकें"],
    "⏹ Stop speaking": ["⏹ మాట్లాడటం ఆపండి", "⏹ बोलना रोकें"],
    "⏹ Stop translation": ["⏹ అనువాదం ఆపండి", "⏹ अनुवाद रोकें"],
    "🔊 Listen to translation": ["🔊 అనువాదం వినండి", "🔊 अनुवाद सुनें"],
    "Sending a medication support alert...": ["మందుల సహాయం అలర్ట్ పంపుతోంది...", "दवा सहायता अलर्ट भेजा जा रहा है..."],
    "Medication support request": ["మందుల సహాయం అభ్యర్థన", "दवा सहायता अनुरोध"],
    "Patient help request": ["రోగి సహాయం అభ్యర్థన", "मरीज़ सहायता अनुरोध"],
    "No caregiver alerts yet.": ["ఇంకా సంరక్షకుల అలర్ట్‌లు లేవు.", "अभी तक कोई देखभालकर्ता अलर्ट नहीं है।"],
    "Mark as read": ["చదివినట్లు గుర్తించండి", "पढ़ा हुआ चिह्नित करें"],
    "Browser notifications are enabled while CareConnect is open.": ["CareConnect తెరిచి ఉన్నప్పుడు బ్రౌజర్ నోటిఫికేషన్లు ప్రారంభించబడ్డాయి.", "CareConnect खुला रहने पर ब्राउज़र सूचनाएँ चालू हैं।"],
    "Allow location access to find nearby mapped facilities.": ["సమీప ఆరోగ్య కేంద్రాలను కనుగొనడానికి లొకేషన్ అనుమతించండి.", "आस-पास के स्वास्थ्य केंद्र खोजने के लिए लोकेशन की अनुमति दें।"],
    "Searching nearby hospitals and clinics...": ["సమీప ఆసుపత్రులు మరియు క్లినిక్‌లను వెతుకుతోంది...", "आस-पास के अस्पताल और क्लिनिक खोजे जा रहे हैं..."],
    "No mapped facilities were found in this area. Try a larger map search or contact local health services.": ["ఈ ప్రాంతంలో మ్యాప్‌లో నమోదు చేసిన ఆరోగ్య కేంద్రాలు కనబడలేదు. మ్యాప్‌లో విస్తృతంగా వెతకండి లేదా స్థానిక ఆరోగ్య సేవలను సంప్రదించండి.", "इस क्षेत्र में मैप पर कोई स्वास्थ्य केंद्र नहीं मिला। बड़े क्षेत्र में खोजें या स्थानीय स्वास्थ्य सेवाओं से संपर्क करें।"],
    "Open nearby hospitals in Google Maps": ["Google Mapsలో సమీప ఆసుపత్రులను తెరవండి", "Google Maps में आस-पास के अस्पताल खोलें"],
    "Translated emergency information: pending language review.": ["అనువదించిన అత్యవసర సమాచారం భాషా సమీక్ష కోసం వేచి ఉంది.", "अनुवादित आपातकालीन जानकारी भाषा समीक्षा की प्रतीक्षा में है।"],
    "Emergency details are shown in English because a reviewed translation is not available. Call 112 for immediate danger.": ["సమీక్షించిన అనువాదం అందుబాటులో లేనందున అత్యవసర వివరాలు ఆంగ్లంలో చూపబడుతున్నాయి. తక్షణ ప్రమాదంలో 112కు కాల్ చేయండి.", "समीक्षा किया हुआ अनुवाद उपलब्ध न होने के कारण आपातकालीन विवरण अंग्रेज़ी में हैं। तत्काल खतरे में 112 पर कॉल करें।"],
    "Recommendations": ["సిఫార్సులు", "सुझाव"],
    "Discover educational topics based on your interests.": ["మీ ఆసక్తుల ఆధారంగా విద్యా అంశాలను తెలుసుకోండి.", "अपनी रुचि के आधार पर शैक्षिक विषय खोजें।"],
    "Select the topics you would like to explore.": ["మీరు తెలుసుకోవాలనుకునే అంశాలను ఎంచుకోండి.", "जिन विषयों को देखना चाहते हैं, उन्हें चुनें।"],
    "Show recommendations": ["సిఫార్సులను చూపించండి", "सुझाव दिखाएँ"],
    "CARECONNECT HEALTH ASSISTANT": ["CARECONNECT ఆరోగ్య సహాయకుడు", "CARECONNECT स्वास्थ्य सहायक"],
    "Simple health information in a language you understand.": ["మీకు అర్థమయ్యే భాషలో సులభమైన ఆరోగ్య సమాచారం.", "आपकी समझ की भाषा में आसान स्वास्थ्य जानकारी।"],
    "New chat": ["కొత్త చాట్", "नई चैट"],
    "Enter your health question": ["మీ ఆరోగ్య ప్రశ్నను నమోదు చేయండి", "अपना स्वास्थ्य प्रश्न लिखें"],
    "My profile": ["నా ప్రొఫైల్", "मेरी प्रोफ़ाइल"],
    "View your CareConnect account information.": ["మీ CareConnect ఖాతా వివరాలను చూడండి.", "अपने CareConnect खाते की जानकारी देखें।"],
    "My Healthcare Team": ["నా ఆరోగ్య బృందం", "मेरी स्वास्थ्य टीम"],
    "Account actions": ["ఖాతా చర్యలు", "खाता कार्रवाइयाँ"],
    "Sign out of your CareConnect account on this device.": ["ఈ పరికరంలో మీ CareConnect ఖాతా నుండి సైన్ అవుట్ చేయండి.", "इस डिवाइस पर अपने CareConnect खाते से साइन आउट करें।"],
    "Log out": ["లాగ్ అవుట్", "लॉग आउट"],
    "Shared patients": ["అనుమతి ఇచ్చిన రోగులు", "साझा किए गए मरीज़"],
    "Only patients who have granted you access appear here.": ["మీకు అనుమతి ఇచ్చిన రోగులు మాత్రమే ఇక్కడ కనిపిస్తారు.", "केवल वे मरीज़ यहाँ दिखेंगे जिन्होंने आपको पहुँच दी है।"],
    "Caregiver notifications": ["సంరక్షకుల నోటిఫికేషన్లు", "देखभालकर्ता सूचनाएँ"],
    "Only alerts enabled by assigned patients with active consent appear here.": ["క్రియాశీల అనుమతితో కేటాయించిన రోగులు ప్రారంభించిన అలర్ట్‌లు మాత్రమే ఇక్కడ కనిపిస్తాయి.", "यहाँ केवल सक्रिय सहमति वाले आवंटित मरीज़ों के अलर्ट दिखेंगे।"],
    "Enable browser notifications": ["బ్రౌజర్ నోటిఫికేషన్లను ప్రారంభించండి", "ब्राउज़र सूचनाएँ चालू करें"],
    "Health content": ["ఆరోగ్య సమాచారం", "स्वास्थ्य सामग्री"],
    "Submit general, source-referenced health-awareness material for administrator review. Do not submit patient-identifying information, diagnoses or individual treatment instructions.": ["సాధారణ ఆరోగ్య అవగాహన సమాచారాన్ని మూలాలతో నిర్వాహక సమీక్షకు పంపండి. రోగిని గుర్తించే వివరాలు, నిర్ధారణలు లేదా వ్యక్తిగత చికిత్స సూచనలు పంపవద్దు.", "सामान्य स्वास्थ्य जागरूकता सामग्री स्रोत सहित व्यवस्थापक समीक्षा के लिए भेजें। मरीज़ की पहचान, निदान या व्यक्तिगत उपचार निर्देश न भेजें।"],
    "Title": ["శీర్షిక", "शीर्षक"],
    "Topic": ["అంశం", "विषय"],
    "Child health": ["పిల్లల ఆరోగ్యం", "बच्चों का स्वास्थ्य"],
    "Content language": ["కంటెంట్ భాష", "सामग्री की भाषा"],
    "Short summary": ["చిన్న సారాంశం", "संक्षिप्त सारांश"],
    "Educational content": ["విద్యా సమాచారం", "शैक्षिक सामग्री"],
    "Reference source URL": ["మూలం URL", "स्रोत URL"],
    "Submit for admin review": ["నిర్వాహక సమీక్షకు పంపండి", "व्यवस्थापक समीक्षा के लिए भेजें"],
    "My submissions": ["నా సమర్పణలు", "मेरी प्रस्तुतियाँ"],
    "Refresh submissions": ["సమర్పణలను రిఫ్రెష్ చేయండి", "प्रस्तुतियाँ रीफ़्रेश करें"],
    "CareConnect overview": ["CareConnect అవలోకనం", "CareConnect अवलोकन"],
    "Monitor registrations, accounts, care assignments and health content.": ["నమోదులు, ఖాతాలు, సంరక్షణ కేటాయింపులు మరియు ఆరోగ్య సమాచారాన్ని పర్యవేక్షించండి.", "पंजीकरण, खाते, देखभाल असाइनमेंट और स्वास्थ्य सामग्री देखें।"],
    "Total accounts": ["మొత్తం ఖాతాలు", "कुल खाते"],
    "Pending registrations": ["పెండింగ్ నమోదులు", "लंबित पंजीकरण"],
    "Active patient assignments": ["క్రియాశీల రోగి కేటాయింపులు", "सक्रिय मरीज़ असाइनमेंट"],
    "Manage users": ["వినియోగదారులను నిర్వహించండి", "उपयोगकर्ता प्रबंधित करें"],
    "Review registrations": ["నమోదులను సమీక్షించండి", "पंजीकरण की समीक्षा करें"],
    "Manage assignments": ["కేటాయింపులను నిర్వహించండి", "असाइनमेंट प्रबंधित करें"],
    "Review health content": ["ఆరోగ్య సమాచారాన్ని సమీక్షించండి", "स्वास्थ्य सामग्री की समीक्षा करें"],
    "User management": ["వినియోగదారుల నిర్వహణ", "उपयोगकर्ता प्रबंधन"],
    "Create an account": ["ఖాతా సృష్టించండి", "खाता बनाएँ"],
    "Create accounts, update profile details, activate or deactivate access, and archive accounts safely.": ["ఖాతాలను సృష్టించండి, ప్రొఫైల్ వివరాలను నవీకరించండి, యాక్సెస్‌ను ప్రారంభించండి లేదా నిలిపివేయండి, ఖాతాలను సురక్షితంగా ఆర్కైవ్ చేయండి.", "खाते बनाएँ, प्रोफ़ाइल विवरण अपडेट करें, पहुँच चालू या बंद करें और खातों को सुरक्षित रूप से संग्रहित करें।"],
    "All user accounts": ["అన్ని వినియోగదారు ఖాతాలు", "सभी उपयोगकर्ता खाते"],
    "Refresh users": ["వినియోగదారులను రిఫ్రెష్ చేయండి", "उपयोगकर्ताओं को रीफ़्रेश करें"],
    "Registration approvals": ["నమోదు ఆమోదాలు", "पंजीकरण अनुमोदन"],
    "Refresh registrations": ["నమోదులను రిఫ్రెష్ చేయండి", "पंजीकरण रीफ़्रेश करें"],
    "Patient assignments": ["రోగి కేటాయింపులు", "मरीज़ असाइनमेंट"],
    "Knowledge review": ["ఆరోగ్య సమాచార సమీక్ష", "स्वास्थ्य जानकारी की समीक्षा"],
    "Refresh content": ["కంటెంట్‌ను రిఫ్రెష్ చేయండి", "सामग्री रीफ़्रेश करें"],
    "Loading pending registrations...": ["పెండింగ్ నమోదులు లోడ్ అవుతున్నాయి...", "लंबित पंजीकरण लोड हो रहे हैं..."],
    "Refresh": ["రిఫ్రెష్", "रीफ़्रेश"],
    "Patient": ["రోగి", "मरीज़"],
    "Healthcare Worker": ["ఆరోగ్య కార్యకర్త", "स्वास्थ्यकर्मी"],
    "Administration": ["నిర్వహణ", "प्रशासन"],
    "Healthcare worker workspace": ["ఆరోగ్య కార్యకర్త విభాగం", "स्वास्थ्यकर्मी कार्यक्षेत्र"],
    "Caregiver Notifications": ["సంరక్షకుల నోటిఫికేషన్లు", "देखभालकर्ता सूचनाएँ"],
    "Health Content": ["ఆరోగ్య సమాచారం", "स्वास्थ्य सामग्री"],
    "Listen": ["వినండి", "सुनें"],
    "Stop": ["ఆపండి", "रोकें"],
    "Listen to this answer": ["ఈ సమాధానాన్ని వినండి", "यह उत्तर सुनें"],
    "Stop playback": ["ప్లేబ్యాక్ ఆపండి", "प्लेबैक रोकें"],
    "Interface language": ["ఇంటర్‌ఫేస్ భాష", "इंटरफ़ेस भाषा"],
    "Choose language": ["భాషను ఎంచుకోండి", "भाषा चुनें"],
    "Choose your language": ["మీ భాషను ఎంచుకోండి", "अपनी भाषा चुनें"],
    "Health guidance": ["ఆరోగ్య మార్గదర్శకం", "स्वास्थ्य मार्गदर्शन"],
    "Medication reminders": ["మందుల రిమైండర్లు", "दवा रिमाइंडर"],
    "Emergency assistance": ["అత్యవసర సహాయం", "आपातकालीन सहायता"],
    "Caregiver Notifications": ["సంరక్షకుల నోటిఫికేషన్లు", "देखभालकर्ता सूचनाएँ"],
    "Health Content": ["ఆరోగ్య సమాచారం", "स्वास्थ्य सामग्री"],
    "User Management": ["వినియోగదారుల నిర్వహణ", "उपयोगकर्ता प्रबंधन"],
    "Registration Approvals": ["నమోదు ఆమోదాలు", "पंजीकरण अनुमोदन"],
    "Patient Assignments": ["రోగి కేటాయింపులు", "मरीज़ असाइनमेंट"],
    "Knowledge Review": ["ఆరోగ్య సమాచార సమీక్ష", "स्वास्थ्य जानकारी की समीक्षा"],
    "Healthcare worker workspace": ["ఆరోగ్య కార్యకర్త విభాగం", "स्वास्थ्यकर्मी कार्यक्षेत्र"],
    "Today's medication schedule": ["ఈరోజు మందుల షెడ్యూల్", "आज की दवा सूची"],
    "Loading today's medication schedules...": ["ఈరోజు మందుల షెడ్యూళ్లు లోడ్ అవుతున్నాయి...", "आज की दवा सूची लोड हो रही है..."],
    "Loading your documents...": ["మీ పత్రాలు లోడ్ అవుతున్నాయి...", "आपके दस्तावेज़ लोड हो रहे हैं..."],
    "Loading profile...": ["ప్రొఫైల్ లోడ్ అవుతోంది...", "प्रोफ़ाइल लोड हो रही है..."],
    "Loading your healthcare team...": ["మీ ఆరోగ్య బృందం లోడ్ అవుతోంది...", "आपकी स्वास्थ्य टीम लोड हो रही है..."],
    "Your schedules will appear here.": ["మీ షెడ్యూళ్లు ఇక్కడ కనిపిస్తాయి.", "आपके कार्यक्रम यहाँ दिखेंगे।"],
    "Your medication history will appear here.": ["మీ మందుల చరిత్ర ఇక్కడ కనిపిస్తుంది.", "आपका दवा इतिहास यहाँ दिखेगा।"],
    "Only schedules belonging to your account are displayed.": ["మీ ఖాతాకు చెందిన షెడ్యూళ్లు మాత్రమే చూపబడతాయి.", "केवल आपके खाते के कार्यक्रम दिखाए जाते हैं।"],
    "Only schedules belonging to your account are displayed.": ["మీ ఖాతాకు చెందిన షెడ్యూళ్లు మాత్రమే చూపబడతాయి.", "केवल आपके खाते के कार्यक्रम दिखाए जाते हैं।"],
    "Notifications are shown while CareConnect is open. They are not sent by SMS and may not appear after the app is closed.": ["CareConnect తెరిచి ఉన్నప్పుడు మాత్రమే నోటిఫికేషన్లు కనిపిస్తాయి. ఇవి SMS ద్వారా పంపబడవు; యాప్ మూసిన తర్వాత కనిపించకపోవచ్చు.", "CareConnect खुला रहने पर सूचनाएँ दिखती हैं। ये SMS से नहीं भेजी जातीं और ऐप बंद होने पर नहीं दिख सकतीं।"],
    "You can record a dose as Taken or Skipped after its scheduled time.": ["నిర్దేశిత సమయం తర్వాత మోతాదును తీసుకున్నట్లు లేదా వదిలేసినట్లు నమోదు చేయవచ్చు.", "निर्धारित समय के बाद खुराक को लिया या छोड़ा हुआ दर्ज कर सकते हैं।"],
    "CARE SUPPORT": ["సంరక్షణ సహాయం", "देखभाल सहायता"],
    "Need help with your medicines?": ["మందుల విషయంలో సహాయం కావాలా?", "दवाओं के बारे में मदद चाहिए?"],
    "Send a medication-specific alert to your assigned healthcare worker if you need help understanding your schedule or following the instructions.": ["మీ మందుల షెడ్యూల్ అర్థం చేసుకోవడానికి లేదా సూచనలు పాటించడానికి సహాయం కావాలంటే కేటాయించిన ఆరోగ్య కార్యకర్తకు మందుల అలర్ట్ పంపండి.", "दवा कार्यक्रम समझने या निर्देशों का पालन करने में मदद चाहिए तो अपने निर्धारित स्वास्थ्यकर्मी को दवा संबंधी अलर्ट भेजें।"],
    "This is an in-app alert, not an SMS or emergency service. Caregiver alerts must be enabled in My Healthcare Team.": ["ఇది యాప్‌లో వచ్చే అలర్ట్ మాత్రమే; SMS లేదా అత్యవసర సేవ కాదు. నా ఆరోగ్య బృందంలో సంరక్షకుల అలర్ట్‌లు ప్రారంభించి ఉండాలి.", "यह ऐप के भीतर का अलर्ट है, SMS या आपातकालीन सेवा नहीं। मेरी स्वास्थ्य टीम में देखभालकर्ता अलर्ट चालू होना चाहिए।"],
    "Alert my caregiver about medication": ["మందుల గురించి సంరక్షకుడికి అలర్ట్ పంపండి", "दवा के बारे में देखभालकर्ता को अलर्ट भेजें"],
    "Find emergency contact information and basic safety guidance.": ["అత్యవసర సంప్రదింపు వివరాలు మరియు ప్రాథమిక భద్రతా మార్గదర్శకాలను కనుగొనండి.", "आपातकालीन संपर्क और बुनियादी सुरक्षा मार्गदर्शन पाएँ।"],
    "If someone is in immediate danger, contact India's emergency response service.": ["ఎవరైనా తక్షణ ప్రమాదంలో ఉంటే భారత అత్యవసర స్పందన సేవను సంప్రదించండి.", "यदि कोई तत्काल खतरे में है, तो भारत की आपातकालीन सेवा से संपर्क करें।"],
    "Use this link to place a call from a device with calling capability.": ["కాల్ చేయగల పరికరం నుండి కాల్ చేయడానికి ఈ లింక్‌ను ఉపయోగించండి.", "कॉल करने की सुविधा वाले डिवाइस से कॉल करने के लिए इस लिंक का उपयोग करें।"],
    "Send a help request to assigned healthcare workers for whom you have enabled caregiver alerts in My Healthcare Team.": ["నా ఆరోగ్య బృందంలో సంరక్షకుల అలర్ట్‌లు ప్రారంభించిన కేటాయించిన ఆరోగ్య కార్యకర్తలకు సహాయం కోరుతూ సందేశం పంపండి.", "मेरी स्वास्थ्य टीम में अलर्ट चालू किए गए निर्धारित स्वास्थ्यकर्मियों को सहायता अनुरोध भेजें।"],
    "Loading emergency information...": ["అత్యవసర సమాచారం లోడ్ అవుతోంది...", "आपातकालीन जानकारी लोड हो रही है..."],
    "Choose a topic to explore.": ["చూడటానికి ఒక అంశాన్ని ఎంచుకోండి.", "देखने के लिए एक विषय चुनें।"],
    "Choose one or more topics to see recommendations.": ["సిఫార్సులు చూడటానికి ఒకటి లేదా అంతకంటే ఎక్కువ అంశాలను ఎంచుకోండి.", "सुझाव देखने के लिए एक या अधिक विषय चुनें।"],
    "Language": ["భాష", "भाषा"],
    "Do not enter names, contact details, patient IDs or private medical document information.": ["పేర్లు, సంప్రదింపు వివరాలు, రోగి IDలు లేదా వ్యక్తిగత వైద్య పత్రాల సమాచారాన్ని నమోదు చేయవద్దు.", "नाम, संपर्क विवरण, मरीज़ ID या निजी चिकित्सा दस्तावेज़ की जानकारी न लिखें।"],
    "Dhanvi provides general health education, not diagnosis or treatment. For personal medical concerns, consult a qualified healthcare professional.": ["ధన్వి సాధారణ ఆరోగ్య విద్యను అందిస్తుంది; వ్యాధి నిర్ధారణ లేదా చికిత్స కాదు. వ్యక్తిగత ఆరోగ్య సమస్యల కోసం అర్హత కలిగిన వైద్య నిపుణుడిని సంప్రదించండి.", "धन्वी सामान्य स्वास्थ्य शिक्षा देती है, निदान या उपचार नहीं। व्यक्तिगत स्वास्थ्य समस्या के लिए योग्य स्वास्थ्यकर्मी से सलाह लें।"],
    "Only patients who have granted you access appear here.": ["మీకు అనుమతి ఇచ్చిన రోగులు మాత్రమే ఇక్కడ కనిపిస్తారు.", "केवल वे मरीज़ यहाँ दिखेंगे जिन्होंने आपको पहुँच दी है।"],
    "Only alerts enabled by assigned patients with active consent appear here.": ["క్రియాశీల అనుమతితో కేటాయించిన రోగులు ప్రారంభించిన అలర్ట్‌లు మాత్రమే ఇక్కడ కనిపిస్తాయి.", "यहाँ केवल सक्रिय सहमति वाले आवंटित मरीज़ों के अलर्ट दिखेंगे।"],
    "Admin-created patient and healthcare-worker accounts are approved immediately.": ["నిర్వాహకుడు సృష్టించిన రోగి మరియు ఆరోగ్య కార్యకర్త ఖాతాలు వెంటనే ఆమోదించబడతాయి.", "व्यवस्थापक द्वारा बनाए गए मरीज़ और स्वास्थ्यकर्मी खाते तुरंत स्वीकृत होते हैं।"],
    "Temporary password": ["తాత్కాలిక పాస్‌వర్డ్", "अस्थायी पासवर्ड"],
    "Patient location": ["రోగి ప్రాంతం", "मरीज़ का स्थान"],
    "Basic health information (optional)": ["ప్రాథమిక ఆరోగ్య సమాచారం (ఐచ్ఛికం)", "बुनियादी स्वास्थ्य जानकारी (वैकल्पिक)"],
    "Healthcare-worker information": ["ఆరోగ్య కార్యకర్త సమాచారం", "स्वास्थ्यकर्मी की जानकारी"],
    "Organization / Institution (optional)": ["సంస్థ / ఆసుపత్రి (ఐచ్ఛికం)", "संगठन / संस्थान (वैकल्पिक)"],
    "Create account and grant access": ["ఖాతా సృష్టించి యాక్సెస్ ఇవ్వండి", "खाता बनाएँ और पहुँच दें"],
    "Review public patient and healthcare-worker registrations before granting access.": ["యాక్సెస్ ఇవ్వడానికి ముందు రోగి మరియు ఆరోగ్య కార్యకర్తల పబ్లిక్ నమోదులను సమీక్షించండి.", "पहुँच देने से पहले मरीज़ और स्वास्थ्यकर्मी के सार्वजनिक पंजीकरण की समीक्षा करें।"],
    "Refresh registrations": ["నమోదులను రిఫ్రెష్ చేయండి", "पंजीकरण रीफ़्रेश करें"],
    "Loading pending registrations...": ["పెండింగ్ నమోదులు లోడ్ అవుతున్నాయి...", "लंबित पंजीकरण लोड हो रहे हैं..."],
    "Assign approved healthcare workers to approved patient accounts.": ["ఆమోదించిన ఆరోగ్య కార్యకర్తలను ఆమోదించిన రోగి ఖాతాలకు కేటాయించండి.", "स्वीकृत स्वास्थ्यकर्मियों को स्वीकृत मरीज़ खातों से जोड़ें।"],
    "Assign a healthcare worker": ["ఆరోగ్య కార్యకర్తను కేటాయించండి", "स्वास्थ्यकर्मी असाइन करें"],
    "Approved healthcare worker": ["ఆమోదించిన ఆరోగ్య కార్యకర్త", "स्वीकृत स्वास्थ्यकर्मी"],
    "Assign patient": ["రోగిని కేటాయించండి", "मरीज़ असाइन करें"],
    "Review source-verified health education content before publication.": ["ప్రచురణకు ముందు మూలాలతో ధృవీకరించిన ఆరోగ్య విద్యా సమాచారాన్ని సమీక్షించండి.", "प्रकाशन से पहले स्रोत-सत्यापित स्वास्थ्य शिक्षा सामग्री की समीक्षा करें।"],
    "Content collection": ["కంటెంట్ సేకరణ", "सामग्री संग्रह"],
    "Healthcare worker submissions": ["ఆరోగ్య కార్యకర్త సమర్పణలు", "स्वास्थ्यकर्मी की प्रस्तुतियाँ"],
    "Review source-referenced educational submissions before making them visible to patients. Admin approval is a publication review, not clinical certification.": ["రోగులకు చూపించే ముందు మూలాలతో కూడిన విద్యా సమర్పణలను సమీక్షించండి. నిర్వాహక ఆమోదం ప్రచురణ సమీక్ష మాత్రమే; వైద్య ధృవీకరణ కాదు.", "मरीज़ों को दिखाने से पहले स्रोत वाली शैक्षिक सामग्री की समीक्षा करें। व्यवस्थापक की स्वीकृति केवल प्रकाशन समीक्षा है, चिकित्सकीय प्रमाणन नहीं।"],
    "CareConnect · Healthcare for everyone": ["CareConnect · అందరికీ ఆరోగ్య సేవలు", "CareConnect · सभी के लिए स्वास्थ्य सेवा"],
    "For health education and communication support. Not a substitute for professional medical advice.": ["ఆరోగ్య విద్య మరియు సమాచార సహాయం కోసం మాత్రమే. వైద్య నిపుణుల సలహాకు ప్రత్యామ్నాయం కాదు.", "स्वास्थ्य शिक्षा और संचार सहायता के लिए। पेशेवर चिकित्सा सलाह का विकल्प नहीं।"],
    "Enter the medicine name": ["మందు పేరును నమోదు చేయండి", "दवा का नाम लिखें"],
    "Enter the instructions provided by your healthcare professional": ["మీ ఆరోగ్య నిపుణుడు ఇచ్చిన సూచనలను నమోదు చేయండి", "अपने स्वास्थ्यकर्मी द्वारा दिए गए निर्देश लिखें"],
    "08:00, 20:00": ["08:00, 20:00", "08:00, 20:00"],
    "Example: fever, జ్వరం, बुखार": ["ఉదాహరణ: జ్వరం", "उदाहरण: बुखार"],
    "Enter your health question": ["మీ ఆరోగ్య ప్రశ్నను నమోదు చేయండి", "अपना स्वास्थ्य प्रश्न लिखें"],
    "https://...": ["https://...", "https://..."],
    "Taken": ["తీసుకున్నారు", "ली गई"],
    "Skipped": ["వదిలేశారు", "छोड़ी गई"],
    "Missed": ["తప్పిపోయింది", "छूट गई"],
    "Active": ["క్రియాశీలం", "सक्रिय"],
    "Inactive": ["నిష్క్రియం", "निष्क्रिय"],
    "Upcoming": ["రాబోయేది", "आगामी"],
    "Completed": ["పూర్తయింది", "पूर्ण"],
    "Medicine support request": ["మందుల సహాయం అభ్యర్థన", "दवा सहायता अनुरोध"],
    "Patient help request": ["రోగి సహాయం అభ్యర్థన", "मरीज़ सहायता अनुरोध"],
    "Next step": ["తదుపరి దశ", "अगला कदम"],
    "Original extracted text": ["అసలు తీసిన టెక్స్ట్", "निकाला गया मूल टेक्स्ट"],
    "View extracted text": ["తీసిన టెక్స్ట్ చూడండి", "निकाला गया टेक्स्ट देखें"],
    "Please check": ["దయచేసి తనిఖీ చేయండి", "कृपया जाँचें"],
    "Translated document text": ["అనువదించిన పత్రం టెక్స్ట్", "अनुवादित दस्तावेज़ टेक्स्ट"],
    "Translation notice": ["అనువాద సూచన", "अनुवाद सूचना"],
    "🔊 Listen to translation": ["🔊 అనువాదం వినండి", "🔊 अनुवाद सुनें"],
    "⏹ Stop translation": ["⏹ అనువాదం ఆపండి", "⏹ अनुवाद रोकें"],
    "The text is ready.": ["టెక్స్ట్ సిద్ధంగా ఉంది.", "टेक्स्ट तैयार है।"],
    "No clear medicine or dosage instructions were detected.": ["మందు లేదా మోతాదు సూచనలు స్పష్టంగా గుర్తించబడలేదు.", "दवा या खुराक के स्पष्ट निर्देश नहीं मिले।"]
};

const PAGE_KEYS = {
    dashboard: "dashboard",
    chatbot: "chatbot",
    documents: "documents",
    symptoms: "symptoms",
    health: "health",
    faqs: "faqs",
    medications: "medications",
    emergency: "emergency",
    education: "education",
    recommendations: "recommendations",
    profile: "profile",
    "worker-dashboard": "worker",
    "worker-notifications": "notifications",
    "worker-content": "content",
    "admin-dashboard": "admin",
    "admin-users": "users",
    "admin-approvals": "approvals",
    "admin-assignments": "assignments",
    "admin-knowledge": "knowledge"
};

const originalText = new WeakMap();
const originalAttributes = new WeakMap();
let activeLanguage = "en";
let observer = null;

function translateValue(value, language) {
    if (!value) return value;
    if (language === "en") return value;
    const pair = UI[value];
    return pair ? pair[language === "te" ? 0 : 1] : value;
}

function translateTextNode(node, language) {
    const parent = node.parentElement;
    if (!parent || parent.closest("script,style,textarea,pre,code,.medical-text-output,[contenteditable='true']")) {
        return;
    }
    if (!originalText.has(node)) originalText.set(node, node.nodeValue);
    const original = originalText.get(node);
    const match = original.match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (!match) return;
    const translated = translateValue(match[2].trim(), language);
    node.nodeValue = `${match[1]}${translated}${match[3]}`;
}

function translateTree(root, language) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) {
        translateTextNode(root, language);
        return;
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            const parent = node.parentElement;
            if (!parent || parent.closest("script,style,textarea,pre,code,.medical-text-output,[contenteditable='true']")) {
                return NodeFilter.FILTER_REJECT;
            }
            return node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
    });

    let node;
    while ((node = walker.nextNode())) {
        translateTextNode(node, language);
    }

    const elements = [];
    if (root.nodeType === Node.ELEMENT_NODE) elements.push(root);
    if (root.querySelectorAll) elements.push(...root.querySelectorAll("[placeholder],[title],[aria-label]"));
    elements.forEach((element) => {
        ["placeholder", "title", "aria-label"].forEach((attribute) => {
            if (!element.hasAttribute(attribute)) return;
            let saved = originalAttributes.get(element);
            if (!saved) {
                saved = {};
                originalAttributes.set(element, saved);
            }
            if (!(attribute in saved)) saved[attribute] = element.getAttribute(attribute);
            element.setAttribute(attribute, translateValue(saved[attribute], language));
        });
    });
}

export function applyUiLanguage(language = "en") {
    activeLanguage = ["en", "te", "hi"].includes(language) ? language : "en";
    document.documentElement.lang = activeLanguage;
    translateTree(document.body, activeLanguage);

    [
        "symptom-language", "guidance-language", "faq-language",
        "education-language", "recommendation-language", "emergency-language",
        "dhanvi-language", "translation-language"
    ].forEach((id) => {
        const selector = document.getElementById(id);
        if (selector && [...selector.options].some((option) => option.value === activeLanguage)) {
            selector.value = activeLanguage;
        }
    });

    const globalSelector = document.getElementById("global-language-select");
    if (globalSelector) globalSelector.value = activeLanguage;
    const authSelector = document.getElementById("auth-language-select");
    if (authSelector) authSelector.value = activeLanguage;

    document.querySelectorAll(".nav-link[data-page]").forEach((link) => {
        const key = PAGE_KEYS[link.dataset.page];
        const label = link.querySelector("span");
        if (label && key) label.textContent = NAV[key]?.[activeLanguage] || NAV[key]?.en || label.textContent;
    });

    const activePage = document.querySelector(".nav-link.active")?.dataset.page;
    const heading = document.getElementById("page-heading");
    const key = PAGE_KEYS[activePage];
    if (heading && key) heading.textContent = NAV[key]?.[activeLanguage] || NAV[key]?.en || heading.textContent;

    if (!observer && document.body) {
        observer = new MutationObserver((records) => {
            records.forEach((record) => {
                record.addedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.TEXT_NODE) {
                        translateTree(node, activeLanguage);
                    }
                });
            });
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    document.dispatchEvent(new CustomEvent("careconnect:language-changed", {
        detail: { language: activeLanguage, languageName: LANGUAGE_NAMES[activeLanguage] }
    }));
}

export async function setGlobalLanguage(language) {
    if (!["en", "te", "hi"].includes(language)) return;
    applyUiLanguage(language);

    if (!getToken()) return;
    try {
        await apiRequest("/auth/preferences/language", {
            method: "PATCH",
            body: JSON.stringify({ preferred_language: language })
        });
    } catch (error) {
        console.warn("Language preference was not saved:", error.message);
    }
}
