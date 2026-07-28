from __future__ import annotations

import unicodedata
from pathlib import Path
from typing import Any

import pdfplumber

from .models import FrontierTableSpec, OfficialTerm
from .source_manifest import resolve_source_path


class PdfTableExtractionError(RuntimeError):
    """Raised when an official frontier table cannot be extracted faithfully."""


def _context(spec: FrontierTableSpec) -> str:
    return f"{spec.source_file} page {spec.pdf_page}"


def _clean_cell_text(lines: list[list[str]]) -> str:
    cleaned_lines: list[str] = []
    for parts in lines:
        text = "".join(parts)
        without_controls = "".join(
            character
            for character in text
            if not unicodedata.category(character).startswith("C")
        )
        cleaned_lines.append(without_controls.strip())
    return "".join(cleaned_lines)


def _words_by_visual_line(
    words: list[dict[str, Any]],
) -> list[list[dict[str, Any]]]:
    lines: list[dict[str, Any]] = []
    for word in sorted(words, key=lambda item: (item["top"], item["x0"])):
        word_top = float(word["top"])
        word_bottom = float(word["bottom"])
        matching_line = next(
            (
                line
                for line in lines
                if word_top <= line["bottom"] + 1.0
                and word_bottom >= line["top"] - 1.0
            ),
            None,
        )
        if matching_line is None:
            lines.append(
                {"top": word_top, "bottom": word_bottom, "words": [word]}
            )
        else:
            matching_line["top"] = min(matching_line["top"], word_top)
            matching_line["bottom"] = max(matching_line["bottom"], word_bottom)
            matching_line["words"].append(word)

    return [
        sorted(line["words"], key=lambda item: item["x0"])
        for line in sorted(lines, key=lambda item: item["top"])
    ]


def _locate_header(
    words: list[dict[str, Any]], spec: FrontierTableSpec
) -> tuple[dict[str, Any], dict[str, Any], float]:
    target_label = (
        "工程研究前沿" if spec.frontier_type == "research" else "工程开发前沿"
    )
    summary_metric = "核心论文数" if spec.frontier_type == "research" else "公开量"
    matches: list[tuple[dict[str, Any], dict[str, Any], float]] = []

    for sequence_header in (word for word in words if word["text"] == "序号"):
        for name_header in (word for word in words if word["text"] == target_label):
            if (
                abs(sequence_header["top"] - name_header["top"]) <= 2.0
                and name_header["x0"] > sequence_header["x1"]
            ):
                metric_headers = [
                    word
                    for word in words
                    if abs(word["top"] - name_header["top"]) <= 2.0
                    and word["x0"] > name_header["x1"]
                ]
                if any(word["text"] == summary_metric for word in metric_headers):
                    matches.append(
                        (
                            sequence_header,
                            name_header,
                            min(word["x0"] for word in metric_headers),
                        )
                    )

    if len(matches) != 1:
        raise PdfTableExtractionError(
            f"{_context(spec)}: expected one table header containing "
            f"'序号', '{target_label}', and '{summary_metric}', "
            f"found {len(matches)}"
        )
    return matches[0]


def _locate_sequence_rows(
    words: list[dict[str, Any]],
    sequence_header: dict[str, Any],
    spec: FrontierTableSpec,
) -> list[dict[str, Any]]:
    left = sequence_header["x0"] - 10.0
    right = sequence_header["x1"] + 10.0
    later_headers = [
        word
        for word in words
        if word["text"] == "序号"
        and word["top"] > sequence_header["top"] + 2.0
        and left <= word["x0"]
        and word["x1"] <= right
    ]
    table_bottom = (
        min(float(word["top"]) for word in later_headers)
        if later_headers
        else float("inf")
    )
    candidates = [
        word
        for word in words
        if word["top"] > sequence_header["top"] + 2.0
        and word["top"] < table_bottom
        and word["text"].isdigit()
        and left <= word["x0"]
        and word["x1"] <= right
    ]
    candidates.sort(key=lambda word: word["top"])
    observed = [int(word["text"]) for word in candidates]
    expected = list(range(1, spec.expected_count + 1))
    if observed != expected:
        raise PdfTableExtractionError(
            f"{_context(spec)}: expected continuous table sequence {expected}, "
            f"found {observed}"
        )
    return candidates


def _extract_names(
    words: list[dict[str, Any]],
    sequence_header: dict[str, Any],
    metric_left: float,
    rows: list[dict[str, Any]],
    spec: FrontierTableSpec,
) -> list[str]:
    names: list[str] = []
    header_top = float(sequence_header["top"])

    for index, row in enumerate(rows):
        row_top = float(row["top"])
        previous_top = header_top if index == 0 else float(rows[index - 1]["top"])
        if index + 1 < len(rows):
            next_top = float(rows[index + 1]["top"])
        else:
            next_top = row_top + (row_top - previous_top)
        upper = (previous_top + row_top) / 2.0
        lower = (row_top + next_top) / 2.0

        name_words = [
            word
            for word in words
            if upper < float(word["top"]) < lower
            and float(word["x0"]) > float(sequence_header["x1"])
            and (float(word["x0"]) + float(word["x1"])) / 2.0 < metric_left
        ]
        word_lines = _words_by_visual_line(name_words)
        name = _clean_cell_text(
            [[str(word["text"]) for word in line] for line in word_lines]
        )
        if not name:
            raise PdfTableExtractionError(
                f"{_context(spec)}: official name is empty for table row {index + 1}"
            )
        names.append(name)

    return names


def extract_frontier_table(
    pdf_root: str | Path, spec: FrontierTableSpec
) -> list[OfficialTerm]:
    """Extract one declared official table from its single specified PDF page."""

    source_path = resolve_source_path(Path(pdf_root), spec)
    if not source_path.is_file():
        raise PdfTableExtractionError(
            f"{_context(spec)}: source PDF does not exist at {source_path}"
        )

    try:
        with pdfplumber.open(source_path) as document:
            if spec.pdf_page > len(document.pages):
                raise PdfTableExtractionError(
                    f"{_context(spec)}: page is out of range; PDF has "
                    f"{len(document.pages)} pages"
                )
            page = document.pages[spec.pdf_page - 1]
            structure_words = page.extract_words(
                use_text_flow=False, keep_blank_chars=False
            )
            content_words = page.extract_words(
                use_text_flow=False, keep_blank_chars=True
            )
    except PdfTableExtractionError:
        raise
    except Exception as error:
        raise PdfTableExtractionError(
            f"{_context(spec)}: unable to read source PDF: {error}"
        ) from error

    sequence_header, _name_header, metric_left = _locate_header(
        structure_words, spec
    )
    rows = _locate_sequence_rows(structure_words, sequence_header, spec)
    names = _extract_names(
        content_words, sequence_header, metric_left, rows, spec
    )
    type_code = "R" if spec.frontier_type == "research" else "D"

    return [
        OfficialTerm(
            official_term_id=(
                f"EF2025-{spec.engineering_field_id}-{type_code}-{row_number:02d}"
            ),
            official_name_cn=name,
            engineering_field_id=spec.engineering_field_id,
            engineering_field_name=spec.engineering_field_name,
            frontier_type=spec.frontier_type,
            report_year=spec.report_year,
            publication_date=spec.publication_date,
            pdf_page=spec.pdf_page,
            source_file=spec.source_file,
            source_url=spec.source_url,
        )
        for row_number, name in enumerate(names, start=1)
    ]
