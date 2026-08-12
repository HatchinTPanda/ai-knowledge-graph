import json
import unittest
from collections import Counter
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
TERMINOLOGY_DIR = PROJECT_ROOT / "data" / "terminology"
OUTPUT_PATH = TERMINOLOGY_DIR / "ai_read_view_v0_3.json"
LEGACY_OUTPUT_PATH = TERMINOLOGY_DIR / "ai_read_view_v0_2.json"


class AiReadViewTests(unittest.TestCase):
    def load_view(self):
        self.assertTrue(OUTPUT_PATH.exists(), "V0.3 AI读取视图尚未生成")
        return json.loads(OUTPUT_PATH.read_text(encoding="utf-8"))

    def test_v0_3_contract_and_counts(self):
        view = self.load_view()
        self.assertFalse(LEGACY_OUTPUT_PATH.exists())
        self.assertEqual(
            set(view),
            {"metadata", "key_field_technologies", "frontier_technologies"},
        )
        self.assertEqual(
            view["metadata"],
            {
                "version": "V0.3",
                "key_field_technology_count": 192,
                "frontier_technology_count": 37,
                "domain_frontier_mapping_enabled": False,
            },
        )

        key_terms = view["key_field_technologies"]
        frontier_terms = view["frontier_technologies"]
        self.assertEqual(len(key_terms), 192)
        self.assertEqual(len(frontier_terms), 37)
        self.assertTrue(all(set(row) == {"internal_key", "number", "technology_name", "sector"} for row in key_terms))
        self.assertTrue(all(set(row) == {"internal_key", "number", "technology_name", "sector"} for row in frontier_terms))

    def test_internal_keys_and_controlled_sectors(self):
        view = self.load_view()
        key_terms = view["key_field_technologies"]
        frontier_terms = view["frontier_technologies"]
        all_terms = key_terms + frontier_terms

        self.assertTrue(
            all(
                row["internal_key"]
                == f'{row["number"]}::{row["sector"]}::{row["technology_name"]}'
                for row in all_terms
            )
        )
        self.assertEqual(
            len({row["internal_key"] for row in all_terms}),
            len(all_terms),
        )
        self.assertEqual(
            {row["sector"] for row in key_terms},
            {"人工智能", "物联网", "工业互联网", "元宇宙", "区块链", "绿色技术"},
        )
        self.assertEqual(
            Counter(row["sector"] for row in frontier_terms),
            Counter({"工业化": 9, "绿碳化": 9, "数智化": 19}),
        )

    def test_cross_sector_duplicate_names_remain_distinct(self):
        view = self.load_view()
        machine_learning = {
            (row["number"], row["sector"], row["technology_name"])
            for row in view["key_field_technologies"]
            if row["technology_name"] == "机器学习"
        }
        self.assertEqual(
            machine_learning,
            {
                ("PT001", "人工智能", "机器学习"),
                ("PT151", "元宇宙", "机器学习"),
            },
        )

    def test_frontend_uses_the_v08_profile_registry(self):
        app_source = (PROJECT_ROOT / "app.js").read_text(encoding="utf-8")
        self.assertIn("profile_registry.json", app_source)
        self.assertNotIn("AI_READ_VIEW_URL", app_source)
        self.assertNotIn("ai_read_view_v1_2.json", app_source)
        self.assertNotIn("ai_read_view_v1_1.json", app_source)
        self.assertNotIn("ai_read_view_v0_3.json", app_source)
        self.assertNotIn("ai_read_view_v0_2.json", app_source)
        self.assertNotIn("professional_domains_app2026q3.json", app_source)
        self.assertNotIn("domain_frontier_candidates", app_source)


if __name__ == "__main__":
    unittest.main()
