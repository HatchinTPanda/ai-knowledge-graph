from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
from collections import Counter
from pathlib import Path
from typing import Sequence

from .models import OfficialTerm
from .pdf_tables import PdfTableExtractionError, extract_frontier_table
from .source_manifest import OFFICIAL_TABLE_SPECS


def extract_all_official_terms(pdf_root: str | Path) -> list[OfficialTerm]:
    terms: list[OfficialTerm] = []
    for spec in OFFICIAL_TABLE_SPECS:
        terms.extend(extract_frontier_table(pdf_root, spec))
    return terms


def _write_json_atomically(output_path: Path, terms: list[OfficialTerm]) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            newline="\n",
            dir=output_path.parent,
            prefix=f".{output_path.name}.",
            suffix=".tmp",
            delete=False,
        ) as temporary_file:
            temporary_path = Path(temporary_file.name)
            json.dump(
                [term.to_dict() for term in terms],
                temporary_file,
                ensure_ascii=False,
                indent=2,
            )
            temporary_file.write("\n")
            temporary_file.flush()
            os.fsync(temporary_file.fileno())
        os.replace(temporary_path, output_path)
    except Exception:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)
        raise


def _print_summary(terms: list[OfficialTerm], output_path: Path) -> None:
    counts = Counter(
        (term.engineering_field_id, term.frontier_type) for term in terms
    )
    for field_id in (f"ENG{number:02d}" for number in range(1, 10)):
        research = counts[(field_id, "research")]
        development = counts[(field_id, "development")]
        field_name = next(
            term.engineering_field_name
            for term in terms
            if term.engineering_field_id == field_id
        )
        print(
            f"{field_id} {field_name}: research={research} "
            f"development={development} total={research + development}"
        )

    research_total = sum(term.frontier_type == "research" for term in terms)
    development_total = sum(term.frontier_type == "development" for term in terms)
    print(
        f"research={research_total} development={development_total} "
        f"total={len(terms)}"
    )
    print(f"output={output_path}")


def _parse_args(argv: Sequence[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Extract official Chinese 2025 engineering-frontier terms"
    )
    parser.add_argument("--pdf-root", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    args = _parse_args(argv)
    try:
        terms = extract_all_official_terms(args.pdf_root)
        _write_json_atomically(args.output, terms)
    except (PdfTableExtractionError, OSError, ValueError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1

    _print_summary(terms, args.output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
