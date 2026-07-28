"""Build the controlled terminology read view for the V0.2 internal trial."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Sequence

from .application_data import load_application_data, validate_application_data


USAGE_SCOPE = "V0.2内部试运行"
REVIEW_STATUS = "用户初步审核通过，待领导正式确认"
DEFAULT_APPLICATION_VERSION = "APP2026Q3.0"


def build_ai_read_view(
    *,
    base_dir: str | Path | None = None,
    application_version: str = DEFAULT_APPLICATION_VERSION,
) -> dict[str, object]:
    """Load validated source data and return the compact AI read view."""
    bundle = load_application_data(
        application_version=application_version,
        base_dir=base_dir,
    )
    validation = validate_application_data(bundle)
    if validation.errors:
        raise ValueError(
            "application terminology data is invalid: "
            + "; ".join(validation.errors)
        )

    aliases_by_domain: dict[str, list[str]] = {}
    for alias in bundle.aliases:
        aliases_by_domain.setdefault(alias["domain_id"], []).append(alias["alias"])

    professional_domains = [
        {
            "domain_id": domain["id"],
            "domain_name": domain["canonical_name"],
            "aliases": aliases_by_domain.get(domain["id"], []),
        }
        for domain in bundle.domains
        if domain["level"] == "secondary"
    ]

    frontier_terms = [
        {
            "official_term_id": term["official_term_id"],
            "official_name_cn": term["official_name_cn"],
            "engineering_field_id": term["engineering_field_id"],
            "frontier_type": term["frontier_type"],
        }
        for term in bundle.official_terms
    ]

    application_term_ids = {
        application["official_term_id"] for application in bundle.applications
    }
    domain_frontier_candidates = [
        {
            "domain_id": mapping["domain_id"],
            "official_term_id": mapping["official_term_id"],
            "usage_scope": USAGE_SCOPE,
            "formal_publishable": False,
        }
        for mapping in bundle.domain_frontier_mappings
        if mapping["official_term_id"] in application_term_ids
    ]

    official_versions = {
        term["official_version"] for term in bundle.official_terms
    }
    if official_versions != {"EF2025.0"}:
        raise ValueError(f"unexpected official versions: {sorted(official_versions)}")

    if len(professional_domains) != 20:
        raise ValueError("AI read view must contain 20 secondary professional domains")
    if len(frontier_terms) != 189:
        raise ValueError("AI read view must contain 189 official frontier terms")
    if len(domain_frontier_candidates) != 14:
        raise ValueError("AI read view must contain 14 domain-frontier candidates")

    domain_ids = {domain["domain_id"] for domain in professional_domains}
    official_term_ids = {term["official_term_id"] for term in frontier_terms}
    candidate_pairs = [
        (candidate["domain_id"], candidate["official_term_id"])
        for candidate in domain_frontier_candidates
    ]
    if any(
        domain_id not in domain_ids or official_term_id not in official_term_ids
        for domain_id, official_term_id in candidate_pairs
    ):
        raise ValueError("AI read view contains an invalid candidate reference")
    if len(candidate_pairs) != len(set(candidate_pairs)):
        raise ValueError("AI read view contains duplicate domain-frontier candidates")

    return {
        "metadata": {
            "official_version": "EF2025.0",
            "application_version": application_version,
            "usage_scope": USAGE_SCOPE,
            "review_status": REVIEW_STATUS,
            "formal_publishable": False,
        },
        "professional_domains": professional_domains,
        "frontier_terms": frontier_terms,
        "domain_frontier_candidates": domain_frontier_candidates,
    }


def _parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    project_root = Path(__file__).resolve().parents[2]
    parser = argparse.ArgumentParser(
        description="Build the V0.2 internal-trial AI terminology read view"
    )
    parser.add_argument("--base-dir", type=Path, default=project_root)
    parser.add_argument(
        "--output",
        type=Path,
        default=project_root / "data" / "terminology" / "ai_read_view_v0_2.json",
    )
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    args = _parse_args(argv)
    view = build_ai_read_view(base_dir=args.base_dir)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(view, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"professional_domains={len(view['professional_domains'])}")
    print(f"frontier_terms={len(view['frontier_terms'])}")
    print(
        "domain_frontier_candidates="
        f"{len(view['domain_frontier_candidates'])}"
    )
    print(f"output={args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
