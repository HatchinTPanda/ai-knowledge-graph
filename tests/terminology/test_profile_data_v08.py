import json
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
TERMINOLOGY_DIR = PROJECT_ROOT / "data" / "terminology"
R_SOURCE = "《2025年度全球工程前沿》"


def _load(relative_path: str):
    return json.loads((TERMINOLOGY_DIR / relative_path).read_text(encoding="utf-8"))


def test_default_profile_split_is_ordered_and_lossless() -> None:
    original = _load("ai_read_view_v1_2.json")
    default = _load("profiles/default_v1_2.json")
    shared = _load("shared/r_nodes_v1.json")

    assert len(default["engineering_technologies"]) == 30
    assert len(shared["frontier_technologies"]) == 37
    assert len(default["strong_mappings"]) == 91
    assert default["engineering_technologies"] == original["engineering_technologies"]
    assert default["strong_mappings"] == original["strong_mappings"]
    assert [
        {key: value for key, value in item.items() if key != "source"}
        for item in shared["frontier_technologies"]
    ] == original["frontier_technologies"]
    assert all(item["source"] == R_SOURCE for item in shared["frontier_technologies"])


def test_industry_profile_has_reviewed_q_and_fixed_mappings() -> None:
    industry = _load("profiles/industry_2017_v1.json")
    shared = _load("shared/r_nodes_v1.json")

    technologies = industry["engineering_technologies"]
    mappings = industry["strong_mappings"]
    assert industry["metadata"]["status"] == "active"
    assert industry["metadata"]["engineering_technology_count"] == 33
    assert industry["metadata"]["strong_mapping_count"] == 68
    assert [item["engineering_id"] for item in technologies] == [
        f"I{index:03d}" for index in range(1, 34)
    ]
    assert [item["mapping_id"] for item in mappings] == [
        f"IM{index:04d}" for index in range(1, 69)
    ]
    assert all(item["major_category"] for item in technologies)
    assert {mapping["engineering_id"] for mapping in mappings} <= {
        item["engineering_id"] for item in technologies
    }
    assert {mapping["frontier_id"] for mapping in mappings} <= {
        item["frontier_id"] for item in shared["frontier_technologies"]
    }


def test_academic_profile_has_disciplines_and_fixed_mappings() -> None:
    academic = _load("profiles/academic_v1.json")
    shared = _load("shared/r_nodes_v1.json")
    disciplines = academic["engineering_technologies"]
    mappings = academic["strong_mappings"]

    assert academic["metadata"]["status"] == "active"
    assert academic["metadata"]["q_schema"] == "academic_discipline_v1"
    assert len(disciplines) == 32
    assert len(mappings) == 73
    assert disciplines[0]["secondary_discipline_code"] == "E0801"
    assert disciplines[-1]["secondary_discipline_code"] == "G0115"
    assert [item["mapping_id"] for item in mappings] == [
        f"AM{index:04d}" for index in range(1, 74)
    ]
    assert {mapping["engineering_id"] for mapping in mappings} <= {
        item["secondary_discipline_code"] for item in disciplines
    }
    assert {mapping["frontier_id"] for mapping in mappings} <= {
        item["frontier_id"] for item in shared["frontier_technologies"]
    }
