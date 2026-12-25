from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend.config import (
    DEFAULT_CLASS_MINUTES,
    DEFAULT_LANGUAGE,
    LANGUAGES,
    MODEL_COACH,
    MODEL_DECISIONS,
    MODEL_DIALOGUE,
    MODEL_PROFESSOR,
    MODEL_STT,
    MODEL_TRANSLATE,
    MODEL_TTS,
    ROOT_DIR,
)
from backend.curriculum import TOPICS
from backend.resources_service import (
    build_multilingual_print_html,
    build_study_pdf_bytes,
    gather_study_materials,
)
from backend.sarvam_service import (
    compare_registers,
    generate_custom_topic,
    generate_quick_quiz,
    get_mic_greeting_audio,
    reset_client_cache,
    run_tutor_qa_turn,
    start_tutor_lesson,
    synthesize_speech,
    transcribe_audio,
)

app = FastAPI(title="विश्वगुरु (VishwaGuru) — Sarvam Multilingual Live AI Classroom", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class CustomTopicRequest(BaseModel):
    prompt: str = Field(..., min_length=3, max_length=320)
    language_code: str = DEFAULT_LANGUAGE


class StartTutorRequest(BaseModel):
    topic_id: str | None = None
    topic_title: str = Field(..., min_length=1, max_length=120)
    subtopic_title: str = Field(..., min_length=1, max_length=160)
    level: str = "Beginner"
    language_code: str = DEFAULT_LANGUAGE
    teaching_style: str = "codemix"
    voice_id: str | None = None
    pace: float = 1.0
    custom_goal: str = ""
    duration_minutes: int | None = None
    include_audio: bool = True


class TutorAskRequest(BaseModel):
    topic_title: str
    subtopic_title: str
    level: str = "Beginner"
    language_code: str = DEFAULT_LANGUAGE
    teaching_style: str = "codemix"
    voice_id: str | None = None
    pace: float = 1.0
    custom_goal: str = ""
    roadmap: list[str] = Field(default_factory=list)
    current_node_index: int = 0
    history: list[dict[str, str]] = Field(default_factory=list)
    user_text: str = Field(..., min_length=1, max_length=1200)
    action: str = "auto"  # auto | doubt | reexplain | continue
    include_audio: bool = True


class QuizRequest(BaseModel):
    topic_title: str
    subtopic_title: str
    level: str = "Beginner"
    language_code: str = DEFAULT_LANGUAGE
    teaching_style: str = "codemix"


class MaterialsRequest(BaseModel):
    topic_id: str | None = None
    topic_title: str
    subtopic_title: str
    language_code: str = DEFAULT_LANGUAGE


class StudyExportRequest(BaseModel):
    topic_title: str
    subtopic_title: str
    level: str = "Beginner"
    language_code: str = DEFAULT_LANGUAGE
    roadmap: list[str] = Field(default_factory=list)
    messages: list[dict[str, Any]] = Field(default_factory=list)
    takeaways: list[str] = Field(default_factory=list)
    youtube_videos: list[dict[str, str]] = Field(default_factory=list)
    references: list[dict[str, str]] = Field(default_factory=list)


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1200)
    language_code: str = DEFAULT_LANGUAGE
    voice_id: str | None = None
    pace: float = 1.0


class XRayRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=700)
    target_language_code: str = DEFAULT_LANGUAGE
    source_language_code: str = "en-IN"


class ApiKeyUpdateRequest(BaseModel):
    api_key: str = Field(..., min_length=8, max_length=256)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "app": "विश्वगुरु (VishwaGuru)",
        "version": "2.0.0",
        "models": {
            "professor": MODEL_PROFESSOR,
            "dialogue": MODEL_DIALOGUE,
            "coach": MODEL_COACH,
            "stt": MODEL_STT,
            "tts": MODEL_TTS,
            "translate": MODEL_TRANSLATE,
            "decisions": MODEL_DECISIONS,
        },
    }


