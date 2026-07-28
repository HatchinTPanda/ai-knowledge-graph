from dataclasses import fields
from pathlib import Path

import pytest

from scripts.terminology.models import FrontierTableSpec, OfficialTerm
from scripts.terminology.source_manifest import (
    OFFICIAL_TABLE_SPECS,
    expected_counts,
    resolve_source_path,
)


def test_manifest_contains_research_and_development_specs_for_nine_fields():
    field_ids = {spec.engineering_field_id for spec in OFFICIAL_TABLE_SPECS}

    assert len(OFFICIAL_TABLE_SPECS) == 18
    assert field_ids == {f"ENG{number:02d}" for number in range(1, 10)}
    assert {spec.frontier_type for spec in OFFICIAL_TABLE_SPECS} == {
        "research",
        "development",
    }
    for field_id in field_ids:
        assert sum(
            spec.engineering_field_id == field_id for spec in OFFICIAL_TABLE_SPECS
        ) == 2


def test_manifest_expected_counts_match_official_total():
    assert expected_counts() == {"research": 94, "development": 95, "total": 189}


def test_specs_preserve_required_pdf_and_publication_metadata():
    for spec in OFFICIAL_TABLE_SPECS:
        assert spec.source_file.endswith(".pdf")
        assert spec.pdf_page > 0
        assert not Path(spec.source_file).is_absolute()
        assert spec.report_year == 2025
        assert spec.publication_date == "2026-03-25"
        assert spec.source_url == "https://www.engineering.org.cn/fronts/CN/2025/9/1"


def test_source_path_is_resolved_from_any_supplied_root(tmp_path):
    spec = OFFICIAL_TABLE_SPECS[0]

    assert resolve_source_path(tmp_path, spec) == tmp_path / spec.source_file


def test_agriculture_development_spec_points_to_the_page_containing_table_8_15():
    spec = next(
        spec
        for spec in OFFICIAL_TABLE_SPECS
        if spec.engineering_field_id == "ENG07"
        and spec.frontier_type == "development"
    )

    assert spec.pdf_page == 20


def test_models_exclude_unsupported_table_and_page_position_fields():
    forbidden = {"table_number", "table_row_number", "report_page"}

    assert forbidden.isdisjoint(field.name for field in fields(FrontierTableSpec))
    assert forbidden.isdisjoint(field.name for field in fields(OfficialTerm))


def test_official_term_serializes_with_asdict_defaults():
    term = OfficialTerm(
        official_term_id="EF2025-ENG05-R-01",
        official_name_cn="测试术语",
        engineering_field_id="ENG05",
        engineering_field_name="土木、水利与建筑工程",
        frontier_type="research",
        report_year=2025,
        publication_date="2026-03-25",
        pdf_page=2,
        source_file="2025年度土木、水利与建筑工程前沿.pdf",
        source_url="https://www.engineering.org.cn/fronts/CN/2025/9/1",
    )

    assert term.to_dict()["official_version"] == "EF2025.0"
    assert term.to_dict()["record_status"] == "active"
    assert term.to_dict()["correction_reason"] == ""


@pytest.mark.parametrize(
    ("field_name", "value"),
    [
        ("frontier_type", "invalid"),
        ("pdf_page", 0),
        ("source_file", "/documents/source.pdf"),
        ("source_file", "nested/source.pdf"),
        ("source_file", "source.txt"),
    ],
)
def test_frontier_table_spec_rejects_invalid_source_record_values(field_name, value):
    values = {
        "engineering_field_id": "ENG01",
        "engineering_field_name": "机械与运载工程",
        "frontier_type": "research",
        "expected_count": 10,
        "pdf_page": 2,
        "source_file": "2025年度机械与运载工程前沿.pdf",
    }
    values[field_name] = value

    with pytest.raises(ValueError):
        FrontierTableSpec(**values)


@pytest.mark.parametrize(
    ("field_name", "value"),
    [
        ("frontier_type", "invalid"),
        ("pdf_page", -1),
        ("source_file", r"C:\documents\source.pdf"),
        ("source_file", "nested/source.pdf"),
        ("source_file", "source.csv"),
    ],
)
def test_official_term_rejects_invalid_source_record_values(field_name, value):
    values = {
        "official_term_id": "EF2025-ENG05-R-01",
        "official_name_cn": "测试术语",
        "engineering_field_id": "ENG05",
        "engineering_field_name": "土木、水利与建筑工程",
        "frontier_type": "research",
        "report_year": 2025,
        "publication_date": "2026-03-25",
        "pdf_page": 2,
        "source_file": "2025年度土木、水利与建筑工程前沿.pdf",
        "source_url": "https://www.engineering.org.cn/fronts/CN/2025/9/1",
    }
    values[field_name] = value

    with pytest.raises(ValueError):
        OfficialTerm(**values)
