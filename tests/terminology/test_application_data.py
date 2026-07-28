import importlib
import importlib.util
import copy
import hashlib
import json
import unittest
from pathlib import Path


EXPECTED_APPLICATION_IDS = {
    "EF2025-ENG01-D-10",
    "EF2025-ENG02-R-02",
    "EF2025-ENG02-D-05",
    "EF2025-ENG05-R-03",
    "EF2025-ENG05-R-05",
    "EF2025-ENG05-R-08",
    "EF2025-ENG05-D-03",
    "EF2025-ENG05-D-05",
    "EF2025-ENG06-D-04",
    "EF2025-ENG09-R-01",
    "EF2025-ENG09-R-05",
    "EF2025-ENG09-R-11",
    "EF2025-ENG09-D-01",
    "EF2025-ENG09-D-09",
}
PROJECT_ROOT = Path(__file__).resolve().parents[2]
OFFICIAL_JSON_SHA256 = "0a91e4284f2b746593bde83b4c953b64c8226bdf6515d02eec3a2f034e4b9c5a"
SECONDARY_REGISTRY_SHA256 = "53edf61371c65b7912b39d3afac2c3a60ac1eef193bb48bce08fb4fe7e90ac18"
SECONDARY_STABLE_FIELDS = (
    "id",
    "parent_id",
    "canonical_name",
    "display_name",
    "aliases",
    "definition",
)