@app.get("/api/config")
def get_config():
    return {
        "languages": list(LANGUAGES.values()),
        "topics": TOPICS,
        "levels": ["Beginner", "Intermediate", "Exam / Interview Ready"],
        "models": {
            "professor": MODEL_PROFESSOR,
            "dialogue": MODEL_DIALOGUE,
            "coach": MODEL_COACH,
            "stt": MODEL_STT,
            "tts": MODEL_TTS,
            "translate": MODEL_TRANSLATE,
            "decisions": MODEL_DECISIONS,
        },
    }


@app.get("/api/settings/status")
def settings_status():
    """Return non-sensitive API key configuration status (never returns the key itself)."""
    env_path = ROOT_DIR / ".env"
    has_key = bool(os.environ.get("SARVAM_API_KEY", "").strip())
    masked_hint = ""
    if env_path.exists():
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            name, value = line.split("=", 1)
            if name.strip() == "SARVAM_API_KEY":
                val = value.strip().strip("\"'")
                if val:
                    has_key = True
                    masked_hint = f"{val[:5]}••••{val[-4:]}" if len(val) > 10 else "••••"
                break
    return {
        "has_api_key": has_key,
        "masked_hint": masked_hint,
        "env_file_exists": env_path.exists(),
    }


@app.post("/api/settings/api-key")
def update_api_key(req: ApiKeyUpdateRequest):
    """Safely update SARVAM_API_KEY in project .env and refresh the live client immediately."""
    cleaned = req.api_key.strip().strip("\"'")
    if not cleaned or any(ch in cleaned for ch in ("\r", "\n", " ")):
        raise HTTPException(status_code=400, detail="API key cannot contain spaces or newlines.")

    env_path = ROOT_DIR / ".env"
    lines: list[str] = []
    updated = False
    if env_path.exists():
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            stripped = raw_line.strip()
            if stripped and not stripped.startswith("#") and "=" in stripped:
                k = stripped.split("=", 1)[0].strip()
                if k == "SARVAM_API_KEY":
                    lines.append(f"SARVAM_API_KEY={cleaned}")
                    updated = True
                    continue
            lines.append(raw_line)
    if not updated:
        lines.append(f"SARVAM_API_KEY={cleaned}")

    env_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    os.environ["SARVAM_API_KEY"] = cleaned
    reset_client_cache()

    masked = f"{cleaned[:5]}••••{cleaned[-4:]}" if len(cleaned) > 10 else "••••"
    return {"status": "saved", "has_api_key": True, "masked_hint": masked}


@app.post("/api/topics/custom")
def create_custom_topic(req: CustomTopicRequest):
    try:
        return generate_custom_topic(req.prompt, req.language_code)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not build custom topic: {exc}") from exc


