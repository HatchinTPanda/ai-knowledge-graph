from dataclasses import asdict, dataclass
from pathlib import PurePosixPath, PureWindowsPath
from typing import Literal


FrontierType = Literal["research", "development"]


def _validate_source_record(
    frontier_type: str, pdf_page: int, source_file: str
) -> None:
    if frontier_type not in {"research", "development"}:
        raise ValueError("frontier_type must be 'research' or 'development'")
    if pdf_page < 1:
        raise ValueError("pdf_page must be at least 1")
    if not source_file.endswith(".pdf"):
        raise ValueError("source_file must be a .pdf filename")

    posix_path = PurePosixPath(source_file)
    windows_path = PureWindowsPath(source_file)
    if (
        posix_path.is_absolute()
        or windows_path.is_absolute()
        or posix_path.name != source_file
        or windows_path.name != source_file
    ):
        raise ValueError("source_file must be a filename without directory components")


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

    def __post_init__(self) -> None:
        _validate_source_record(self.frontier_type, self.pdf_page, self.source_file)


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

    def __post_init__(self) -> None:
        _validate_source_record(self.frontier_type, self.pdf_page, self.source_file)

    def to_dict(self) -> dict[str, object]:
        return asdict(self)
