import hashlib
import json
import unittest
from pathlib import Path

from scripts.terminology.build_ai_read_view import build_ai_read_view


PROJECT_ROOT = Path(__file__).resolve().parents[2]
TERMINOLOGY_DIR = PROJECT_ROOT / "data" / "terminology"
OUTPUT_PATH = TERMINOLOGY_DIR / "ai_read_view_v0_2.json"
SOURCE_PATHS = (
    TERMINOLOGY_DIR / "official_terms_ef2025.json",
    TERMINOLOGY_DIR / "professional_domains_app2026q3.json",
    TERMINOLOGY_DIR / "domain_aliases_app2026q3.json",
    TERMINOLOGY_DIR / "institute_applications_app2026q3.json",
    TERMINOLOGY_DIR / "domain_frontier_mappings_app2026q3.json",
)


def source_hashes() -> dict[str, str]:
    return {
        path.name: hashlib.sha256(path.read_bytes()).hexdigest()
        for path in SOURCE_PATHS
    }


class AiReadViewTests(unittest.TestCase):
    def test_view_contract_references_and_source_immutability(self):
        before = source_hashes()
        view = build_ai_read_view(base_dir=PROJECT_ROOT)

        self.assertEqual(
            view["metadata"],
            {
                "official_version": "EF2025.0",
                "application_version": "APP2026Q3.0",
                "usage_scope": "V0.2内部试运行",
                "review_status": "用户初步审核通过，待领导正式确认",
                "formal_publishable": False,
            },
        )

        domains = view["professional_domains"]
        terms = view["frontier_terms"]
        candidates = view["domain_frontier_candidates"]
        self.assertEqual(len(domains), 20)
        self.assertEqual(len(terms), 189)
        self.assertEqual(len(candidates), 14)

        self.assertTrue(
            all(
                set(row) == {"domain_id", "domain_name", "aliases"}
                for row in domains
            )
        )
        self.assertTrue(
            all(
                set(row)
                == {
                    "official_term_id",
                    "official_name_cn",
                    "engineering_field_id",
                    "frontier_type",
                }
                for row in terms
            )
        )
        self.assertTrue(
            all(
                set(row)
                == {
                    "domain_id",
                    "official_term_id",
                    "usage_scope",
                    "formal_publishable",
                }
                for row in candidates
            )
        )

        domain_ids = {row["domain_id"] for row in domains}
        official_term_ids = {row["official_term_id"] for row in terms}
        pairs = [
            (row["domain_id"], row["official_term_id"])
            for row in candidates
        ]
        self.assertTrue(all(row["domain_id"] in domain_ids for row in candidates))
        self.assertTrue(
            all(row["official_term_id"] in official_term_ids for row in candidates)
        )
        self.assertEqual(len(pairs), len(set(pairs)))
        self.assertTrue(
            all(row["usage_scope"] == "V0.2内部试运行" for row in candidates)
        )
        self.assertTrue(
            all(row["formal_publishable"] is False for row in candidates)
        )
        self.assertEqual(source_hashes(), before)

    def test_generated_json_matches_the_current_sources(self):
        expected = build_ai_read_view(base_dir=PROJECT_ROOT)
        actual = json.loads(OUTPUT_PATH.read_text(encoding="utf-8"))

        self.assertEqual(actual, expected)


if __name__ == "__main__":
    unittest.main()
