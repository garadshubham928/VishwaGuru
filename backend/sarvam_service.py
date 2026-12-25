from __future__ import annotations

import json
import re
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from typing import Any

from sarvamai import SarvamAI

from backend.config import (
    ACTION_GREETINGS,
    CLARITY_CHECKS,
    CLASSROOM_UI_LABELS,
    DEFAULT_CLASS_MINUTES,
    DEFAULT_LANGUAGE,
    DEFAULT_VOICE,
    LANGUAGES,
    MIC_GREETINGS,
    MODEL_COACH,
    MODEL_DECISIONS,
    MODEL_DIALOGUE,
    MODEL_PROFESSOR,
    MODEL_STT,
    MODEL_TRANSLATE,
    MODEL_TTS,
    load_sarvam_api_key,
)


@lru_cache(maxsize=1)
def get_client() -> SarvamAI:
    return SarvamAI(api_subscription_key=load_sarvam_api_key())


def reset_client_cache() -> None:
    """Clear cached SarvamAI client & greeting TTS cache after updating SARVAM_API_KEY."""
    get_client.cache_clear()
    try:
        _cached_mic_tts.cache_clear()
    except Exception:
        pass


def _extract_json(raw: str) -> dict[str, Any]:
    text = (raw or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s*```$", "", text)
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", text, flags=re.DOTALL)
        if match:
            try:
                parsed = json.loads(match.group(0))
                return parsed if isinstance(parsed, dict) else {}
            except json.JSONDecodeError:
                pass
    return {}


def _chat_text(
    model: str,
    messages: list[dict[str, str]],
    temperature: float = 0.55,
    max_tokens: int = 1200,
    json_mode: bool = False,
) -> str:
    client = get_client()
    kwargs: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    if json_mode:
        kwargs["response_format"] = {"type": "json_object"}
    try:
        resp = client.chat.completions_v2(**kwargs)
    except Exception:
        kwargs.pop("response_format", None)
        kwargs["model"] = MODEL_DIALOGUE if model == MODEL_DIALOGUE else MODEL_PROFESSOR
        resp = client.chat.completions(**kwargs)
    return resp.choices[0].message.content or ""


def _lang_meta(code: str) -> dict[str, Any]:
    return LANGUAGES.get(code, LANGUAGES[DEFAULT_LANGUAGE])


def _style_instruction(style: str, lang_meta: dict[str, Any]) -> str:
    if style == "codemix" and lang_meta["code"] != "en-IN":
        return (
            f"Write in warm, crystal-clear {lang_meta['mix_name']} — use {lang_meta['name']} script for grammar/flow "
            "and keep key technical/scientific terms naturally in English (exactly how top IIT/MPSC teachers in India explain concepts!)."
        )
    if style == "formal":
        return (
            f"Write in clear, accurate, exam-ready formal {lang_meta['name']} suitable for MPSC/UPSC/University answers. "
            "Include precise standard terminology."
        )
    if lang_meta["code"] == "en-IN":
        return "Write in crisp, friendly, crystal-clear Indian English like an inspiring IIT professor."
    return f"Write in natural, easy-to-understand spoken {lang_meta['name']} that feels warm and approachable."


def _pick_valid_voice(language_code: str, requested_voice: str | None) -> str:
    meta = _lang_meta(language_code)
    valid_ids = [v["id"] for v in meta.get("voices", [])]
    if requested_voice and requested_voice in valid_ids:
        return requested_voice
    return valid_ids[0] if valid_ids else DEFAULT_VOICE


def transcribe_audio(
    audio_bytes: bytes,
    filename: str = "recording.webm",
    content_type: str = "audio/webm",
    language_code: str = "unknown",
    mode: str = "codemix",
) -> dict[str, Any]:
    client = get_client()
    safe_lang = language_code if language_code in LANGUAGES else "unknown"
    safe_mode = mode if mode in {"transcribe", "translate", "verbatim", "translit", "codemix"} else "codemix"
    # Sarvam Saaras v4 rejects MIME parameters like ';codecs=opus' — strip to clean base type!
    base_ct = (content_type or "audio/webm").split(";", 1)[0].strip().lower()
    allowed_cts = {
        "audio/webm", "video/webm", "audio/wav", "audio/x-wav", "audio/wave",
        "audio/mpeg", "audio/mp3", "audio/x-mpeg-3", "audio/x-mp3",
        "audio/ogg", "audio/opus", "audio/flac", "audio/x-flac",
        "audio/mp4", "audio/x-m4a", "audio/aac", "audio/x-aac", "application/octet-stream",
    }
    if base_ct not in allowed_cts:
        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "webm"
        ext_map = {"wav": "audio/wav", "ogg": "audio/ogg", "mp3": "audio/mpeg", "m4a": "audio/mp4", "webm": "audio/webm"}
        base_ct = ext_map.get(ext, "audio/webm")
    resp = client.speech_to_text.transcribe(
        file=(filename, audio_bytes, base_ct),
        model=MODEL_STT,
        mode=safe_mode,
        language_code=safe_lang,
    )
    return {
        "transcript": getattr(resp, "transcript", "") or "",
        "language_code": getattr(resp, "language_code", None) or language_code,
        "language_probability": getattr(resp, "language_probability", None),
        "model": MODEL_STT,
        "mode": safe_mode,
    }


def synthesize_speech(
    text: str,
    language_code: str = DEFAULT_LANGUAGE,
    voice_id: str | None = None,
    pace: float = 1.0,
) -> dict[str, Any]:
    client = get_client()
    meta = _lang_meta(language_code)
    speaker = _pick_valid_voice(language_code, voice_id)
    clamped_pace = max(0.7, min(1.3, float(pace)))
    clean_text = re.sub(r"[#*_`]+", "", (text or "")).strip()[:1200]
    if not clean_text:
        return {"audio_base64": "", "speaker": speaker, "model": MODEL_TTS}

    try:
        resp = client.text_to_speech.convert(
            text=clean_text,
            language_code=meta["code"],
            speaker=speaker,
            model=MODEL_TTS,
            pace=clamped_pace,
            output_audio_codec="mp3",
            enable_preprocessing=True,
        )
    except Exception:
        speaker = "priya"
        resp = client.text_to_speech.convert(
            text=clean_text,
            language_code=meta["code"],
            speaker=speaker,
            model=MODEL_TTS,
            pace=clamped_pace,
            output_audio_codec="mp3",
            enable_preprocessing=True,
        )

    audios = getattr(resp, "audios", None) or []
    return {
        "audio_base64": audios[0] if audios else "",
        "mime_type": "audio/mpeg",
        "speaker": speaker,
        "model": MODEL_TTS,
        "pace": clamped_pace,
    }


