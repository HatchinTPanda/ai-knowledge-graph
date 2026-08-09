import copy
import json
from pathlib import Path

import pytest

from backend.terminology_repository import (
    get_v12_terminology_repository,
    load_terminology_repository,
)


V12_PATH = (
    Path(__file__).resolve().parents[2]
    / "data"
    / "terminology"
    / "ai_read_view_v1_2.json"
)


def _ids(records, id_field):
    return [record[id_field] for record in records]


def test_load_v12_and_single_engineering_queries():
    repository = load_terminology_repository(V12_PATH)

    assert len(repository.engineering_by_id) == 30
    assert len(repository.frontier_by_id) == 37
    assert len(repository.strong_mappings) == 91
    assert repository.get_engineering("P004")["engineering_id"] == "P004"
    assert repository.get_frontiers_for_engineering("P001") == ["Q011", "Q012"]
    assert repository.get_frontiers_for_engineering("P004") == [
        "Q007",
        "Q013",
        "Q018",
    ]
    assert repository.frontier_by_id["Q005"]["category"] == "绿碳化"
    assert repository.frontier_by_id["Q017"]["category"] == "绿碳化"


def test_v12_repository_is_cached_per_process():
    get_v12_terminology_repository.cache_clear()
    first = get_v12_terminology_repository()
    second = get_v12_terminology_repository()

    assert first is second


def test_unknown_engineering_id_is_rejected():
    repository = load_terminology_repository(V12_PATH)

    with pytest.raises(KeyError, match="P999"):
        repository.get_frontiers_for_engineering("P999")


def test_get_engineering_does_not_expose_internal_mutable_record():
    repository = load_terminology_repository(V12_PATH)

    engineering = repository.get_engineering("P004")
    engineering["name"] = "被外部修改的名称"

    assert repository.get_engineering("P004")["name"] == "智能辅助设计"


def test_multi_engineering_resolution_deduplicates_nodes_and_preserves_mappings():
    repository = load_terminology_repository(V12_PATH)

    result = repository.resolve_engineering_frontiers(
        ["P004", "P005", "P004", "P012"]
    )

    assert _ids(result["engineering_technologies"], "engineering_id") == [
        "P004",
        "P005",
        "P012",
    ]
    assert _ids(result["frontier_technologies"], "frontier_id") == [
        "Q007",
        "Q013",
        "Q018",
        "Q002",
        "Q008",
        "Q015",
    ]
    assert [
        (mapping["engineering_id"], mapping["frontier_id"])
        for mapping in result["mappings"]
    ] == [
        ("P004", "Q007"),
        ("P004", "Q013"),
        ("P004", "Q018"),
        ("P005", "Q002"),
        ("P005", "Q008"),
        ("P005", "Q018"),
        ("P012", "Q015"),
        ("P012", "Q018"),
    ]
    assert _ids(result["frontier_technologies"], "frontier_id").count("Q018") == 1
    assert sum(
        mapping["frontier_id"] == "Q018" for mapping in result["mappings"]
    ) == 3


def _invalid_payload(payload, case):
    if case == "duplicate_engineering_id":
        payload["engineering_technologies"][1]["engineering_id"] = payload[
            "engineering_technologies"
        ][0]["engineering_id"]
    elif case == "duplicate_frontier_id":
        payload["frontier_technologies"][1]["frontier_id"] = payload[
            "frontier_technologies"
        ][0]["frontier_id"]
    elif case == "duplicate_mapping_id":
        payload["strong_mappings"][1]["mapping_id"] = payload["strong_mappings"][0][
            "mapping_id"
        ]
    elif case == "duplicate_mapping_pair":
        payload["strong_mappings"][1]["engineering_id"] = payload["strong_mappings"][
            0
        ]["engineering_id"]
        payload["strong_mappings"][1]["frontier_id"] = payload["strong_mappings"][0][
            "frontier_id"
        ]
    elif case == "unknown_engineering_reference":
        payload["strong_mappings"][0]["engineering_id"] = "P999"
    elif case == "unknown_frontier_reference":
        payload["strong_mappings"][0]["frontier_id"] = "Q999"
    elif case == "incorrect_metadata_count":
        payload["metadata"]["strong_mapping_count"] = 90
    return payload


@pytest.mark.parametrize(
    "case",
    [
        "duplicate_engineering_id",
        "duplicate_frontier_id",
        "duplicate_mapping_id",
        "duplicate_mapping_pair",
        "unknown_engineering_reference",
        "unknown_frontier_reference",
        "incorrect_metadata_count",
    ],
)
def test_invalid_terminology_data_is_rejected(tmp_path, case):
    payload = json.loads(V12_PATH.read_text(encoding="utf-8"))
    invalid_path = tmp_path / f"{case}.json"
    invalid_path.write_text(
        json.dumps(_invalid_payload(copy.deepcopy(payload), case), ensure_ascii=False),
        encoding="utf-8",
    )

    with pytest.raises(ValueError):
        load_terminology_repository(invalid_path)
