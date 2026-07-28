import copy
import importlib
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from scripts.terminology.source_manifest import OFFICIAL_TABLE_SPECS


PROJECT_ROOT = Path(__file__).resolve().parents[2]
OFFICIAL_JSON_PATH = PROJECT_ROOT / "data" / "terminology" / "official_terms_ef2025.json"
REAL_PDF_ROOT = Path(
    r"D:/desktop/AI知识图谱网页开发2025年度前沿"
)
EXACT_OFFICIAL_NAMES = {
    "EF2025-ENG01-R-01": "电磁波吸收材料与多尺度结构设计",
    "EF2025-ENG02-D-03": "亚5 nm节点芯片系统设计与制造工艺协同优化",
    "EF2025-ENG03-D-11": "甲烷高效减排及高附加值化学品转化",
    "EF2025-ENG04-R-01": "人工智能辅助能源材料设计",
    "EF2025-ENG05-R-01": "深地深海地质结构三维重构与参数智能反演",
    "EF2025-ENG05-D-10": "超高水头大容量冲击式水轮机技术与装备",
    "EF2025-ENG06-R-01": "大数据和人工智能技术驱动的空气污染与气候变化协同治理",
    "EF2025-ENG07-D-11": "高性能木质素基绿色胶黏剂精准合成与应用",
    "EF2025-ENG08-D-10": "抗体偶联降解剂技术",
    "EF2025-ENG09-D-11": "长大线性工程几何模型轻量化显示技术与平台",
}


def load_records():
    return json.loads(OFFICIAL_JSON_PATH.read_text(encoding="utf-8"))


def validator_module():
    return importlib.import_module("scripts.terminology.validate_official_terms")


def validation_report(records, pdf_root=None):
    return validator_module().validate_official_terms(records, pdf_root)