def generate_custom_topic(prompt: str, language_code: str = DEFAULT_LANGUAGE) -> dict[str, Any]:
    """Turn any free-form learner requirement into a structured Topic + 5 Subtopics."""
    meta = _lang_meta(language_code)
    sys_prompt = (
        "You are a senior curriculum designer at IIT. Convert the learner's requirement into a structured learning topic "
        "with 5 progressive subtopics (from fundamentals to mastery/exam readiness). "
        f"Learner preferred language context: {meta['name']}. "
        "Write titles and hints concisely in clear English (so resource/PDF/YouTube lookup works accurately). "
        "Return ONLY valid JSON:\n"
        '{"title": "2-4 word topic title", '
        '"tagline": "crisp 1-line learning promise", '
        '"recommended_level": "Beginner|Intermediate|Exam Ready", '
        '"subtopics": [{"id": "slug", "title": "short subtopic", "hint": "3-6 key concepts"}]}'
    )
    raw = _chat_text(
        MODEL_COACH,
        [{"role": "system", "content": sys_prompt}, {"role": "user", "content": prompt.strip()}],
        temperature=0.5,
        max_tokens=700,
        json_mode=True,
    )
    data = _extract_json(raw)
    raw_subs = data.get("subtopics") or []
    subtopics = []
    for i, s in enumerate(raw_subs[:6]):
        if isinstance(s, dict) and s.get("title"):
            slug = re.sub(r"[^a-z0-9]+", "-", str(s.get("id") or s["title"]).lower()).strip("-") or f"sub-{i}"
            subtopics.append({
                "id": slug[:28],
                "title": str(s["title"]),
                "hint": str(s.get("hint") or "Core concepts and applications"),
            })
    if not subtopics:
        subtopics = [
            {"id": "foundations", "title": "Core Foundations", "hint": "Key terms and big picture"},
            {"id": "mechanisms", "title": "How It Works", "hint": "Step-by-step concepts"},
            {"id": "applications", "title": "Real-World Applications", "hint": "Practical examples"},
            {"id": "practice", "title": "Exam / Interview Focus", "hint": "Common questions & traps"},
        ]

    title = str(data.get("title") or prompt.strip()[:36])
    tid = "custom-" + (re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:24] or "topic")
    return {
        "id": tid,
        "title": title,
        "icon": "sparkles",
        "tagline": str(data.get("tagline") or prompt.strip()),
        "accent": "saffron",
        "recommended_level": str(data.get("recommended_level") or "Beginner"),
        "subtopics": subtopics,
        "is_custom": True,
    }


def _extract_prism_score(ans: Any, max_index: float = 3.0, default: float = 0.75) -> float:
    if ans is None:
        return default
    raw = ans.get("score") if isinstance(ans, dict) else getattr(ans, "score", None)
    legend = ans.get("legend") if isinstance(ans, dict) else getattr(ans, "legend", None)
    if isinstance(raw, (int, float)):
        denom = float(len(legend) - 1) if isinstance(legend, dict) and len(legend) >= 2 else max_index
        return max(0.0, min(1.0, float(raw) / denom))
    return default


