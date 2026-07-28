"""Validate the frozen EF2025.0 official terminology layer."""

from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Sequence

from .source_manifest import OFFICIAL_TABLE_SPECS


@dataclass
class ValidationReport:
    """The reproducible result of an official-terminology validation run."""

    fields: int
    research: int
    development: int
    total: int
    errors: list[str] = field(default_factory=list)


_OFFICIAL_URL = "https://www.engineering.org.cn/fronts/CN/2025/9/1"
_ID_PATTERN = re.compile(r"EF2025-(ENG\d{2})-([RD])-(\d{2})\Z")
_FORBIDDEN_LEGACY_MARKERS = (
    "工程前沿技术全景清单v2.0",
    "工程前沿技术全景清单V2.0",
    "90条迁移表",
    "90 条迁移表",
)


class PdfPageCountError(RuntimeError):
    """Raised when a PDF's page tree cannot be read reliably."""


def _specification_index() -> dict[tuple[str, str], object]:
    return {
        (spec.engineering_field_id, spec.frontier_type): spec
        for spec in OFFICIAL_TABLE_SPECS
    }


def _expected_ids() -> set[str]:
    expected: set[str] = set()
    for spec in OFFICIAL_TABLE_SPECS:
        kind = "R" if spec.frontier_type == "research" else "D"
        expected.update(
            f"EF2025-{spec.engineering_field_id}-{kind}-{row:02d}"
            for row in range(1, spec.expected_count + 1)
        )
    return expected


def _has_control_character(value: str) -> bool:
    return any(unicodedata.category(character) == "Cc" for character in value)


def _pdf_page_count(pdf_path: Path) -> int:
    """Return the page count from the PDF's parsed page tree."""

    try:
        import pdfplumber
    except ImportError as error:
        raise PdfPageCountError(
            "pdfplumber is required for PDF page validation"
        ) from error
    try:
        with pdfplumber.open(pdf_path) as document:
            return len(document.pages)
    except Exception as error:
        raise PdfPageCountError(f"cannot determine PDF page count: {error}") from error


def _add_error(errors: list[str], record_id: object, message: str) -> None:
    identifier = record_id if isinstance(record_id, str) and record_id else "record"
    errors.append(f"{identifier}: {message}")


def _validate_record(
    record: dict,
    index: int,
    spec_index: dict[tuple[str, str], object],
    errors: list[str],
) -> None:
    record_id = record.get("official_term_id", f"record[{index}]")
    required_fields = ("source_file", "pdf_page", "source_url")
    for required_field in required_fields:
        if required_field not in record:
            _add_error(errors, record_id, f"missing required {required_field}")

    name = record.get("official_name_cn")
    if not isinstance(name, str) or not name.strip():
        _add_error(errors, record_id, "official_name_cn must be non-empty")
    elif name != name.strip():
        _add_error(errors, record_id, "official_name_cn must not have leading or trailing whitespace")
    elif _has_control_character(name):
        _add_error(errors, record_id, "official_name_cn must not contain control characters")

    field_id = record.get("engineering_field_id")
    frontier_type = record.get("frontier_type")
    spec = spec_index.get((field_id, frontier_type))
    if spec is None:
        _add_error(
            errors,
            record_id,
            "engineering_field_id and frontier_type must identify an official table",
        )
    else:
        if record.get("engineering_field_name") != spec.engineering_field_name:
            _add_error(errors, record_id, "engineering_field_name does not match official table")
        if record.get("source_file") != spec.source_file:
            _add_error(errors, record_id, "source_file does not match official table")
        if record.get("pdf_page") != spec.pdf_page:
            _add_error(errors, record_id, "pdf_page does not match official table")
        if record.get("source_url") != spec.source_url:
            _add_error(errors, record_id, "source_url does not match official source")

    if record.get("report_year") != 2025:
        _add_error(errors, record_id, "report_year must be 2025")
    if record.get("publication_date") != "2026-03-25":
        _add_error(errors, record_id, "publication_date must be 2026-03-25")
    if record.get("official_version") != "EF2025.0":
        _add_error(errors, record_id, "official_version must be EF2025.0")
    if record.get("record_status") != "active":
        _add_error(errors, record_id, "record_status must be active")

    if isinstance(record_id, str) and not _ID_PATTERN.fullmatch(record_id):
        _add_error(errors, record_id, "official_term_id has an invalid format")

    serialized_record = json.dumps(record, ensure_ascii=False, sort_keys=True)
    for marker in _FORBIDDEN_LEGACY_MARKERS:
        if marker in serialized_record:
            _add_error(errors, record_id, f"contains forbidden legacy marker: {marker}")


