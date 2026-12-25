import os
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent

# Models verified against installed sarvamai 0.1.52 & Sarvam Token Factory docs
MODEL_DIALOGUE = "sarvam-105b-conversations"
MODEL_PROFESSOR = "sarvam-105b"
MODEL_COACH = "glm5.3-flash"
MODEL_STT = "saaras:v4"
MODEL_TTS = "bulbul:v4-flash"
MODEL_TRANSLATE = "mayura:v1"
MODEL_DECISIONS = "sarvam-prism"


def load_sarvam_api_key() -> str:
    """Load SARVAM_API_KEY from environment or project root .env (never logs the key)."""
    key = os.environ.get("SARVAM_API_KEY", "").strip()
    if key:
        return key

    env_path = ROOT_DIR / ".env"
    if env_path.exists():
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            name, value = line.split("=", 1)
            if name.strip() == "SARVAM_API_KEY":
                key = value.strip().strip("\"'")
                if key:
                    return key

    raise RuntimeError(
        "SARVAM_API_KEY is not set. Add SARVAM_API_KEY=<your_key> to .env or your environment."
    )


# Every speaker ID below is verified directly against sarvamai 0.1.52 tts.convert Literal values
LANGUAGES = {
    "hi-IN": {
        "code": "hi-IN",
        "name": "Hindi",
        "native": "हिन्दी",
        "mix_name": "Hinglish",
        "sample_text": "नमस्ते! आज हम इस concept को एकदम simple examples के साथ समझेंगे।",
        "voices": [
            {"id": "ishita_hi_edtech", "name": "Ishita", "style": "EdTech Tutor", "gender": "Female", "desc": "Crisp, friendly teacher tone"},
            {"id": "ritu_hi_edtech", "name": "Ritu", "style": "Classroom Mentor", "gender": "Female", "desc": "Calm & structured pacing"},
            {"id": "ishita_enhi_companion", "name": "Ishita (Mix)", "style": "Hinglish Companion", "gender": "Female", "desc": "Best for Hindi + English mix"},
            {"id": "shubh_enhi_companion", "name": "Shubh", "style": "Hinglish Guide", "gender": "Male", "desc": "Natural modern senior voice"},
            {"id": "amit_hi_conversational", "name": "Amit", "style": "Conversational", "gender": "Male", "desc": "Warm everyday Hindi tutor"},
        ],
    },
    "mr-IN": {
        "code": "mr-IN",
        "name": "Marathi",
        "native": "मराठी",
        "mix_name": "Marathlish",
        "sample_text": "नमस्कार! आज आपण हा विषय अगदी सोप्या उदाहरणांच्या मदतीने शिकूया.",
        "voices": [
            {"id": "ishita_mr_conversational", "name": "Ishita", "style": "Conversational", "gender": "Female", "desc": "Clear Pune-style spoken Marathi"},
            {"id": "nilesh_mr_conversation", "name": "Nilesh", "style": "Study Mentor", "gender": "Male", "desc": "Steady, approachable teacher"},
            {"id": "rupali_mr_stories", "name": "Rupali", "style": "Storyteller", "gender": "Female", "desc": "Great for history & MPSC stories"},
            {"id": "soham_mr_narration", "name": "Soham", "style": "Narrator", "gender": "Male", "desc": "Clear exam-lecture delivery"},
        ],
    },
    "en-IN": {
        "code": "en-IN",
        "name": "English (India)",
        "native": "English",
        "mix_name": "Indian English",
        "sample_text": "Hello! Today we will break down this concept step by step with real examples.",
        "voices": [
            {"id": "aparna_en_edtech", "name": "Aparna", "style": "EdTech Tutor", "gender": "Female", "desc": "Clear IIT-style lecturer vibe"},
            {"id": "kalpit_en_edtech", "name": "Kalpit", "style": "EdTech Mentor", "gender": "Male", "desc": "Crisp technical explainer"},
            {"id": "simran_en_edtech", "name": "Simran", "style": "Interactive Coach", "gender": "Female", "desc": "Warm Q&A companion"},
            {"id": "dev_en_conversational", "name": "Dev", "style": "Conversational", "gender": "Male", "desc": "Friendly peer-mentor tone"},
        ],
    },
    "ta-IN": {
        "code": "ta-IN",
        "name": "Tamil",
        "native": "தமிழ்",
        "mix_name": "Tanglish",
        "sample_text": "வணக்கம்! இன்று இந்த தலைப்பை மிக எளிமையான எடுத்துக்காட்டுகளுடன் கற்றுக்கொள்வோம்.",
        "voices": [
            {"id": "gokul_ta_narration", "name": "Gokul", "style": "Professor", "gender": "Male", "desc": "Clear, steady lecture delivery"},
            {"id": "vijay_ta_narration", "name": "Vijay", "style": "Narrator", "gender": "Male", "desc": "Warm storytelling clarity"},
            {"id": "priya", "name": "Priya", "style": "Friendly Tutor", "gender": "Female", "desc": "Light conversational tone"},
        ],
    },
    "te-IN": {
        "code": "te-IN",
        "name": "Telugu",
        "native": "తెలుగు",
        "mix_name": "Tenglish",
        "sample_text": "నమస్కారం! ఈరోజు మనం ఈ టాపిక్‌ని చాలా సులభంగా ఉదాహరణలతో నేర్చుకుందాం.",
        "voices": [
            {"id": "kavitha_te_conversation", "name": "Kavitha", "style": "Conversational", "gender": "Female", "desc": "Warm, clear Telugu coach"},
            {"id": "pooja_te_conversation", "name": "Pooja", "style": "Study Buddy", "gender": "Female", "desc": "Upbeat & approachable"},
            {"id": "tarun_te_narration", "name": "Tarun", "style": "Lecturer", "gender": "Male", "desc": "Structured concept explanations"},
        ],
    },
    "kn-IN": {
        "code": "kn-IN",
        "name": "Kannada",
        "native": "ಕನ್ನಡ",
        "mix_name": "Kanglish",
        "sample_text": "ನಮಸ್ಕಾರ! ಇಂದು ಈ ವಿಷಯವನ್ನು ತುಂಬಾ ಸುಲಭವಾದ ಉದಾಹರಣೆಗಳೊಂದಿಗೆ ಕಲಿಯೋಣ.",
        "voices": [
            {"id": "chaitra_kn_conversation", "name": "Chaitra", "style": "Conversational", "gender": "Female", "desc": "Natural Bengaluru mentor"},
            {"id": "chetan_kn_conversation", "name": "Chetan", "style": "Study Guide", "gender": "Male", "desc": "Clear, friendly explanations"},
            {"id": "suchitra_kn_narration", "name": "Suchitra", "style": "Narrator", "gender": "Female", "desc": "Calm revision-style reading"},
        ],
    },
    "bn-IN": {
        "code": "bn-IN",
        "name": "Bengali",
        "native": "বাংলা",
        "mix_name": "Banglish",
        "sample_text": "নমস্কার! আজ আমরা এই বিষয়টি খুব সহজ উদাহরণের মাধ্যমে শিখব।",
        "voices": [
            {"id": "roopa_bn_conversational", "name": "Roopa", "style": "Conversational", "gender": "Female", "desc": "Warm, articulate mentor"},
            {"id": "arnab_bn_conversation", "name": "Arnab", "style": "Professor", "gender": "Male", "desc": "Clear analytical delivery"},
        ],
    },
    "gu-IN": {
        "code": "gu-IN",
        "name": "Gujarati",
        "native": "ગુજરાતી",
        "mix_name": "Gujlish",
        "sample_text": "નમસ્તે! આજે આપણે આ વિષયને ખૂબ જ સરળ ઉદાહરણો સાથે સમજીએ.",
        "voices": [
            {"id": "pooja_gu_conversational", "name": "Pooja", "style": "Conversational", "gender": "Female", "desc": "Bright, engaging coach"},
            {"id": "bhavik_gu_conversation", "name": "Bhavik", "style": "Study Mentor", "gender": "Male", "desc": "Steady everyday Gujarati"},
        ],
    },
    "pa-IN": {
        "code": "pa-IN",
        "name": "Punjabi",
        "native": "ਪੰਜਾਬੀ",
        "mix_name": "Punglish",
        "sample_text": "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਅੱਜ ਅਸੀਂ ਇਸ ਵਿਸ਼ੇ ਨੂੰ ਬਹੁਤ ਆਸਾਨ ਉਦਾਹਰਣਾਂ ਨਾਲ ਸਿੱਖਾਂਗੇ।",
        "voices": [
            {"id": "anand_pa_conversation", "name": "Anand", "style": "Conversational", "gender": "Male", "desc": "Friendly peer-coach tone"},
            {"id": "harpreet_pa_narration", "name": "Harpreet", "style": "Narrator", "gender": "Female", "desc": "Clear conceptual delivery"},
        ],
    },
    "ml-IN": {
        "code": "ml-IN",
        "name": "Malayalam",
        "native": "മലയാളം",
        "mix_name": "Manglish",
        "sample_text": "നമസ്കാരം! ഇന്ന് നമുക്ക് ഈ വിഷയം വളരെ ലളിതമായി പഠിക്കാം.",
        "voices": [
            {"id": "priya", "name": "Priya", "style": "Friendly Tutor", "gender": "Female", "desc": "Clear conversational guidance"},
            {"id": "kavya", "name": "Kavya", "style": "Warm Mentor", "gender": "Female", "desc": "Calm study companion"},
            {"id": "aditya", "name": "Aditya", "style": "Lecturer", "gender": "Male", "desc": "Structured concept tone"},
        ],
    },
    "od-IN": {
        "code": "od-IN",
        "name": "Odia",
        "native": "ଓଡ଼ିଆ",
        "mix_name": "Odlish",
        "sample_text": "ନମସ୍କାର! ଆଜି ଆମେ ଏହି ବିଷୟଟିକୁ ବହୁତ ସହଜ ଭାବରେ ଶିଖିବା।",
        "voices": [
            {"id": "priya", "name": "Priya", "style": "Friendly Tutor", "gender": "Female", "desc": "Clear conversational guidance"},
            {"id": "kavya", "name": "Kavya", "style": "Warm Mentor", "gender": "Female", "desc": "Calm study companion"},
            {"id": "aditya", "name": "Aditya", "style": "Lecturer", "gender": "Male", "desc": "Structured concept tone"},
        ],
    },
}

