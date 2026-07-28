"""Load and validate the quarterly institute terminology application layer."""

from dataclasses import dataclass, field
import hashlib
import json
from collections import Counter
from pathlib import Path


_DIRECTIONS = {"工业化", "数智化", "绿碳化"}
_ENABLED_STATUSES = {"pending_review", "active", "disabled"}
_REVIEW_STATUSES = {"pending_review", "approved", "rejected"}
_PUBLISHABLE_VALUES = {"yes", "no"}
_MAPPING_STATUSES = {"pending_review", "approved", "rejected"}
_MAPPING_BASIS_REQUIRED = (
    "院内初始召回建议，仍需项目关键技术和原文证据共同核验"
)
_NON_EQUIVALENCE_CAVEAT = "领域相同不得自动等同前沿相关"
_FORBIDDEN_LEGACY_MARKERS = (
    "OFF-2025",
    "DISP-2025",
    "工程前沿技术全景清单V2.0",
    "90条交叉核验表",
)
_EXPECTED_APPLICATION_IDS = {
    "EF2025-ENG01-D-10",
    "EF2025-ENG02-R-02",
    "EF2025-ENG02-D-05",
    "EF2025-ENG05-R-03",
    "EF2025-ENG05-R-05",
    "EF2025-ENG05-R-08",
    "EF2025-ENG05-D-03",
    "EF2025-ENG05-D-05",
    "EF2025-ENG06-D-04",
    "EF2025-ENG09-R-01",
    "EF2025-ENG09-R-05",
    "EF2025-ENG09-R-11",
    "EF2025-ENG09-D-01",
    "EF2025-ENG09-D-09",
}
_SECONDARY_STABLE_FIELDS = (
    "id",
    "parent_id",
    "canonical_name",
    "display_name",
    "aliases",
    "definition",
)
_SECONDARY_REGISTRY_SHA256 = (
    "53edf61371c65b7912b39d3afac2c3a60ac1eef193bb48bce08fb4fe7e90ac18"
)
_DOMAIN_REQUIRED_FIELDS = {
    "id": str,
    "parent_id": (str, type(None)),
    "canonical_name": str,
    "display_name": str,
    "aliases": list,
    "level": str,
    "definition": str,
    "status": str,
    "application_version": str,
}
_ALIAS_REQUIRED_FIELDS = {
    "alias_id": str,
    "domain_id": str,
    "alias": str,
    "application_version": str,
}
_APPLICATION_REQUIRED_FIELDS = {
    "application_record_id": str,
    "official_term_id": str,
    "display_name": str,
    "aliases": list,
    "primary_direction": str,
    "secondary_directions": list,
    "enabled_status": str,
    "review_status": str,
    "publishable": str,
    "application_reason": str,
    "reviewer": str,
    "review_date": str,
    "application_version": str,
}
_DOMAIN_MAPPING_REQUIRED_FIELDS = {
    "mapping_id": str,
    "domain_id": str,
    "official_term_id": str,
    "relation": str,
    "mapping_basis": str,
    "status": str,
    "reviewer": str,
    "review_date": str,
    "application_version": str,
}


@dataclass
class ApplicationBundle:
    official_terms: list[dict]
    domains: list[dict]
    aliases: list[dict]
    applications: list[dict]
    domain_frontier_mappings: list[dict]
    project_frontier_mappings: list[dict]
    candidate_reviews: list[dict]
    application_version: str


@dataclass
class ApplicationValidationReport:
    application_version: str
    invalid_official_ids: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def _validate_required_fields(
    report: ApplicationValidationReport,
    collection_name: str,
    rows: list[dict],
    required_fields: dict[str, type | tuple[type, ...]],
) -> None:
    for index, row in enumerate(rows):
        if not isinstance(row, dict):
            report.errors.append(f"{collection_name}[{index}]: record must be an object")
            continue
        for field_name, expected_type in required_fields.items():
            if field_name not in row:
                report.errors.append(
                    f"{collection_name}[{index}]: missing required {field_name}"
                )
            elif not isinstance(row[field_name], expected_type):
                report.errors.append(
                    f"{collection_name}[{index}]: {field_name} has invalid type"
                )