class OfficialValidationTests(unittest.TestCase):
    def test_validator_module_is_available(self):
        """Catches removal of the standalone validation gate module."""
        self.assertIsNotNone(
            importlib.util.find_spec("scripts.terminology.validate_official_terms"),
            "validate_official_terms module must be implemented",
        )

    def test_full_official_json_passes_with_frozen_counts(self):
        """Catches a validator that accepts or reports the wrong EF2025.0 baseline."""
        report = validation_report(load_records())

        self.assertEqual(report.fields, 9)
        self.assertEqual(report.research, 94)
        self.assertEqual(report.development, 95)
        self.assertEqual(report.total, 189)
        self.assertEqual(report.errors, [])

    def test_duplicate_official_term_id_is_rejected(self):
        """Catches removal of global official_term_id uniqueness validation."""
        records = load_records()
        records[-1]["official_term_id"] = records[0]["official_term_id"]

        report = validation_report(records)

        self.assertTrue(report.errors)
        self.assertIn("official_term_id", "\n".join(report.errors))

    def test_blank_official_name_is_rejected(self):
        """Catches acceptance of a whitespace-only official Chinese name."""
        records = load_records()
        records[0]["official_name_cn"] = " \t "

        report = validation_report(records)

        self.assertTrue(report.errors)
        self.assertIn("official_name_cn", "\n".join(report.errors))

    def test_missing_core_provenance_field_is_rejected(self):
        """Catches acceptance of a record without its source URL."""
        records = load_records()
        del records[0]["source_url"]

        report = validation_report(records)

        self.assertTrue(report.errors)
        self.assertIn("source_url", "\n".join(report.errors))

    def test_wrong_pdf_page_is_rejected(self):
        """Catches provenance validation that does not enforce the manifest page."""
        records = load_records()
        records[0]["pdf_page"] = 999

        report = validation_report(records)

        self.assertTrue(report.errors)
        self.assertIn("pdf_page", "\n".join(report.errors))

    def test_wrong_source_filename_is_rejected(self):
        """Catches provenance validation that does not enforce the manifest filename."""
        records = load_records()
        records[0]["source_file"] = "wrong.pdf"

        report = validation_report(records)

        self.assertTrue(report.errors)
        self.assertIn("source_file", "\n".join(report.errors))

    def test_exact_official_name_spot_checks_preserve_verbatim_extractions(self):
        """Catches translated, abbreviated, or whitespace-regressed sampled names."""
        by_id = {record["official_term_id"]: record["official_name_cn"] for record in load_records()}

        self.assertEqual(
            {term_id: by_id[term_id] for term_id in EXACT_OFFICIAL_NAMES},
            EXACT_OFFICIAL_NAMES,
        )

    def test_legal_inline_space_in_5_nm_name_is_preserved(self):
        """Catches a whitespace rule that incorrectly rejects the official '5 nm' spelling."""
        records = load_records()
        report = validation_report(records)

        self.assertEqual(report.errors, [])
        matching_record = next(
            record
            for record in records
            if record["official_term_id"] == "EF2025-ENG02-D-03"
        )
        self.assertIn("5 nm", matching_record["official_name_cn"])

    def test_missing_table_and_report_page_fields_are_not_required(self):
        """Catches validation that reinstates retired table-position metadata fields."""
        records = load_records()
        for record in records:
            record.pop("table_number", None)
            record.pop("table_row_number", None)
            record.pop("report_page", None)

        report = validation_report(records)

        self.assertEqual(report.errors, [])

    def test_real_pdf_root_files_and_recorded_pages_are_valid(self):
        """Catches missing official PDFs or a page number beyond the referenced PDF."""
        pdf_root = Path(os.environ.get("FRONTIER_PDF_ROOT", REAL_PDF_ROOT))
        if not pdf_root.is_dir():
            self.skipTest("FRONTIER_PDF_ROOT is required for real-PDF validation")

        report = validation_report(load_records(), pdf_root)

        self.assertEqual(report.errors, [])

    @unittest.skipUnless(
        importlib.util.find_spec("pypdf") is not None,
        "pypdf is required for the optional fake-page-marker integration test",
    )
    def test_pdf_page_gate_rejects_page_beyond_real_page_tree_despite_fake_marker(self):
        """Catches byte-pattern counting that treats a harmless fake Page marker as a page."""
        from pypdf import PdfWriter

        spec = OFFICIAL_TABLE_SPECS[0]
        record = {
            "official_term_id": "EF2025-ENG01-R-01",
            "source_file": spec.source_file,
            "pdf_page": 2,
        }
        with tempfile.TemporaryDirectory() as temporary_directory:
            pdf_root = Path(temporary_directory)
            pdf_path = pdf_root / spec.source_file
            writer = PdfWriter()
            writer.add_blank_page(width=72, height=72)
            with pdf_path.open("wb") as output_file:
                writer.write(output_file)
            with pdf_path.open("ab") as output_file:
                output_file.write(b"\n% harmless /Type /Page marker\n")

            errors = []
            validator_module()._validate_pdf_root(pdf_root, [record], errors)

        self.assertIn(
            f"EF2025-ENG01-R-01: pdf_page 2 exceeds {spec.source_file} page count 1",
            errors,
        )

    def test_validation_without_pdf_root_does_not_import_pdfplumber(self):
        """Catches an optional PDF dependency being imported for base validation."""
        script = """
import json
import sys
from pathlib import Path

sys.modules['pdfplumber'] = None
from scripts.terminology.validate_official_terms import validate_official_terms

records = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
report = validate_official_terms(records)
print(json.dumps(report.errors, ensure_ascii=False))
"""
        completed = subprocess.run(
            [sys.executable, "-c", script, str(OFFICIAL_JSON_PATH)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            env={**os.environ, "PYTHONIOENCODING": "utf-8"},
            check=False,
        )

        self.assertEqual(completed.returncode, 0, completed.stderr)
        self.assertEqual(json.loads(completed.stdout), [])

    def test_pdf_root_reports_missing_pdfplumber_as_a_validation_error(self):
        """Catches a missing optional PDF parser escaping instead of becoming a report error."""
        script = """
import json
import sys
from pathlib import Path

sys.modules['pdfplumber'] = None
from scripts.terminology.validate_official_terms import validate_official_terms

records = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
report = validate_official_terms(records, Path(sys.argv[2]))
print(json.dumps(report.errors, ensure_ascii=False))
"""
        with tempfile.TemporaryDirectory() as temporary_directory:
            pdf_root = Path(temporary_directory)
            for source_file in {spec.source_file for spec in OFFICIAL_TABLE_SPECS}:
                (pdf_root / source_file).write_bytes(b"%PDF-1.7\n%%EOF\n")
            completed = subprocess.run(
                [
                    sys.executable,
                    "-c",
                    script,
                    str(OFFICIAL_JSON_PATH),
                    str(pdf_root),
                ],
                capture_output=True,
                text=True,
                encoding="utf-8",
                env={**os.environ, "PYTHONIOENCODING": "utf-8"},
                check=False,
            )

        self.assertEqual(completed.returncode, 0, completed.stderr)
        self.assertIn(
            "pdfplumber is required for PDF page validation",
            "\n".join(json.loads(completed.stdout)),
        )

    def test_cli_returns_nonzero_and_identifies_invalid_record(self):
        """Catches a CLI that silently succeeds when the validation report has errors."""
        records = copy.deepcopy(load_records())
        records[0]["pdf_page"] = 999
        with tempfile.TemporaryDirectory() as temporary_directory:
            json_path = Path(temporary_directory) / "invalid.json"
            json_path.write_text(
                json.dumps(records, ensure_ascii=False), encoding="utf-8"
            )
            completed = subprocess.run(
                [
                    sys.executable,
                    "-m",
                    "scripts.terminology.validate_official_terms",
                    str(json_path),
                ],
                capture_output=True,
                text=True,
                encoding="utf-8",
                env={**os.environ, "PYTHONIOENCODING": "utf-8"},
                check=False,
            )

        self.assertNotEqual(completed.returncode, 0)
        self.assertIn("EF2025-ENG01-R-01", completed.stderr)
        self.assertIn("pdf_page", completed.stderr)


if __name__ == "__main__":
    unittest.main()