def _score_student_turn(
    topic: str,
    subtopic: str,
    level: str,
    user_text: str,
    current_node: str,
) -> dict[str, Any]:
    """Use Sarvam Prism for calibrated understanding/engagement rubric."""
    client = get_client()
    state = (
        f"Subject: {topic} > {subtopic} ({level}). Current lesson module: {current_node}. "
        f"Student's live question or answer: \"{user_text}\""
    )
    try:
        resp = client.decisions.create(
            model=MODEL_DECISIONS,
            state=state,
            questions={
                "understanding": {
                    "type": "score",
                    "instructions": "Rate the student's demonstrated conceptual grasp or quality of reasoning (higher is stronger).",
                    "criteria": [
                        "No grasp or off-topic",
                        "Basic curiosity / starting out",
                        "Solid grasp with minor gaps",
                        "Strong, accurate conceptual clarity",
                    ],
                },
                "question_depth": {
                    "type": "score",
                    "instructions": "Rate how thoughtful, specific, and relevant the student's message is for mastering this topic.",
                    "criteria": [
                        "Vague or unrelated",
                        "Simple clarifying prompt",
                        "Focused concept question or answer",
                        "Insightful / exam-level reasoning",
                    ],
                },
                "ready_to_advance": {
                    "type": "noul",
                    "instructions": "Does the student explicitly ask to move to the next concept OR show solid readiness to proceed?",
                },
            },
        )
        answers = getattr(resp, "answers", {}) or {}
        u_val = _extract_prism_score(answers.get("understanding"), 3.0, 0.7)
        d_val = _extract_prism_score(answers.get("question_depth"), 3.0, 0.72)
        adv_raw = answers.get("ready_to_advance")
        noul = adv_raw.get("noul") if isinstance(adv_raw, dict) else getattr(adv_raw, "noul", 0.0)
        return {
            "understanding": round(u_val * 100),
            "depth": round(d_val * 100),
            "ready_to_advance": bool(isinstance(noul, (int, float)) and noul >= 0.58),
            "scorer": MODEL_DECISIONS,
        }
    except Exception:
        return {
            "understanding": 72,
            "depth": 75,
            "ready_to_advance": False,
            "scorer": "fallback",
        }


def get_mic_greeting_audio(
    language_code: str,
    voice_id: str | None = None,
    pace: float = 1.0,
    event: str = "mic",
    student_name: str = "",
) -> dict[str, Any]:
    """Generate & cache personalized teacher greeting ('Haan Shubham, bolo...') for mic, cam, or hand raise."""
    meta = _lang_meta(language_code)
    safe_event = event if event in {"mic", "cam", "hand"} else "mic"
    clean_name = re.sub(r"[^A-Za-z0-9\s\u0900-\u0DFF-]", "", (student_name or "").strip())[:24].strip()
    first_name = clean_name.split()[0] if clean_name else ""
    if first_name:
        tpl = ACTION_GREETINGS.get(meta["code"], ACTION_GREETINGS["en-IN"]).get(safe_event, ACTION_GREETINGS["en-IN"]["mic"])
        text = tpl.format(name=first_name)
    else:
        if safe_event == "mic":
            text = MIC_GREETINGS.get(meta["code"], MIC_GREETINGS["en-IN"])
        else:
            fallback_name = "Dost" if meta["code"] in {"hi-IN", "mr-IN"} else "friend"
            tpl = ACTION_GREETINGS.get(meta["code"], ACTION_GREETINGS["en-IN"]).get(safe_event, ACTION_GREETINGS["en-IN"]["mic"])
            text = tpl.format(name=fallback_name)
    speaker = _pick_valid_voice(meta["code"], voice_id)
    return _cached_mic_tts(meta["code"], speaker, round(float(pace), 2), text)


def _normalize_mcqs(raw_mcqs: Any) -> list[dict[str, Any]]:
    result = []
    if not isinstance(raw_mcqs, list):
        return result
    for q in raw_mcqs[:3]:
        if isinstance(q, dict) and q.get("question") and isinstance(q.get("options"), list) and len(q["options"]) >= 2:
            opts = [str(o) for o in q["options"][:4]]
            result.append({
                "question": str(q["question"]),
                "options": opts,
                "correct_index": max(0, min(len(opts) - 1, int(q.get("correct_index") or 0))),
                "explanation": str(q.get("explanation") or ""),
            })
    return result


def _normalize_diagram(raw_diag: Any, fallback_title: str) -> dict[str, Any]:
    if isinstance(raw_diag, dict) and isinstance(raw_diag.get("steps"), list) and len(raw_diag["steps"]) >= 2:
        return {
            "caption": str(raw_diag.get("caption") or f"{fallback_title} — Flow Diagram"),
            "steps": [str(s)[:34] for s in raw_diag["steps"][:5]],
        }
    return {"caption": "", "steps": []}