@app.post("/api/tutor/start")
def start_tutor(req: StartTutorRequest):
    try:
        lesson = start_tutor_lesson(
            topic_title=req.topic_title,
            subtopic_title=req.subtopic_title,
            level=req.level,
            language_code=req.language_code,
            style=req.teaching_style,
            custom_goal=req.custom_goal,
            duration_minutes=req.duration_minutes,
        )
        audio = None
        if req.include_audio and lesson.get("spoken_summary"):
            try:
                audio = synthesize_speech(
                    text=lesson["spoken_summary"],
                    language_code=req.language_code,
                    voice_id=req.voice_id,
                    pace=req.pace,
                )
            except Exception:
                audio = None
        return {
            "lesson": lesson,
            "audio": audio,
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not start lesson: {exc}") from exc


@app.get("/api/classroom/mic-greeting")
def mic_greeting(
    language_code: str = DEFAULT_LANGUAGE,
    voice_id: str | None = None,
    pace: float = 1.0,
    event: str = "mic",
    student_name: str = "",
):
    try:
        return get_mic_greeting_audio(
            language_code=language_code,
            voice_id=voice_id,
            pace=pace,
            event=event,
            student_name=student_name,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not generate greeting: {exc}") from exc


@app.post("/api/tutor/ask")
def tutor_ask(req: TutorAskRequest):
    try:
        result = run_tutor_qa_turn(
            topic_title=req.topic_title,
            subtopic_title=req.subtopic_title,
            level=req.level,
            language_code=req.language_code,
            style=req.teaching_style,
            roadmap=req.roadmap,
            current_node_index=req.current_node_index,
            history=req.history,
            user_text=req.user_text,
            custom_goal=req.custom_goal,
            action=req.action,
        )
        audio = None
        if req.include_audio and result.get("spoken_summary"):
            try:
                audio = synthesize_speech(
                    text=result["spoken_summary"],
                    language_code=req.language_code,
                    voice_id=req.voice_id,
                    pace=req.pace,
                )
            except Exception:
                audio = None
        result["audio"] = audio
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not answer question: {exc}") from exc


@app.post("/api/tutor/quiz")
def tutor_quiz(req: QuizRequest):
    try:
        return generate_quick_quiz(
            topic_title=req.topic_title,
            subtopic_title=req.subtopic_title,
            level=req.level,
            language_code=req.language_code,
            style=req.teaching_style,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not generate quiz: {exc}") from exc


@app.post("/api/materials")
def get_materials(req: MaterialsRequest):
    try:
        return gather_study_materials(
            topic_id=req.topic_id,
            topic_title=req.topic_title,
            subtopic_title=req.subtopic_title,
            language_code=req.language_code,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not fetch study materials: {exc}") from exc


@app.post("/api/materials/pdf")
def download_study_pdf(req: StudyExportRequest):
    lang_name = LANGUAGES.get(req.language_code, {}).get("name", "English")
    pdf_bytes = build_study_pdf_bytes(
        topic=req.topic_title,
        subtopic=req.subtopic_title,
        level=req.level,
        language_name=lang_name,
        roadmap=req.roadmap,
        messages=req.messages,
        takeaways=req.takeaways,
        youtube_videos=req.youtube_videos,
        references=req.references,
    )
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", req.subtopic_title).strip("-").lower() or "study-notes"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="vishwaguru-{slug}.pdf"'},
    )


@app.post("/api/materials/print-sheet", response_class=HTMLResponse)
def print_multilingual_sheet(req: StudyExportRequest):
    lang_name = LANGUAGES.get(req.language_code, {}).get("name", "English")
    return HTMLResponse(
        content=build_multilingual_print_html(
            topic=req.topic_title,
            subtopic=req.subtopic_title,
            level=req.level,
            language_name=lang_name,
            roadmap=req.roadmap,
            messages=req.messages,
            takeaways=req.takeaways,
            youtube_videos=req.youtube_videos,
            references=req.references,
        )
    )


@app.post("/api/stt")
async def stt_endpoint(
    file: UploadFile = File(...),
    language_code: str = Form("unknown"),
    mode: str = Form("codemix"),
):
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty audio upload.")
    try:
        return transcribe_audio(
            audio_bytes=raw,
            filename=file.filename or "recording.webm",
            content_type=file.content_type or "audio/webm",
            language_code=language_code,
            mode=mode,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Transcription failed: {exc}") from exc


@app.post("/api/tts")
def tts_endpoint(req: TTSRequest):
    try:
        return synthesize_speech(
            text=req.text,
            language_code=req.language_code,
            voice_id=req.voice_id,
            pace=req.pace,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Speech synthesis failed: {exc}") from exc


@app.post("/api/xray")
def xray_endpoint(req: XRayRequest):
    try:
        return compare_registers(
            text=req.text,
            target_language_code=req.target_language_code,
            source_language_code=req.source_language_code,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Register X-Ray failed: {exc}") from exc


# Serve built React app if present
dist_dir: Path = ROOT_DIR / "frontend" / "dist"
if dist_dir.exists():
    app.mount("/", StaticFiles(directory=str(dist_dir), html=True), name="frontend")
