"""V1.1 terminology loading and deterministic engineering-to-frontier mapping."""

from __future__ import annotations

import json
from collections.abc import Iterable
from functools import lru_cache
from pathlib import Path
from typing import Any


V11_TERMINOLOGY_PATH = (
    Path(__file__).resolve().parents[1]
    / "data"
    / "terminology"
    / "ai_read_view_v1_1.json"
)


class TerminologyRepository:
    """In-memory indexes for the V1.1 AI terminology read view."""

    def __init__(
        self,
        metadata: dict[str, Any],
        engineering_technologies: list[dict[str, Any]],
        frontier_technologies: list[dict[str, Any]],
        strong_mappings: list[dict[str, Any]],
    ) -> None:
        self.metadata = dict(metadata)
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

    def get_engineering(self, engineering_id: str) -> dict[str, Any]:
        """Return one engineering technology by ID."""

        try:
            return dict(self.engineering_by_id[engineering_id])
        except KeyError as exc:
            raise KeyError(f"不存在的工程专业技术ID：{engineering_id}") from exc

    def get_frontiers_for_engineering(self, engineering_id: str) -> list[str]:
        """Return all strongly related frontier IDs in source mapping order."""

        self.get_engineering(engineering_id)
        return list(self.frontier_ids_by_engineering_id[engineering_id])

    def resolve_engineering_frontiers(
        self, engineering_ids: Iterable[str]
    ) -> dict[str, list[dict[str, Any]]]:
        """Resolve engineering nodes, frontier nodes and all preserved P-Q mappings."""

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


def load_terminology_repository(path: str | Path) -> TerminologyRepository:
    """Load and minimally validate a terminology read-view JSON file."""

    source_path = Path(path)
    with source_path.open("r", encoding="utf-8") as source_file:
        payload = json.load(source_file)

    if not isinstance(payload, dict):
        raise ValueError("术语JSON顶层必须是对象")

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

    engineering_ids = _validate_unique_ids(
        engineering_technologies, "engineering_id", "工程专业技术"
    )
    frontier_ids = _validate_unique_ids(
        frontier_technologies, "frontier_id", "共性前沿技术"
    )
    _validate_unique_ids(strong_mappings, "mapping_id", "强关联映射")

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
        if metadata.get(metadata_field) != actual_count:
            raise ValueError(
                f"metadata.{metadata_field}与实际数量不一致："
                f"{metadata.get(metadata_field)} != {actual_count}"
            )

    return TerminologyRepository(
        metadata,
        engineering_technologies,
        frontier_technologies,
        strong_mappings,
    )


@lru_cache(maxsize=1)
def get_v11_terminology_repository() -> TerminologyRepository:
    """Load the formal V1.1 read view once per Python process."""

    return load_terminology_repository(V11_TERMINOLOGY_PATH)