def _normalize_written_example(raw_ex: Any) -> dict[str, Any]:
    if isinstance(raw_ex, dict) and isinstance(raw_ex.get("lines"), list) and len(raw_ex["lines"]) >= 1:
        return {
            "title": str(raw_ex.get("title") or "Worked Real-World Example"),
            "lines": [str(ln)[:120] for ln in raw_ex["lines"][:4]],
        }
    return {"title": "", "lines": []}


@lru_cache(maxsize=64)
def _cached_mic_tts(lang_code: str, speaker: str, pace: float, text: str) -> dict[str, Any]:
    audio = synthesize_speech(text=text, language_code=lang_code, voice_id=speaker, pace=pace)
    return {
        "text": text,
        "language_code": lang_code,
        "speaker": audio.get("speaker", speaker),
        "audio_base64": audio.get("audio_base64", ""),
        "mime_type": audio.get("mime_type", "audio/mpeg"),
    }


def _compute_adaptive_duration(topic_title: str, subtopic_title: str, level: str) -> tuple[int, int, str]:
    """Compute realistic adaptive class duration (minutes, modules, reason) from topic depth & level."""
    lvl = (level or "Beginner").lower()
    topic_low = f"{topic_title} {subtopic_title}".lower()

    # Base duration by level depth
    if "exam" in lvl or "interview" in lvl:
        mins, mods, lvl_note = 22, 9, "Exam/Interview depth"
    elif "inter" in lvl:
        mins, mods, lvl_note = 16, 7, "Intermediate depth"
    else:
        mins, mods, lvl_note = 11, 6, "Focused Beginner pace"

    # Topic complexity adjustment
    heavy_keywords = (
        "system design", "dsa", "data structure", "algorithm", "polity", "constitution",
        "economy", "history", "calculus", "linear algebra", "ai", "machine learning",
        "operating system", "dbms", "network", "anatomy", "criminal", "geopolitics", "mpsc", "upsc",
    )
    if any(k in topic_low for k in heavy_keywords):
        mins += 4
        mods = min(10, mods + 1)
        depth_note = "deep multi-concept topic"
    elif len(subtopic_title.split()) >= 4:
        mins += 2
        depth_note = "detailed subtopic"
    else:
        depth_note = "core concept topic"

    mins = max(8, min(30, mins))
    return mins, mods, f"{lvl_note} • {depth_note}"