def _validate_semantic_ids(
    report: ApplicationValidationReport,
    collection_name: str,
    rows: list[dict],
    field_name: str,
) -> None:
    for index, row in enumerate(rows):
        if (
            isinstance(row, dict)
            and field_name in row
            and (
                not isinstance(row[field_name], str)
                or not row[field_name].strip()
            )
        ):
            report.errors.append(
                f"{collection_name}[{index}]: {field_name} must be non-empty"
            )
    identifiers = [
        row.get(field_name)
        for row in rows
        if isinstance(row, dict)
        and isinstance(row.get(field_name), str)
        and row.get(field_name).strip()
    ]
    duplicates = sorted(
        identifier
        for identifier, count in Counter(identifiers).items()
        if count > 1
    )
    if duplicates:
        report.errors.append(f"duplicate {field_name} values: {duplicates}")


def load_application_data(
    application_version: str = "APP2026Q3.0", base_dir: str | Path | None = None
) -> ApplicationBundle:
    if application_version != "APP2026Q3.0":
        raise ValueError(f"unsupported application_version: {application_version}")

    root = Path(base_dir) if base_dir is not None else Path(__file__).resolve().parents[2]
    terminology_dir = root / "data" / "terminology"
    project_mappings_path = (
        terminology_dir / "project_frontier_mappings_app2026q3.json"
    )
    return load_source_bundle(
        official_path=terminology_dir / "official_terms_ef2025.json",
        domains_path=terminology_dir / "professional_domains_app2026q3.json",
        aliases_path=terminology_dir / "domain_aliases_app2026q3.json",
        applications_path=terminology_dir / "institute_applications_app2026q3.json",
        domain_mappings_path=(
            terminology_dir / "domain_frontier_mappings_app2026q3.json"
        ),
        project_mappings_path=(
            project_mappings_path if project_mappings_path.is_file() else None
        ),
        candidate_reviews_path=(
            terminology_dir / "candidate_reviews_app2026q3.json"
        ),
        application_version=application_version,
    )


def load_source_bundle(
    *,
    official_path: str | Path,
    domains_path: str | Path,
    aliases_path: str | Path,
    applications_path: str | Path,
    domain_mappings_path: str | Path,
    candidate_reviews_path: str | Path,
    project_mappings_path: str | Path | None = None,
    application_version: str = "APP2026Q3.0",
) -> ApplicationBundle:
    def read_array(path: str | Path) -> list[dict]:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        if not isinstance(data, list):
            raise ValueError(f"JSON source must contain an array: {path}")
        return data

    return ApplicationBundle(
        official_terms=read_array(official_path),
        domains=read_array(domains_path),
        aliases=read_array(aliases_path),
        applications=read_array(applications_path),
        domain_frontier_mappings=read_array(domain_mappings_path),
        project_frontier_mappings=(
            read_array(project_mappings_path)
            if project_mappings_path is not None
            and Path(project_mappings_path).is_file()
            else []
        ),
        candidate_reviews=read_array(candidate_reviews_path),
        application_version=application_version,
    )


