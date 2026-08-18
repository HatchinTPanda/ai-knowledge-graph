"""V0.5A Word parser: only ordinary paragraphs are read; tables are out of scope."""

from __future__ import annotations

import re
from typing import BinaryIO

from docx import Document


REFERENCE_HEADINGS = {"参考文献", "主要参考文献", "references"}
PROJECT_NAME_PATTERN = re.compile(r"^(?:项目|课题)名称\s*[:：]?\s*(.*)$", re.IGNORECASE)
NUMBERING_PATTERN = re.compile(
    r"^(?:第?[一二三四五六七八九十]+(?:章|部分|[、.．:：])|[1-8][、.．:：])"
)
PROJECT_VALUE_BLOCKER_PATTERN = re.compile(
    r"^(?:项目编号|课题编号|责任单位|协作单位|起止年限|联系人|联系电话)\s*[:：]?"
)

TARGET_TITLES = {
    "research_purpose": (
        "研究目的及国内外水平",
        "研究目的及国内外研究水平",
        "研究目的及国内外研究现状",
    ),
    "research_content": ("主要研究内容", "研究内容"),
    "assessment_targets": (
        "拟达到的考核指标及技术经济效益",
        "考核指标及技术经济效益",
    ),
    "technical_route": ("技术路线图", "技术路线"),
}

NON_TARGET_BOUNDARY_TITLES = {
    "已有技术介绍",
    "其他单位已有成果",
    "国内外研究现状",
    "国内外研究水平",
    "研究现状",
    "文献综述",
    "政策背景",
    "组织机构",
    "人员分工",
    "经费预算",
    "进度安排",
    "负责单位和协作单位的分工",
    "项目组成员",
    "项目经费预算说明",
    "签订协议书各方",
}

ANALYSIS_LABELS = (
    ("project_name", "项目名称"),
    ("research_content", "主要研究内容"),
    ("assessment_targets", "二、拟达到的考核指标及技术经济效益"),
    ("technical_route", "三、技术路线"),
    ("research_purpose", "一、研究目的及国内外水平"),
)


def parse_docx_stream(file_stream: BinaryIO) -> dict[str, object]:
    """Read ordinary paragraphs and extract the structured project-fact fields."""
    file_stream.seek(0)
    document = Document(file_stream)
    paragraphs = [paragraph.text.strip() for paragraph in document.paragraphs if paragraph.text.strip()]
    paragraph_text = "\n".join(paragraphs)

    content = {
        "project_name": _extract_project_name(paragraphs),
        "research_purpose": "",
        "research_content": "",
        "assessment_targets": "",
        "technical_route": "",
    }
    section_content = _extract_target_sections(paragraphs)
    content.update(section_content)

    parsed_fields = {field_name: bool(value.strip()) for field_name, value in content.items()}
    analysis_text = _build_analysis_text(content)

    return {
        "paragraph_text": paragraph_text,
        "paragraph_count": len(paragraphs),
        "character_count": len(paragraph_text),
        "parsed_fields": parsed_fields,
        "content": content,
        "analysis_text": analysis_text,
    }


def _extract_project_name(paragraphs: list[str]) -> str:
    for index, text in enumerate(paragraphs):
        match = PROJECT_NAME_PATTERN.match(text)
        if not match:
            continue
        inline_value = match.group(1).strip()
        if inline_value:
            return inline_value
        if index + 1 < len(paragraphs):
            candidate = paragraphs[index + 1].strip()
            if (
                not PROJECT_VALUE_BLOCKER_PATTERN.match(candidate)
                and not _match_target_heading(candidate)
                and not _is_formal_section_heading(candidate)
            ):
                return candidate
    return ""


def _extract_target_sections(paragraphs: list[str]) -> dict[str, str]:
    buffers: dict[str, list[str]] = {
        "research_purpose": [],
        "research_content": [],
        "assessment_targets": [],
        "technical_route": [],
    }
    current_field: str | None = None
    references_suppressed = False

    for text in paragraphs:
        if _is_reference_heading(text):
            current_field = None
            references_suppressed = True
            continue

        heading_match = _match_target_heading(text)
        if heading_match:
            current_field, inline_content = heading_match
            references_suppressed = False
            if inline_content:
                buffers[current_field].append(inline_content)
            continue

        if _is_formal_section_heading(text):
            current_field = None
            references_suppressed = False
            continue

        if references_suppressed:
            continue
        if current_field:
            buffers[current_field].append(text)

    return {field_name: "\n".join(lines).strip() for field_name, lines in buffers.items()}


def _match_target_heading(text: str) -> tuple[str, str] | None:
    compact = _compact(text)
    without_numbering = NUMBERING_PATTERN.sub("", compact, count=1)

    for field_name, titles in TARGET_TITLES.items():
        for title in titles:
            if without_numbering == title:
                return field_name, ""
            for separator in ("：", ":"):
                prefix = f"{title}{separator}"
                if without_numbering.startswith(prefix):
                    return field_name, without_numbering[len(prefix):].strip()
    return None


def _is_formal_section_heading(text: str) -> bool:
    compact = _compact(text).rstrip("：:")
    without_numbering = NUMBERING_PATTERN.sub("", compact, count=1)
    return without_numbering in NON_TARGET_BOUNDARY_TITLES


def _is_reference_heading(text: str) -> bool:
    normalized = _compact(text).rstrip("：:").lower()
    return normalized in REFERENCE_HEADINGS


def _compact(text: str) -> str:
    return re.sub(r"\s+", "", text.strip())


def _build_analysis_text(content: dict[str, str]) -> str:
    sections = []
    for field_name, label in ANALYSIS_LABELS:
        value = content.get(field_name, "").strip()
        if value:
            sections.append(f"{label}\n{value}")
    return "\n\n".join(sections)