def start_tutor_lesson(
    topic_title: str,
    subtopic_title: str,
    level: str,
    language_code: str,
    style: str,
    custom_goal: str = "",
    duration_minutes: int | None = None,
) -> dict[str, Any]:
    """Generate an adaptive roadmap & duration based on topic depth and level, and start Module 1."""
    meta = _lang_meta(language_code)
    auto_mins, slide_count, duration_reason = _compute_adaptive_duration(topic_title, subtopic_title, level)
    target_mins = max(8, min(30, int(duration_minutes))) if duration_minutes else auto_mins
    goal_line = f"Specific student goal: {custom_goal}." if custom_goal else ""
    sys_prompt = (
        f"You are an extraordinary IIT professor teaching a LIVE 1-on-1 ADAPTIVE VIDEO CLASS (~{target_mins} min estimated based on {duration_reason}) "
        f"on {topic_title} -> {subtopic_title} (Level: {level}). {goal_line}\n"
        f"{_style_instruction(style, meta)}\n"
        f"Design a thorough {slide_count}-module sequential class syllabus (~{round(target_mins / slide_count, 1)} minutes per module, "
        "moving smoothly from welcome & intuition -> core theory -> mechanisms -> formulas/frameworks -> Indian real-world case studies -> "
        "common mistakes/exam traps -> practice -> final recap).\n"
        "Speak warmly directly to the student like a real human teacher on camera. Do NOT promise a fixed rigid timer—mention we will move at their pace! "
        "Give a rich, clear opening lecture for Module 1 (natural spoken pacing ~45-60 seconds, 5-8 engaging sentences). "
        "Return ONLY valid JSON with these exact keys:\n"
        f'{{"roadmap": ["{slide_count} concise progressive module titles in English/roman"], '
        '"slide_title": "punchy smartboard heading for Module 1", '
        '"board_bullets": ["3-4 crisp short lines to write on the chalkboard"], '
        '"formula_or_term": "1 key formula, law, or definition highlight (optional)", '
        '"diagram": {"caption": "short diagram title", "steps": ["3-4 short connected flow/process box labels"]}, '
        '"written_example": {"title": "Real-World Worked Example title", "lines": ["2-3 short human-style notebook/chalkboard steps solving or showing a concrete Indian real-world example"]}, '
        '"slide_mcqs": [{"question": "short checkpoint MCQ testing Module 1", "options": ["A", "B", "C", "D"], "correct_index": 0, "explanation": "1 short line why"}, {"question": "2nd quick MCQ", "options": ["A", "B", "C", "D"], "correct_index": 1, "explanation": "1 short line why"}], '
        '"lesson_text": "clear, engaging live-class lecture text (5-8 warm conversational sentences)", '
        '"spoken_summary": "full natural 5-8 sentence spoken lecture script for TTS (~50 seconds, no markdown, no bullets, no emojis)", '
        '"english_summary": "concise English summary for PDF notes", '
        '"analogy": "1 crisp memorable real-world Indian analogy", '
        '"key_takeaways": ["4 punchy bullet points in English/roman for PDF notes"], '
        '"check_question": "1 quick friendly question to check understanding", '
        '"suggested_questions": ["3 short clickable doubts for the student in English/Roman script"]}'
    )
    raw = _chat_text(
        MODEL_PROFESSOR,
        [{"role": "system", "content": sys_prompt}, {"role": "user", "content": f"Begin the {target_mins}-minute live video class on {subtopic_title} now!"}],
        temperature=0.55,
        max_tokens=2100,
        json_mode=True,
    )
    data = _extract_json(raw)
    roadmap = [str(r) for r in (data.get("roadmap") or [])][:slide_count]
    if len(roadmap) < 6:
        roadmap = [
            f"Welcome & Big Picture of {subtopic_title}",
            "Core Foundations & Intuition",
            "How It Actually Works (Step by Step)",
            "Key Terms, Laws & Frameworks",
            "Real-World Indian Examples & Case Studies",
            "Common Misconceptions & Exam Traps",
            "Applied Problem / Question Walkthrough",
            "Final Recap & Revision Checklist",
        ][:slide_count]
    lesson_text = str(data.get("lesson_text") or raw.strip()[:900] or f"Welcome! Let's master {subtopic_title} step by step.")
    spoken_summary = str(data.get("spoken_summary") or lesson_text[:950])
    takeaways = [str(t) for t in (data.get("key_takeaways") or [])][:5]
    board_bullets = [str(b) for b in (data.get("board_bullets") or takeaways)][:4]
    suggested = [str(q) for q in (data.get("suggested_questions") or [])][:3]
    if not suggested:
        suggested = [
            "Explain with a simpler analogy",
            f"Give me an exam question on {subtopic_title}",
            "Next module please →",
        ]

    return {
        "roadmap": roadmap,
        "duration_minutes": target_mins,
        "duration_reason": duration_reason,
        "current_node_index": 0,
        "classroom_state": "teaching",
        "smartboard": {
            "slide_title": str(data.get("slide_title") or roadmap[0]),
            "bullets": board_bullets,
            "formula_or_term": str(data.get("formula_or_term") or ""),
            "analogy": str(data.get("analogy") or ""),
            "diagram": _normalize_diagram(data.get("diagram"), str(data.get("slide_title") or roadmap[0])),
            "written_example": _normalize_written_example(data.get("written_example")),
        },
        "slide_mcqs": _normalize_mcqs(data.get("slide_mcqs")),
        "lesson_text": lesson_text,
        "spoken_summary": spoken_summary,
        "english_summary": str(data.get("english_summary") or lesson_text[:300]),
        "analogy": str(data.get("analogy") or ""),
        "key_takeaways": takeaways,
        "check_question": str(data.get("check_question") or ""),
        "suggested_questions": suggested,
        "clarity_labels": CLASSROOM_UI_LABELS.get(meta["code"], CLASSROOM_UI_LABELS["en-IN"]),
        "mic_greeting": MIC_GREETINGS.get(meta["code"], MIC_GREETINGS["en-IN"]),
        "model": MODEL_PROFESSOR,
    }


def _detect_classroom_intent(user_text: str, action: str) -> str:
    """Resolve explicit button action or natural voice intent into doubt / reexplain / continue."""
    if action in {"doubt", "reexplain", "continue"}:
        return action
    low = (user_text or "").strip().lower()
    if re.search(
        r"\b(haan|ha|yes|yeah|yep|clear|got it|understood|samajh|samaj|samajlo|samzale|ho|continue|next|aage|agla|pudhe|proceed|move on|resume)\b",
        low,
    ) and not re.search(r"\b(nahi|nahin|no|not|didn'?t|don'?t|still|dobara|again|punha|confus|why|how|what|kya|ka)\b", low):
        return "continue"
    if re.search(
        r"\b(nahi|nahin|no|not clear|didn'?t get|confused|dobara|repeat|again|punha|explain again|simpler|samajh nahi|samjle nahi)\b",
        low,
    ):
        return "reexplain"
    return "doubt"


