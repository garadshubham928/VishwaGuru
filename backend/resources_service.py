"""Real study materials: live YouTube search (no hallucinated IDs), Wikipedia summaries, PDF generator & print sheet."""

from __future__ import annotations

import html
import io
import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from typing import Any
from urllib.parse import quote_plus

import httpx
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from backend.config import LANGUAGES
from backend.curriculum import get_topic_by_id

HTTP_HEADERS = {
    "User-Agent": "VishwaGuruTutor/1.0 (https://sarvam.ai; hackathon-learning-app)",
    "Accept-Language": "en-IN,en;q=0.9",
}


def fetch_youtube_videos(topic: str, subtopic: str, language_code: str = "en-IN", limit: int = 5) -> list[dict[str, str]]:
    """Fetch real, popular YouTube video results (exact videoId, title, channel, duration, thumbnail)."""
    lang_name = LANGUAGES.get(language_code, {}).get("name", "English")
    lang_hint = "" if language_code == "en-IN" else f" {lang_name}"
    query = f"{subtopic} {topic}{lang_hint} explained lecture".strip()
    search_url = f"https://www.youtube.com/results?search_query={quote_plus(query)}"

    videos: list[dict[str, str]] = []
    try:
        r = httpx.get(search_url, headers={"User-Agent": "Mozilla/5.0", "Accept-Language": "en-IN,en;q=0.9"}, timeout=8.0, follow_redirects=True)
        if r.status_code == 200:
            match = re.search(r"var ytInitialData = (\{.*?\});</script>", r.text)
            if match:
                data = json.loads(match.group(1))
                seen: set[str] = set()

                def walk(obj: Any) -> None:
                    if len(videos) >= limit:
                        return
                    if isinstance(obj, dict):
                        if "videoRenderer" in obj:
                            v = obj["videoRenderer"]
                            vid = v.get("videoId")
                            title = "".join(run.get("text", "") for run in v.get("title", {}).get("runs", []))
                            channel = "".join(run.get("text", "") for run in v.get("ownerText", {}).get("runs", []))
                            duration = v.get("lengthText", {}).get("simpleText", "") or "Video"
                            views = v.get("shortViewCountText", {}).get("simpleText", "") or v.get("viewCountText", {}).get("simpleText", "")
                            if vid and title and vid not in seen:
                                seen.add(vid)
                                videos.append({
                                    "id": vid,
                                    "title": title,
                                    "channel": channel or "YouTube",
                                    "duration": duration,
                                    "views": views,
                                    "url": f"https://www.youtube.com/watch?v={vid}",
                                    "thumbnail": f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
                                })
                        for val in obj.values():
                            walk(val)
                    elif isinstance(obj, list):
                        for val in obj:
                            walk(val)

                walk(data)
    except Exception:
        pass

    # If language-specific search returned too few, retry once in English
    if len(videos) < 2 and language_code != "en-IN":
        fallback = fetch_youtube_videos(topic, subtopic, "en-IN", limit=limit)
        existing_ids = {v["id"] for v in videos}
        for v in fallback:
            if v["id"] not in existing_ids and len(videos) < limit:
                videos.append(v)

    return videos


def fetch_wikipedia_reference(subtopic: str, topic: str) -> dict[str, str] | None:
    """Fetch a real verified Wikipedia article URL and summary extract."""
    candidates = [subtopic.strip(), f"{subtopic.strip()} ({topic.strip()})"]
    for title in candidates:
        slug = quote_plus(title.replace(" ", "_"))
        url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{slug}"
        try:
            r = httpx.get(url, headers=HTTP_HEADERS, timeout=6.0, follow_redirects=True)
            if r.status_code == 200:
                data = r.json()
                page_url = data.get("content_urls", {}).get("desktop", {}).get("page")
                if page_url and data.get("type") != "disambiguation":
                    return {
                        "title": data.get("title") or subtopic,
                        "extract": (data.get("extract") or "")[:360],
                        "url": page_url,
                        "source": "Wikipedia",
                        "type": "Article",
                    }
        except Exception:
            continue
    return None