class ApplicationDataModuleTests(unittest.TestCase):
    def test_application_data_module_is_available(self):
        """Catches removal of the quarterly application-layer API module."""
        self.assertIsNotNone(
            importlib.util.find_spec("scripts.terminology.application_data"),
            "application_data module must be implemented",
        )

    def test_public_application_data_api_is_available(self):
        """Catches removal of the shared bundle, loader, or validation contracts."""
        module = importlib.import_module("scripts.terminology.application_data")

        self.assertTrue(hasattr(module, "ApplicationBundle"))
        self.assertTrue(hasattr(module, "ApplicationValidationReport"))
        self.assertTrue(hasattr(module, "load_application_data"))
        self.assertTrue(hasattr(module, "load_source_bundle"))
        self.assertTrue(hasattr(module, "validate_application_data"))

    def test_default_loader_returns_only_the_approved_sparse_records(self):
        """Catches expansion of the quarterly layer to all 189 official terms."""
        module = importlib.import_module("scripts.terminology.application_data")
        try:
            bundle = module.load_application_data()
        except NotImplementedError:
            self.fail("load_application_data must load the quarterly JSON datasets")

        self.assertEqual(len(bundle.official_terms), 189)
        self.assertEqual(len(bundle.domains), 29)
        self.assertEqual(
            sum(domain["level"] == "primary" for domain in bundle.domains), 9
        )
        self.assertEqual(
            sum(domain["level"] == "secondary" for domain in bundle.domains), 20
        )
        self.assertEqual(len(bundle.applications), 14)
        self.assertEqual(
            {row["official_term_id"] for row in bundle.applications},
            EXPECTED_APPLICATION_IDS,
        )
        self.assertEqual(len(bundle.domain_frontier_mappings), 14)
        self.assertEqual(bundle.project_frontier_mappings, [])
        self.assertEqual(bundle.candidate_reviews, [])
        self.assertEqual(bundle.application_version, "APP2026Q3.0")

    def test_explicit_missing_project_mapping_path_loads_as_an_empty_list(self):
        """Catches a Task 5 placeholder path being treated as a required file."""
        module = importlib.import_module("scripts.terminology.application_data")
        terminology_dir = PROJECT_ROOT / "data" / "terminology"
        missing_project_path = terminology_dir / "not_created_project_mappings.json"
        self.assertFalse(missing_project_path.exists())

        try:
            bundle = module.load_source_bundle(
                official_path=terminology_dir / "official_terms_ef2025.json",
                domains_path=terminology_dir / "professional_domains_app2026q3.json",
                aliases_path=terminology_dir / "domain_aliases_app2026q3.json",
                applications_path=terminology_dir / "institute_applications_app2026q3.json",
                domain_mappings_path=terminology_dir / "domain_frontier_mappings_app2026q3.json",
                project_mappings_path=missing_project_path,
                candidate_reviews_path=terminology_dir / "candidate_reviews_app2026q3.json",
            )
        except FileNotFoundError:
            self.fail("an explicit missing Task 5 mapping path must load as []")

        self.assertEqual(bundle.project_frontier_mappings, [])

    def test_app2026q3_initial_snapshot_is_fully_pending_and_not_publishable(self):
        """Catches accidental approval or publication in the initial quarterly snapshot."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = module.load_application_data()

        self.assertEqual(
            {row["enabled_status"] for row in bundle.applications},
            {"pending_review"},
        )
        self.assertEqual(
            {row["review_status"] for row in bundle.applications},
            {"pending_review"},
        )
        self.assertEqual(
            {row["publishable"] for row in bundle.applications},
            {"no"},
        )
        self.assertEqual(
            {row["status"] for row in bundle.domain_frontier_mappings},
            {"pending_review"},
        )

    def test_frozen_official_file_and_secondary_registry_match_approved_digests(self):
        """Catches any byte drift in EF2025 or semantic drift in the stable domains."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = module.load_application_data()
        selected = [
            {key: row[key] for key in SECONDARY_STABLE_FIELDS}
            for row in bundle.domains
            if row["level"] == "secondary"
        ]
        payload = json.dumps(
            selected,
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
        ).encode("utf-8")

        self.assertEqual(hashlib.sha256(payload).hexdigest(), SECONDARY_REGISTRY_SHA256)
        self.assertEqual(
            hashlib.sha256(
                (PROJECT_ROOT / "data/terminology/official_terms_ef2025.json").read_bytes()
            ).hexdigest(),
            OFFICIAL_JSON_SHA256,
        )

    def test_frozen_quarterly_bundle_passes_application_validation(self):
        """Catches validation that rejects the approved APP2026Q3.0 baseline."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = module.load_application_data()
        try:
            report = module.validate_application_data(bundle)
        except NotImplementedError:
            self.fail("validate_application_data must validate an ApplicationBundle")

        self.assertEqual(report.application_version, "APP2026Q3.0")
        self.assertEqual(report.invalid_official_ids, [])
        self.assertEqual(report.errors, [])

    def test_validator_rejects_non_official_application_and_mapping_ids(self):
        """Catches acceptance of application-layer references outside EF2025.0."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.applications[0]["official_term_id"] = "LOCAL-CONCEPT-001"
        bundle.domain_frontier_mappings[0]["official_term_id"] = "LOCAL-CONCEPT-002"

        report = module.validate_application_data(bundle)

        self.assertEqual(
            report.invalid_official_ids,
            ["LOCAL-CONCEPT-001", "LOCAL-CONCEPT-002"],
        )
        self.assertTrue(report.errors)

    def test_validator_rejects_a_duplicate_or_orphaned_domain_graph(self):
        """Catches duplicate domain IDs and secondary domains without valid parents."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.domains.append(copy.deepcopy(bundle.domains[0]))
        bundle.domains[9]["parent_id"] = "ENG99"

        report = module.validate_application_data(bundle)
        messages = "\n".join(report.errors)

        self.assertIn("duplicate domain id", messages)
        self.assertIn("parent_id", messages)

    def test_validator_rejects_invalid_alias_records(self):
        """Catches duplicate alias IDs, blank aliases, and invalid target domains."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.aliases[1]["alias_id"] = bundle.aliases[0]["alias_id"]
        bundle.aliases[2]["alias"] = "  "
        bundle.aliases[3]["domain_id"] = "DOM-999"

        report = module.validate_application_data(bundle)
        messages = "\n".join(report.errors)

        self.assertIn("duplicate alias_id", messages)
        self.assertIn("alias must be non-empty", messages)
        self.assertIn("alias domain_id", messages)

    def test_validator_rejects_an_application_copy_of_the_official_name(self):
        """Catches denormalization of frozen official Chinese names into application rows."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.applications[0]["official_name_cn"] = "不得复制的正式名称"

        report = module.validate_application_data(bundle)

        self.assertIn("official_name_cn", "\n".join(report.errors))

    def test_validator_enforces_application_workflow_controls(self):
        """Catches uncontrolled directions, statuses, or premature publication."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.applications[0]["primary_direction"] = "其他"
        bundle.applications[1]["secondary_directions"] = ["数智化", "其他"]
        bundle.applications[2]["enabled_status"] = "unknown"
        bundle.applications[3]["review_status"] = "unknown"
        bundle.applications[4]["publishable"] = "maybe"
        bundle.applications[5]["publishable"] = "yes"

        report = module.validate_application_data(bundle)
        messages = "\n".join(report.errors)

        self.assertIn("primary_direction", messages)
        self.assertIn("secondary_directions", messages)
        self.assertIn("enabled_status", messages)
        self.assertIn("review_status", messages)
        self.assertIn("publishable", messages)
        self.assertIn("approved and active", messages)

    def test_validator_rejects_a_non_initial_app2026q3_workflow_snapshot(self):
        """Catches valid future workflow states leaking into the initial snapshot."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.applications[0]["enabled_status"] = "active"
        bundle.applications[0]["review_status"] = "approved"
        bundle.applications[0]["publishable"] = "yes"
        bundle.domain_frontier_mappings[0]["status"] = "approved"

        report = module.validate_application_data(bundle)

        self.assertIn("APP2026Q3.0 initial snapshot", "\n".join(report.errors))

    def test_validator_enforces_domain_mapping_controls(self):
        """Catches invalid mapping IDs, targets, relations, status, or evidence caveats."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.domain_frontier_mappings[1]["mapping_id"] = bundle.domain_frontier_mappings[0]["mapping_id"]
        bundle.domain_frontier_mappings[2]["domain_id"] = "DOM-999"
        bundle.domain_frontier_mappings[3]["relation"] = "equivalent"
        bundle.domain_frontier_mappings[4]["status"] = "active"
        bundle.domain_frontier_mappings[5]["mapping_basis"] = "领域名称相同"

        report = module.validate_application_data(bundle)
        messages = "\n".join(report.errors)

        self.assertIn("duplicate mapping_id", messages)
        self.assertIn("mapping domain_id", messages)
        self.assertIn("relation", messages)
        self.assertIn("mapping status", messages)
        self.assertIn("共同核验", messages)

    def test_validator_rejects_mixed_application_versions(self):
        """Catches records that leak across quarterly application versions."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.domains[0]["application_version"] = "APP2026Q2.0"
        bundle.aliases[0].pop("application_version")
        bundle.applications[0]["application_version"] = "APP2026Q2.0"
        bundle.domain_frontier_mappings[0]["application_version"] = "APP2026Q2.0"
        bundle.candidate_reviews.append(
            {"candidate_id": "CAND-001", "application_version": "APP2026Q2.0"}
        )

        report = module.validate_application_data(bundle)

        self.assertGreaterEqual(
            "\n".join(report.errors).count("application_version"), 5
        )

    def test_validator_rejects_legacy_translation_and_workbook_markers(self):
        """Catches contamination from retired OFF/DISP IDs or reference workbooks."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.domains[0]["definition"] = "OFF-2025"
        bundle.aliases[0]["alias"] = "DISP-2025"
        bundle.applications[0]["application_reason"] = "工程前沿技术全景清单V2.0"
        bundle.candidate_reviews.append(
            {
                "candidate_id": "CAND-001",
                "candidate_name": "90条交叉核验表",
                "application_version": "APP2026Q3.0",
            }
        )

        report = module.validate_application_data(bundle)
        messages = "\n".join(report.errors)

        self.assertIn("OFF-2025", messages)
        self.assertIn("DISP-2025", messages)
        self.assertIn("工程前沿技术全景清单V2.0", messages)
        self.assertIn("90条交叉核验表", messages)

    def test_validator_enforces_quarterly_registry_cardinalities(self):
        """Catches missing stable domains, aliases, applications, or primary mappings."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.domains.pop()
        bundle.aliases.pop()
        bundle.applications.pop()
        bundle.domain_frontier_mappings.pop()

        report = module.validate_application_data(bundle)
        messages = "\n".join(report.errors)

        self.assertIn("domains must contain 9 primary and 20 secondary", messages)
        self.assertIn("aliases must exactly split secondary domain aliases", messages)
        self.assertIn("applications must contain the 14 approved sparse IDs", messages)
        self.assertIn("primary mapping", messages)

    def test_validator_rejects_stable_secondary_registry_drift(self):
        """Catches stable domain ID or terminology drift hidden behind valid counts."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.domains[9]["id"] = "DOM-999"
        for alias in bundle.aliases:
            if alias["domain_id"] == "DOM-001":
                alias["domain_id"] = "DOM-999"

        report = module.validate_application_data(bundle)

        self.assertIn("stable secondary domain registry", "\n".join(report.errors))

    def test_validator_requires_record_schemas_and_unique_semantic_ids(self):
        """Catches missing required fields and duplicate application record IDs."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.domains[0].pop("canonical_name")
        bundle.applications[0].pop("display_name")
        bundle.applications[1]["application_record_id"] = bundle.applications[0]["application_record_id"]
        bundle.domain_frontier_mappings[0].pop("mapping_id")
        bundle.domain_frontier_mappings[1].pop("review_date")

        report = module.validate_application_data(bundle)
        messages = "\n".join(report.errors)

        self.assertIn("domain[0]: missing required canonical_name", messages)
        self.assertIn("application[0]: missing required display_name", messages)
        self.assertIn("duplicate application_record_id", messages)
        self.assertIn("domain mapping[0]: missing required mapping_id", messages)
        self.assertIn("domain mapping[1]: missing required review_date", messages)

    def test_validator_reports_null_domain_aliases_without_crashing(self):
        """Catches alias expansion that iterates a schema-invalid null value."""
        module = importlib.import_module("scripts.terminology.application_data")
        bundle = copy.deepcopy(module.load_application_data())
        bundle.domains[9]["aliases"] = None

        try:
            report = module.validate_application_data(bundle)
        except TypeError:
            self.fail("invalid aliases must produce a report instead of a TypeError")

        self.assertIn("aliases has invalid type", "\n".join(report.errors))


if __name__ == "__main__":
    unittest.main()
