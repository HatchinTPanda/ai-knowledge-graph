"""Profile-aware terminology loading and deterministic Q-to-R resolution."""

from __future__ import annotations

import json
import os
import sys
from collections.abc import Iterable
from functools import lru_cache
from pathlib import Path
from typing import Any


_PROJECT_ROOT = Path(__file__).resolve().parents[1]
_RUNTIME_ROOT = Path(
    os.getenv(
        "AI_KG_RUNTIME_ROOT",
        str(Path(sys.executable).resolve().parent if getattr(sys, "frozen", False) else _PROJECT_ROOT),
    )
).resolve()
TERMINOLOGY_DIR = Path(
    os.getenv("AI_KG_DATA_ROOT", str(_RUNTIME_ROOT / "data"))
).resolve() / "terminology"
V12_TERMINOLOGY_PATH = TERMINOLOGY_DIR / "ai_read_view_v1_2.json"
PROFILE_REGISTRY_PATH = TERMINOLOGY_DIR / "profile_registry.json"

ENGINEERING_FIELDS = {"engineering_id", "name", "category", "source", "basis"}
ENGINEERING_OPTIONAL_FIELDS = {"major_category"}
ACADEMIC_ENGINEERING_FIELDS = {
    "primary_discipline_code",
    "primary_discipline_name",
    "secondary_discipline_code",
    "secondary_discipline_name",
    "source",
}
MAPPING_FIELDS = {"mapping_id", "engineering_id", "frontier_id"}
FRONTIER_FIELDS = {
    "frontier_id",
    "name",
    "category",
    "reference_scenario",
    "authority_score",
    "source",
}


class UnknownProfileError(ValueError):
    """Raised when a requested Profile is not registered."""


class ProfileAnalysisDisabledError(ValueError):
    """Raised when a planned Profile cannot yet be used for AI analysis."""


class TerminologyRepository:
    """In-memory runtime view for one Profile and the shared R library."""

    def __init__(
        self,
        metadata: dict[str, Any],
        engineering_technologies: list[dict[str, Any]],
        frontier_technologies: list[dict[str, Any]],
        strong_mappings: list[dict[str, Any]],
        *,
        profile: dict[str, Any] | None = None,
    ) -> None:
        self.metadata = dict(metadata)
        self.profile = dict(profile or {})
        self.profile_id = str(self.profile.get("profile_id") or "default")
        self.profile_name = str(self.profile.get("name") or "工程实践视角")
        self.profile_version = self.metadata.get("profile_version")
        self.status = str(self.profile.get("status") or self.metadata.get("status") or "active")
        self.selectable = bool(self.profile.get("selectable", True))
        self.analysis_enabled = bool(self.profile.get("analysis_enabled", True))

        self.engineering_technologies = [dict(item) for item in engineering_technologies]
        self.frontier_technologies = [dict(item) for item in frontier_technologies]
        self.strong_mappings = [dict(item) for item in strong_mappings]

        self.engineering_by_id = {
            item["engineering_id"]: item for item in self.engineering_technologies
        }
        self.frontier_by_id = {
            item["frontier_id"]: item for item in self.frontier_technologies
        }
        self.frontier_ids_by_engineering_id = {
            engineering_id: [] for engineering_id in self.engineering_by_id
        }
        for mapping in self.strong_mappings:
            self.frontier_ids_by_engineering_id[mapping["engineering_id"]].append(
                mapping["frontier_id"]
            )

    def assert_analysis_enabled(self) -> None:
        if not self.analysis_enabled:
            raise ProfileAnalysisDisabledError(
                f"{self.profile_name}术语库待建设，暂不可分析。"
            )

    def get_engineering(self, engineering_id: str) -> dict[str, Any]:
        """Return one Q technology by ID."""

        try:
            return dict(self.engineering_by_id[engineering_id])
        except KeyError as exc:
            raise KeyError(f"不存在的工程专业技术ID：{engineering_id}") from exc

    def get_frontiers_for_engineering(self, engineering_id: str) -> list[str]:
        """Return all fixed-mapped R IDs in source mapping order."""

        self.get_engineering(engineering_id)
        return list(self.frontier_ids_by_engineering_id[engineering_id])

    def resolve_engineering_frontiers(
        self, engineering_ids: Iterable[str]
    ) -> dict[str, list[dict[str, Any]]]:
        """Resolve Q nodes, shared R nodes and all preserved Q-R mappings."""

        unique_engineering_ids: list[str] = []
        seen_engineering_ids: set[str] = set()
        for engineering_id in engineering_ids:
            if engineering_id in seen_engineering_ids:
                continue
            self.get_engineering(engineering_id)
            seen_engineering_ids.add(engineering_id)
            unique_engineering_ids.append(engineering_id)

        selected_ids = set(unique_engineering_ids)
        selected_mappings = [
            dict(mapping)
            for mapping in self.strong_mappings
            if mapping["engineering_id"] in selected_ids
        ]

        frontier_ids: list[str] = []
        seen_frontier_ids: set[str] = set()
        for mapping in selected_mappings:
            frontier_id = mapping["frontier_id"]
            if frontier_id not in seen_frontier_ids:
                seen_frontier_ids.add(frontier_id)
                frontier_ids.append(frontier_id)

        return {
            "engineering_technologies": [
                dict(self.engineering_by_id[engineering_id])
                for engineering_id in unique_engineering_ids
            ],
            "frontier_technologies": [
                dict(self.frontier_by_id[frontier_id]) for frontier_id in frontier_ids
            ],
            "mappings": selected_mappings,
        }