DEFAULT_LANGUAGE = "hi-IN"
DEFAULT_VOICE = "ishita_hi_edtech"

# Authentic human clarity-check phrases per language (spoken after answering a mid-class doubt)
CLARITY_CHECKS = {
    "hi-IN": "अब clear है? समझ में आया या नहीं? अगर नहीं आया तो बताइए, मैं और simple example के साथ दोबारा समझाने की कोशिश करता हूँ।",
    "mr-IN": "आता क्लिअर झालं का? समजलं की नाही? नाही समजलं तर सांगा, मी अजून सोप्या उदाहरणाने पुन्हा समजावून सांगतो.",
    "en-IN": "Is that clear now? Did you understand, or would you like me to explain it again with a simpler example?",
    "ta-IN": "இப்போ தெளிவா புரிஞ்சதா? புரியலைன்னா சொல்லுங்க, இன்னும் எளிய உதாரணத்தோட மறுபடியும் சொல்லித் தரேன்.",
    "te-IN": "ఇప్పుడు క్లియర్‌గా అర్థమైందా? అర్థం కాకపోతే చెప్పండి, ఇంకా సింపుల్ ఉదాహరణతో మళ్ళీ చెప్తాను.",
    "kn-IN": "ಈಗ ಕ್ಲಿಯರ್ ಆಗಿ ಅರ್ಥ ಆಯ್ತಾ? ಅರ್ಥ ಆಗಿಲ್ಲ ಅಂದ್ರೆ ಹೇಳಿ, ಇನ್ನಷ್ಟು ಸುಲಭ ಉದಾಹರಣೆಯೊಂದಿಗೆ ಮತ್ತೆ ಹೇಳ್ತೀನಿ.",
    "bn-IN": "এখন পরিষ্কার হয়েছে? বুঝতে পেরেছো তো? না বুঝলে বলো, আমি আরও সহজ উদাহরণ দিয়ে আবার বুঝিয়ে দিচ্ছি।",
    "gu-IN": "હવે ક્લિયર થયું? સમજાયું કે નહીં? જો ન સમજાયું હોય તો કહો, હું વધુ સરળ ઉદાહરણ સાથે ફરીથી સમજાવું.",
    "pa-IN": "ਹੁਣ ਕਲੀਅਰ ਹੈ? ਸਮਝ ਆਇਆ ਜਾਂ ਨਹੀਂ? ਜੇ ਨਹੀਂ ਆਇਆ ਤਾਂ ਦੱਸੋ, ਮੈਂ ਹੋਰ ਸੌਖੀ ਉਦਾਹਰਣ ਨਾਲ ਦੁਬਾਰਾ ਸਮਝਾਉਂਦਾ ਹਾਂ।",
    "ml-IN": "ഇപ്പോൾ വ്യക്തമായി മനസ്സിലായോ? മനസ്സിലായില്ലെങ്കിൽ പറയൂ, കൂടുതൽ എളുപ്പമുള്ള ഉദാഹരണത്തോടെ വീണ്ടും പറയാം.",
    "od-IN": "ଏବେ ସ୍ପଷ୍ଟ ହେଲା କି? ବୁଝିପାରିଲ ତ? ନ ବୁଝିଥିଲେ କୁହ, ମୁଁ ଆହୁରି ସହଜ ଉଦାହରଣ ଦେଇ ପୁଣି ବୁଝାଇବି।",
}

