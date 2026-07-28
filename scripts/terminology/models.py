from dataclasses import asdict, dataclass
from typing import Literal


FrontierType = Literal["research", "development"]


@dataclass(frozen=True)
class FrontierTableSpec:
    engineering_field_id: str
    engineering_field_name: str
    frontier_type: FrontierType
    expected_count: int
    pdf_page: int
    source_file: str
    report_year: int = 2025
    publication_date: str = "2026-03-25"
    source_url: str = "https://www.engineering.org.cn/fronts/CN/2025/9/1"


@dataclass(frozen=True)
class OfficialTerm:
    official_term_id: str
    official_name_cn: str
    engineering_field_id: str
    engineering_field_name: str
    frontier_type: FrontierType
    report_year: int
    publication_date: str
    pdf_page: int
    source_file: str
    source_url: str
    official_version: str = "EF2025.0"
    record_status: str = "active"
    correction_reason: str = ""

    def to_dict(self) -> dict[str, object]:
        return asdict(self)
