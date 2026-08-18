import copy
import json
from pathlib import Path

import pytest

from backend.terminology_repository import (
    UnknownProfileError,
    get_profile_repository,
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


def test_profile_repository_combines_all_active_profiles():
    default = get_profile_repository("default")
    assert default.profile_name == "工程实践视角"
    assert default.analysis_enabled is True
    assert len(default.engineering_technologies) == 30
    assert len(default.frontier_technologies) == 37
    assert len(default.strong_mappings) == 91
    assert all(item["source"] == "《2025年度全球工程前沿》" for item in default.frontier_technologies)

    industry = get_profile_repository("industry")
    assert industry.profile_name == "行业技术视角"
    assert industry.profile_version == "V0.8-IQR1.3"
    assert industry.analysis_enabled is True
    assert len(industry.engineering_technologies) == 33
    assert len(industry.strong_mappings) == 68
    assert len(industry.frontier_technologies) == 37
    assert industry.get_frontiers_for_engineering("I001") == ["Q008", "Q007"]
    assert industry.get_frontiers_for_engineering("I031") == ["Q008", "Q002"]
    assert industry.get_frontiers_for_engineering("I032") == ["Q002", "Q008"]
    assert industry.get_frontiers_for_engineering("I033") == ["Q002", "Q006"]
    assert [
        industry.get_engineering(engineering_id)["name"]
        for engineering_id in ("I031", "I032", "I033")
    ] == [
        "基于互联网的项目多方协同管理技术",
        "基于移动互联网的项目动态管理信息技术",
        "基于物联网的工程总承包项目物资全过程监管技术",
    ]
    for engineering_id in ("I031", "I032", "I033"):
        technology = industry.get_engineering(engineering_id)
        assert technology["category"] == "数智化"
        assert technology["major_category"] == "信息化技术"
        assert technology["source"] == "《建筑业10项新技术（2017版）》"
    assert all(item["major_category"] for item in industry.engineering_technologies)

    academic = get_profile_repository("academic")
    assert academic.profile_version == "2026-NSFC-V1"
    assert len(academic.engineering_technologies) == 32
    assert len(academic.strong_mappings) == 73
    assert len(academic.frontier_technologies) == 37
    assert academic.analysis_enabled is True
    assert academic.get_engineering("E0801") == {
        "engineering_id": "E0801",
        "name": "建筑学",
        "category": None,
        "source": "《2026国家自然科学基金申请代码》",
        "basis": "E08 建筑与土木工程",
    }
    assert academic.get_frontiers_for_engineering("E0801") == ["Q013", "Q017"]

    with pytest.raises(UnknownProfileError, match="未知知识视角"):
        get_profile_repository("missing")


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