def _load_json(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as source_file:
        payload = json.load(source_file)
    if not isinstance(payload, dict):
        raise ValueError(f"{path.name}顶层必须是对象")
    return payload


def _resolve_terminology_path(relative_path: str) -> Path:
    if not isinstance(relative_path, str) or not relative_path.strip():
        raise ValueError("术语数据路径必须是非空字符串")
    root = TERMINOLOGY_DIR.resolve()
    candidate = (TERMINOLOGY_DIR / relative_path).resolve()
    try:
        candidate.relative_to(root)
    except ValueError as exc:
        raise ValueError(f"术语数据路径超出允许目录：{relative_path}") from exc
    return candidate


def _validate_unique_ids(
    records: list[dict[str, Any]], id_field: str, record_name: str
) -> set[str]:
    seen: set[str] = set()
    for record in records:
        if not isinstance(record, dict):
            raise ValueError(f"{record_name}记录必须是对象")
        record_id = record.get(id_field)
        if not isinstance(record_id, str) or not record_id:
            raise ValueError(f"{record_name}缺少有效的{id_field}")
        if record_id in seen:
            raise ValueError(f"{record_name}{id_field}重复：{record_id}")
        seen.add(record_id)
    return seen


def _validate_exact_fields(
    records: list[dict[str, Any]], expected: set[str], record_name: str
) -> None:
    for index, record in enumerate(records, start=1):
        if not isinstance(record, dict) or set(record) != expected:
            raise ValueError(
                f"{record_name}第{index}条字段必须为：{', '.join(sorted(expected))}"
            )


def _validate_engineering_fields(records: list[dict[str, Any]]) -> None:
    allowed = ENGINEERING_FIELDS | ENGINEERING_OPTIONAL_FIELDS
    for index, record in enumerate(records, start=1):
        fields = set(record) if isinstance(record, dict) else set()
        if not ENGINEERING_FIELDS.issubset(fields) or not fields.issubset(allowed):
            raise ValueError(
                f"工程专业技术第{index}条必须包含："
                f"{', '.join(sorted(ENGINEERING_FIELDS))}；"
                f"可选字段：{', '.join(sorted(ENGINEERING_OPTIONAL_FIELDS))}"
            )
        if "major_category" in record and not str(record["major_category"]).strip():
            raise ValueError(f"工程专业技术第{index}条major_category不能为空")


def _normalize_profile_engineering_technologies(
    metadata: dict[str, Any], records: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    if metadata.get("q_schema") != "academic_discipline_v1":
        _validate_engineering_fields(records)
        return [dict(record) for record in records]

    _validate_exact_fields(records, ACADEMIC_ENGINEERING_FIELDS, "学术研究领域")
    _validate_unique_ids(records, "secondary_discipline_code", "学术研究领域")
    normalized: list[dict[str, Any]] = []
    for index, record in enumerate(records, start=1):
        for field in ACADEMIC_ENGINEERING_FIELDS:
            if not isinstance(record.get(field), str) or not record[field].strip():
                raise ValueError(f"学术研究领域第{index}条{field}不能为空")
        normalized.append(
            {
                "engineering_id": record["secondary_discipline_code"],
                "name": record["secondary_discipline_name"],
                "category": None,
                "source": record["source"],
                "basis": (
                    f"{record['primary_discipline_code']} "
                    f"{record['primary_discipline_name']}"
                ),
            }
        )
    return normalized


def _validate_runtime_view(
    metadata: dict[str, Any],
    engineering_technologies: list[dict[str, Any]],
    frontier_technologies: list[dict[str, Any]],
    strong_mappings: list[dict[str, Any]],
    *,
    require_v08_fields: bool,
) -> None:
    engineering_ids = _validate_unique_ids(
        engineering_technologies, "engineering_id", "工程专业技术"
    )
    frontier_ids = _validate_unique_ids(
        frontier_technologies, "frontier_id", "共性前沿技术"
    )
    _validate_unique_ids(strong_mappings, "mapping_id", "固定映射")

    if require_v08_fields:
        _validate_engineering_fields(engineering_technologies)
        _validate_exact_fields(frontier_technologies, FRONTIER_FIELDS, "共性前沿技术")
        _validate_exact_fields(strong_mappings, MAPPING_FIELDS, "固定映射")

    mapping_pairs: set[tuple[str, str]] = set()
    for mapping in strong_mappings:
        engineering_id = mapping.get("engineering_id")
        frontier_id = mapping.get("frontier_id")
        if engineering_id not in engineering_ids:
            raise ValueError(f"映射引用了不存在的工程专业技术ID：{engineering_id}")
        if frontier_id not in frontier_ids:
            raise ValueError(f"映射引用了不存在的共性前沿技术ID：{frontier_id}")
        pair = (engineering_id, frontier_id)
        if pair in mapping_pairs:
            raise ValueError(f"工程技术—前沿技术映射重复：{engineering_id}-{frontier_id}")
        mapping_pairs.add(pair)

    expected_counts = (
        ("engineering_technology_count", len(engineering_technologies)),
        ("frontier_technology_count", len(frontier_technologies)),
        ("strong_mapping_count", len(strong_mappings)),
    )
    for metadata_field, actual_count in expected_counts:
        if metadata_field in metadata and metadata.get(metadata_field) != actual_count:
            raise ValueError(
                f"metadata.{metadata_field}与实际数量不一致："
                f"{metadata.get(metadata_field)} != {actual_count}"
            )


def load_terminology_repository(path: str | Path) -> TerminologyRepository:
    """Load the frozen V0.7 monolithic runtime view for compatibility tests."""

    payload = _load_json(Path(path))
    metadata = payload.get("metadata")
    engineering_technologies = payload.get("engineering_technologies")
    frontier_technologies = payload.get("frontier_technologies")
    strong_mappings = payload.get("strong_mappings")
    if not isinstance(metadata, dict):
        raise ValueError("metadata必须是对象")
    for field_name, records in (
        ("engineering_technologies", engineering_technologies),
        ("frontier_technologies", frontier_technologies),
        ("strong_mappings", strong_mappings),
    ):
        if not isinstance(records, list):
            raise ValueError(f"{field_name}必须是数组")
    _validate_runtime_view(
        metadata,
        engineering_technologies,
        frontier_technologies,
        strong_mappings,
        require_v08_fields=False,
    )
    return TerminologyRepository(
        metadata,
        engineering_technologies,
        frontier_technologies,
        strong_mappings,
    )


@lru_cache(maxsize=1)
def get_profile_registry() -> dict[str, Any]:
    registry = _load_json(PROFILE_REGISTRY_PATH)
    profiles = registry.get("profiles")
    if registry.get("schema_version") != "0.8.0" or not isinstance(profiles, list):
        raise ValueError("Profile注册表结构不完整")
    profile_ids = _validate_unique_ids(profiles, "profile_id", "Profile")
    if registry.get("default_profile_id") not in profile_ids:
        raise ValueError("默认Profile未在注册表中定义")
    return registry


def get_profile_definition(profile_id: str) -> dict[str, Any]:
    for profile in get_profile_registry()["profiles"]:
        if profile.get("profile_id") == profile_id:
            return dict(profile)
    raise UnknownProfileError(f"未知知识视角：{profile_id}")


@lru_cache(maxsize=1)
def get_shared_frontier_payload() -> dict[str, Any]:
    registry = get_profile_registry()
    payload = _load_json(_resolve_terminology_path(registry["shared_frontier_path"]))
    metadata = payload.get("metadata")
    technologies = payload.get("frontier_technologies")
    if not isinstance(metadata, dict) or not isinstance(technologies, list):
        raise ValueError("共享共性前沿技术库结构不完整")
    _validate_exact_fields(technologies, FRONTIER_FIELDS, "共性前沿技术")
    _validate_unique_ids(technologies, "frontier_id", "共性前沿技术")
    if metadata.get("frontier_technology_count") != len(technologies):
        raise ValueError("共享共性前沿技术库数量与metadata不一致")
    return payload


@lru_cache(maxsize=8)
def get_profile_repository(profile_id: str = "default") -> TerminologyRepository:
    profile = get_profile_definition(profile_id)
    profile_payload = _load_json(_resolve_terminology_path(profile["data_path"]))
    shared_payload = get_shared_frontier_payload()

    metadata = profile_payload.get("metadata")
    source_engineering_technologies = profile_payload.get("engineering_technologies")
    strong_mappings = profile_payload.get("strong_mappings")
    frontier_technologies = shared_payload.get("frontier_technologies")
    if not isinstance(metadata, dict):
        raise ValueError(f"Profile {profile_id} 的metadata必须是对象")
    if metadata.get("profile_id") != profile_id:
        raise ValueError(f"Profile {profile_id} 的数据文件标识不一致")
    if metadata.get("profile_name") != profile.get("name"):
        raise ValueError(f"Profile {profile_id} 的名称与注册表不一致")
    if metadata.get("status") != profile.get("status"):
        raise ValueError(f"Profile {profile_id} 的状态与注册表不一致")
    for field_name, records in (
        ("engineering_technologies", source_engineering_technologies),
        ("strong_mappings", strong_mappings),
        ("frontier_technologies", frontier_technologies),
    ):
        if not isinstance(records, list):
            raise ValueError(f"Profile {profile_id} 的{field_name}必须是数组")
    if profile.get("analysis_enabled") and not source_engineering_technologies:
        raise ValueError(f"Profile {profile_id} 已启用分析但Q受控库为空")

    engineering_technologies = _normalize_profile_engineering_technologies(
        metadata, source_engineering_technologies
    )

    runtime_metadata = {
        **metadata,
        "terminology_version": metadata.get("profile_version") or "planned",
        "frontier_technology_count": len(frontier_technologies),
        "shared_frontier_library_id": shared_payload["metadata"].get("library_id"),
        "shared_frontier_library_version": shared_payload["metadata"].get("library_version"),
    }
    _validate_runtime_view(
        runtime_metadata,
        engineering_technologies,
        frontier_technologies,
        strong_mappings,
        require_v08_fields=True,
    )
    return TerminologyRepository(
        runtime_metadata,
        engineering_technologies,
        frontier_technologies,
        strong_mappings,
        profile=profile,
    )


@lru_cache(maxsize=1)
def get_v12_terminology_repository() -> TerminologyRepository:
    """Compatibility alias for existing V0.7 callers and tests."""

    return get_profile_repository("default")
