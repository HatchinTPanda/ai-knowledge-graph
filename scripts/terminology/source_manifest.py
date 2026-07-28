from pathlib import Path

from .models import FrontierTableSpec


def _specs(
    field_id: str,
    field_name: str,
    source_file: str,
    research_page: int,
    research_count: int,
    development_page: int,
    development_count: int,
) -> tuple[FrontierTableSpec, FrontierTableSpec]:
    return (
        FrontierTableSpec(
            field_id, field_name, "research", research_count, research_page, source_file
        ),
        FrontierTableSpec(
            field_id,
            field_name,
            "development",
            development_count,
            development_page,
            source_file,
        ),
    )


OFFICIAL_TABLE_SPECS = (
    *_specs("ENG01", "机械与运载工程", "2025年度机械与运载工程前沿.pdf", 2, 10, 18, 10),
    *_specs("ENG02", "信息与电子工程", "2025年度信息与电子工程前沿.pdf", 2, 10, 20, 10),
    *_specs("ENG03", "化工、冶金与材料工程", "2025年度化工、冶金与材料工程前沿.pdf", 2, 11, 18, 11),
    *_specs("ENG04", "能源与矿业工程", "2025年度能源与矿业工程前沿.pdf", 2, 12, 21, 12),
    *_specs("ENG05", "土木、水利与建筑工程", "2025年度土木、水利与建筑工程前沿.pdf", 2, 10, 18, 10),
    *_specs("ENG06", "环境与轻纺工程", "2025年度环境与轻纺工程前沿.pdf", 2, 10, 16, 10),
    *_specs("ENG07", "农业", "2025年度农业前沿.pdf", 2, 10, 19, 11),
    *_specs("ENG08", "医药卫生", "2025年度医药卫生前沿.pdf", 2, 10, 17, 10),
    *_specs("ENG09", "工程管理", "2025年度工程管理前沿.pdf", 2, 11, 22, 11),
)


def expected_counts() -> dict[str, int]:
    research = sum(
        spec.expected_count for spec in OFFICIAL_TABLE_SPECS if spec.frontier_type == "research"
    )
    development = sum(
        spec.expected_count
        for spec in OFFICIAL_TABLE_SPECS
        if spec.frontier_type == "development"
    )
    return {"research": research, "development": development, "total": research + development}


def resolve_source_path(pdf_root: Path, spec: FrontierTableSpec) -> Path:
    return pdf_root / spec.source_file