def run_tutor_qa_turn(
    topic_title: str,
    subtopic_title: str,
    level: str,
    language_code: str,
    style: str,
    roadmap: list[str],
    current_node_index: int,
    history: list[dict[str, str]],
    user_text: str,
    custom_goal: str = "",
    action: str = "auto",
) -> dict[str, Any]:
    """Live classroom state machine: answer doubt + clarity check, re-explain simply, or resume next slide."""
    meta = _lang_meta(language_code)
    safe_idx = max(0, min(len(roadmap) - 1, current_node_index)) if roadmap else 0
    resolved_action = _detect_classroom_intent(user_text, action)

    if resolved_action == "continue":
        next_idx = min(len(roadmap) - 1, safe_idx + 1) if roadmap else 0
        target_node = roadmap[next_idx] if roadmap else subtopic_title
        is_final = roadmap and safe_idx >= len(roadmap) - 1
    else:
        next_idx = safe_idx
        target_node = roadmap[safe_idx] if roadmap else subtopic_title
        is_final = False

    clarity_line = CLARITY_CHECKS.get(meta["code"], CLARITY_CHECKS["en-IN"])
    clarity_labels = CLASSROOM_UI_LABELS.get(meta["code"], CLASSROOM_UI_LABELS["en-IN"])

    if resolved_action == "continue":
        mode_instruction = (
            f"The student confirmed they understood! Warmly acknowledge ('Bahut badhiya!' / 'Awesome!' equivalent), "
            + (
                f"and deliver a concise wrap-up summary + encouragement to try the Quick Quiz & download notes."
                if is_final
                else f"and smoothly continue teaching the LIVE CLASS on Slide {next_idx + 1}: '{target_node}'."
            )
            + " Do NOT ask the clarity check yet—end with a brief engaging hook into this slide."
        )
    elif resolved_action == "reexplain":
        mode_instruction = (
            "The student did NOT fully understand yet! Stay super patient, reassuring, and warm. "
            "Re-explain the concept from ZERO using a completely NEW, super-simple everyday Indian analogy (like kitchen, cricket, traffic, chai, or phone battery). "
            "Use very short sentences. "
            f"At the END of spoken_summary and inside clarity_check, naturally ask: \"{clarity_line}\""
        )
    else:
        mode_instruction = (
            "The student opened their mic MID-CLASS to ask ANY question (could be directly about this slide, a related concept, an exam/MPSC doubt, or even a general follow-up!). "
            "Pause the slide, welcome the question warmly, and resolve it thoroughly and accurately no matter what they asked — with a crisp example. "
            f"VERY IMPORTANT: After resolving it, DO NOT just stop — naturally ask if it is clear now using this exact meaning: \"{clarity_line}\""
        )

    prof_system = (
        f"You are an extraordinary IIT professor teaching a LIVE 1-on-1 VIDEO CLASS on {topic_title} -> {subtopic_title} "
        f"(Level: {level}). {f'Goal: {custom_goal}.' if custom_goal else ''}\n"
        f"Roadmap: {', '.join(f'{i+1}. {r}' for i, r in enumerate(roadmap))}\n"
        f"Current slide: {next_idx + 1}. {target_node}.\n"
        f"{_style_instruction(style, meta)}\n"
        f"{mode_instruction}\n"
        "Return ONLY valid JSON:\n"
        '{"slide_title": "short smartboard heading reflecting what you are explaining RIGHT NOW", '
        '"board_bullets": ["3 crisp short lines to show on the smartboard"], '
        '"formula_or_term": "1 key term, formula, or memory cue (optional)", '
        '"diagram": {"caption": "short diagram title", "steps": ["3-4 short connected flow labels"]}, '
        '"written_example": {"title": "Worked Example", "lines": ["2-3 concise real-world notebook/chalkboard steps"]}, '
        '"slide_mcqs": [{"question": "short checkpoint MCQ for this slide (include 2 when continuing to a new slide, empty list for doubts)", "options": ["A", "B", "C", "D"], "correct_index": 0, "explanation": "short why"}], '
        '"answer_text": "clear, warm live-class spoken explanation for captions (4-6 short sentences)", '
        '"spoken_summary": "exact natural voice script for TTS (no markdown, no bullets, no emojis; INCLUDE the clarity check at the end when answering a doubt or re-explaining!)", '
        '"english_summary": "short crisp English summary for PDF notes", '
        '"analogy": "1 crisp everyday analogy", '
        '"clarity_check": "the clarity-check question asked (empty string ONLY when continuing to a new slide)", '
        '"check_question": "optional short check question for continuing slides", '
        '"suggested_questions": ["3 short clickable follow-up prompts in English/Roman script"]}'
    )

    convo: list[dict[str, str]] = [{"role": "system", "content": prof_system}]
    for msg in history[-8:]:
        role = "assistant" if msg.get("role") == "assistant" else "user"
        convo.append({"role": role, "content": msg.get("content", "")[:900]})
    convo.append({"role": "user", "content": user_text})

    coach_system = (
        f"You are an exam & mastery coach tracking a student learning {topic_title} -> {subtopic_title} ({level}). "
        "Extract 2 punchy revision takeaways (in clear English so they export cleanly to PDF notes) and 1 high-value exam/interview tip. "
        "Return ONLY valid JSON:\n"
        '{"takeaways": ["2 concise key facts/formulas to remember"], '
        '"exam_tip": "1 crisp tip for MPSC/UPSC/GATE/interviews/real mastery (max 22 words)"}'
    )
    coach_user = f"Current slide: {target_node}\nStudent said: {user_text}"

    def _call_prof() -> dict[str, Any]:
        raw = _chat_text(MODEL_PROFESSOR, convo, temperature=0.5, max_tokens=1400, json_mode=True)
        parsed = _extract_json(raw)
        if not parsed.get("answer_text"):
            return {
                "answer_text": raw.strip()[:800] or "Great question! Let's break that down step by step.",
                "spoken_summary": raw.strip()[:420],
                "english_summary": raw.strip()[:280],
                "board_bullets": [],
                "analogy": "",
                "clarity_check": clarity_line if resolved_action != "continue" else "",
                "suggested_questions": ["Yes, clear! Continue", "Explain again simply", "Give another example"],
            }
        return parsed

    def _call_coach() -> dict[str, Any]:
        raw = _chat_text(
            MODEL_COACH,
            [{"role": "system", "content": coach_system}, {"role": "user", "content": coach_user}],
            temperature=0.35,
            max_tokens=500,
            json_mode=True,
        )
        return _extract_json(raw)

    with ThreadPoolExecutor(max_workers=3) as pool:
        f_prof = pool.submit(_call_prof)
        f_coach = pool.submit(_call_coach)
        f_prism = pool.submit(_score_student_turn, topic_title, subtopic_title, level, user_text, target_node)
        prof = f_prof.result()
        coach = f_coach.result()
        prism = f_prism.result()

    answer_text = str(prof.get("answer_text") or "")
    spoken_summary = str(prof.get("spoken_summary") or answer_text[:450])
    returned_clarity = str(prof.get("clarity_check") or "")
    if resolved_action in {"doubt", "reexplain"}:
        if not returned_clarity:
            returned_clarity = clarity_line
        # Guarantee the teacher ALWAYS asks if it's clear in spoken voice too!
        if not re.search(r"clear|समझ|समज|புரி|అర్థ|ಅರ್ಥ|বুঝ|સમજ|ਸਮਝ|മനസ്സില|ବୁଝି|\?", spoken_summary[-160:], re.IGNORECASE):
            spoken_summary = f"{spoken_summary.rstrip()} {returned_clarity}"
        if not re.search(r"clear|समझ|समज|புரி|అర్థ|ಅರ್ಥ|বুঝ|સમજ|ਸਮਝ|മനസ്സില|ବୁଝି|\?", answer_text[-160:], re.IGNORECASE):
            answer_text = f"{answer_text.rstrip()}\n\n{returned_clarity}"
        classroom_state = "clarity_check"
    else:
        returned_clarity = ""
        classroom_state = "completed" if is_final else "teaching"

    takeaways = [str(t) for t in (coach.get("takeaways") or [])][:3]
    board_bullets = [str(b) for b in (prof.get("board_bullets") or takeaways)][:4]
    suggested = [str(q) for q in (prof.get("suggested_questions") or [])][:3]

    # Adaptive timing delta based on student's real-time understanding (Sarvam Prism!)
    understanding_val = int(prism.get("understanding") or 70)
    if resolved_action in {"doubt", "reexplain"} or understanding_val < 55:
        duration_delta_sec = 120
        pacing_note = "+2m added for deeper clarity"
    elif resolved_action == "continue" and understanding_val >= 82:
        duration_delta_sec = -30
        pacing_note = "Fast-tracking — great grasp!"
    else:
        duration_delta_sec = 0
        pacing_note = "Right on adaptive pace"

    return {
        "answer_text": answer_text,
        "duration_delta_sec": duration_delta_sec,
        "pacing_note": pacing_note,
        "spoken_summary": spoken_summary,
        "english_summary": str(prof.get("english_summary") or answer_text[:280]),
        "analogy": str(prof.get("analogy") or ""),
        "check_question": str(prof.get("check_question") or ""),
        "clarity_check": returned_clarity,
        "clarity_labels": clarity_labels,
        "classroom_state": classroom_state,
        "resolved_action": resolved_action,
        "smartboard": {
            "slide_title": str(prof.get("slide_title") or target_node),
            "bullets": board_bullets,
            "formula_or_term": str(prof.get("formula_or_term") or ""),
            "analogy": str(prof.get("analogy") or ""),
            "diagram": _normalize_diagram(prof.get("diagram"), str(prof.get("slide_title") or target_node)),
            "written_example": _normalize_written_example(prof.get("written_example")),
        },
        "slide_mcqs": _normalize_mcqs(prof.get("slide_mcqs")) if resolved_action == "continue" else [],
        "suggested_questions": suggested,
        "takeaways": takeaways,
        "exam_tip": str(coach.get("exam_tip") or "Write down the core concept in one line from memory right after class."),
        "scores": {
            "understanding": prism["understanding"],
            "depth": prism["depth"],
            "scorer": prism["scorer"],
        },
        "current_node_index": next_idx,
        "advanced": next_idx > safe_idx,
        "models_used": {
            "professor": MODEL_PROFESSOR,
            "coach": MODEL_COACH,
            "rubric": prism["scorer"],
        },
    }