def validate_application_data(bundle: ApplicationBundle) -> ApplicationValidationReport:
    report = ApplicationValidationReport(application_version=bundle.application_version)
    schema_collections = (
        ("domain", bundle.domains, _DOMAIN_REQUIRED_FIELDS, "id"),
        ("alias", bundle.aliases, _ALIAS_REQUIRED_FIELDS, "alias_id"),
        (
            "application",
            bundle.applications,
            _APPLICATION_REQUIRED_FIELDS,
            "application_record_id",
        ),
        (
            "domain mapping",
            bundle.domain_frontier_mappings,
            _DOMAIN_MAPPING_REQUIRED_FIELDS,
            "mapping_id",
        ),
    )
    for collection_name, rows, required_fields, id_field in schema_collections:
        _validate_required_fields(report, collection_name, rows, required_fields)
        _validate_semantic_ids(report, collection_name, rows, id_field)

    official_ids = {
        row.get("official_term_id")
        for row in bundle.official_terms
        if isinstance(row, dict) and isinstance(row.get("official_term_id"), str)
    }
    referenced_ids = {
        row.get("official_term_id")
        for rows in (
            bundle.applications,
            bundle.domain_frontier_mappings,
            bundle.project_frontier_mappings,
        )
        for row in rows
        if isinstance(row, dict) and isinstance(row.get("official_term_id"), str)
    }
    report.invalid_official_ids = sorted(referenced_ids - official_ids)
    if report.invalid_official_ids:
        report.errors.append(
            f"invalid official_term_id references: {report.invalid_official_ids}"
        )

    domain_ids = [
        row.get("id")
        for row in bundle.domains
        if isinstance(row, dict) and isinstance(row.get("id"), str)
    ]
    duplicate_domain_ids = sorted(
        identifier
        for identifier, count in Counter(domain_ids).items()
        if count > 1
    )
    if duplicate_domain_ids:
        report.errors.append(f"duplicate domain id values: {duplicate_domain_ids}")

    primary_ids = {
        row.get("id")
        for row in bundle.domains
        if isinstance(row, dict) and row.get("level") == "primary"
    }
    secondary_rows = [
        row
        for row in bundle.domains
        if isinstance(row, dict) and row.get("level") == "secondary"
    ]
    if len(primary_ids) != 9 or len(secondary_rows) != 20:
        report.errors.append("domains must contain 9 primary and 20 secondary records")
    expected_primary_ids = {f"ENG{number:02d}" for number in range(1, 10)}
    if primary_ids != expected_primary_ids:
        report.errors.append("primary domain IDs must be ENG01 through ENG09")
    official_field_names = {
        row.get("engineering_field_id"): row.get("engineering_field_name")
        for row in bundle.official_terms
        if isinstance(row, dict)
    }
    for row in bundle.domains:
        if not isinstance(row, dict):
            continue
        if row.get("level") not in {"primary", "secondary"}:
            report.errors.append(f"{row.get('id', 'domain')}: invalid level")
        if row.get("status") != "active":
            report.errors.append(f"{row.get('id', 'domain')}: status must be active")
        if row.get("level") == "primary" and (
            row.get("parent_id") is not None
            or row.get("canonical_name") != official_field_names.get(row.get("id"))
            or row.get("display_name") != official_field_names.get(row.get("id"))
        ):
            report.errors.append(
                f"{row.get('id', 'domain')}: primary domain must match the official field"
            )
        if (
            row.get("level") == "secondary"
            and row.get("parent_id") not in primary_ids
        ):
            report.errors.append(
                f"{row.get('id', 'domain')}: parent_id must reference a primary domain"
            )

    secondary_registry = [
        {field_name: row.get(field_name) for field_name in _SECONDARY_STABLE_FIELDS}
        for row in secondary_rows
    ]
    secondary_payload = json.dumps(
        secondary_registry,
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    if hashlib.sha256(secondary_payload).hexdigest() != _SECONDARY_REGISTRY_SHA256:
        report.errors.append("stable secondary domain registry does not match APP2026Q3.0")

    alias_ids = [
        row.get("alias_id")
        for row in bundle.aliases
        if isinstance(row, dict) and isinstance(row.get("alias_id"), str)
    ]
    duplicate_alias_ids = sorted(
        identifier
        for identifier, count in Counter(alias_ids).items()
        if count > 1
    )
    if duplicate_alias_ids:
        report.errors.append(f"duplicate alias_id values: {duplicate_alias_ids}")
    secondary_ids = {
        row.get("id")
        for row in bundle.domains
        if isinstance(row, dict) and row.get("level") == "secondary"
    }
    for row in bundle.aliases:
        if not isinstance(row, dict):
            report.errors.append("alias record must be an object")
            continue
        alias = row.get("alias")
        if not isinstance(alias, str) or not alias.strip():
            report.errors.append(
                f"{row.get('alias_id', 'alias')}: alias must be non-empty"
            )
        if row.get("domain_id") not in secondary_ids:
            report.errors.append(
                f"{row.get('alias_id', 'alias')}: alias domain_id must reference a secondary domain"
            )

    expected_alias_pairs = Counter(
        (row.get("id"), alias)
        for row in secondary_rows
        for alias in (
            row.get("aliases")
            if isinstance(row.get("aliases"), list)
            else []
        )
        if isinstance(alias, str) and alias.strip()
    )
    actual_alias_pairs = Counter(
        (row.get("domain_id"), row.get("alias"))
        for row in bundle.aliases
        if isinstance(row, dict)
    )
    if actual_alias_pairs != expected_alias_pairs:
        report.errors.append("aliases must exactly split secondary domain aliases")

    for row in bundle.applications:
        if not isinstance(row, dict):
            report.errors.append("application record must be an object")
            continue
        record_id = row.get("application_record_id", "application")
        if "official_name_cn" in row:
            report.errors.append(
                f"{record_id}: official_name_cn must not be stored"
            )
        if row.get("primary_direction") not in _DIRECTIONS:
            report.errors.append(f"{record_id}: invalid primary_direction")
        secondary_directions = row.get("secondary_directions")
        if not isinstance(secondary_directions, list) or any(
            direction not in _DIRECTIONS for direction in secondary_directions
        ):
            report.errors.append(f"{record_id}: invalid secondary_directions")
        if row.get("enabled_status") not in _ENABLED_STATUSES:
            report.errors.append(f"{record_id}: invalid enabled_status")
        if row.get("review_status") not in _REVIEW_STATUSES:
            report.errors.append(f"{record_id}: invalid review_status")
        if row.get("publishable") not in _PUBLISHABLE_VALUES:
            report.errors.append(f"{record_id}: invalid publishable value")
        if row.get("publishable") == "yes" and not (
            row.get("review_status") == "approved"
            and row.get("enabled_status") == "active"
        ):
            report.errors.append(
                f"{record_id}: publishable=yes requires approved and active status"
            )

    application_ids = {
        row.get("official_term_id")
        for row in bundle.applications
        if isinstance(row, dict)
    }
    if len(bundle.applications) != 14 or application_ids != _EXPECTED_APPLICATION_IDS:
        report.errors.append(
            "applications must contain the 14 approved sparse IDs"
        )

    if bundle.application_version == "APP2026Q3.0" and (
        any(
            not isinstance(row, dict)
            or row.get("enabled_status") != "pending_review"
            or row.get("review_status") != "pending_review"
            or row.get("publishable") != "no"
            for row in bundle.applications
        )
        or any(
            not isinstance(row, dict) or row.get("status") != "pending_review"
            for row in bundle.domain_frontier_mappings
        )
    ):
        report.errors.append(
            "APP2026Q3.0 initial snapshot must remain pending_review and not publishable"
        )

    mapping_ids = [
        row.get("mapping_id")
        for row in bundle.domain_frontier_mappings
        if isinstance(row, dict) and isinstance(row.get("mapping_id"), str)
    ]
    duplicate_mapping_ids = sorted(
        identifier
        for identifier, count in Counter(mapping_ids).items()
        if count > 1
    )
    if duplicate_mapping_ids:
        report.errors.append(
            f"duplicate mapping_id values: {duplicate_mapping_ids}"
        )
    valid_domain_ids = set(domain_ids)
    for row in bundle.domain_frontier_mappings:
        if not isinstance(row, dict):
            report.errors.append("domain mapping record must be an object")
            continue
        mapping_id = row.get("mapping_id", "mapping")
        if row.get("domain_id") not in valid_domain_ids:
            report.errors.append(
                f"{mapping_id}: mapping domain_id must reference a valid domain"
            )
        if row.get("relation") not in {"primary", "secondary"}:
            report.errors.append(f"{mapping_id}: invalid relation")
        if row.get("status") not in _MAPPING_STATUSES:
            report.errors.append(f"{mapping_id}: invalid mapping status")
        mapping_basis = row.get("mapping_basis")
        if not isinstance(mapping_basis, str) or (
            _MAPPING_BASIS_REQUIRED not in mapping_basis
            or _NON_EQUIVALENCE_CAVEAT not in mapping_basis
        ):
            report.errors.append(
                f"{mapping_id}: mapping_basis must state 共同核验 and non-equivalence caveats"
            )
    primary_mapping_ids = {
        row.get("official_term_id")
        for row in bundle.domain_frontier_mappings
        if isinstance(row, dict) and row.get("relation") == "primary"
    }
    if not _EXPECTED_APPLICATION_IDS <= primary_mapping_ids:
        report.errors.append("each approved application must have a primary mapping")
    if len(bundle.domain_frontier_mappings) >= len(bundle.official_terms):
        report.errors.append("domain mappings must remain sparse")

    versioned_collections = (
        ("domain", bundle.domains),
        ("alias", bundle.aliases),
        ("application", bundle.applications),
        ("domain mapping", bundle.domain_frontier_mappings),
        ("project mapping", bundle.project_frontier_mappings),
        ("candidate review", bundle.candidate_reviews),
    )
    for collection_name, rows in versioned_collections:
        for index, row in enumerate(rows):
            if not isinstance(row, dict) or row.get("application_version") != bundle.application_version:
                report.errors.append(
                    f"{collection_name}[{index}]: application_version must be {bundle.application_version}"
                )

    serialized_application_layer = json.dumps(
        [rows for _, rows in versioned_collections],
        ensure_ascii=False,
        sort_keys=True,
    )
    for marker in _FORBIDDEN_LEGACY_MARKERS:
        if marker in serialized_application_layer:
            report.errors.append(f"application layer contains forbidden marker: {marker}")
    return report
