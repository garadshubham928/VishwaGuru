<div align="center">

# विश्वगुरु (VishwaGuru)

### Voice-First Live AI Classroom in Every Indian Language

**Built with Sarvam AI · Year-End Hackathon (Build, Experiment, Ship) · Resolution 04: Learn a New Skill**

![Python](https://img.shields.io/badge/Python-3.10+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Sarvam AI](https://img.shields.io/badge/Sarvam_AI-7_APIs_%2F_Models-E85D04)
![Languages](https://img.shields.io/badge/Indian_Languages-11-0F766E)

[**Demo Video**](#-demo-video) · [**Screenshots**](#-screenshots) · [**Architecture**](#-system-architecture) · [**Quick Start**](#-step-by-step-setup-from-scratch) · [**API Reference**](#-api-reference)

</div>

---

## Table of Contents

1. [What is विश्वगुरु?](#what-is-विश्वगुरु)
2. [Why This Idea?](#why-this-idea)
3. [Demo Video](#demo-video)
4. [Screenshots](#screenshots)
5. [Sarvam AI Stack Used](#sarvam-ai-stack-used)
6. [System Architecture](#system-architecture)
   - [Key Engineering Decisions](#key-engineering-decisions)
7. [Live Classroom State Machine](#live-classroom-state-machine)
8. [Supported Indian Languages & Voices](#supported-indian-languages--voices)
9. [Project Structure](#project-structure)
10. [Step-by-Step Setup from Scratch](#step-by-step-setup-from-scratch)
    - [Prerequisites](#prerequisites)
    - [Step 1 — Clone the Repository](#step-1--clone-the-repository)
    - [Step 2 — Configure Your Sarvam API Key](#step-2--configure-your-sarvam-api-key)
    - [Step 3 — Install Python Dependencies](#step-3--install-python-dependencies)
    - [Step 4 — Verify Your Sarvam API Connection](#step-4--verify-your-sarvam-api-connection-optional)
    - [Step 5 — Install Frontend Dependencies & Build](#step-5--install-frontend-dependencies--build)
    - [Step 6 — Run the Application](#step-6--run-the-application)
    - [Optional: Development Mode (Hot Reload)](#optional-development-mode-hot-reload)
11. [How to Test Every Feature](#how-to-test-every-feature)
12. [API Reference](#api-reference)
13. [Client-Side Persistence (`localStorage`)](#client-side-persistence-localstorage)
14. [Troubleshooting](#troubleshooting)
15. [Roadmap](#roadmap)

---

## What is विश्वगुरु?

**विश्वगुरु (VishwaGuru)** turns static AI chat into a **Microsoft Teams-style, live 1-on-1 AI classroom** built specifically for Indian learners.

Students pick any topic (**Science, Engineering, MPSC & UPSC, Politics & Civics, Mathematics, Finance, Law, Medicine** — or describe any custom goal), choose their **subtopic, level, Indian language, teaching style, Sarvam voice, and animated teacher character**, and join an interactive classroom featuring:

- **Real-time voice Q&A** in English, Hindi, Marathi, Tamil, Telugu, Kannada, Bengali, Gujarati, Punjabi, Malayalam, and Odia — including natural code-mixing (Hinglish, Marathlish, Tanglish, etc.).
- **One-tap hands-free mic flow** — when the student opens the mic, the lecture pauses, the teacher greets them **by name** (*"हाँ शुभम, बोलो — कोई doubt है क्या?"*), listens automatically, resolves the doubt, **asks if it is clear**, re-explains with a fresh analogy if not, and resumes the lecture seamlessly. If silent for 5 seconds, a visible countdown auto-continues the class.
- **Interactive Smartboard** — progressive bullets, key concept/formula highlight, **visual flow diagrams**, and **handwritten-style worked real-world examples** (`Caveat` script on ruled notebook card).
- **Live animated teacher characters** — 6 expressive animated characters (moving hands, blinking eyes, reacting eyebrows, multi-shape lip-sync, topic-reactive floating props) **plus** 2 dual-keyframe photorealistic lip-sync studio portraits.
- **Adaptive class duration** — estimates lecture depth & module count from topic complexity and difficulty level, then dynamically adjusts timing at runtime using **Sarvam Prism** understanding scores and tracks `+MM:SS doubt` time separately.
- **Post-slide checkpoint MCQs** — 2 quick diagnostic MCQs pop up automatically after each slide finishes playing, with instant score/explanation before advancing.
- **Real study materials** — live-fetched YouTube lectures (real video IDs, channels, durations, and thumbnails — never hallucinated), verified Wikipedia summaries, official Indian PDF portals (NCERT, eBalbharati, MPSC, UPSC, NPTEL, MIT OCW, India Code, PRS India, Zerodha Varsity), **server-generated ReportLab `.pdf` downloads**, and **print-perfect multilingual HTML study sheets** for crisp Indic scripts.

---

## Why This Idea?

Most AI tutors feel like English text chatbots — not a real classroom. Millions of Indian students and competitive-exam aspirants (MPSC, UPSC, GATE, engineering, and self-learners) understand deeply when a teacher speaks in their **mother tongue or natural code-mix**, pauses for doubts mid-sentence, checks whether the concept actually clicked, and gives real revision notes and lectures.

**विश्वगुरु** exists specifically because **Sarvam AI’s full-stack sovereign models** (`sarvam-105b`, `saaras:v4`, `bulbul:v4-flash`, `mayura:v1`, `sarvam-prism`, and hosted open-weight `glm5.3-flash`) make that live human-like classroom experience possible end-to-end under one unified API key.

---

## Demo Video

> **Click the preview below to watch the full demo video** (`vishwaguru-demo.mp4` — GitHub blocks inline `<video>` players for relative repo paths, so clicking opens the video directly in your browser).

[![▶ Watch the विश्वगुरु Demo Video](docs/screenshots/04-live-classroom.png)](https://github.com/garadshubham928/VishwaGuru/raw/main/docs/demo/vishwaguru-demo.mp4)

- **Watch / Stream Directly:** [Play `vishwaguru-demo.mp4` (Direct MP4)](https://github.com/garadshubham928/VishwaGuru/raw/main/docs/demo/vishwaguru-demo.mp4)
- **View in GitHub:** [Open `docs/demo/vishwaguru-demo.mp4`](https://github.com/garadshubham928/VishwaGuru/blob/main/docs/demo/vishwaguru-demo.mp4)
- **What the demo showcases:**
  1. Non-scrollable **Setup Path** → **Science / MPSC & UPSC** → subtopic & level modal → **Indian language, Bulbul v4 Flash voice preview, and animated teacher character** → **Start Live AI Class**.
  2. **Teams-style classroom**, animated lip-sync, progressive **Smartboard diagram + handwritten worked example**, and karaoke **CC** captions.
  3. One-tap **Open Mic** → personalized greeting by name + `5s` countdown → **code-mixed doubt** → **Saaras v4** transcription, **Sarvam 105B** answer, and clarity check.
  4. **Checkpoint MCQs** with instant score, **Materials drawer** (live YouTube lectures + **Download Revision PDF** + **Print Native Script PDF**), **Style X-Ray**, and **Previous Classes** resume.

---

## Screenshots

| Screen | Preview |
|---|---|
| **1. Setup Path (Non-Scrollable SaaS Shell)** | ![Setup Path](docs/screenshots/01-setup-path.png) |
| **2. Subtopic & Level Modal (with Custom Chapter Input)** | ![Subtopic Modal](docs/screenshots/02-subtopic-modal.png) |
| **3. Language, Voice Preview & Live Character Picker** | ![Voice and Avatar Picker](docs/screenshots/03-voice-avatar-modal.png) |
| **4. Microsoft Teams-Style Live Classroom & Smartboard** | ![Live Classroom](docs/screenshots/04-live-classroom.png) |
| **5. Post-Slide Checkpoint MCQs & Instant Result** | ![Checkpoint MCQs](docs/screenshots/05-doubt-and-mcqs.png) |
| **6. Study Materials Drawer (YouTube + PDF Export)** | ![Study Materials](docs/screenshots/06-materials-drawer.png) |
| **7. Previous Classes Dashboard (Grid / Table View)** | ![Previous Classes](docs/screenshots/07-previous-classes.png) |
| **8. Mobile Responsive Classroom View** | <img src="docs/screenshots/08-mobile-view.png" alt="Mobile View" width="280" /> |

---

## Sarvam AI Stack Used

Every core classroom feature maps directly to a verified **Sarvam AI** model/API inside `sarvamai>=0.1.52`:

| Classroom Capability | Model / API | Exact Role |
|---|---|---|
| **Live Professor & Q&A** | `sarvam-105b` | Adaptive syllabus, slide lectures, deep runtime Q&A, analogies, flow diagrams, worked examples & checkpoint MCQs |
| **Dialogue Routing** | `sarvam-105b-conversations` | Fallback conversational routing via SDK |
| **Coach & Curriculum** | `glm5.3-flash` *(Token Factory)* | Custom topic generation, structured PDF revision takeaways, exam tips & standalone 3-MCQ quizzes |
| **Voice Input (STT)** | `saaras:v4` (`mode="codemix"`) | Transcribes natural Indian-language & code-mixed student doubts (strips browser `;codecs=...` MIME params safely) |
| **Expressive Voice (TTS)** | `bulbul:v4-flash` | Region-matched & EdTech persona voices across 11 languages + cached personalized `mic`/`cam`/`hand` greetings |
| **Style X-Ray & Script** | `mayura:v1` + `transliterate` | Side-by-side **Code-Mix ↔ Colloquial ↔ Formal** comparison with Roman transliteration |
| **Calibrated Rubric** | `sarvam-prism` (`decisions.create`) | 0–3 calibrated scoring for *Understanding*, *Question Depth* & `ready_to_advance` driving adaptive class timing |

---

## System Architecture

```mermaid
flowchart LR
    U["Student (Browser: React + Vite)"] -->|Audio / Text / UI| API["FastAPI Backend (backend/main.py)"]
    U -->|Web Audio API| AV["Animated Teacher + Lip-Sync & Karaoke CC"]

    subgraph Sarvam["Sarvam AI Platform (Single SARVAM_API_KEY)"]
        STT["Saaras v4 STT (codemix)"]
        PROF["Sarvam 105B (Professor)"]
        COACH["GLM 5.3 Flash (Coach / Quiz / Topics)"]
        PRISM["Sarvam Prism (Decisions Rubric)"]
        TTS["Bulbul v4 Flash (Voices)"]
        MAYURA["Mayura v1 + Transliterate (X-Ray)"]
    end

    subgraph Resources["Real Study Resources (No Hallucinated Links)"]
        YT["Live YouTube Search"]
        WIKI["Wikipedia REST Summary"]
        PDF["ReportLab PDF + Multilingual Print Sheet"]
    end

    API --> STT
    API -->|"ThreadPoolExecutor (Parallel)"| PROF
    API -->|"ThreadPoolExecutor (Parallel)"| COACH
    API -->|"ThreadPoolExecutor (Parallel)"| PRISM
    API --> TTS
    API --> MAYURA
    API --> YT
    API --> WIKI
    API --> PDF
```

### Key Engineering Decisions
- **Parallel Turn Orchestration:** Each student doubt executes `sarvam-105b` (explanation), `glm5.3-flash` (revision takeaways + exam tip), and `sarvam-prism` (rubric score + pacing adjustment) concurrently via `ThreadPoolExecutor(max_workers=3)` to keep runtime Q&A snappy.
- **Zero-Latency Greetings:** Personalized `mic`, `cam`, and `hand` greetings are pre-warmed on class entry and cached in memory (`@lru_cache`) per `(language, voice, pace, text)` so the teacher reacts instantly when a student opens the mic.
- **Zero Hallucinated URLs:** YouTube lectures are fetched live from YouTube search results (`ytInitialData`), Wikipedia links come from the official REST summary API, and domain PDF portals are curated from official sources (NCERT, eBalbharati, MPSC, UPSC, NPTEL, MIT OCW, India Code, PRS India).
- **Safe `.env` Key Management:** `SARVAM_API_KEY` is loaded from environment/`.env`, never returned in full, never logged, and can be rotated live through the **Settings** modal (`reset_client_cache()` refreshes the active SDK client without restarting the server).
- **Dual PDF Export Strategy:** Generates a direct binary `.pdf` via ReportLab for clean portable notes **and** a print-perfect multilingual HTML sheet using Google `Noto Sans` Indic fonts for flawless Devanagari, Tamil, Telugu, Kannada, Bengali, Gujarati, Gurmukhi, Malayalam, and Odia shaping via *Print → Save as PDF*.
- **Zero Extra Frontend Framework Bloat:** Pure React 18 + Vite 6 + `lucide-react` + a custom design-token CSS system (`39.4 kB` / `8.6 kB` gzipped) with full desktop, laptop, tablet, and mobile responsiveness.

---

## Live Classroom State Machine

```mermaid
stateDiagram-v2
    [*] --> TEACHING : Start Live AI Class
    TEACHING --> GREETING : One-tap Open Mic (or Cam / Raise)
    GREETING --> LISTENING : Teacher greets student by name
    LISTENING --> TEACHING : 5s silence (auto-continue)
    LISTENING --> DOUBT_ANSWER : Voice sent (2.2s pause after speaking)
    DOUBT_ANSWER --> CLARITY_CHECK : Answers + asks "Ab clear hai?"
    CLARITY_CHECK --> RE_EXPLAIN : "Nahi samjha / Dobara batao"
    RE_EXPLAIN --> CLARITY_CHECK : New simple Indian analogy
    CLARITY_CHECK --> TEACHING : "Haan, clear hai!" (next slide)
    TEACHING --> CHECKPOINT_MCQ : Slide audio finishes
    CHECKPOINT_MCQ --> TEACHING : Submit -> Result -> Next Slide
```

---

## Supported Indian Languages & Voices

All 11 languages include verified `bulbul:v4-flash` persona voices (with live **Preview** inside the setup modal):

- **Hindi / Hinglish** (`hi-IN`) — Ishita (EdTech), Ritu, Ishita (Mix), Shubh, Amit
- **Marathi / Marathlish** (`mr-IN`) — Ishita, Nilesh, Rupali, Soham
- **English (India)** (`en-IN`) — Aparna, Kalpit, Simran, Dev
- **Tamil / Tanglish** (`ta-IN`) — Gokul, Vijay, Priya
- **Telugu / Tenglish** (`te-IN`) — Kavitha, Pooja, Tarun
- **Kannada / Kanglish** (`kn-IN`) — Chaitra, Chetan, Suchitra
- **Bengali / Banglish** (`bn-IN`) — Roopa, Arnab
- **Gujarati / Gujlish** (`gu-IN`) — Pooja, Bhavik
- **Punjabi / Punglish** (`pa-IN`) — Anand, Harpreet
- **Malayalam / Manglish** (`ml-IN`) — Priya, Kavya, Aditya
- **Odia / Odlish** (`od-IN`) — Priya, Kavya, Aditya

---

## Project Structure

```text
saravam_hackthon/
├── .env                          # Local SARVAM_API_KEY (git-ignored)
├── .gitignore
├── README.md
├── requirements.txt              # Python dependencies
├── test_sarvam.py                # Minimal Sarvam SDK connectivity check
├── backend/
│   ├── __init__.py
│   ├── config.py                 # Model IDs, 11 languages, voices, clarity & action greetings
│   ├── curriculum.py             # 8 curated domains, subtopics & official PDF portals
│   ├── resources_service.py      # Live YouTube + Wikipedia fetch, ReportLab PDF & print sheet
│   ├── sarvam_service.py         # Parallel Sarvam orchestration & classroom state machine
│   └── main.py                   # FastAPI REST endpoints + built SPA static server
├── docs/
│   ├── demo/
│   │   └── vishwaguru-demo.mp4   # Embedded walkthrough demo video
│   └── screenshots/              # 8 embedded UI screenshots (01–08)
└── frontend/
    ├── index.html                # Brand favicon & Google Fonts (Rozha One, Fraunces, Caveat, Noto Sans Indic)
    ├── package.json
    ├── vite.config.js            # Dev proxy (/api -> http://127.0.0.1:8000)
    ├── public/avatars/           # Photorealistic lip-sync studio keyframes (male & female)
    └── src/
        ├── main.jsx
        ├── index.css             # Unified enterprise design system & responsive layouts
        ├── api.js                # Clean fetch client preserving backend contracts
        ├── App.jsx               # SaaS shell (collapsible sidebar, topbar, routing, audio & state)
        ├── data/avatars.js       # 6 animated characters + 2 photo lip-sync studio presets
        └── components/
            ├── BrandLogo.jsx         # Custom विश्वगुरु SVG emblem
            ├── LearningWizard.jsx    # Non-scrollable Setup Path + 2-step modal wizard
            ├── LiveClassroom.jsx     # Teams-style classroom, Smartboard, 5s mic, MCQs & drawers
            ├── TeacherAvatar.jsx     # Multi-character animation rig & lip-sync engine
            ├── PreviousClassesView.jsx # KPI dashboard, search/filter/sort, Grid & Table views
            ├── NotebookView.jsx      # Searchable saved notes with audio replay & copy
            ├── PhraseXRay.jsx        # Mayura v1 style comparison modal
            ├── SettingsModal.jsx     # Student profile & live .env API key updater
            ├── ConfirmModal.jsx      # Accessible confirmation dialog for destructive actions
            └── ToastHost.jsx         # Non-blocking notification toasts
```

---

## Step-by-Step Setup from Scratch

### Prerequisites
- **Python 3.10+** (tested on Python 3.14.3)
- **Node.js 18+** & **npm** (tested on Node 20.20.0)
- A **Sarvam AI API key** (from your Sarvam AI dashboard)
- *(Optional)* Microphone & webcam permissions in Chrome/Edge for live voice Q&A and PiP view

### Step 1 — Clone the Repository
```bash
git clone https://github.com/garadshubham928/VishwaGuru.git
cd VishwaGuru
```

### Step 2 — Configure Your Sarvam API Key
Create a `.env` file in the project root:
```env
SARVAM_API_KEY=your_sarvam_api_key_here
```
> You can also update this key later directly from the **Settings** modal inside the app.

### Step 3 — Install Python Dependencies
```bash
python -m pip install -r requirements.txt
```
Dependencies installed: `sarvamai>=0.1.52`, `fastapi>=0.115.0`, `uvicorn>=0.30.0`, `python-multipart>=0.0.9`, `httpx>=0.27.0`, `reportlab>=4.0.0`.

### Step 4 — Verify Your Sarvam API Connection *(Optional)*
```bash
python test_sarvam.py
```
You should see a short live reply from `sarvam-105b`.

### Step 5 — Install Frontend Dependencies & Build
```bash
cd frontend
npm install
npm run build
cd ..
```
This outputs the optimized production bundle to `frontend/dist/`, which FastAPI serves directly.

### Step 6 — Run the Application
```bash
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```
Open **`http://127.0.0.1:8000`** in Chrome or Edge.

### Optional: Development Mode (Hot Reload)
Run backend and Vite dev server in two separate terminals:
```bash
# Terminal 1 (Backend with auto-reload)
python -m uvicorn backend.main:app --reload --port 8000

# Terminal 2 (Frontend with /api proxy)
cd frontend
npm run dev
```
Open **`http://localhost:5173`**.

---

## How to Test Every Feature

1. **Setup Path (Fresh Empty Selections):**
   - Nothing is pre-selected. Click any domain card (or type a custom goal in the bottom bar) → choose a **subtopic** (or type a custom chapter and press **`Set`**) + **level** → pick **language**, **style**, **voice** (click **`Preview`**), **pace**, and an **animated teacher character** → click **`Start Live AI Class`**.
2. **Live Classroom & Smartboard:**
   - Verify the adaptive duration header (`00:00 / ~XX:00`), progressive chalkboard bullets, **flow diagram**, **handwritten worked example**, live character **lip-sync & hand gestures**, and karaoke **CC** captions.
3. **One-Tap Hands-Free Mic & Personalized Greetings:**
   - Click **`Open Mic`** once → teacher greets you by your profile name → live **`5 → 4 → 3 → 2 → 1`** countdown appears.
   - Stay silent for 5 seconds to verify auto-continue, **or** speak a doubt aloud to verify `saaras:v4` transcription → answer → **clarity check** → *Explain again* or *Continue*.
   - Also toggle **`Cam`** and **`Raise`** to hear personalized greetings.
4. **Post-Slide Checkpoint MCQs:**
   - Let the slide audio finish (or click **`Slide Quiz`**) → answer the 2 MCQs → click **`Submit & See Result`** → verify score + explanation → **`Continue to Next Slide →`**.
5. **Materials Drawer & PDF Export:**
   - Open **`Materials`** → check live YouTube lecture thumbnails, Wikipedia & official PDF links, **`Download Revision PDF (.pdf)`**, and **`Print <Language> Script PDF`**.
6. **Home Without Dropping Class, Previous Classes, Notebook & Settings:**
   - Click **`Home`** inside the live class → confirm **`Rejoin Class`** stays active in the sidebar (and collapses/expands smoothly via the inside-sidebar toggle!).
   - Explore **`Previous Classes`** (KPI cards, search, filter, sort, Grid/Table toggle, confirm delete), **`Notebook`** (topic filter, copy, audio replay, Style X-Ray), and **`Settings`** (student profile + `.env` API key update).

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service status and active Sarvam model IDs |
| `GET` | `/api/config` | 8 topics, subtopics, 11 languages, voices, levels & models |
| `GET` | `/api/settings/status` | Non-sensitive API key status (`has_api_key`, masked hint) |
| `POST` | `/api/settings/api-key` | Safely updates `SARVAM_API_KEY` in `.env` & reloads live client |
| `POST` | `/api/topics/custom` | Generates a custom topic + subtopics from a user prompt |
| `POST` | `/api/tutor/start` | Computes adaptive duration, builds roadmap, Module 1, diagram, worked example, MCQs & TTS audio |
| `GET` | `/api/classroom/mic-greeting` | Cached personalized audio greeting (`event=mic\|cam\|hand`, `student_name`) |
| `POST` | `/api/tutor/ask` | Parallel runtime Q&A (`doubt` / `reexplain` / `continue` / `auto`), clarity check, Prism rubric & audio |
| `POST` | `/api/tutor/quiz` | Generates 3 exam-ready MCQs with explanations |
| `POST` | `/api/materials` | Live YouTube videos, Wikipedia summary, official PDF portals |
| `POST` | `/api/materials/pdf` | Downloads server-generated ReportLab `.pdf` revision sheet |
| `POST` | `/api/materials/print-sheet` | Returns print-perfect multilingual HTML study sheet |
| `POST` | `/api/stt` | Transcribes audio via `saaras:v4` (`mode="codemix"`) |
| `POST` | `/api/tts` | Synthesizes speech via `bulbul:v4-flash` with chosen persona & pace |
| `POST` | `/api/xray` | Compares Code-Mix ↔ Colloquial ↔ Formal via `mayura:v1` + transliteration |

---

## Client-Side Persistence (`localStorage`)

No external database is required for local review. All learner state persists automatically in the browser:
- `boloflow_profile_v1` — Student name, goal/exam, preferred language
- `boloflow_history_v1` — Previous & in-progress classes, progress, elapsed/doubt time, transcripts & scores
- `boloflow_notes_v2` — Saved Notebook explanations & Style X-Ray bookmarks

---

## Troubleshooting

- **`SARVAM_API_KEY is not set`:** Ensure `.env` exists in the project root with a single `SARVAM_API_KEY=...` line (no quotes or spaces around the key), or save it via the in-app **Settings** modal.
- **Changes not visible after rebuilding frontend:** Hard-refresh the browser with `Ctrl+Shift+R` (`Cmd+Shift+R` on macOS).
- **Microphone / camera blocked:** Click the lock icon next to `127.0.0.1:8000` in your browser address bar and allow **Microphone** (and optionally **Camera**). Text input (`Raise`) works fully without a microphone.
- **Native Indic characters in PDFs:** Use **`Print <Language> Script PDF`** inside the Materials drawer and choose *Save as PDF* for complete Devanagari/Tamil/Telugu/Kannada/etc. ligature rendering.

---

## Roadmap

- [ ] Real-time WebSocket streaming STT (`speech_to_text_realtime_streaming`) & TTS (`text_to_speech_streaming`) for sub-second interruption
- [ ] Upload PDF textbooks/handwritten notes via Sarvam `doc_ai` to auto-generate custom lessons
- [ ] Shareable PNG mastery card export with daily learning streaks & XP
- [ ] User accounts & cloud sync for cross-device class history

---

<div align="center">

**Built with ❤️ for the Sarvam AI Year-End Hackathon — Resolution 04: Learn a New Skill**

*Powered by Sarvam AI*

</div>