def generate_quick_quiz(
    topic_title: str,
    subtopic_title: str,
    level: str,
    language_code: str,
    style: str,
) -> dict[str, Any]:
    """Generate 3 crisp, exam-ready MCQs with explanations."""
    meta = _lang_meta(language_code)
    sys_prompt = (
        f"You are an IIT/UPSC question setter creating a 3-question diagnostic MCQ quiz on {topic_title} -> {subtopic_title} ({level}). "
        f"{_style_instruction(style, meta)}\n"
        "Make distractors realistic (test understanding, not trivial trivia). "
        "Return ONLY valid JSON:\n"
        '{"questions": [{"question": "...", "options": ["A", "B", "C", "D"], "correct_index": 0, "explanation": "concise why"}]}'
    )
    raw = _chat_text(
        MODEL_COACH,
        [{"role": "system", "content": sys_prompt}, {"role": "user", "content": "Generate the 3 MCQs now."}],
        temperature=0.45,
        max_tokens=1000,
        json_mode=True,
    )
    data = _extract_json(raw)
    questions = []
    for q in (data.get("questions") or [])[:4]:
        if isinstance(q, dict) and q.get("question") and isinstance(q.get("options"), list) and len(q["options"]) >= 2:
            questions.append({
                "question": str(q["question"]),
                "options": [str(o) for o in q["options"][:4]],
                "correct_index": max(0, min(len(q["options"][:4]) - 1, int(q.get("correct_index") or 0))),
                "explanation": str(q.get("explanation") or ""),
            })
    return {
        "topic": topic_title,
        "subtopic": subtopic_title,
        "questions": questions,
        "model": MODEL_COACH,
    }


