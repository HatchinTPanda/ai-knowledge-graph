import importlib
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path

from scripts.terminology.source_manifest import OFFICIAL_TABLE_SPECS


def _eng05_spec(frontier_type):
    return next(
        spec
        for spec in OFFICIAL_TABLE_SPECS
        if spec.engineering_field_id == "ENG05"
        and spec.frontier_type == frontier_type
    )


def _spec(field_id, frontier_type):
    return next(
        spec
        for spec in OFFICIAL_TABLE_SPECS
        if spec.engineering_field_id == field_id
        and spec.frontier_type == frontier_type
    )


class PdfTableExtractionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pdf_root = os.environ.get("FRONTIER_PDF_ROOT")

    def require_pdf_root(self):
        if not self.pdf_root:
            self.skipTest(
                "FRONTIER_PDF_ROOT is required for real-PDF extraction tests"
            )
        return self.pdf_root

    def test_extracts_eng05_research_terms_in_official_table_order(self):
        pdf_root = self.require_pdf_root()
        module_spec = importlib.util.find_spec("scripts.terminology.pdf_tables")
        self.assertIsNotNone(
            module_spec, "pdf_tables extraction module must be implemented"
        )

        module = importlib.import_module("scripts.terminology.pdf_tables")
        extract_frontier_table = getattr(module, "extract_frontier_table", None)
        self.assertTrue(
            callable(extract_frontier_table),
            "extract_frontier_table must be implemented",
        )

        terms = extract_frontier_table(pdf_root, _eng05_spec("research"))

        self.assertEqual(len(terms), 10)
        self.assertEqual(
            terms[0].official_name_cn,
            "深地深海地质结构三维重构与参数智能反演",
        )
        self.assertEqual(
            terms[-1].official_name_cn, "数据驱动的工程结构建模与计算"
        )
        self.assertEqual(terms[0].official_term_id, "EF2025-ENG05-R-01")
        self.assertEqual(terms[-1].official_term_id, "EF2025-ENG05-R-10")

    def test_extracts_eng05_development_terms_verbatim(self):
        from scripts.terminology.pdf_tables import extract_frontier_table

        pdf_root = self.require_pdf_root()
        terms = extract_frontier_table(pdf_root, _eng05_spec("development"))

        self.assertEqual(len(terms), 10)
        self.assertEqual(
            terms[0].official_name_cn,
            "重大基础设施多源致灾机制与长期服役性能保障技术",
        )
        self.assertEqual(
            terms[-1].official_name_cn,
            "超高水头大容量冲击式水轮机技术与装备",
        )
        self.assertEqual(terms[0].official_term_id, "EF2025-ENG05-D-01")
        self.assertEqual(terms[-1].official_term_id, "EF2025-ENG05-D-10")

    def test_selects_summary_table_when_page_has_a_second_frontier_table(self):
        from scripts.terminology.pdf_tables import (
            PdfTableExtractionError,
            extract_frontier_table,
        )

        pdf_root = self.require_pdf_root()
        try:
            terms = extract_frontier_table(
                pdf_root, _spec("ENG01", "development")
            )
        except PdfTableExtractionError as error:
            self.fail(f"summary table should be unambiguous: {error}")

        self.assertEqual(len(terms), 10)
        self.assertEqual(
            terms[0].official_name_cn, "高能量密度全固态动力电池技术"
        )
        self.assertEqual(terms[-1].official_name_cn, "基于大模型的故障诊断技术")

    def test_preserves_subscript_digit_order_within_official_names(self):
        from scripts.terminology.pdf_tables import extract_frontier_table

        pdf_root = self.require_pdf_root()
        terms = extract_frontier_table(
            pdf_root, _spec("ENG04", "research")
        )

        self.assertEqual(
            [terms[index].official_name_cn for index in (5, 6, 8, 9)],
            [
                "深海CO2水合物固态规模化封存技术",
                "超临界CO2循环的铅冷微堆等第四代核电技术的应用",
                "超临界CO2致裂页岩储层增渗技术",
                "CO2压裂裂缝扩展机制及碳封存技术",
            ],
        )

    def test_preserves_literal_inline_space_in_eng02_development_term(self):
        from scripts.terminology.pdf_tables import extract_frontier_table

        pdf_root = self.require_pdf_root()
        terms = extract_frontier_table(
            pdf_root, _spec("ENG02", "development")
        )

        self.assertEqual(
            terms[2].official_name_cn,
            "亚5 nm节点芯片系统设计与制造工艺协同优化",
        )

    def test_missing_pdf_error_identifies_source_file_and_page(self):
        from scripts.terminology.pdf_tables import (
            PdfTableExtractionError,
            extract_frontier_table,
        )

        spec = _eng05_spec("research")
        with tempfile.TemporaryDirectory() as empty_root:
            with self.assertRaisesRegex(
                PdfTableExtractionError,
                rf"{spec.source_file} page {spec.pdf_page}: .*does not exist",
            ):
                extract_frontier_table(empty_root, spec)

    def test_out_of_range_page_error_identifies_source_file_and_page(self):
        from scripts.terminology.pdf_tables import (
            PdfTableExtractionError,
            extract_frontier_table,
        )

        pdf_root = self.require_pdf_root()
        spec = replace(_eng05_spec("research"), pdf_page=999)
        with self.assertRaisesRegex(
            PdfTableExtractionError,
            rf"{spec.source_file} page 999: page is out of range",
        ):
            extract_frontier_table(Path(pdf_root), spec)

    def test_cli_writes_complete_official_json_after_all_tables_succeed(self):
        pdf_root = self.require_pdf_root()
        with tempfile.TemporaryDirectory() as temporary_directory:
            output_path = Path(temporary_directory) / "official_terms.json"
            completed = subprocess.run(
                [
                    sys.executable,
                    "-m",
                    "scripts.terminology.extract_official_terms",
                    "--pdf-root",
                    pdf_root,
                    "--output",
                    str(output_path),
                ],
                capture_output=True,
                text=True,
                encoding="utf-8",
                env={**os.environ, "PYTHONIOENCODING": "utf-8"},
                check=False,
            )

            self.assertEqual(completed.returncode, 0, completed.stderr)
            records = json.loads(output_path.read_text(encoding="utf-8"))

        self.assertEqual(len(records), 189)
        self.assertEqual(
            sum(record["frontier_type"] == "research" for record in records), 94
        )
        self.assertEqual(
            sum(record["frontier_type"] == "development" for record in records),
            95,
        )
        for field_id in (f"ENG{number:02d}" for number in range(1, 10)):
            self.assertIn(field_id, completed.stdout)
        self.assertIn("research=94 development=95 total=189", completed.stdout)
        self.assertIn(str(output_path), completed.stdout)

    def test_cli_failure_does_not_leave_partial_output(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            output_path = root / "partial.json"
            completed = subprocess.run(
                [
                    sys.executable,
                    "-m",
                    "scripts.terminology.extract_official_terms",
                    "--pdf-root",
                    str(root / "missing-pdfs"),
                    "--output",
                    str(output_path),
                ],
                capture_output=True,
                text=True,
                encoding="utf-8",
                env={**os.environ, "PYTHONIOENCODING": "utf-8"},
                check=False,
            )

            self.assertNotEqual(completed.returncode, 0)
            self.assertFalse(output_path.exists())
            self.assertIn(OFFICIAL_TABLE_SPECS[0].source_file, completed.stderr)
            self.assertIn(
                f"page {OFFICIAL_TABLE_SPECS[0].pdf_page}", completed.stderr
            )