CLASSROOM_UI_LABELS = {
    "hi-IN": {"clear": "Haan, clear hai! Continue class", "repeat": "Nahi samjha, dobara batao"},
    "mr-IN": {"clear": "Ho, clear zhale! Class continue kara", "repeat": "Nahi samjle, punha sanga"},
    "en-IN": {"clear": "Yes, crystal clear! Continue class", "repeat": "Not yet — explain again simply"},
}

# Warm teacher acknowledgment spoken the moment student opens their mic
MIC_GREETINGS = {
    "hi-IN": "हाँ बोलो, कोई doubt है क्या?",
    "mr-IN": "हो बोला, काही डाऊट आहे का?",
    "en-IN": "Yes, go ahead! Do you have a doubt?",
    "ta-IN": "ஆமா சொல்லுங்க, ஏதாவது டவுட் இருக்கா?",
    "te-IN": "ఆ చెప్పండి, ఏమైనా డౌట్ ఉందా?",
    "kn-IN": "ಹಾಂ ಹೇಳಿ, ಏನಾದರೂ ಡೌಟ್ ಇದೆಯಾ?",
    "bn-IN": "হ্যাঁ বলো, কোনো ডাউট আছে কি?",
    "gu-IN": "હા બોલો, કોઈ ડાઉટ છે શું?",
    "pa-IN": "ਹਾਂ ਬੋਲੋ, ਕੋਈ ਡਾਊਟ ਹੈ ਕੀ?",
    "ml-IN": "അതെ പറയൂ, എന്തെങ്കിലും ഡൗട്ട് ഉണ്ടോ?",
    "od-IN": "ହଁ କୁହ, କିଛି ଡାଉଟ୍ ଅଛି କି?",
}