def _validate_pdf_root(
    pdf_root: Path,
    records: list[dict],
    errors: list[str],
) -> None:
    if not pdf_root.is_dir():
        errors.append(f"pdf_root does not exist or is not a directory: {pdf_root}")
        return

    page_counts: dict[str, int] = {}
    for source_file in sorted({spec.source_file for spec in OFFICIAL_TABLE_SPECS}):
        source_path = pdf_root / source_file
        if not source_path.is_file():
            errors.append(f"source_file {source_file}: PDF does not exist")
            continue
        try:
            page_count = _pdf_page_count(source_path)
        except (OSError, PdfPageCountError) as error:
            errors.append(f"source_file {source_file}: cannot read PDF ({error})")
            continue
        if page_count < 1:
            errors.append(f"source_file {source_file}: PDF page count cannot be determined")
            continue
        page_counts[source_file] = page_count

    for index, record in enumerate(records):
        source_file = record.get("source_file")
        page = record.get("pdf_page")
        if source_file not in page_counts:
            continue
        if not isinstance(page, int) or isinstance(page, bool) or page < 1:
            _add_error(errors, record.get("official_term_id", f"record[{index}]"), "pdf_page must be a positive integer")
        elif page > page_counts[source_file]:
            _add_error(
                errors,
                record.get("official_term_id", f"record[{index}]"),
                f"pdf_page {page} exceeds {source_file} page count {page_counts[source_file]}",
            )


def validate_official_terms(
    records: list[dict], pdf_root: str | Path | None = None
) -> ValidationReport:
    """Validate official EF2025.0 records without modifying their source data."""

    errors: list[str] = []
    if not isinstance(records, list):
        return ValidationReport(0, 0, 0, 0, ["records must be a list"])

    dictionary_records = [record for record in records if isinstance(record, dict)]
    for index, record in enumerate(records):
        if not isinstance(record, dict):
            errors.append(f"record[{index}]: record must be an object")

    research = sum(record.get("frontier_type") == "research" for record in dictionary_records)
    development = sum(
        record.get("frontier_type") == "development" for record in dictionary_records
    )
    fields = len(
        {
            record.get("engineering_field_id")
            for record in dictionary_records
            if isinstance(record.get("engineering_field_id"), str)
        }
    )
    report = ValidationReport(fields, research, development, len(records), errors)
    spec_index = _specification_index()

    for index, record in enumerate(dictionary_records):
        _validate_record(record, index, spec_index, report.errors)

    if report.total != 189:
        report.errors.append(f"total must be 189, got {report.total}")
    if report.research != 94:
        report.errors.append(f"research must be 94, got {report.research}")
    if report.development != 95:
        report.errors.append(f"development must be 95, got {report.development}")

    field_counts = Counter(record.get("engineering_field_id") for record in dictionary_records)
    expected_field_counts = {
        spec.engineering_field_id: sum(
            candidate.expected_count
            for candidate in OFFICIAL_TABLE_SPECS
            if candidate.engineering_field_id == spec.engineering_field_id
        )
        for spec in OFFICIAL_TABLE_SPECS
    }
    if fields != 9:
        report.errors.append(f"fields must be 9, got {fields}")
    for field_id, expected_count in expected_field_counts.items():
        actual_count = field_counts[field_id]
        if actual_count != expected_count:
            report.errors.append(
                f"{field_id} total must be {expected_count}, got {actual_count}"
            )
    unexpected_fields = sorted(set(field_counts) - set(expected_field_counts))
    if unexpected_fields:
        report.errors.append(f"unexpected engineering_field_id values: {unexpected_fields}")

    for spec in OFFICIAL_TABLE_SPECS:
        actual_count = sum(
            record.get("engineering_field_id") == spec.engineering_field_id
            and record.get("frontier_type") == spec.frontier_type
            for record in dictionary_records
        )
        if actual_count != spec.expected_count:
            report.errors.append(
                f"{spec.engineering_field_id} {spec.frontier_type} must be "
                f"{spec.expected_count}, got {actual_count}"
            )

    ids = [record.get("official_term_id") for record in dictionary_records]
    id_counts = Counter(identifier for identifier in ids if isinstance(identifier, str))
    duplicate_ids = sorted(identifier for identifier, count in id_counts.items() if count > 1)
    if duplicate_ids:
        report.errors.append(f"duplicate official_term_id values: {duplicate_ids}")
    actual_ids = set(identifier for identifier in ids if isinstance(identifier, str))
    expected_ids = _expected_ids()
    missing_ids = sorted(expected_ids - actual_ids)
    unexpected_ids = sorted(actual_ids - expected_ids)
    if missing_ids or unexpected_ids:
        report.errors.append(
            "official_term_id expected set mismatch: "
            f"missing={missing_ids}; unexpected={unexpected_ids}"
        )

    if pdf_root is not None:
        _validate_pdf_root(Path(pdf_root), dictionary_records, report.errors)

    return report


def _parse_args(argv: Sequence[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Validate official EF2025.0 terms")
    parser.add_argument("json_path", type=Path)
    parser.add_argument("--pdf-root", type=Path)
    return parser.parse_args(argv)


def _print_summary(report: ValidationReport) -> None:
    print(f"fields={report.fields}")
    print(f"research={report.research}")
    print(f"development={report.development}")
    print(f"total={report.total}")
    print(f"errors={len(report.errors)}")


def main(argv: Sequence[str] | None = None) -> int:
    args = _parse_args(argv)
    try:
        records = json.loads(args.json_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        print(f"error: cannot read {args.json_path}: {error}", file=sys.stderr)
        return 1

    report = validate_official_terms(records, args.pdf_root)
    _print_summary(report)
    if report.errors:
        for error in report.errors:
            print(f"error: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