def gather_study_materials(
    topic_id: str | None,
    topic_title: str,
    subtopic_title: str,
    language_code: str = "en-IN",
) -> dict[str, Any]:
    """Assemble real YouTube videos, Wikipedia reference, official PDF portals, and search links."""
    lang_name = LANGUAGES.get(language_code, {}).get("name", "English")
    yt_query_url = f"https://www.youtube.com/results?search_query={quote_plus(f'{subtopic_title} {topic_title} {lang_name} lecture')}"
    pdf_search_url = f"https://www.google.com/search?q={quote_plus(f'{subtopic_title} {topic_title} notes filetype:pdf')}"

    with ThreadPoolExecutor(max_workers=2) as pool:
        f_yt = pool.submit(fetch_youtube_videos, topic_title, subtopic_title, language_code, 5)
        f_wiki = pool.submit(fetch_wikipedia_reference, subtopic_title, topic_title)
        videos = f_yt.result()
        wiki = f_wiki.result()

    topic_obj = get_topic_by_id(topic_id)
    references: list[dict[str, str]] = []
    if wiki:
        references.append(wiki)
    if topic_obj:
        references.extend(topic_obj.get("reference_links", []))
    else:
        references.extend([
            {"title": "NCERT Official Textbooks (PDF)", "source": "NCERT", "url": "https://ncert.nic.in/textbook.php", "type": "PDF Portal"},
            {"title": "NPTEL IIT Courses & Notes", "source": "NPTEL", "url": "https://nptel.ac.in/courses", "type": "IIT Notes"},
        ])

    references.append({
        "title": f"Find Free PDF Notes: {subtopic_title}",
        "source": "PDF Search",
        "url": pdf_search_url,
        "type": "PDF Search",
    })

    return {
        "topic": topic_title,
        "subtopic": subtopic_title,
        "language_name": lang_name,
        "youtube_videos": videos,
        "youtube_search_url": yt_query_url,
        "references": references,
        "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }


def _safe_pdf_text(text: str) -> str:
    """Escape XML chars and strip unsupported non-Latin glyphs for standard Helvetica PDF."""
    cleaned = str(text or "").strip()
    # Keep printable ASCII + common Latin-1 punctuation so Helvetica never renders black boxes
    ascii_only = "".join(ch if (32 <= ord(ch) <= 126) or ch in "\n\r\t" else " " for ch in cleaned)
    ascii_only = re.sub(r"[ \t]+", " ", ascii_only).strip()
    return html.escape(ascii_only)


def build_study_pdf_bytes(
    topic: str,
    subtopic: str,
    level: str,
    language_name: str,
    roadmap: list[str],
    messages: list[dict[str, Any]],
    takeaways: list[str],
    youtube_videos: list[dict[str, str]],
    references: list[dict[str, str]],
) -> bytes:
    """Generate a real downloadable PDF study notes sheet using ReportLab."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=0.65 * inch,
        rightMargin=0.65 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.6 * inch,
        title=f"VishwaGuru Notes - {subtopic}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "BFTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=20,
        textColor=colors.HexColor("#1C1926"),
        spaceAfter=4,
    )
    sub_style = ParagraphStyle(
        "BFSub",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        textColor=colors.HexColor("#5C566B"),
        spaceAfter=12,
    )
    h2_style = ParagraphStyle(
        "BFH2",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=13,
        textColor=colors.HexColor("#E85D04"),
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "BFBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#1C1926"),
        spaceAfter=5,
    )
    link_style = ParagraphStyle(
        "BFLink",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#0F766E"),
        spaceAfter=4,
    )

    story: list[Any] = []
    story.append(Paragraph("VishwaGuru AI Classroom - Revision Study Sheet", sub_style))
    story.append(Paragraph(_safe_pdf_text(f"{subtopic} ({topic})"), title_style))
    meta_line = f"Level: {level}  |  Language: {language_name}  |  Generated: {datetime.now().strftime('%d %b %Y')}"
    story.append(Paragraph(_safe_pdf_text(meta_line), sub_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#E85D04"), spaceAfter=10))

    if roadmap:
        story.append(Paragraph("Lesson Roadmap", h2_style))
        rows = [[Paragraph(f"<b>{i + 1}.</b>", body_style), Paragraph(_safe_pdf_text(step), body_style)] for i, step in enumerate(roadmap)]
        tbl = Table(rows, colWidths=[0.4 * inch, 6.5 * inch])
        tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FBF7F0")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E6DDD0")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(tbl)

    if takeaways:
        story.append(Paragraph("Key Takeaways & Exam Points", h2_style))
        for t in takeaways[:12]:
            safe = _safe_pdf_text(t)
            if safe:
                story.append(Paragraph(f"&bull; {safe}", body_style))

    # Prefer English/Roman summaries for crisp Helvetica PDF rendering
    qa_entries = []
    for m in messages:
        role = "Tutor" if m.get("role") == "assistant" else "Student Question"
        text = m.get("english") or m.get("roman") or m.get("text") or ""
        safe = _safe_pdf_text(text)
        if safe:
            qa_entries.append((role, safe))

    if qa_entries:
        story.append(Paragraph("Session Notes & Runtime Q&A (English / Roman Summary)", h2_style))
        for role, safe in qa_entries[-16:]:
            prefix_color = "#0F766E" if role == "Tutor" else "#E85D04"
            story.append(Paragraph(f"<font color='{prefix_color}'><b>{role}:</b></font> {safe}", body_style))
        if language_name.lower() not in {"english", "english (india)"}:
            story.append(Spacer(1, 4))
            story.append(Paragraph("<i>Tip: For native-script PDF export (Devanagari/Tamil/Telugu/etc.), use 'Print Multilingual Sheet' inside VishwaGuru and choose Save as PDF.</i>", sub_style))

    if youtube_videos:
        story.append(Paragraph("Recommended Popular YouTube Lectures", h2_style))
        for v in youtube_videos[:6]:
            title = _safe_pdf_text(v.get("title", "Video"))
            ch = _safe_pdf_text(v.get("channel", "YouTube"))
            dur = _safe_pdf_text(v.get("duration", ""))
            url = html.escape(v.get("url", ""))
            story.append(Paragraph(f"&bull; <link href='{url}'>{title}</link> ({ch}{', ' + dur if dur else ''})", link_style))

    if references:
        story.append(Paragraph("Official PDF Portals & Reading Material", h2_style))
        for ref in references[:6]:
            title = _safe_pdf_text(ref.get("title", "Reference"))
            src = _safe_pdf_text(ref.get("source", ""))
            url = html.escape(ref.get("url", ""))
            story.append(Paragraph(f"&bull; <link href='{url}'>{title}</link> ({src})", link_style))

    story.append(Spacer(1, 14))
    story.append(HRFlowable(width="100%", thickness=0.6, color=colors.HexColor("#D5C8B5"), spaceAfter=6))
    story.append(Paragraph("Generated by VishwaGuru (विश्वगुरु) - Powered by Sarvam AI", sub_style))

    doc.build(story)
    return buf.getvalue()


def build_multilingual_print_html(
    topic: str,
    subtopic: str,
    level: str,
    language_name: str,
    roadmap: list[str],
    messages: list[dict[str, Any]],
    takeaways: list[str],
    youtube_videos: list[dict[str, str]],
    references: list[dict[str, str]],
) -> str:
    """Print-perfect HTML study sheet with full Indic Unicode font shaping (Print -> Save as PDF)."""
    esc = html.escape
    roadmap_html = "".join(f"<li>{esc(str(r))}</li>" for r in roadmap)
    takeaways_html = "".join(f"<li>{esc(str(t))}</li>" for t in takeaways[:14])
    qa_html = ""
    for m in messages:
        is_ai = m.get("role") == "assistant"
        body = esc(str(m.get("text") or ""))
        english = esc(str(m.get("english") or ""))
        cls = "ai" if is_ai else "user"
        label = "AI Professor" if is_ai else "Your Question"
        qa_html += f"<div class='qa {cls}'><div class='qa-role'>{label}</div><div class='qa-text'>{body}</div>"
        if english and english != body:
            qa_html += f"<div class='qa-en'>{english}</div>"
        qa_html += "</div>"

    yt_html = "".join(
        f"<li><a href='{esc(v.get('url',''))}' target='_blank'>{esc(v.get('title',''))}</a> — {esc(v.get('channel',''))} ({esc(v.get('duration',''))})</li>"
        for v in youtube_videos[:6]
    )
    ref_html = "".join(
        f"<li><a href='{esc(r.get('url',''))}' target='_blank'>{esc(r.get('title',''))}</a> ({esc(r.get('source',''))})</li>"
        for r in references[:6]
    )

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>विश्वगुरु Notes — {esc(subtopic)}</title>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600&family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans+Gujarati:wght@400;600&family=Noto+Sans+Gurmukhi:wght@400;600&family=Noto+Sans+Kannada:wght@400;600&family=Noto+Sans+Malayalam:wght@400;600&family=Noto+Sans+Oriya:wght@400;600&family=Noto+Sans+Tamil:wght@400;600&family=Noto+Sans+Telugu:wght@400;600&family=Plus+Jakarta+Sans:wght@400;600;700&family=Rozha+One&display=swap" rel="stylesheet" />
<style>
  body {{ font-family: 'Plus Jakarta Sans', 'Noto Sans Devanagari', 'Noto Sans Tamil', 'Noto Sans Telugu', 'Noto Sans Kannada', 'Noto Sans Bengali', 'Noto Sans Gujarati', 'Noto Sans Gurmukhi', 'Noto Sans Malayalam', 'Noto Sans Oriya', sans-serif; max-width: 820px; margin: 28px auto; padding: 0 20px; color: #1c1926; line-height: 1.6; }}
  .head {{ border-bottom: 3px solid #e85d04; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: start; gap: 12px; }}
  .vg {{ font-family: 'Rozha One', 'Noto Sans Devanagari', serif; font-size: 22px; color: #e85d04; }}
  .btn {{ background: #e85d04; color: #fff; border: 0; padding: 9px 16px; border-radius: 99px; font-weight: 700; cursor: pointer; }}
  h1 {{ margin: 0 0 4px; font-size: 26px; }}
  h2 {{ color: #e85d04; font-size: 16px; margin-top: 22px; border-bottom: 1px solid #e6ddd0; padding-bottom: 4px; }}
  .meta {{ font-size: 13px; color: #5c566b; }}
  .qa {{ padding: 12px 14px; border-radius: 10px; margin: 10px 0; border: 1px solid #e6ddd0; }}
  .qa.ai {{ background: #fbf7f0; }}
  .qa.user {{ background: #e6f5f3; }}
  .qa-role {{ font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #0f766e; margin-bottom: 4px; }}
  .qa.user .qa-role {{ color: #e85d04; }}
  .qa-text {{ white-space: pre-wrap; }}
  .qa-en {{ font-size: 12.5px; color: #5c566b; margin-top: 6px; font-style: italic; }}
  a {{ color: #0f766e; text-decoration: none; }}
  @media print {{ .no-print {{ display: none; }} body {{ margin: 0; }} }}
</style>
</head>
<body>
  <div class="head">
    <div>
      <div class="meta"><span class="vg">विश्वगुरु</span> · Built with Sarvam AI</div>
      <h1>{esc(subtopic)} ({esc(topic)})</h1>
      <div class="meta">Level: {esc(level)} · Language: {esc(language_name)} · {datetime.now().strftime('%d %b %Y')}</div>
    </div>
    <button class="btn no-print" onclick="window.print()">Print / Save PDF</button>
  </div>
  <h2>Lesson Roadmap</h2>
  <ol>{roadmap_html}</ol>
  <h2>Key Takeaways</h2>
  <ul>{takeaways_html}</ul>
  <h2>Runtime Lesson &amp; Q&amp;A Notes</h2>
  {qa_html}
  <h2>Recommended YouTube Lectures</h2>
  <ul>{yt_html}</ul>
  <h2>Official PDFs &amp; Reference Links</h2>
  <ul>{ref_html}</ul>
</body>
</html>"""