def compare_registers(text: str, target_language_code: str, source_language_code: str = "en-IN") -> dict[str, Any]:
    """Compare Code-Mix vs Colloquial vs Formal phrasing using Sarvam Mayura v1 + Transliterate."""
    client = get_client()
    clean = (text or "").strip()[:500]
    if not clean:
        return {"error": "Empty text"}

    target = _lang_meta(target_language_code)["code"]
    anchor_en = clean
    if source_language_code != "en-IN":
        try:
            en_resp = client.text.translate(
                input=clean,
                source_language_code=source_language_code,
                target_language_code="en-IN",
                mode="modern-colloquial",
                model=MODEL_TRANSLATE,
            )
            if en_resp.translated_text:
                anchor_en = en_resp.translated_text
        except Exception:
            anchor_en = clean

    modes = [
        ("code-mixed", "Easy Code-Mix", "Best for fast intuition with English tech terms"),
        ("modern-colloquial", "Natural Spoken", "Warm everyday explanation in native language"),
        ("formal", "Exam Formal", "Polished textbook wording for written exams"),
    ]

    def _fetch(item: tuple[str, str, str]) -> dict[str, str]:
        mode_id, label, desc = item
        native = ""
        roman = ""
        try:
            tr = client.text.translate(
                input=anchor_en,
                source_language_code="en-IN",
                target_language_code=target,
                mode=mode_id,
                model=MODEL_TRANSLATE,
                output_script="spoken-form-in-native" if mode_id != "formal" else "fully-native",
            )
            native = tr.translated_text or ""
        except Exception:
            native = ""
        if native and target != "en-IN":
            try:
                tl = client.text.transliterate(input=native, source_language_code=target, target_language_code="en-IN")
                roman = getattr(tl, "transliterated_text", "") or ""
            except Exception:
                roman = ""
        return {"mode": mode_id, "label": label, "description": desc, "native": native, "roman": roman}

    with ThreadPoolExecutor(max_workers=3) as pool:
        variants = list(pool.map(_fetch, modes))

    return {
        "english": anchor_en,
        "language_code": target,
        "language_name": _lang_meta(target)["name"],
        "variants": variants,
        "model": MODEL_TRANSLATE,
    }