# Warm personalized teacher greetings per classroom action (mic | cam | hand)
ACTION_GREETINGS = {
    "hi-IN": {
        "mic": "हाँ {name}, बोलो — कोई doubt है क्या?",
        "cam": "अरे वाह {name}, अच्छा लगा तुम्हें लाइव देखकर! चलो focus से सीखते हैं।",
        "hand": "हाँ {name}, हाथ उठाया है! अपना सवाल लिखो या बोलो, मैं अभी समझाती हूँ।",
    },
    "mr-IN": {
        "mic": "हो {name}, बोला — काही डाऊट आहे का?",
        "cam": "छान {name}, तुला कॅमेऱ्यावर पाहून खूप छान वाटलं! चला एकत्र शिकूया.",
        "hand": "हो {name}, तू हात वर केला आहेस! तुझा प्रश्न टाइप कर किंवा बोल, मी आता समजावते.",
    },
    "en-IN": {
        "mic": "Yes {name}, go ahead! Do you have a doubt?",
        "cam": "Great to see you live, {name}! Let's learn together.",
        "hand": "I see your hand raised, {name}! Type or ask your question right away.",
    },
    "ta-IN": {
        "mic": "ஆமா {name}, சொல்லுங்க — ஏதாவது டவுட் இருக்கா?",
        "cam": "உங்களை லைவ்வா பார்ப்பதில் மகிழ்ச்சி, {name}!",
        "hand": "{name}, உங்கள் கேள்வியை இப்போதே கேளுங்க!",
    },
    "te-IN": {
        "mic": "ఆ {name}, చెప్పండి — ఏమైనా డౌట్ ఉందా?",
        "cam": "మిమ్మల్ని లైవ్‌లో చూడటం చాలా బాగుంది, {name}!",
        "hand": "{name}, మీ సందేహాన్ని ఇప్పుడే అడగండి!",
    },
    "kn-IN": {
        "mic": "ಹಾಂ {name}, ಹೇಳಿ — ಏನಾದರೂ ಡೌಟ್ ಇದೆಯಾ?",
        "cam": "ನಿಮ್ಮನ್ನು ಲೈವ್‌ನಲ್ಲಿ ನೋಡಿ ತುಂಬಾ ಖುಷಿ ಆಯ್ತು, {name}!",
        "hand": "{name}, ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಈಗಲೇ ಕೇಳಿ!",
    },
    "bn-IN": {
        "mic": "হ্যাঁ {name}, বলো — কোনো ডাউট আছে কি?",
        "cam": "তোমাকে লাইভে দেখে খুব ভালো লাগলো, {name}!",
        "hand": "{name}, তোমার প্রশ্নটা এখনই জিজ্ঞেস করো!",
    },
    "gu-IN": {
        "mic": "હા {name}, બોલો — કોઈ ડાઉટ છે શું?",
        "cam": "તમને લાઈવ જોઈને બહુ આનંદ થયો, {name}!",
        "hand": "{name}, તમારો પ્રશ્ન અત્યારે જ પૂછો!",
    },
    "pa-IN": {
        "mic": "ਹਾਂ {name}, ਬੋਲੋ — ਕੋਈ ਡਾਊਟ ਹੈ ਕੀ?",
        "cam": "ਤੁਹਾਨੂੰ ਲਾਈਵ ਵੇਖ ਕੇ ਬਹੁਤ ਵਧੀਆ ਲੱਗਿਆ, {name}!",
        "hand": "{name}, ਆਪਣਾ ਸਵਾਲ ਹੁਣੇ ਪੁੱਛੋ!",
    },
    "ml-IN": {
        "mic": "അതെ {name}, പറയൂ — എന്തെങ്കിലും ഡൗട്ട് ഉണ്ടോ?",
        "cam": "നിങ്ങളെ ലൈവായി കണ്ടതിൽ സന്തോഷം, {name}!",
        "hand": "{name}, നിങ്ങളുടെ ചോദ്യം ഇപ്പോൾ ചോദിക്കൂ!",
    },
    "od-IN": {
        "mic": "ହଁ {name}, କୁହ — କିଛି ଡାଉଟ୍ ଅଛି କି?",
        "cam": "ତୁମକୁ ଲାଇଭ୍ ଦେଖି ବହୁତ ଖୁସି ଲାଗିଲା, {name}!",
        "hand": "{name}, ତୁମର ପ୍ରଶ୍ନ ଏବେ ପଚାର!",
    },
}

DEFAULT_CLASS_MINUTES = 15

