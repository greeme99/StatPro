from __future__ import annotations

import base64
import io
import sqlite3
import sys
import unittest
import zipfile
from pathlib import Path

import pyarrow as pa
import pyarrow.parquet as pq

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from fastapi.testclient import TestClient

from statpro.api import create_app
from statpro.application.reports import find_pdf_browser
from statpro.application.approval import (
    ApprovalPolicy,
    LocalApprovalAuthenticator,
    create_approval_identity,
)
from statpro.application.documents import InMemoryDocumentRepository
from statpro.application.enterprise_identity import (
    EnterpriseApprovalAuthenticator,
    EntraApprovalConfiguration,
    VerifiedOidcClaims,
    provided_reference_identities,
)


class LocalApiContractTests(unittest.TestCase):
    def setUp(self) -> None:
        self.repository = InMemoryDocumentRepository()
        self.approval_password = "correct horse battery staple"
        self.approval_authenticator = LocalApprovalAuthenticator((
            create_approval_identity(
                user_id="quality.approver",
                display_name="Quality Approver",
                password=self.approval_password,
            ),
        ))
        self.client = TestClient(create_app(self.repository, self.approval_authenticator), base_url="http://127.0.0.1")

    def test_health_and_result_schema_are_available(self) -> None:
        health = self.client.get("/health")
        schema = self.client.get("/v1/schemas/result-bundle")
        openapi = self.client.get("/openapi.json")

        self.assertEqual(health.status_code, 200)
        self.assertTrue(health.json()["local_only"])
        self.assertEqual(schema.status_code, 200)
        self.assertEqual(schema.json()["$schema"], "https://json-schema.org/draft/2020-12/schema")
        self.assertEqual(openapi.status_code, 200)
        self.assertIn("/v1/analysis-runs/imr", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/p-chart", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/np-chart", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/c-chart", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/u-chart", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/g-chart", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/t-chart", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/normality-jarque-bera", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/power-two-sample-mean", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/power-two-sample-proportion", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/power-one-sample-proportion", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/power-paired-mean", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/power-one-way-anova", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/regression-linear-ols", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/regression-polynomial-ols", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/independent-welch-t", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/one-sample-t", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/one-sample-proportion", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/two-sample-proportion", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/independent-tost-equivalence", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/one-way-anova", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/kruskal-wallis", openapi.json()["paths"])
        self.assertIn("/v1/analysis-runs/pareto", openapi.json()["paths"])
        self.assertIn(
            "/v1/fmea-studies/{study_id}/approve-enterprise",
            openapi.json()["paths"],
        )
        self.assertIn("/v1/spc/check-sheets", openapi.json()["paths"])
        self.assertIn("/v1/spc/fishbone-diagrams", openapi.json()["paths"])
        self.assertIn("/v1/quality-metrics", openapi.json()["paths"])
        self.assertIn("/v1/defect-analyses", openapi.json()["paths"])
        self.assertIn(
            "/v1/dmaic-projects/{project_id}/control-handoffs",
            openapi.json()["paths"],
        )
        self.assertIn("/v1/copilot/guidance", openapi.json()["paths"])
        self.assertIn("/v1/copilot/status", openapi.json()["paths"])
        self.assertIn("/v1/copilot/rules", openapi.json()["paths"])
        self.assertIn("/v1/worksheets/{worksheet_id}/filter-rows", openapi.json()["paths"])
        self.assertIn("/v1/worksheets/{worksheet_id}/sort-rows", openapi.json()["paths"])
        self.assertIn("/v1/worksheets/{worksheet_id}/derived-columns", openapi.json()["paths"])
        self.assertIn("/v1/worksheets/{worksheet_id}/select-columns", openapi.json()["paths"])
        self.assertIn("/v1/worksheets/{worksheet_id}/rename-column", openapi.json()["paths"])
        self.assertIn("/v1/worksheets/import-sqlite", openapi.json()["paths"])
        self.assertIn("/v1/external-sql/profiles", openapi.json()["paths"])
        self.assertIn("/v1/worksheets/import-external-postgres", openapi.json()["paths"])
        self.assertIn("/v1/worksheets/import-parquet", openapi.json()["paths"])
        self.assertIn("/v1/worksheets/{worksheet_id}/inner-join", openapi.json()["paths"])

    def test_runs_one_way_anova_power_plan(self) -> None:
        response = self.client.post(
            "/v1/analysis-runs/power-one-way-anova",
            json={"run_id": "anova-power-api", "group_count": 4, "effect_size": 0.25, "alpha": 0.05, "target_power": 0.8},
        )

        self.assertEqual(response.status_code, 201)
        result = response.json()["result"]
        self.assertEqual(result["analysis_type"], "power.one_way_anova")
        self.assertEqual(result["diagnostics"]["sample_size_per_group"], 45)
        self.assertEqual(len(result["assumptions"]), 3)
        self.assertEqual(len(result["warnings"]), 2)

    def test_local_request_boundary_rejects_non_loopback_host_and_origin(self) -> None:
        foreign_host = self.client.get("/health", headers={"host": "example.test"})
        foreign_origin = self.client.get("/health", headers={"origin": "https://example.test"})
        local_origin = self.client.get("/health", headers={"origin": "http://127.0.0.1:5173"})

        self.assertEqual(foreign_host.status_code, 400)
        self.assertEqual(foreign_host.json()["error"]["code"], "local_host_required")
        self.assertEqual(foreign_origin.status_code, 403)
        self.assertEqual(foreign_origin.json()["error"]["code"], "local_origin_required")
        self.assertEqual(local_origin.status_code, 200)

    def test_explicit_public_origin_allows_only_the_configured_browser(self) -> None:
        client = TestClient(
            create_app(
                InMemoryDocumentRepository(),
                allowed_origins=frozenset({"https://statpro-mkax.vercel.app"}),
            ),
            base_url="https://statpro-api.onrender.com",
        )

        allowed = client.get("/health", headers={"origin": "https://statpro-mkax.vercel.app"})
        rejected = client.get("/health", headers={"origin": "https://example.test"})

        self.assertEqual(allowed.status_code, 200)
        self.assertFalse(allowed.json()["local_only"])
        self.assertEqual(allowed.headers["access-control-allow-origin"], "https://statpro-mkax.vercel.app")
        self.assertEqual(rejected.status_code, 403)
        self.assertEqual(rejected.json()["error"]["code"], "origin_not_allowed")

    def test_copilot_returns_local_evidence_aware_guidance(self) -> None:
        response = self.client.post(
            "/v1/copilot/guidance",
            json={
                "question": "Xbar-R 설정값과 관리한계를 설명해줘",
                "pathname": "/analyses/spc/xbar-r",
                "workspace": "통계적 공정관리 (SPC)",
                "evidence_context": "실행 SPC-001, spc.xbar_r, 엔진 0.6.0",
            },
        )

        self.assertEqual(response.status_code, 200)
        guidance = response.json()
        self.assertEqual(guidance["provider"], "statpro-rulebase-v2")
        self.assertIn("실행 SPC-001", guidance["answer"])
        self.assertIn("Xbar-R 관리도", guidance["answer"])
        self.assertEqual(guidance["action"]["href"], "/analyses/spc/xbar-r")
        self.assertEqual(guidance["sources"][0]["evidence_kind"], "product_documentation")
        self.assertTrue(guidance["sources"][0]["reference"].startswith("docs/evidence/"))
        self.assertIn("외부 AI 모델", " ".join(guidance["limitations"]))
        self.assertEqual(guidance["fallback_steps"][0]["stage"], "Rulebase")
        self.assertEqual(guidance["fallback_steps"][0]["status"], "answered")

    def test_copilot_status_is_non_secret_configuration_evidence(self) -> None:
        response = self.client.get("/v1/copilot/status")

        self.assertEqual(response.status_code, 200)
        status = response.json()
        self.assertTrue(status["rulebase"]["configured"])
        self.assertIn("rule_count", status["rulebase"])
        self.assertTrue(status["manual_input_available"])
        self.assertFalse(status["codex"]["live_verified"])

    def test_approved_copilot_rule_reuses_the_saved_answer(self) -> None:
        created = self.client.post(
            "/v1/copilot/rules",
            json={
                "rule_id": "user-yield-review",
                "domain": "AI Assistant 승인 Rule",
                "situation": "수율 저하 원인을 검토한다.",
                "answer": "온도와 압력의 시간 순서 데이터를 먼저 확인한 뒤, 안정성 검토 후 DOE를 계획하세요.",
                "keywords": ["수율", "저하"],
                "recommended_tool": "실험계획법(DOE)",
                "menu_path": ["홈 (Home)", "실험계획법 (DOE)"],
                "checklist": ["현상과 측정 단위를 확인합니다."],
                "workflow_steps": ["데이터 확인", "안정성 검토", "DOE 계획"],
                "source_reference": "AI Assistant 대화 승인",
            },
        )
        guidance = self.client.post(
            "/v1/copilot/guidance",
            json={
                "question": "수율 저하가 계속됩니다.",
                "pathname": "/home",
                "workspace": "홈 (Home)",
            },
        )

        self.assertEqual(created.status_code, 201)
        self.assertEqual(guidance.status_code, 200)
        self.assertEqual(guidance.json()["answer"], "온도와 압력의 시간 순서 데이터를 먼저 확인한 뒤, 안정성 검토 후 DOE를 계획하세요.")

    def test_copilot_returns_a_reviewable_nelson_rule_draft(self) -> None:
        response = self.client.post(
            "/v1/copilot/guidance",
            json={
                "question": "Xbar-R Nelson 규칙으로 조정해줘",
                "pathname": "/analyses/spc/xbar-r",
                "workspace": "통계적 공정관리 (SPC)",
            },
        )

        self.assertEqual(response.status_code, 200)
        guidance = response.json()
        self.assertIn("자동으로 변경하지", " ".join(guidance["limitations"]))
        self.assertEqual(guidance["action"]["label"], "Nelson 규칙 초안 검토")
        self.assertEqual(
            guidance["action"]["href"],
            "/analyses/spc/xbar-r?draft=nelson",
        )

    def test_copilot_returns_rulebase_workflow_and_checklist_for_yield_doe(self) -> None:
        response = self.client.post(
            "/v1/copilot/guidance",
            json={
                "question": "품질 수율 Y를 높이기 위해 온도, 압력, 시간 설정값을 실험하고 싶어요",
                "pathname": "/home",
                "workspace": "홈 (Home)",
            },
        )

        self.assertEqual(response.status_code, 200)
        guidance = response.json()
        self.assertEqual(guidance["guidance_mode"], "rulebase")
        self.assertEqual(guidance["rule_id"], "doe-yield-optimization")
        self.assertEqual(guidance["recommended_tool"], "실험계획법 (DOE)")
        self.assertEqual(
            guidance["menu_path"],
            ["홈 (Home)", "실험계획법 (DOE)", "설계 및 생성"],
        )
        self.assertGreaterEqual(len(guidance["checklist"]), 4)
        self.assertGreaterEqual(len(guidance["workflow_steps"]), 5)

    def test_copilot_rule_catalog_is_available_to_the_ui(self) -> None:
        response = self.client.get("/v1/copilot/rules")

        self.assertEqual(response.status_code, 200)
        rules = {rule["rule_id"]: rule for rule in response.json()}
        self.assertIn("spc-p-variable-sample", rules)
        self.assertEqual(rules["spc-p-variable-sample"]["domain"], "SPC")
        self.assertEqual(
            rules["spc-p-variable-sample"]["action"]["href"],
            "/analyses/spc/attribute?chart=p",
        )
        self.assertGreaterEqual(len(rules["spc-p-variable-sample"]["workflow_steps"]), 4)

    def test_copilot_catalog_can_be_narrowed_by_domain_and_search(self) -> None:
        response = self.client.get("/v1/copilot/rules?domain=SPC&q=반응계획&limit=5")

        self.assertEqual(response.status_code, 200)
        rules = response.json()
        self.assertEqual(len(rules), 1)
        self.assertEqual(rules[0]["rule_id"], "spc-rule-response-plan")

    def test_copilot_catalog_limit_is_bounded(self) -> None:
        response = self.client.get("/v1/copilot/rules?limit=1")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()), 1)

    def test_copilot_catalog_rule_routes_attribute_chart_question(self) -> None:
        response = self.client.post(
            "/v1/copilot/guidance",
            json={
                "question": "표본 수가 다른 공정의 불량률을 p 관리도로 보고 싶어요",
                "pathname": "/spc",
                "workspace": "통계적 공정관리 (SPC)",
            },
        )

        self.assertEqual(response.status_code, 200)
        guidance = response.json()
        self.assertEqual(guidance["rule_id"], "spc-p-variable-sample")
        self.assertEqual(guidance["recommended_tool"], "p 관리도")
        self.assertEqual(guidance["action"]["href"], "/analyses/spc/attribute?chart=p")

    def test_copilot_does_not_invent_an_unsupported_answer(self) -> None:
        response = self.client.post(
            "/v1/copilot/guidance",
            json={
                "question": "알 수 없는 사내 장비의 비공개 보정값은?",
                "pathname": "/home",
                "workspace": "홈 (Home)",
            },
        )

        self.assertEqual(response.status_code, 200)
        guidance = response.json()
        self.assertEqual(guidance["provider"], "statpro-fallback-unavailable")
        self.assertEqual(guidance["guidance_mode"], "manual_guidance")
        self.assertIn("Rulebase", guidance["limitations"][0])

    def test_copilot_rejects_undeclared_or_empty_input(self) -> None:
        response = self.client.post(
            "/v1/copilot/guidance",
            json={
                "question": "",
                "pathname": "/home",
                "workspace": "홈 (Home)",
                "ambient_secret": "must-not-be-accepted",
            },
        )

        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["error"]["code"], "invalid_request")

    def test_quality_metric_snapshot_preserves_the_stored_run_evidence(self) -> None:
        run = self.client.post(
            "/v1/analysis-runs/g-chart",
            json={
                "run_id": "g-dashboard-source",
                "opportunities_between_events": [8, 9, 10],
            },
        )
        created = self.client.post(
            "/v1/quality-metrics",
            json={
                "metric_id": "rare-event-baseline",
                "name": "희귀사건 평균 간격",
                "unit": "기회",
                "run_id": "g-dashboard-source",
                "value_path": "tables.summary.mean_interval",
                "refresh_cycle": "주간 검토",
                "owner_ref": "quality.line-1",
                "lower_warning": 8.5,
                "lower_critical": 7.0,
            },
        )
        listed = self.client.get("/v1/quality-metrics")

        self.assertEqual(run.status_code, 201)
        self.assertEqual(created.status_code, 201)
        metric = created.json()["metric"]
        self.assertEqual(metric["value"], 9.0)
        self.assertEqual(metric["status"], "good")
        self.assertEqual(metric["source"]["run_id"], "g-dashboard-source")
        self.assertEqual(metric["source"]["run_etag"], run.json()["etag"])
        self.assertEqual(
            metric["source"]["input_digest"], run.json()["result"]["input_digest"]
        )
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed.json()["items"][0]["metric_id"], "rare-event-baseline")

        duplicate = self.client.post(
            "/v1/quality-metrics",
            json={
                "metric_id": "rare-event-baseline",
                "name": "중복",
                "run_id": "g-dashboard-source",
                "value_path": "tables.summary.mean_interval",
                "refresh_cycle": "주간",
                "owner_ref": "quality.line-1",
            },
        )
        self.assertEqual(duplicate.status_code, 409)

        invalid = self.client.post(
            "/v1/quality-metrics",
            json={
                "metric_id": "invalid-plot-source",
                "name": "잘못된 소스",
                "run_id": "g-dashboard-source",
                "value_path": "plots.chart_points",
                "refresh_cycle": "주간",
                "owner_ref": "quality.line-1",
            },
        )
        self.assertEqual(invalid.status_code, 422)

    def test_check_sheet_records_are_versioned_and_summarized(self) -> None:
        created = self.client.post(
            "/v1/spc/check-sheets",
            json={
                "sheet_id": "assembly-defects",
                "title": "조립 외관 불량",
                "process_name": "조립 1라인",
                "category_label": "불량 유형",
            },
        )
        recorded = self.client.post(
            "/v1/spc/check-sheets/assembly-defects/records",
            json={
                "expected_storage_version": created.json()["storage_version"],
                "record_id": "record-001",
                "category": "스크래치",
                "count": 3,
                "shift": "주간",
            },
        )

        self.assertEqual(created.status_code, 201)
        self.assertEqual(recorded.status_code, 200)
        self.assertEqual(recorded.json()["sheet"]["revision"], 2)
        self.assertEqual(recorded.json()["summary"]["analysis_type"], "quality.check_sheet_frequency")
        self.assertEqual(recorded.json()["summary"]["tables"]["summary"]["total"], 3)
        self.assertEqual(recorded.headers["etag"], self.client.get("/v1/spc/check-sheets/assembly-defects").headers["etag"])

        stale = self.client.post(
            "/v1/spc/check-sheets/assembly-defects/records",
            json={
                "expected_storage_version": created.json()["storage_version"],
                "record_id": "record-002",
                "category": "오염",
                "count": 1,
            },
        )
        self.assertEqual(stale.status_code, 409)

    def test_defect_analysis_revisions_capture_check_sheet_evidence(self) -> None:
        sheet = self.client.post(
            "/v1/spc/check-sheets",
            json={
                "sheet_id": "defect-source",
                "title": "조립 불량 기록",
                "process_name": "조립 1라인",
                "category_label": "불량 유형",
            },
        )
        first_record = self.client.post(
            "/v1/spc/check-sheets/defect-source/records",
            json={
                "expected_storage_version": sheet.json()["storage_version"],
                "record_id": "scratch-001",
                "category": "스크래치",
                "count": 3,
            },
        )
        second_record = self.client.post(
            "/v1/spc/check-sheets/defect-source/records",
            json={
                "expected_storage_version": first_record.json()["storage_version"],
                "record_id": "contamination-001",
                "category": "오염",
                "count": 1,
            },
        )
        created = self.client.post(
            "/v1/defect-analyses",
            json={
                "analysis_id": "assembly-loss",
                "title": "조립 손실 우선순위",
                "process_name": "조립 1라인",
                "period": "2026-W45",
                "owner_ref": "quality.engineer",
                "source_check_sheet_id": "defect-source",
                "categories": [
                    {
                        "category": "스크래치",
                        "defect_count": 3,
                        "opportunity_count": 1000,
                        "unit_loss": 1200,
                        "severity": 8,
                    },
                    {
                        "category": "오염",
                        "defect_count": 1,
                        "opportunity_count": 1000,
                        "unit_loss": 500,
                        "severity": 4,
                    },
                ],
            },
        )

        self.assertEqual(second_record.status_code, 200)
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["analysis"]["revision"], 1)
        self.assertEqual(
            created.json()["analysis"]["source"]["check_sheet_etag"],
            second_record.json()["etag"],
        )
        self.assertEqual(created.json()["summary"]["total_defects"], 4)
        self.assertEqual(created.json()["summary"]["dpmo"], 2000.0)
        self.assertEqual(
            created.json()["summary"]["top_risk_category"], "스크래치"
        )

        revised = self.client.put(
            "/v1/defect-analyses/assembly-loss",
            json={
                "expected_storage_version": created.json()["storage_version"],
                "title": "조립 손실 우선순위 - 검토",
                "process_name": "조립 1라인",
                "period": "2026-W45",
                "owner_ref": "quality.manager",
                "source_check_sheet_id": "defect-source",
                "categories": [
                    {
                        "category": "스크래치",
                        "defect_count": 3,
                        "opportunity_count": 1200,
                        "unit_loss": 1200,
                        "severity": 8,
                    },
                    {
                        "category": "오염",
                        "defect_count": 1,
                        "opportunity_count": 1200,
                        "unit_loss": 500,
                        "severity": 4,
                    },
                ],
            },
        )
        stale = self.client.put(
            "/v1/defect-analyses/assembly-loss",
            json={
                "expected_storage_version": created.json()["storage_version"],
                "title": "stale",
                "process_name": "조립 1라인",
                "period": "2026-W45",
                "owner_ref": "quality.manager",
                "categories": [
                    {
                        "category": "스크래치",
                        "defect_count": 3,
                        "opportunity_count": 1200,
                    }
                ],
            },
        )
        mismatch = self.client.post(
            "/v1/defect-analyses",
            json={
                "analysis_id": "bad-source-count",
                "title": "불일치",
                "process_name": "조립 1라인",
                "period": "2026-W45",
                "owner_ref": "quality.engineer",
                "source_check_sheet_id": "defect-source",
                "categories": [
                    {
                        "category": "스크래치",
                        "defect_count": 2,
                        "opportunity_count": 1000,
                    }
                ],
            },
        )
        listed = self.client.get("/v1/defect-analyses")

        self.assertEqual(revised.status_code, 200)
        self.assertEqual(revised.json()["analysis"]["revision"], 2)
        self.assertEqual(
            revised.json()["analysis"]["parent_digest"],
            created.json()["analysis"]["digest"],
        )
        self.assertEqual(stale.status_code, 409)
        self.assertEqual(mismatch.status_code, 422)
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed.json()["items"][0]["analysis_id"], "assembly-loss")

    def test_fishbone_causes_preserve_revision_and_evidence_traceability(self) -> None:
        created = self.client.post(
            "/v1/spc/fishbone-diagrams",
            json={
                "diagram_id": "assembly-scratch",
                "title": "조립 스크래치 원인 분석",
                "process_name": "조립 1라인",
                "problem_statement": "외관 스크래치가 목표를 초과한다.",
                "categories": [
                    {"category_id": "man", "name": "사람"},
                    {"category_id": "machine", "name": "설비"},
                    {"category_id": "material", "name": "재료"},
                    {"category_id": "method", "name": "방법"},
                    {"category_id": "measurement", "name": "측정"},
                    {"category_id": "environment", "name": "환경"},
                ],
            },
        )
        added = self.client.post(
            "/v1/spc/fishbone-diagrams/assembly-scratch/causes",
            json={
                "expected_storage_version": created.json()["storage_version"],
                "category_id": "machine",
                "cause_id": "guide-wear",
                "text": "이송 가이드 마모",
                "evidence_refs": ["run:pareto-01", "photo:guide-02"],
                "selected_for_verification": True,
            },
        )
        retrieved = self.client.get(
            "/v1/spc/fishbone-diagrams/assembly-scratch"
        )

        self.assertEqual(created.status_code, 201)
        self.assertEqual(added.status_code, 200)
        self.assertEqual(added.json()["diagram"]["revision"], 2)
        self.assertEqual(
            added.json()["diagram"]["parent_digest"],
            created.json()["diagram"]["digest"],
        )
        cause = added.json()["diagram"]["categories"][1]["causes"][0]
        self.assertEqual(cause["evidence_refs"], ["run:pareto-01", "photo:guide-02"])
        self.assertTrue(cause["selected_for_verification"])
        self.assertEqual(retrieved.status_code, 200)
        self.assertEqual(retrieved.headers["etag"], added.headers["etag"])

    def test_pareto_run_is_persisted_with_source_traceability(self) -> None:
        created = self.client.post(
            "/v1/analysis-runs/pareto",
            json={
                "run_id": "pareto-assembly-defects",
                "subject": "조립 외관 불량",
                "metric_kind": "frequency",
                "threshold_percentage": 80,
                "items": [
                    {"category": "스크래치", "value": 30},
                    {"category": "오염", "value": 10},
                ],
                "source_sheet_id": "assembly-defects",
                "source_snapshot_digest": "a" * 64,
            },
        )
        retrieved = self.client.get("/v1/analysis-runs/pareto-assembly-defects")

        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["result"]["analysis_type"], "quality.pareto")
        self.assertEqual(created.json()["result"]["tables"]["summary"]["total"], 40)
        self.assertEqual(created.json()["result"]["parameters"]["source_sheet_id"], "assembly-defects")
        self.assertEqual(created.headers["etag"], retrieved.headers["etag"])

    def test_rare_event_runs_preserve_distinct_input_contracts(self) -> None:
        g_created = self.client.post(
            "/v1/analysis-runs/g-chart",
            json={"run_id": "g-rare-event", "opportunities_between_events": [8, 9, 10]},
        )
        t_created = self.client.post(
            "/v1/analysis-runs/t-chart",
            json={"run_id": "t-rare-event", "time_between_events": [8.0, 9.5, 10.0]},
        )

        self.assertEqual(g_created.status_code, 201)
        self.assertEqual(t_created.status_code, 201)
        self.assertEqual(g_created.json()["result"]["analysis_type"], "spc.g_chart")
        self.assertEqual(t_created.json()["result"]["analysis_type"], "spc.t_chart")
        self.assertEqual(g_created.json()["result"]["parameters"]["distribution"], "geometric")
        self.assertEqual(t_created.json()["result"]["parameters"]["distribution"], "exponential")

    def test_rare_event_run_accepts_a_phase_two_historical_baseline(self) -> None:
        created = self.client.post(
            "/v1/analysis-runs/t-chart",
            json={
                "run_id": "t-rare-event-phase-two",
                "time_between_events": [1.0, 2.0, 3.0],
                "baseline_mean_interval": 10.0,
            },
        )

        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["result"]["parameters"]["parameter_source"], "phase_2_historical")
        self.assertEqual(created.json()["result"]["tables"]["summary"]["mean_interval"], 10.0)

    def test_imr_run_is_created_then_retrieved_with_same_etag(self) -> None:
        created = self.client.post(
            "/v1/analysis-runs/imr",
            json={
                "run_id": "run-001",
                "values": [1, 2, 3, 4, 5, 6],
                "rules": "western_electric",
            },
        )
        retrieved = self.client.get("/v1/analysis-runs/run-001")

        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["result"]["analysis_type"], "spc.imr")
        self.assertEqual(created.json()["result"]["parameters"]["rules"], "western_electric")
        self.assertIn(
            "TREND-6",
            [
                signal["rule"]
                for signal in created.json()["result"]["plots"]["individuals"]["rule_signals"]
            ],
        )
        self.assertEqual(created.headers["etag"], retrieved.headers["etag"])
        self.assertEqual(created.json(), retrieved.json())

    def test_doe_report_and_export_preserve_the_stored_run_identity(self) -> None:
        created = self.client.post(
            "/v1/analysis-runs/doe-full-factorial",
            json={
                "run_id": "doe-report-001",
                "factors": [
                    {"name": "A", "low": 0, "high": 1},
                    {"name": "B", "low": 10, "high": 20},
                ],
                "randomize": False,
            },
        )

        report = self.client.get("/v1/analysis-runs/doe-report-001/report")
        html = self.client.get("/v1/analysis-runs/doe-report-001/report.html")
        pdf = self.client.get("/v1/analysis-runs/doe-report-001/report.pdf")
        xlsx = self.client.get("/v1/analysis-runs/doe-report-001/report.xlsx")
        exported = self.client.get("/v1/analysis-runs/doe-report-001/export")

        self.assertEqual(report.status_code, 200)
        self.assertEqual(report.json()["report_type"], "statpro.doe.analysis_report.v2")
        self.assertEqual(report.json()["run"]["etag"], created.json()["etag"])
        self.assertEqual(report.headers["etag"], html.headers["etag"])
        self.assertEqual(report.headers["etag"], xlsx.headers["etag"])
        self.assertEqual(report.headers["etag"], exported.headers["etag"])
        self.assertEqual(html.headers["content-type"], "text/html; charset=utf-8")
        self.assertIn("doe-report-001-doe-report.html", html.headers["content-disposition"])
        if find_pdf_browser() is None:
            # Without a local Chromium-compatible browser the API must refuse PDF with a clear reason.
            self.assertEqual(pdf.status_code, 422)
            self.assertIn("pdf_renderer_unavailable", pdf.text)
        else:
            self.assertEqual(pdf.status_code, 200)
            self.assertEqual(pdf.headers["content-type"], "application/pdf")
            self.assertTrue(pdf.content.startswith(b"%PDF-"))
            self.assertIn("doe-report-001-doe-report.pdf", pdf.headers["content-disposition"])
        self.assertEqual(
            xlsx.headers["content-type"],
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        self.assertIn("doe-report-001-doe-report.xlsx", xlsx.headers["content-disposition"])
        with zipfile.ZipFile(io.BytesIO(xlsx.content)) as workbook:
            self.assertIn("xl/workbook.xml", workbook.namelist())
        self.assertEqual(exported.headers["content-type"], "application/zip")
        self.assertEqual(exported.headers["cache-control"], "no-store")
        self.assertEqual(
            exported.headers["x-statpro-export-classification"], "controlled-quality-record"
        )
        with zipfile.ZipFile(io.BytesIO(exported.content)) as archive:
            self.assertEqual(archive.namelist()[0:2], ["report.html", "report.json"])
            self.assertIn("tables/01-design.csv", archive.namelist())

        customer_report = self.client.get(
            "/v1/analysis-runs/doe-report-001/report?template_id=customer_review"
        )
        self.assertEqual(customer_report.status_code, 200)
        self.assertEqual(customer_report.json()["template"]["id"], "customer_review")
        self.assertNotEqual(customer_report.headers["etag"], report.headers["etag"])

    def test_doe_report_rejects_a_non_doe_run(self) -> None:
        self.client.post(
            "/v1/analysis-runs/imr",
            json={"run_id": "not-doe", "values": [1, 2, 3]},
        )

        response = self.client.get("/v1/analysis-runs/not-doe/report")

        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["error"]["code"], "unsupported_report_type")

    def test_analysis_run_ids_are_immutable(self) -> None:
        payload = {"run_id": "run-001", "values": [1, 2, 3]}
        self.assertEqual(self.client.post("/v1/analysis-runs/imr", json=payload).status_code, 201)
        conflict = self.client.post("/v1/analysis-runs/imr", json=payload)

        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(conflict.json()["error"]["code"], "storage_conflict")

    def test_fractional_blocks_preserve_aliases_through_api(self) -> None:
        response = self.client.post(
            "/v1/analysis-runs/doe-fractional-factorial",
            json={
                "run_id": "doe-blocked-fractional",
                "factors": [
                    {"name": name, "low": 0, "high": 1} for name in "ABCDE"
                ],
                "generators": [
                    {"factor": "E", "terms": ["A", "B", "C", "D"]}
                ],
                "block_generators": [["A", "B"], ["A", "C"]],
                "randomize": False,
            },
        )

        self.assertEqual(response.status_code, 201)
        result = response.json()["result"]
        self.assertEqual(result["diagnostics"]["block_count"], 4)
        self.assertEqual(result["diagnostics"]["blocked_resolution_label"], "III")
        self.assertEqual(len(result["tables"]["block_aliases"]), 3)
        self.assertEqual(
            [row["block"] for row in result["tables"]["design"]],
            [1] * 4 + [2] * 4 + [3] * 4 + [4] * 4,
        )

    def test_blocked_single_factor_foldover_is_exposed_through_api(self) -> None:
        response = self.client.post(
            "/v1/analysis-runs/doe-fractional-factorial",
            json={
                "run_id": "doe-blocked-partial-fold",
                "factors": [
                    {"name": name, "low": 0, "high": 1} for name in "ABCDE"
                ],
                "generators": [
                    {"factor": "D", "terms": ["A", "B"]},
                    {"factor": "E", "terms": ["A", "C"]},
                ],
                "block_generators": [["B", "C"]],
                "foldover_factor": "D",
                "randomize": False,
            },
        )

        self.assertEqual(response.status_code, 201)
        result = response.json()["result"]
        self.assertEqual(result["diagnostics"]["foldover_mode"], "single_factor")
        self.assertEqual(result["diagnostics"]["foldover_factor"], "D")
        self.assertEqual(result["diagnostics"]["runs_per_block"], 8)
        self.assertEqual(len(result["tables"]["design"]), 16)

    def test_full_factorial_blocks_are_selected_and_fitted_through_api(self) -> None:
        factors = [{"name": name, "low": 0, "high": 1} for name in "ABC"]
        created = self.client.post(
            "/v1/analysis-runs/doe-full-factorial",
            json={
                "run_id": "doe-blocked-full",
                "factors": factors,
                "blocks": 2,
                "replicates": 2,
                "randomize": False,
            },
        )
        self.assertEqual(created.status_code, 201)
        design = created.json()["result"]
        self.assertEqual(design["diagnostics"]["block_count"], 2)
        self.assertEqual(
            design["tables"]["block_generators"][0]["expression"], "Blk1=A*B*C"
        )
        responses = [
            10
            + 2 * row["coded"]["A"]
            + 5 * row["block_contrasts"]["Blk1"]
            for row in design["tables"]["design"]
        ]

        analyzed = self.client.post(
            "/v1/analysis-runs/doe-full-factorial-analysis",
            json={
                "run_id": "doe-blocked-full-analysis",
                "factors": factors,
                "blocks": 2,
                "replicates": 2,
                "interaction_order": 3,
                "randomize": False,
                "responses": responses,
            },
        )
        self.assertEqual(analyzed.status_code, 201)
        result = analyzed.json()["result"]
        self.assertEqual(result["tables"]["confounded_terms"][0]["term"], "A:B:C")
        self.assertAlmostEqual(result["tables"]["block_effects"][0]["coefficient"], 5.0)

    def test_domain_and_request_validation_are_tagged(self) -> None:
        domain_error = self.client.post(
            "/v1/analysis-runs/imr", json={"run_id": "short", "values": [1]}
        )
        request_error = self.client.post(
            "/v1/analysis-runs/imr",
            json={"run_id": "bad/id", "values": [1, 2], "unknown": True},
        )

        self.assertEqual(domain_error.status_code, 422)
        self.assertEqual(domain_error.json()["error"]["code"], "insufficient_observations")
        self.assertEqual(request_error.status_code, 422)
        self.assertEqual(request_error.json()["error"]["code"], "invalid_request")
        self.assertNotIn("input", request_error.json()["error"]["details"][0])

    def test_attribute_chart_request_rejects_coerced_counts(self) -> None:
        for value in (True, 1.5):
            with self.subTest(value=value):
                response = self.client.post(
                    "/v1/analysis-runs/p-chart",
                    json={
                        "run_id": f"strict-{str(value).replace('.', '-')}",
                        "nonconforming": [value, 2],
                        "sample_sizes": [100, 100],
                    },
                )
                self.assertEqual(response.status_code, 422)
                self.assertEqual(response.json()["error"]["code"], "invalid_request")

    def test_analysis_catalog_adapters_execute_supported_methods(self) -> None:
        requests = [
            (
                "/v1/analysis-runs/c-chart",
                {
                    "run_id": "c-chart",
                    "defects": [1, 2, 1, 2, 12],
                },
                "spc.c_chart",
            ),
            (
                "/v1/analysis-runs/u-chart",
                {
                    "run_id": "u-chart",
                    "defects": [1, 2, 1, 2, 12],
                    "inspection_units": [1, 2, 1, 2, 2],
                },
                "spc.u_chart",
            ),
            (
                "/v1/analysis-runs/p-chart",
                {
                    "run_id": "p-chart",
                    "nonconforming": [2, 3, 2, 3, 25],
                    "sample_sizes": [100, 120, 80, 100, 100],
                },
                "spc.p_chart",
            ),
            (
                "/v1/analysis-runs/np-chart",
                {
                    "run_id": "np-chart",
                    "nonconforming": [2, 3, 2, 3, 25],
                    "sample_sizes": [100, 100, 100, 100, 100],
                },
                "spc.np_chart",
            ),
            (
                "/v1/analysis-runs/xbar-r",
                {
                    "run_id": "xbar",
                    "subgroups": [[0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 7]],
                    "rules": "nelson",
                },
                "spc.xbar_r",
            ),
            (
                "/v1/analysis-runs/xbar-s",
                {
                    "run_id": "xbar-s",
                    "subgroups": [
                        list(range(index, index + 10)) for index in range(1, 7)
                    ],
                    "rules": "nelson",
                },
                "spc.xbar_s",
            ),
            (
                "/v1/analysis-runs/ewma",
                {
                    "run_id": "ewma",
                    "values": [50, 50, 50, 52, 52, 52, 52],
                    "target": 50,
                    "sigma": 1,
                    "weight": 0.2,
                    "limit_width": 3,
                },
                "spc.ewma",
            ),
            (
                "/v1/analysis-runs/cusum",
                {
                    "run_id": "cusum",
                    "values": [0, 0, 1, 1, 1, 1, 1, 1, 1],
                    "target": 0,
                    "sigma": 1,
                    "reference_value": 0.5,
                    "decision_interval": 4,
                    "fir_head_start": 2,
                    "reset_after_signal": True,
                },
                "spc.cusum",
            ),
            (
                "/v1/analysis-runs/laney-p-prime",
                {"run_id": "laney-p", "nonconforming": [2, 4, 3, 8], "sample_sizes": [100, 100, 100, 100]},
                "spc.laney_p_prime",
            ),
            (
                "/v1/analysis-runs/laney-u-prime",
                {"run_id": "laney-u", "defects": [2, 7, 3, 12], "inspection_units": [1, 2, 1.5, 3]},
                "spc.laney_u_prime",
            ),
            (
                "/v1/analysis-runs/capability-normal",
                {"run_id": "cap", "values": [98, 99, 100, 101, 102], "lsl": 95, "usl": 105},
                "capability.normal_individuals",
            ),
            (
                "/v1/analysis-runs/capability-nonnormal",
                {"run_id": "cap-nonnormal", "values": [1, 1, 2, 2, 3, 5, 8, 13], "lsl": 0, "usl": 15},
                "capability.nonnormal_empirical",
            ),
            (
                "/v1/analysis-runs/normality-jarque-bera",
                {"run_id": "normality-jb", "values": [0, 0, 0, 1], "alpha": 0.05},
                "normality.jarque_bera",
            ),
            (
                "/v1/analysis-runs/descriptive-statistics",
                {"run_id": "descriptive", "values": [1, 2, 3, 4, 5], "variable_name": "Thickness", "alpha": 0.05},
                "descriptive.univariate",
            ),
            (
                "/v1/analysis-runs/mann-whitney-u",
                {"run_id": "mann-whitney", "group_a": [1, 2, 3], "group_b": [7, 8, 9]},
                "hypothesis.mann_whitney_u",
            ),
            (
                "/v1/analysis-runs/regression-linear-ols",
                {
                    "run_id": "linear-ols",
                    "response": [2, 3, 5, 7, 11, 13],
                    "predictors": {"temperature": [0, 1, 2, 3, 4, 5]},
                    "response_name": "Yield",
                },
                "regression.linear_ols",
            ),
            (
                "/v1/analysis-runs/regression-polynomial-ols",
                {
                    "run_id": "polynomial-ols",
                    "response": [2.2, 4.8, 10.2, 17.8, 27.8, 39.8],
                    "predictors": {"temperature": [1, 2, 3, 4, 5, 6]},
                    "response_name": "Yield",
                    "degree": 2,
                },
                "regression.polynomial_ols",
            ),
            (
                "/v1/analysis-runs/regression-interaction-ols",
                {
                    "run_id": "interaction-ols",
                    "response": [3, 5, 8, 12, 17, 23, 30, 38],
                    "predictors": {
                        "temperature": [1, 2, 3, 4, 5, 6, 7, 8],
                        "pressure": [2, 1, 2, 1, 2, 1, 2, 1],
                    },
                    "response_name": "Yield",
                },
                "regression.interaction_ols",
            ),
            (
                "/v1/analysis-runs/regression-stepwise-ols",
                {
                    "run_id": "stepwise-ols",
                    "response": [2, 3, 5, 7, 11, 13],
                    "predictors": {
                        "temperature": [0, 1, 2, 3, 4, 5],
                        "pressure": [1, 2, 1, 2, 1, 2],
                    },
                    "response_name": "Yield",
                    "method": "stepwise",
                    "criterion": "aicc",
                    "alpha_enter": 0.05,
                    "alpha_remove": 0.10,
                },
                "regression.stepwise_ols",
            ),
            (
                "/v1/analysis-runs/regression-ols-validation",
                {
                    "run_id": "ols-validation",
                    "response": [2, 3, 5, 7, 11, 13, 17, 19, 23, 29],
                    "predictors": {"temperature": list(range(10))},
                    "method": "k_fold",
                    "folds": 5,
                },
                "regression.ols_validation",
            ),
            (
                "/v1/analysis-runs/regression-best-subsets-ols",
                {
                    "run_id": "best-subsets",
                    "response": [8.1, 12.9, 13.1, 17.9, 18.1, 22.9, 23.1, 27.9],
                    "predictors": {"temperature": [1, 2, 1, 2, 1, 2, 1, 2], "pressure": [1, 1, 2, 2, 3, 3, 4, 4]},
                    "top_models_per_size": 1,
                },
                "regression.best_subsets_ols",
            ),
            (
                "/v1/analysis-runs/regression-poisson",
                {
                    "run_id": "poisson",
                    "response": [1, 2, 3, 5, 8, 13, 21, 34],
                    "predictors": {"exposure": list(range(8))},
                },
                "regression.poisson",
            ),
            (
                "/v1/analysis-runs/regression-negative-binomial",
                {
                    "run_id": "negative-binomial",
                    "response": [0, 20, 0, 20, 0, 20, 0, 20],
                    "predictors": {"exposure": list(range(8))},
                },
                "regression.negative_binomial",
            ),
            (
                "/v1/analysis-runs/regression-categorical-ols",
                {
                    "run_id": "categorical-ols",
                    "response": [10, 11, 15, 16, 10, 11, 15, 16],
                    "predictors": {"line": ["A", "A", "B", "B", "A", "A", "B", "B"]},
                    "reference_levels": {"line": "A"},
                },
                "regression.categorical_ols",
            ),
            (
                "/v1/analysis-runs/independent-welch-t",
                {"run_id": "welch-t", "group_a": [1, 2, 3, 4], "group_b": [3, 4, 5, 6]},
                "hypothesis.independent_welch_t",
            ),
            (
                "/v1/analysis-runs/doe-full-factorial",
                {
                    "run_id": "doe",
                    "factors": [
                        {"name": "A", "low": 0, "high": 1},
                        {"name": "B", "low": 10, "high": 20},
                    ],
                    "randomize": False,
                },
                "doe.full_factorial_2level",
            ),
            (
                "/v1/analysis-runs/doe-full-factorial-analysis",
                {
                    "run_id": "doe-analysis",
                    "factors": [
                        {"name": "A", "low": 0, "high": 1},
                        {"name": "B", "low": 10, "high": 20},
                    ],
                    "responses": [10, 14, 12, 20, 12, 16, 10, 22],
                    "replicates": 2,
                    "randomize": False,
                    "interaction_order": 2,
                    "prediction_points": [{"A": 0.75, "B": 15}],
                    "optimization_goal": "maximize",
                },
                "doe.full_factorial_2level_analysis",
            ),
            (
                "/v1/analysis-runs/doe-fractional-factorial",
                {
                    "run_id": "doe-fractional",
                    "factors": [
                        {"name": name, "low": 0, "high": 1} for name in "ABCD"
                    ],
                    "generators": [{"factor": "D", "terms": ["A", "B", "C"]}],
                    "randomize": False,
                },
                "doe.fractional_factorial_2level",
            ),
            (
                "/v1/analysis-runs/doe-fractional-factorial-auto",
                {
                    "run_id": "doe-fractional-auto",
                    "factors": [
                        {"name": name, "low": 0, "high": 1}
                        for name in "ABCDE"
                    ],
                    "runs": 8,
                    "minimum_resolution": 3,
                    "randomize": False,
                },
                "doe.fractional_factorial_2level",
            ),
            (
                "/v1/analysis-runs/doe-box-behnken",
                {
                    "run_id": "doe-box-behnken",
                    "factors": [
                        {"name": "A", "low": 0, "high": 10},
                        {"name": "B", "low": 0, "high": 20},
                        {"name": "C", "low": 0, "high": 30},
                    ],
                    "randomize": False,
                },
                "doe.box_behnken",
            ),
            (
                "/v1/analysis-runs/doe-box-behnken-analysis",
                {
                    "run_id": "doe-box-behnken-analysis",
                    "factors": [
                        {"name": "A", "low": 0, "high": 10},
                        {"name": "B", "low": 0, "high": 20},
                        {"name": "C", "low": 0, "high": 30},
                    ],
                    "responses": [58, 52, 42, 56, 52, 56, 60, 64, 47, 41, 55, 49, 50, 50, 50],
                    "response_name": "Yield",
                    "randomize": False,
                },
                "doe.box_behnken_analysis",
            ),
            (
                "/v1/analysis-runs/doe-box-behnken-surface",
                {
                    "run_id": "doe-box-behnken-surface",
                    "factors": [
                        {"name": "A", "low": 0, "high": 10},
                        {"name": "B", "low": 0, "high": 20},
                        {"name": "C", "low": 0, "high": 30},
                    ],
                    "responses": [58, 52, 42, 56, 52, 56, 60, 64, 47, 41, 55, 49, 50, 50, 50],
                    "response_name": "Yield",
                    "randomize": False,
                    "plot_factors": ["A", "B"],
                    "hold_values": {"C": 0},
                    "grid_size": 11,
                },
                "doe.box_behnken_surface",
            ),
            (
                "/v1/analysis-runs/doe-central-composite",
                {
                    "run_id": "doe-central-composite",
                    "factors": [
                        {"name": "A", "low": 0, "high": 10},
                        {"name": "B", "low": 0, "high": 20},
                    ],
                    "center_points": 5,
                    "randomize": False,
                },
                "doe.central_composite",
            ),
            (
                "/v1/analysis-runs/doe-central-composite-analysis",
                {
                    "run_id": "doe-central-composite-analysis",
                    "factors": [
                        {"name": "A", "low": 0, "high": 10},
                        {"name": "B", "low": 0, "high": 20},
                    ],
                    "center_points": 5,
                    "randomize": False,
                    "responses": [4, 0, 8, 20, 20, 12, 4, 16, 10, 10, 10, 10, 10],
                    "response_name": "Yield",
                },
                "doe.central_composite_analysis",
            ),
            (
                "/v1/analysis-runs/doe-central-composite-surface",
                {
                    "run_id": "doe-central-composite-surface",
                    "factors": [
                        {"name": "A", "low": 0, "high": 10},
                        {"name": "B", "low": 0, "high": 20},
                    ],
                    "center_points": 5,
                    "randomize": False,
                    "responses": [8, 8, 8, 8, 8, 8, 8, 8, 10, 10, 10, 10, 10],
                    "response_name": "Yield",
                    "plot_factors": ["A", "B"],
                    "grid_size": 11,
                },
                "doe.central_composite_surface",
            ),
            (
                "/v1/analysis-runs/doe-fractional-factorial-analysis",
                {
                    "run_id": "doe-fractional-analysis",
                    "factors": [
                        {"name": name, "low": 0, "high": 1} for name in "ABCD"
                    ],
                    "generators": [{"factor": "D", "terms": ["A", "B", "C"]}],
                    "responses": [5, 9, 11, 15, 5, 9, 11, 15],
                    "response_name": "Yield",
                    "randomize": False,
                },
                "doe.fractional_factorial_2level_analysis",
            ),
            (
                "/v1/analysis-runs/doe-fractional-factorial-auto-analysis",
                {
                    "run_id": "doe-fractional-auto-analysis",
                    "factors": [
                        {"name": name, "low": 0, "high": 1}
                        for name in "ABCDE"
                    ],
                    "runs": 8,
                    "minimum_resolution": 3,
                    "responses": [5, 9, 11, 15, 5, 9, 11, 15],
                    "response_name": "Yield",
                    "randomize": False,
                },
                "doe.fractional_factorial_2level_analysis",
            ),
            (
                "/v1/analysis-runs/doe-plackett-burman",
                {
                    "run_id": "doe-plackett-burman",
                    "factors": [
                        {"name": f"X{index}", "low": 0, "high": 10}
                        for index in range(1, 10)
                    ],
                    "runs": 12,
                    "randomize": False,
                },
                "doe.plackett_burman",
            ),
            (
                "/v1/analysis-runs/doe-plackett-burman-analysis",
                {
                    "run_id": "doe-plackett-burman-analysis",
                    "factors": [
                        {"name": "A", "low": 0, "high": 10},
                        {"name": "B", "low": 0, "high": 10},
                    ],
                    "runs": 12,
                    "randomize": False,
                    "responses": list(range(12)),
                    "response_name": "Yield",
                },
                "doe.plackett_burman_analysis",
            ),
            (
                "/v1/analysis-runs/doe-response-optimizer",
                {
                    "run_id": "doe-optimizer",
                    "factors": [
                        {"name": "A", "low": 0, "high": 1},
                        {"name": "B", "low": 0, "high": 1},
                    ],
                    "randomize": False,
                    "interaction_order": 1,
                    "factor_constraints": {
                        "A": {"lower": 0.2, "upper": 0.6}
                    },
                    "objectives": [
                        {
                            "name": "Yield",
                            "responses": [0, 10, 0, 10],
                            "goal": "maximize",
                            "lower": 0,
                            "target": 10,
                        },
                        {
                            "name": "Cost",
                            "responses": [0, 0, 10, 10],
                            "goal": "minimize",
                            "target": 0,
                            "upper": 10,
                        },
                    ],
                },
                "doe.full_factorial_2level_desirability",
            ),
            (
                "/v1/analysis-runs/gage-rr-crossed",
                {
                    "run_id": "gage",
                    "records": [
                        {"part": "P1", "operator": "A", "measurement": 10},
                        {"part": "P1", "operator": "A", "measurement": 12},
                        {"part": "P1", "operator": "B", "measurement": 11},
                        {"part": "P1", "operator": "B", "measurement": 13},
                        {"part": "P2", "operator": "A", "measurement": 20},
                        {"part": "P2", "operator": "A", "measurement": 22},
                        {"part": "P2", "operator": "B", "measurement": 19},
                        {"part": "P2", "operator": "B", "measurement": 21},
                    ],
                },
                "msa.gage_rr_crossed",
            ),
            (
                "/v1/analysis-runs/gage-rr-nested",
                {
                    "run_id": "gage-nested",
                    "records": [
                        {"part": "A1", "operator": "A", "measurement": 10}, {"part": "A1", "operator": "A", "measurement": 12},
                        {"part": "A2", "operator": "A", "measurement": 20}, {"part": "A2", "operator": "A", "measurement": 22},
                        {"part": "B1", "operator": "B", "measurement": 12}, {"part": "B1", "operator": "B", "measurement": 14},
                        {"part": "B2", "operator": "B", "measurement": 18}, {"part": "B2", "operator": "B", "measurement": 20},
                    ],
                },
                "msa.gage_rr_nested",
            ),
            (
                "/v1/analysis-runs/attribute-agreement",
                {
                    "run_id": "attribute-agreement",
                    "records": [
                        {"item": "I1", "appraiser": "A", "trial": 1, "rating": "good", "standard": "good"},
                        {"item": "I1", "appraiser": "A", "trial": 2, "rating": "good", "standard": "good"},
                        {"item": "I1", "appraiser": "B", "trial": 1, "rating": "good", "standard": "good"},
                        {"item": "I1", "appraiser": "B", "trial": 2, "rating": "bad", "standard": "good"},
                        {"item": "I2", "appraiser": "A", "trial": 1, "rating": "bad", "standard": "bad"},
                        {"item": "I2", "appraiser": "A", "trial": 2, "rating": "bad", "standard": "bad"},
                        {"item": "I2", "appraiser": "B", "trial": 1, "rating": "bad", "standard": "bad"},
                        {"item": "I2", "appraiser": "B", "trial": 2, "rating": "bad", "standard": "bad"},
                    ],
                },
                "msa.attribute_agreement",
            ),
            (
                "/v1/analysis-runs/gage-bias-linearity",
                {
                    "run_id": "gage-bias-linearity",
                    "records": [
                        {"reference": 10, "measurement": 11},
                        {"reference": 10, "measurement": 11},
                        {"reference": 20, "measurement": 22},
                        {"reference": 20, "measurement": 22},
                    ],
                },
                "msa.gage_bias_linearity",
            ),
        ]
        for path, payload, analysis_type in requests:
            with self.subTest(path=path):
                response = self.client.post(path, json=payload)
                self.assertEqual(response.status_code, 201)
                self.assertEqual(response.json()["result"]["analysis_type"], analysis_type)
                if analysis_type == "spc.xbar_r":
                    self.assertEqual(response.json()["result"]["parameters"]["rules"], "nelson")
                    self.assertIn(
                        "NELSON-3",
                        [
                            signal["rule"]
                            for signal in response.json()["result"]["plots"]["xbar"]["rule_signals"]
                        ],
                    )
                if analysis_type in {
                    "spc.p_chart",
                    "spc.np_chart",
                    "spc.c_chart",
                    "spc.u_chart",
                }:
                    result = response.json()["result"]
                    self.assertEqual(len(result["tables"]["chart_points"]), 5)
                if analysis_type == "doe.full_factorial_2level_analysis":
                    tables = response.json()["result"]["tables"]
                    self.assertAlmostEqual(
                        tables["predictions"][0]["predicted_response"], 16.25
                    )
                    self.assertEqual(
                        tables["optimization"][0]["actual"],
                        {"A": 1.0, "B": 20.0},
                    )
                if analysis_type == "doe.fractional_factorial_2level":
                    result = response.json()["result"]
                    if payload["run_id"] == "doe-fractional-auto":
                        self.assertEqual(
                            result["diagnostics"]["generator_selection_mode"],
                            "automatic",
                        )
                        self.assertEqual(
                            result["diagnostics"]["word_length_pattern"],
                            {"3": 2, "4": 1, "5": 0},
                        )
                    else:
                        self.assertEqual(result["diagnostics"]["resolution"], 4)
                        self.assertEqual(
                            result["tables"]["defining_relation"][0]["expression"],
                            "I = A*B*C*D",
                        )
                if analysis_type == "doe.central_composite":
                    result = response.json()["result"]
                    self.assertEqual(result["diagnostics"]["total_run_count"], 13)
                    self.assertTrue(result["diagnostics"]["rotatable"])
                if analysis_type == "doe.central_composite_analysis":
                    result = response.json()["result"]
                    self.assertEqual(result["diagnostics"]["coefficient_count"], 6)
                    self.assertEqual(result["diagnostics"]["response_name"], "Yield")
                if analysis_type == "doe.central_composite_surface":
                    result = response.json()["result"]
                    self.assertEqual(
                        result["diagnostics"]["stationary_classification"], "maximum"
                    )
                    self.assertEqual(result["diagnostics"]["surface_grid_point_count"], 121)
                if analysis_type == "doe.fractional_factorial_2level_analysis":
                    result = response.json()["result"]
                    self.assertEqual(result["diagnostics"]["response_name"], "Yield")
                    self.assertEqual(
                        len(result["tables"]["coefficients"]),
                        5 if payload["run_id"] == "doe-fractional-auto-analysis" else 4,
                    )
                if analysis_type == "doe.full_factorial_2level_desirability":
                    solution = response.json()["result"]["tables"]["solution"][0]
                    self.assertEqual(solution["actual"], {"A": 0.6, "B": 0.0})
                    self.assertAlmostEqual(solution["composite_desirability"], 0.6**0.5)

    def test_analysis_run_listing_is_bounded_and_cursor_paged(self) -> None:
        for run_id in ("run-001", "run-002", "run-003"):
            self.client.post(
                "/v1/analysis-runs/imr",
                json={"run_id": run_id, "values": [1, 2, 3]},
            )

        first = self.client.get("/v1/analysis-runs", params={"limit": 2}).json()
        second = self.client.get(
            "/v1/analysis-runs", params={"limit": 2, "after": first["next_after"]}
        ).json()

        self.assertEqual([item["run_id"] for item in first["items"]], ["run-001", "run-002"])
        self.assertEqual(first["next_after"], "run-002")
        self.assertEqual([item["run_id"] for item in second["items"]], ["run-003"])
        self.assertIsNone(second["next_after"])

    def test_dmaic_project_charter_is_versioned_and_retrievable(self) -> None:
        created = self.client.post(
            "/v1/dmaic-projects",
            json={
                "project_id": "DMAIC-001",
                "title": "Connector yield",
                "owner_ref": "quality.engineer",
                "department": "Quality",
            },
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["project"]["revision"], 1)

        charter_request = {
            "expected_storage_version": 1,
            "business_case": "Reduce scrap cost",
            "problem_statement": "Connector insertion failures exceed target.",
            "scope_in": ["Assembly"],
            "scope_out": ["Supplier process"],
            "success_metrics": ["First pass yield"],
            "team_refs": ["quality.engineer"],
            "budget": "5000000 KRW",
            "milestones": ["Measure by 2026-11-01"],
            "risk_refs": ["RISK-001"],
            "assumptions_constraints": ["Line availability"],
            "actor": "quality.engineer",
            "occurred_at": "2026-10-30T09:00:00+09:00",
        }
        revised = self.client.post("/v1/dmaic-projects/DMAIC-001/charters", json=charter_request)
        self.assertEqual(revised.status_code, 201)
        self.assertEqual(revised.json()["storage_version"], 2)
        charter_ref = revised.json()["project"]["charter"]
        self.assertEqual(charter_ref["revision"], 1)
        self.assertNotIn("business_case", revised.json()["project"])

        charter = self.client.get(
            f"/v1/dmaic-projects/DMAIC-001/charters/{charter_ref['document_id']}"
        )
        self.assertEqual(charter.status_code, 200)
        self.assertEqual(charter.json()["charter"]["business_case"], "Reduce scrap cost")

        conflict = self.client.post("/v1/dmaic-projects/DMAIC-001/charters", json=charter_request)
        self.assertEqual(conflict.status_code, 409)

    def test_dmaic_voice_of_customer_is_versioned_and_retrievable(self) -> None:
        created = self.client.post(
            "/v1/dmaic-projects",
            json={
                "project_id": "DMAIC-002",
                "title": "Connector yield",
                "owner_ref": "quality.engineer",
            },
        )
        self.assertEqual(created.status_code, 201)
        request = {
            "expected_storage_version": 1,
            "collection_plan": "Interview assembly operators weekly.",
            "data_points": ["VOC-001"],
            "requirements": ["Stable connector insertion"],
            "pain_points": ["Intermittent insertion failures"],
            "opportunities": ["Guide pin trial"],
            "actions": ["Validate guide pin"],
            "recommendations": ["Run pilot"],
            "next_steps": ["Review pilot evidence"],
            "actor": "quality.engineer",
            "occurred_at": "2026-10-30T09:00:00+09:00",
        }
        revised = self.client.post(
            "/v1/dmaic-projects/DMAIC-002/voice-of-customer-studies", json=request
        )
        self.assertEqual(revised.status_code, 201)
        self.assertEqual(revised.json()["storage_version"], 2)
        reference = revised.json()["project"]["voice_of_customer"]
        self.assertEqual(reference["revision"], 1)
        self.assertNotIn("collection_plan", revised.json()["project"])

        study = self.client.get(
            "/v1/dmaic-projects/DMAIC-002/voice-of-customer-studies/"
            f"{reference['document_id']}"
        )
        self.assertEqual(study.status_code, 200)
        self.assertEqual(study.json()["study"]["requirements"], ["Stable connector insertion"])

        conflict = self.client.post(
            "/v1/dmaic-projects/DMAIC-002/voice-of-customer-studies", json=request
        )
        self.assertEqual(conflict.status_code, 409)

    def test_dmaic_sipoc_is_versioned_and_retrievable(self) -> None:
        created = self.client.post(
            "/v1/dmaic-projects",
            json={
                "project_id": "DMAIC-003",
                "title": "Connector yield",
                "owner_ref": "quality.engineer",
            },
        )
        self.assertEqual(created.status_code, 201)
        request = {
            "expected_storage_version": 1,
            "process_start_boundary": "Receive connector",
            "process_end_boundary": "Pack assembly",
            "suppliers": ["Connector supplier"],
            "inputs": ["Connector"],
            "process_steps": ["Inspect", "Insert", "Test"],
            "outputs": ["Verified assembly"],
            "customers": ["Final assembly"],
            "actor": "quality.engineer",
            "occurred_at": "2026-10-30T09:00:00+09:00",
        }
        revised = self.client.post("/v1/dmaic-projects/DMAIC-003/sipoc-maps", json=request)
        self.assertEqual(revised.status_code, 201)
        self.assertEqual(revised.json()["storage_version"], 2)
        reference = revised.json()["project"]["sipoc"]
        self.assertEqual(reference["revision"], 1)
        self.assertNotIn("process_steps", revised.json()["project"])

        sipoc = self.client.get(
            f"/v1/dmaic-projects/DMAIC-003/sipoc-maps/{reference['document_id']}"
        )
        self.assertEqual(sipoc.status_code, 200)
        self.assertEqual(sipoc.json()["sipoc"]["process_steps"], ["Inspect", "Insert", "Test"])

        conflict = self.client.post("/v1/dmaic-projects/DMAIC-003/sipoc-maps", json=request)
        self.assertEqual(conflict.status_code, 409)

    def test_dmaic_measurement_plan_links_a_persisted_analysis_run(self) -> None:
        created = self.client.post(
            "/v1/dmaic-projects",
            json={
                "project_id": "DMAIC-004",
                "title": "Connector yield",
                "owner_ref": "quality.engineer",
            },
        )
        self.assertEqual(created.status_code, 201)
        run = self.client.post(
            "/v1/analysis-runs/imr",
            json={"run_id": "spc-imr-004", "values": [10.0, 10.1, 9.9, 10.0]},
        )
        self.assertEqual(run.status_code, 201)
        request = {
            "expected_storage_version": 1,
            "primary_metric": "First pass yield",
            "baseline_value": 0.93,
            "target_value": 0.97,
            "data_source": "Final inspection station",
            "collection_method": "Automated measurement",
            "collection_frequency": "Per shift",
            "sampling_method": "Random",
            "sample_size": 50,
            "measurement_instrument": "Vision inspection system",
            "calibration_required": True,
            "msa_required": True,
            "analysis_run_ids": ["spc-imr-004"],
            "actor": "quality.engineer",
            "occurred_at": "2026-10-30T09:00:00+09:00",
        }
        revised = self.client.post(
            "/v1/dmaic-projects/DMAIC-004/measurement-plans", json=request
        )
        self.assertEqual(revised.status_code, 201)
        self.assertEqual(revised.json()["storage_version"], 2)
        reference = revised.json()["project"]["measurement_plan"]
        self.assertEqual(reference["revision"], 1)
        self.assertNotIn("primary_metric", revised.json()["project"])

        plan = self.client.get(
            "/v1/dmaic-projects/DMAIC-004/measurement-plans/"
            f"{reference['document_id']}"
        )
        self.assertEqual(plan.status_code, 200)
        self.assertEqual(plan.json()["measurement_plan"]["sample_size"], 50)
        evidence = plan.json()["measurement_plan"]["analysis_evidence"]
        self.assertEqual(evidence[0]["run_id"], "spc-imr-004")
        self.assertEqual(evidence[0]["analysis_type"], "spc.imr")
        self.assertEqual(plan.json()["measurement_plan"]["source_documents"], [])

    def test_dmaic_stakeholder_assessment_is_versioned_and_retrievable(self) -> None:
        created = self.client.post(
            "/v1/dmaic-projects",
            json={
                "project_id": "DMAIC-005",
                "title": "Connector yield",
                "owner_ref": "quality.engineer",
            },
        )
        self.assertEqual(created.status_code, 201)
        request = {
            "expected_storage_version": 1,
            "stakeholders": [{
                "stakeholder_id": "line-owner", "name": "Line owner",
                "role": "Approve changes", "department": "Production",
                "influence": 5, "interest": 4, "attitude": "supportive",
                "communication": "high", "concerns": ["Downtime"],
                "expectations": ["Stable yield"],
            }],
            "actor": "quality.engineer",
            "occurred_at": "2026-11-03T09:00:00+09:00",
        }
        revised = self.client.post(
            "/v1/dmaic-projects/DMAIC-005/stakeholder-assessments", json=request
        )
        self.assertEqual(revised.status_code, 201)
        self.assertEqual(revised.json()["storage_version"], 2)
        reference = revised.json()["project"]["stakeholder_assessment"]
        self.assertEqual(reference["revision"], 1)
        self.assertNotIn("stakeholders", revised.json()["project"])

        assessment = self.client.get(
            "/v1/dmaic-projects/DMAIC-005/stakeholder-assessments/"
            f"{reference['document_id']}"
        )
        self.assertEqual(assessment.status_code, 200)
        self.assertEqual(assessment.json()["assessment"]["stakeholders"][0]["influence"], 5)

        conflict = self.client.post(
            "/v1/dmaic-projects/DMAIC-005/stakeholder-assessments", json=request
        )
        self.assertEqual(conflict.status_code, 409)

    def test_dmaic_problem_definition_is_versioned_and_retrievable(self) -> None:
        created = self.client.post(
            "/v1/dmaic-projects",
            json={
                "project_id": "DMAIC-006",
                "title": "Connector yield",
                "owner_ref": "quality.engineer",
            },
        )
        self.assertEqual(created.status_code, 201)
        request = {
            "expected_storage_version": 1,
            "problem_statement": "Connector insertion defects exceed the target.",
            "impact": "Rework delays shipment and increases inspection cost.",
            "current_state": "First-pass yield is 93%.",
            "target_state": "First-pass yield is at least 98%.",
            "timeframe": "Improve before the next customer audit.",
            "location_scope": "Line 2 connector insertion station.",
            "severity": "high",
            "urgency": "medium",
            "objectives": ["Reduce connector insertion defects."],
            "actor": "quality.engineer",
            "occurred_at": "2026-11-03T09:00:00+09:00",
        }
        revised = self.client.post(
            "/v1/dmaic-projects/DMAIC-006/problem-definitions", json=request
        )
        self.assertEqual(revised.status_code, 201)
        self.assertEqual(revised.json()["storage_version"], 2)
        reference = revised.json()["project"]["problem_definition"]
        self.assertEqual(reference["revision"], 1)
        self.assertNotIn("problem_statement", revised.json()["project"])

        definition = self.client.get(
            "/v1/dmaic-projects/DMAIC-006/problem-definitions/"
            f"{reference['document_id']}"
        )
        self.assertEqual(definition.status_code, 200)
        self.assertEqual(definition.json()["problem_definition"]["severity"], "high")

        conflict = self.client.post(
            "/v1/dmaic-projects/DMAIC-006/problem-definitions", json=request
        )
        self.assertEqual(conflict.status_code, 409)

    def test_fmea_study_is_created_revised_listed_and_submitted(self) -> None:
        created = self.client.post(
            "/v1/fmea-studies",
            json={
                "study_id": "PFMEA-001",
                "name": "Connector Assembly",
                "study_type": "process",
                "standard_version": "customer-standard-2026",
                "actor": "quality.engineer",
                "occurred_at": "2026-10-20T10:00:00+09:00",
            },
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["study"]["revision"], 1)
        self.assertEqual(
            [step["step_id"] for step in created.json()["study"]["seven_step_progress"]],
            [
                "planning_and_preparation",
                "structure_analysis",
                "function_analysis",
                "failure_analysis",
                "risk_analysis",
                "optimization",
                "results_documentation",
            ],
        )

        failure = {
            "expected_storage_version": 1,
            "item_id": "FA-001",
            "structure_element": "Connector",
            "function": "Maintain contact",
            "requirement": "Resistance within specification",
            "failure_mode": "Incomplete insertion",
            "effect": "Open circuit",
            "cause": "Fixture drift",
            "prevention_control": "Setup checklist",
            "detection_control": "Continuity test",
            "ratings": {"severity": 8, "occurrence": 4, "detection": 5},
            "actor": "quality.engineer",
            "occurred_at": "2026-10-20T10:10:00+09:00",
        }
        revised = self.client.post(
            "/v1/fmea-studies/PFMEA-001/failure-analyses", json=failure
        )
        self.assertEqual(revised.status_code, 200)
        self.assertEqual(revised.json()["storage_version"], 2)
        self.assertEqual(revised.json()["study"]["items"][0]["current_ratings"]["rpn"], 160)
        self.assertEqual(revised.json()["study"]["items"][0]["action_priority_reason"], "policy_not_supplied")
        self.assertEqual(
            revised.json()["study"]["seven_step_progress"][4]["status"], "complete"
        )

        conflict = self.client.post(
            "/v1/fmea-studies/PFMEA-001/failure-analyses",
            json={**failure, "item_id": "FA-002"},
        )
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(conflict.json()["error"]["code"], "storage_conflict")

        listed = self.client.get("/v1/fmea-studies").json()
        self.assertEqual([item["study_id"] for item in listed["items"]], ["PFMEA-001"])

        submitted = self.client.post(
            "/v1/fmea-studies/PFMEA-001/submit-review",
            json={
                "expected_storage_version": 2,
                "actor": "quality.reviewer",
                "occurred_at": "2026-10-20T11:00:00+09:00",
            },
        )
        self.assertEqual(submitted.status_code, 200)
        self.assertEqual(submitted.json()["study"]["status"], "in_review")
        self.assertEqual(submitted.json()["study"]["revision"], 3)
        self.assertEqual(
            submitted.json()["study"]["seven_step_progress"][6]["status"], "in_progress"
        )

    def test_external_action_priority_policy_is_imported_attached_and_reused(self) -> None:
        imported = self.client.post(
            "/v1/fmea-action-priority-policies",
            json={
                "policy_id": "customer-ap-matrix",
                "standard_version": "customer-standard-2026",
                "entries": [
                    {"severity": 8, "occurrence": 4, "detection": 5, "priority": "H"},
                    {"severity": 8, "occurrence": 2, "detection": 2, "priority": "M"},
                ],
            },
        )
        self.assertEqual(imported.status_code, 201)
        policy_key = imported.json()["policy_key"]
        self.assertTrue(policy_key.startswith("ap-"))

        created = self.client.post(
            "/v1/fmea-studies",
            json={
                "study_id": "PFMEA-POLICY",
                "name": "Policy Lifecycle",
                "study_type": "process",
                "standard_version": "customer-standard-2026",
                "actor": "quality.engineer",
                "occurred_at": "2026-10-20T10:00:00+09:00",
            },
        )
        attached = self.client.post(
            "/v1/fmea-studies/PFMEA-POLICY/action-priority-policy",
            json={
                "expected_storage_version": created.json()["storage_version"],
                "policy_key": policy_key,
                "actor": "quality.admin",
                "occurred_at": "2026-10-20T10:05:00+09:00",
            },
        )
        self.assertEqual(attached.status_code, 200)
        self.assertEqual(
            attached.json()["study"]["action_priority_policy_key"], policy_key
        )
        self.assertEqual(
            attached.json()["study"]["audit_events"][-1]["event_type"],
            "action_priority_policy_attached",
        )

        failure = self.client.post(
            "/v1/fmea-studies/PFMEA-POLICY/failure-analyses",
            json={
                "expected_storage_version": attached.json()["storage_version"],
                "item_id": "FA-001",
                "structure_element": "Connector",
                "function": "Maintain contact",
                "requirement": "Resistance within specification",
                "failure_mode": "Incomplete insertion",
                "effect": "Open circuit",
                "cause": "Fixture drift",
                "prevention_control": "Setup checklist",
                "detection_control": "Continuity test",
                "ratings": {"severity": 8, "occurrence": 4, "detection": 5},
                "actor": "quality.engineer",
                "occurred_at": "2026-10-20T10:10:00+09:00",
            },
        )
        self.assertEqual(failure.status_code, 200)
        self.assertEqual(failure.json()["study"]["items"][0]["action_priority"], "H")
        self.assertIsNone(
            failure.json()["study"]["items"][0]["action_priority_reason"]
        )
        listed = self.client.get("/v1/fmea-action-priority-policies").json()
        self.assertEqual([item["policy_key"] for item in listed["items"]], [policy_key])

    def test_pfmea_process_flow_and_control_plan_are_traceable_by_id(self) -> None:
        created = self.client.post(
            "/v1/fmea-studies",
            json={
                "study_id": "PFMEA-TRACE",
                "name": "Connector Assembly",
                "study_type": "process",
                "standard_version": "customer-standard-2026",
                "actor": "quality.engineer",
                "occurred_at": "2026-10-20T10:00:00+09:00",
            },
        )
        step = self.client.post(
            "/v1/fmea-studies/PFMEA-TRACE/process-steps",
            json={
                "expected_storage_version": created.json()["storage_version"],
                "step_id": "STEP-010",
                "sequence": 10,
                "name": "Connector insertion",
                "operation": "Seat connector in fixture",
                "actor": "process.engineer",
                "occurred_at": "2026-10-20T10:05:00+09:00",
            },
        )
        self.assertEqual(step.status_code, 200)
        characteristic = self.client.post(
            "/v1/fmea-studies/PFMEA-TRACE/process-characteristics",
            json={
                "expected_storage_version": step.json()["storage_version"],
                "characteristic_id": "CHAR-001",
                "process_step_id": "STEP-010",
                "name": "Insertion depth",
                "characteristic_type": "product",
                "specification": "12.0 +/- 0.2 mm",
                "special_classification": "SC",
                "actor": "quality.engineer",
                "occurred_at": "2026-10-20T10:10:00+09:00",
            },
        )
        self.assertEqual(characteristic.status_code, 200)
        failure = self.client.post(
            "/v1/fmea-studies/PFMEA-TRACE/failure-analyses",
            json={
                "expected_storage_version": characteristic.json()["storage_version"],
                "item_id": "FA-001",
                "structure_element": "Connector",
                "function": "Maintain contact",
                "requirement": "Resistance within specification",
                "failure_mode": "Incomplete insertion",
                "effect": "Open circuit",
                "cause": "Fixture drift",
                "prevention_control": "Setup checklist",
                "detection_control": "Depth gauge",
                "ratings": {"severity": 8, "occurrence": 4, "detection": 5},
                "process_step_id": "STEP-010",
                "characteristic_ids": ["CHAR-001"],
                "actor": "quality.engineer",
                "occurred_at": "2026-10-20T10:15:00+09:00",
            },
        )
        self.assertEqual(failure.status_code, 200)
        control = self.client.post(
            "/v1/fmea-studies/PFMEA-TRACE/control-plan-items",
            json={
                "expected_storage_version": failure.json()["storage_version"],
                "control_id": "CP-001",
                "phase": "production",
                "characteristic_id": "CHAR-001",
                "failure_item_ids": ["FA-001"],
                "measurement_method": "Digital depth gauge",
                "sample_size": 5,
                "frequency": "Every lot",
                "control_method": "Xbar-R chart",
                "reaction_plan": "Stop line and segregate lot",
                "reaction_owner": "line.supervisor",
                "actor": "quality.engineer",
                "occurred_at": "2026-10-20T10:20:00+09:00",
            },
        )

        self.assertEqual(control.status_code, 200)
        study = control.json()["study"]
        self.assertEqual(study["process_steps"][0]["step_id"], "STEP-010")
        self.assertEqual(
            study["characteristics"][0]["process_step_id"], "STEP-010"
        )
        self.assertEqual(study["items"][0]["characteristic_ids"], ["CHAR-001"])
        self.assertEqual(
            study["control_plan_items"][0]["failure_item_ids"], ["FA-001"]
        )
        self.assertEqual(study["audit_events"][-1]["event_type"], "control_plan_item_added")

        report_response = self.client.get("/v1/fmea-studies/PFMEA-TRACE/report")
        self.assertEqual(report_response.status_code, 200)
        report = report_response.json()
        self.assertEqual(report["snapshot_digest"], study["digest"])
        self.assertEqual(report["rows"][0]["process_step"]["step_id"], "STEP-010")
        self.assertEqual(report["rows"][0]["characteristics"][0]["characteristic_id"], "CHAR-001")
        self.assertEqual(report["rows"][0]["control_plan_items"][0]["control_id"], "CP-001")
        self.assertIsNone(report["approval_record"])
        self.assertIn("statistical suitability", report["limitations"][0])
        html_report = self.client.get("/v1/fmea-studies/PFMEA-TRACE/report.html")
        xlsx_report = self.client.get("/v1/fmea-studies/PFMEA-TRACE/report.xlsx")
        self.assertEqual(html_report.status_code, 200)
        self.assertIn(b"FMEA", html_report.content)
        self.assertEqual(
            xlsx_report.headers["content-type"],
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        self.assertTrue(xlsx_report.content.startswith(b"PK"))

        spc_run = self.client.post(
            "/v1/analysis-runs/imr",
            json={"run_id": "spc-evidence", "values": [10, 11, 9]},
        )
        self.assertEqual(spc_run.status_code, 201)
        msa_run = self.client.post(
            "/v1/analysis-runs/gage-rr-crossed",
            json={
                "run_id": "msa-evidence",
                "records": [
                    {"part": part, "operator": operator, "measurement": value}
                    for part, operator, values in (
                        ("P1", "A", (10, 12)), ("P1", "B", (11, 13)),
                        ("P2", "A", (20, 22)), ("P2", "B", (19, 21)),
                    )
                    for value in values
                ],
            },
        )
        self.assertEqual(msa_run.status_code, 201)
        evidence_path = "/v1/fmea-studies/PFMEA-TRACE/control-plan-items/CP-001/analysis-evidence"
        first_link = self.client.post(evidence_path, json={
            "expected_storage_version": control.json()["storage_version"],
            "run_id": "spc-evidence", "actor": "quality.engineer",
            "occurred_at": "2026-10-20T10:22:00+09:00",
        })
        self.assertEqual(first_link.status_code, 200)
        evidence = first_link.json()["study"]["control_plan_items"][0]["analysis_evidence"][0]
        self.assertEqual(evidence["run_etag"], spc_run.json()["etag"])
        self.assertEqual(evidence["analysis_type"], "spc.imr")
        self.assertEqual(evidence["input_digest"], spc_run.json()["result"]["input_digest"])
        second_link = self.client.post(evidence_path, json={
            "expected_storage_version": first_link.json()["storage_version"],
            "run_id": "msa-evidence", "actor": "quality.engineer",
            "occurred_at": "2026-10-20T10:23:00+09:00",
        })
        self.assertEqual(second_link.status_code, 200)
        self.assertEqual(
            [item["analysis_type"] for item in second_link.json()["study"]["control_plan_items"][0]["analysis_evidence"]],
            ["spc.imr", "msa.gage_rr_crossed"],
        )
        linked_report = self.client.get("/v1/fmea-studies/PFMEA-TRACE/report").json()
        self.assertEqual(linked_report["rows"][0]["control_plan_items"][0]["analysis_evidence"][1]["run_etag"], msa_run.json()["etag"])
        self.assertEqual(
            [check["status"] for check in linked_report["analysis_evidence_checks"]],
            ["verified", "verified"],
        )
        initial_report_etag = self.client.get("/v1/fmea-studies/PFMEA-TRACE/report").headers["etag"]
        changed_run = self.repository.load("analysis-runs", "spc-evidence").document
        changed_run["result"]["warnings"].append("Externally changed Run")
        self.repository.save("analysis-runs", "spc-evidence", changed_run, expected_version=1)
        changed_report = self.client.get("/v1/fmea-studies/PFMEA-TRACE/report")
        self.assertEqual(changed_report.json()["analysis_evidence_checks"][0]["status"], "mismatch")
        self.assertNotEqual(changed_report.headers["etag"], initial_report_etag)
        broken_run = self.repository.load("analysis-runs", "msa-evidence").document
        broken_run["result"]["input_digest"] = "invalid"
        self.repository.save("analysis-runs", "msa-evidence", broken_run, expected_version=1)
        unavailable_report = self.client.get("/v1/fmea-studies/PFMEA-TRACE/report")
        self.assertEqual(unavailable_report.json()["analysis_evidence_checks"][1]["status"], "unavailable")
        duplicate = self.client.post(evidence_path, json={
            "expected_storage_version": second_link.json()["storage_version"],
            "run_id": "spc-evidence", "actor": "quality.engineer",
            "occurred_at": "2026-10-20T10:24:00+09:00",
        })
        self.assertEqual(duplicate.status_code, 422)
        self.assertEqual(duplicate.json()["error"]["code"], "duplicate_analysis_evidence")
        missing_run = self.client.post(evidence_path, json={
            "expected_storage_version": second_link.json()["storage_version"],
            "run_id": "missing-run", "actor": "quality.engineer",
            "occurred_at": "2026-10-20T10:24:00+09:00",
        })
        self.assertEqual(missing_run.status_code, 404)
        doe_run = self.client.post("/v1/analysis-runs/doe-full-factorial", json={
            "run_id": "doe-evidence",
            "factors": [{"name": "A", "low": 0, "high": 1}, {"name": "B", "low": 0, "high": 1}],
            "randomize": False,
        })
        self.assertEqual(doe_run.status_code, 201)
        unsupported = self.client.post(evidence_path, json={
            "expected_storage_version": second_link.json()["storage_version"],
            "run_id": "doe-evidence", "actor": "quality.engineer",
            "occurred_at": "2026-10-20T10:24:00+09:00",
        })
        self.assertEqual(unsupported.status_code, 422)
        self.assertEqual(unsupported.json()["error"]["code"], "unsupported_analysis_evidence")

        stale = self.client.post(
            "/v1/fmea-studies/PFMEA-TRACE/control-plan-items",
            json={
                "expected_storage_version": failure.json()["storage_version"],
                "control_id": "CP-002",
                "phase": "production",
                "characteristic_id": "CHAR-001",
                "failure_item_ids": ["FA-001"],
                "measurement_method": "Depth gauge",
                "sample_size": 1,
                "frequency": "Every shift",
                "control_method": "Check sheet",
                "reaction_plan": "Stop line",
                "reaction_owner": "supervisor",
                "actor": "quality.engineer",
                "occurred_at": "2026-10-20T10:25:00+09:00",
            },
        )
        self.assertEqual(stale.status_code, 409)
        self.assertEqual(stale.json()["error"]["code"], "storage_conflict")
        self.repository._documents.pop(("analysis-runs", "spc-evidence"))
        missing_report = self.client.get("/v1/fmea-studies/PFMEA-TRACE/report")
        self.assertEqual(missing_report.json()["analysis_evidence_checks"][0]["status"], "missing")
        submitted = self.client.post("/v1/fmea-studies/PFMEA-TRACE/submit-review", json={
            "expected_storage_version": second_link.json()["storage_version"],
            "actor": "quality.reviewer", "occurred_at": "2026-10-20T10:30:00+09:00",
        })
        self.assertEqual(submitted.status_code, 200)
        blocked_approval = self.client.post("/v1/fmea-studies/PFMEA-TRACE/approve", json={
            "expected_storage_version": submitted.json()["storage_version"],
            "user_id": "quality.approver", "password": self.approval_password,
            "meaning": "approval",
        })
        self.assertEqual(blocked_approval.status_code, 422)
        self.assertEqual(
            blocked_approval.json()["error"]["code"],
            "unverified_analysis_evidence_blocks_approval",
        )

    def test_fmea_action_is_completed_reassessed_and_study_approved(self) -> None:
        created = self.client.post(
            "/v1/fmea-studies",
            json={
                "study_id": "PFMEA-ACTIONS",
                "name": "Action Lifecycle",
                "study_type": "process",
                "standard_version": "customer-standard-2026",
                "actor": "quality.engineer",
                "occurred_at": "2026-10-20T10:00:00+09:00",
            },
        )
        self.assertEqual(created.status_code, 201)
        failure = self.client.post(
            "/v1/fmea-studies/PFMEA-ACTIONS/failure-analyses",
            json={
                "expected_storage_version": 1,
                "item_id": "FA-001",
                "structure_element": "Connector",
                "function": "Maintain contact",
                "requirement": "Resistance within specification",
                "failure_mode": "Incomplete insertion",
                "effect": "Open circuit",
                "cause": "Fixture drift",
                "prevention_control": "Setup checklist",
                "detection_control": "Continuity test",
                "ratings": {"severity": 8, "occurrence": 4, "detection": 5},
                "actor": "quality.engineer",
                "occurred_at": "2026-10-20T10:10:00+09:00",
            },
        )
        self.assertEqual(failure.status_code, 200)

        action = self.client.post(
            "/v1/fmea-studies/PFMEA-ACTIONS/recommended-actions",
            json={
                "expected_storage_version": 2,
                "action_id": "ACT-001",
                "item_id": "FA-001",
                "description": "Add fixture verification sensor",
                "owner": "process.engineer",
                "due_date": "2026-11-30",
                "actor": "quality.engineer",
                "occurred_at": "2026-10-20T10:20:00+09:00",
            },
        )
        self.assertEqual(action.status_code, 200)
        self.assertEqual(action.json()["study"]["actions"][0]["status"], "open")

        completed = self.client.post(
            "/v1/fmea-studies/PFMEA-ACTIONS/recommended-actions/ACT-001/complete",
            json={
                "expected_storage_version": 3,
                "result": "Sensor interlock validated on line 2",
                "evidence_refs": ["VAL-2026-014"],
                "revised_ratings": {"severity": 8, "occurrence": 2, "detection": 2},
                "actor": "process.engineer",
                "occurred_at": "2026-10-21T09:00:00+09:00",
            },
        )
        self.assertEqual(completed.status_code, 200)
        completed_study = completed.json()["study"]
        self.assertEqual(completed_study["actions"][0]["status"], "complete")
        self.assertEqual(completed_study["actions"][0]["evidence_refs"], ["VAL-2026-014"])
        self.assertEqual(completed_study["items"][0]["initial_ratings"]["rpn"], 160)
        self.assertEqual(completed_study["items"][0]["current_ratings"]["rpn"], 32)

        submitted = self.client.post(
            "/v1/fmea-studies/PFMEA-ACTIONS/submit-review",
            json={
                "expected_storage_version": 4,
                "actor": "quality.reviewer",
                "occurred_at": "2026-10-21T10:00:00+09:00",
            },
        )
        self.assertEqual(submitted.status_code, 200)
        rejected = self.client.post(
            "/v1/fmea-studies/PFMEA-ACTIONS/approve",
            json={
                "expected_storage_version": 5,
                "user_id": "quality.approver",
                "password": "incorrect password",
                "meaning": "approval",
            },
        )
        self.assertEqual(rejected.status_code, 401)
        self.assertEqual(rejected.json()["error"]["code"], "approval_authentication_failed")
        unconfigured = TestClient(create_app(self.repository), base_url="http://127.0.0.1").post(
            "/v1/fmea-studies/PFMEA-ACTIONS/approve",
            json={
                "expected_storage_version": 5,
                "user_id": "quality.approver",
                "password": self.approval_password,
                "meaning": "approval",
            },
        )
        self.assertEqual(unconfigured.status_code, 503)
        self.assertEqual(
            unconfigured.json()["error"]["code"], "approval_authentication_unavailable"
        )
        approved = self.client.post(
            "/v1/fmea-studies/PFMEA-ACTIONS/approve",
            json={
                "expected_storage_version": 5,
                "user_id": "quality.approver",
                "password": self.approval_password,
                "meaning": "approval",
            },
        )
        self.assertEqual(approved.status_code, 200)
        self.assertEqual(approved.json()["storage_version"], 6)
        self.assertEqual(approved.json()["study"]["status"], "approved")
        signature = approved.json()["study"]["audit_events"][-1]["details"]["electronic_signature"]
        self.assertEqual(signature["signer_name"], "Quality Approver")
        self.assertEqual(signature["signed_digest"], submitted.json()["study"]["digest"])
        self.assertEqual(signature["meaning"], "approval")
        report = self.client.get("/v1/fmea-studies/PFMEA-ACTIONS/report").json()
        self.assertTrue(report["approval_record"]["authenticated"])
        self.assertEqual(
            report["approval_record"]["electronic_signature"]["signer_name"],
            "Quality Approver",
        )
        self.assertEqual(
            [event["event_type"] for event in approved.json()["study"]["audit_events"]],
            [
                "study_created",
                "failure_analysis_added",
                "recommended_action_added",
                "recommended_action_completed",
                "study_submitted",
                "study_approved",
            ],
        )

    def test_independent_approval_policy_blocks_a_prior_study_actor(self) -> None:
        created = self.client.post("/v1/fmea-studies", json={
            "study_id": "PFMEA-SOD", "name": "SoD boundary", "study_type": "process",
            "standard_version": "customer-standard-2026", "actor": "quality.approver",
            "occurred_at": "2026-10-29T09:00:00+09:00",
        })
        self.assertEqual(created.status_code, 201)
        failure = self.client.post("/v1/fmea-studies/PFMEA-SOD/failure-analyses", json={
            "expected_storage_version": 1, "item_id": "FA-001", "structure_element": "Assembly",
            "function": "Connect", "requirement": "Stable connection", "failure_mode": "Open",
            "effect": "No output", "cause": "Loose terminal", "prevention_control": "Torque",
            "detection_control": "Continuity", "ratings": {"severity": 8, "occurrence": 2, "detection": 3},
            "actor": "quality.engineer", "occurred_at": "2026-10-29T09:05:00+09:00",
        })
        self.assertEqual(failure.status_code, 200)
        submitted = self.client.post("/v1/fmea-studies/PFMEA-SOD/submit-review", json={
            "expected_storage_version": 2, "actor": "quality.reviewer", "occurred_at": "2026-10-29T09:10:00+09:00",
        })
        self.assertEqual(submitted.status_code, 200)
        independent = LocalApprovalAuthenticator((
            create_approval_identity(
                user_id="quality.approver", display_name="Quality Approver",
                password=self.approval_password,
            ),
        ), policy=ApprovalPolicy(require_independent_approver=True))
        denied = TestClient(create_app(self.repository, independent), base_url="http://127.0.0.1").post(
            "/v1/fmea-studies/PFMEA-SOD/approve",
            json={"expected_storage_version": 3, "user_id": "quality.approver", "password": self.approval_password, "meaning": "approval"},
        )
        self.assertEqual(denied.status_code, 403)
        self.assertEqual(denied.json()["error"]["code"], "approval_not_authorized")

    def test_csv_worksheet_is_imported_revised_and_cursor_listed(self) -> None:
        content = base64.b64encode(
            b"value,accepted,note\n10.5,true,ok\n,false,check\n"
        ).decode("ascii")
        created = self.client.post(
            "/v1/worksheets/import-csv",
            json={
                "file_name": "process.csv",
                "worksheet_name": "Process Measurements",
                "content_base64": content,
            },
        )

        self.assertEqual(created.status_code, 201)
        payload = created.json()
        worksheet_id = payload["worksheet_id"]
        self.assertEqual(payload["worksheet"]["revision"], 1)
        self.assertEqual(payload["worksheet"]["columns"][0]["values"], [10.5, None])
        self.assertEqual(payload["dataset"]["source"]["location"], "process.csv")

        listed = self.client.get("/v1/worksheets", params={"limit": 1}).json()
        retrieved = self.client.get(f"/v1/worksheets/{worksheet_id}")
        self.assertEqual([item["worksheet_id"] for item in listed["items"]], [worksheet_id])
        self.assertEqual(retrieved.status_code, 200)

        revised = self.client.patch(
            f"/v1/worksheets/{worksheet_id}/cells",
            json={
                "expected_storage_version": 1,
                "row_index": 0,
                "column_name": "value",
                "value": 11.25,
            },
        )
        self.assertEqual(revised.status_code, 200)
        self.assertEqual(revised.json()["storage_version"], 2)
        self.assertEqual(revised.json()["worksheet"]["revision"], 2)
        self.assertEqual(revised.json()["worksheet"]["columns"][0]["values"][0], 11.25)
        self.assertEqual(
            revised.json()["worksheet"]["parent_digest"], payload["worksheet"]["digest"]
        )

        stale = self.client.patch(
            f"/v1/worksheets/{worksheet_id}/cells",
            json={
                "expected_storage_version": 1,
                "row_index": 0,
                "column_name": "value",
                "value": 12,
            },
        )
        self.assertEqual(stale.status_code, 409)
        self.assertEqual(stale.json()["error"]["code"], "storage_conflict")

    def test_capability_run_can_use_a_numeric_worksheet_column_with_fixed_provenance(self) -> None:
        content = base64.b64encode(b"measurement,line\n99.8,L1\n100.4,L2\n99.5,L1\n").decode("ascii")
        created = self.client.post(
            "/v1/worksheets/import-csv",
            json={"file_name": "assembly.csv", "worksheet_name": "Assembly measurements", "content_base64": content},
        )
        self.assertEqual(created.status_code, 201)
        worksheet = created.json()["worksheet"]

        response = self.client.post(
            "/v1/analysis-runs/capability-normal",
            json={
                "run_id": "cap-from-worksheet",
                "lsl": 95,
                "usl": 105,
                "worksheet_source": {
                    "worksheet_id": worksheet["worksheet_id"],
                    "worksheet_revision": worksheet["revision"],
                    "worksheet_digest": worksheet["digest"],
                    "column_name": "measurement",
                },
            },
        )

        self.assertEqual(response.status_code, 201)
        source = response.json()["result"]["parameters"]["worksheet_source"]
        self.assertEqual(source["worksheet_id"], worksheet["worksheet_id"])
        self.assertEqual(source["worksheet_revision"], 1)
        self.assertEqual(source["column_name"], "measurement")
        self.assertNotEqual(response.json()["result"]["input_digest"], "")

        stale = self.client.post(
            "/v1/analysis-runs/capability-normal",
            json={
                "run_id": "cap-from-stale-worksheet",
                "lsl": 95,
                "worksheet_source": {
                    "worksheet_id": worksheet["worksheet_id"],
                    "worksheet_revision": 2,
                    "worksheet_digest": worksheet["digest"],
                    "column_name": "measurement",
                },
            },
        )
        self.assertEqual(stale.status_code, 422)
        self.assertEqual(stale.json()["error"]["code"], "stale_worksheet_source")

    def test_csv_worksheet_rejects_invalid_base64(self) -> None:
        response = self.client.post(
            "/v1/worksheets/import-csv",
            json={
                "file_name": "bad.csv",
                "worksheet_name": "Bad",
                "content_base64": "not base64!",
            },
        )
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["error"]["code"], "invalid_base64")

    def test_xlsx_worksheet_imports_first_sheet_values_only(self) -> None:
        stream = io.BytesIO()
        with zipfile.ZipFile(stream, "w", zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("xl/workbook.xml", (
                '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
                'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
                '<sheets><sheet name="Input" sheetId="1" r:id="rId1"/></sheets></workbook>'
            ))
            archive.writestr("xl/_rels/workbook.xml.rels", (
                '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                '<Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'
            ))
            archive.writestr("xl/worksheets/sheet1.xml", (
                '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
                '<row r="1"><c r="A1" t="inlineStr"><is><t>value</t></is></c></row>'
                '<row r="2"><c r="A2"><v>10.5</v></c></row>'
                '</sheetData></worksheet>'
            ))
        content = base64.b64encode(stream.getvalue()).decode("ascii")

        response = self.client.post("/v1/worksheets/import-xlsx", json={
            "file_name": "process.xlsx",
            "worksheet_name": "Incoming XLSX",
            "content_base64": content,
        })

        self.assertEqual(response.status_code, 201)
        payload = response.json()
        self.assertEqual(payload["dataset"]["source"]["kind"], "xlsx")
        self.assertEqual(payload["worksheet"]["columns"][0]["values"], [10.5])

    def test_sqlite_worksheet_imports_selected_table_read_only(self) -> None:
        connection = sqlite3.connect(":memory:")
        try:
            connection.execute("CREATE TABLE measurements(value REAL, part TEXT)")
            connection.executemany(
                "INSERT INTO measurements VALUES (?, ?)", ((10.5, "A"), (None, "B"))
            )
            content = base64.b64encode(connection.serialize()).decode("ascii")
        finally:
            connection.close()

        response = self.client.post("/v1/worksheets/import-sqlite", json={
            "file_name": "process.sqlite",
            "worksheet_name": "SQLite Measurements",
            "content_base64": content,
            "table_name": "measurements",
        })

        self.assertEqual(response.status_code, 201)
        payload = response.json()
        self.assertEqual(payload["dataset"]["source"]["kind"], "sqlite")
        self.assertEqual(payload["dataset"]["source"]["location"], "process.sqlite#table=measurements")
        self.assertEqual(payload["worksheet"]["columns"][0]["values"], [10.5, None])

    def test_parquet_worksheet_imports_flat_scalar_columns(self) -> None:
        stream = pa.BufferOutputStream()
        pq.write_table(pa.table({"value": [10.5, None], "part": ["A", "B"]}), stream)
        content = base64.b64encode(stream.getvalue().to_pybytes()).decode("ascii")

        response = self.client.post("/v1/worksheets/import-parquet", json={
            "file_name": "process.parquet",
            "worksheet_name": "Parquet Measurements",
            "content_base64": content,
        })

        self.assertEqual(response.status_code, 201)
        payload = response.json()
        self.assertEqual(payload["dataset"]["source"]["kind"], "parquet")
        self.assertEqual(payload["worksheet"]["columns"][0]["values"], [10.5, None])

    def test_worksheet_inner_join_creates_a_traced_left_revision(self) -> None:
        left = self.client.post("/v1/worksheets/import-csv", json={
            "file_name": "left.csv",
            "worksheet_name": "Measurements",
            "content_base64": base64.b64encode(b"part,value\nA,10\nB,20\n").decode("ascii"),
        }).json()
        right = self.client.post("/v1/worksheets/import-csv", json={
            "file_name": "right.csv",
            "worksheet_name": "Operators",
            "content_base64": base64.b64encode(b"part,operator\nA,Kim\n").decode("ascii"),
        }).json()

        response = self.client.post(
            f"/v1/worksheets/{left['worksheet_id']}/inner-join",
            json={
                "expected_storage_version": 1,
                "right_worksheet_id": right["worksheet_id"],
                "left_column": "part",
                "right_column": "part",
            },
        )

        self.assertEqual(response.status_code, 200)
        worksheet = response.json()["worksheet"]
        self.assertEqual(worksheet["revision"], 2)
        self.assertEqual(worksheet["columns"][-1]["name"], "operator")
        self.assertEqual(worksheet["columns"][1]["values"], [10.0])
        self.assertEqual(worksheet["transformations"][-1]["right_worksheet_digest"], right["worksheet"]["digest"])

    def test_worksheet_column_selection_creates_a_source_ordered_revision(self) -> None:
        created = self.client.post("/v1/worksheets/import-csv", json={
            "file_name": "process.csv",
            "worksheet_name": "Measurements",
            "content_base64": base64.b64encode(b"value,part,accepted\n10,A,true\n").decode("ascii"),
        }).json()

        response = self.client.post(
            f"/v1/worksheets/{created['worksheet_id']}/select-columns",
            json={"expected_storage_version": 1, "column_names": ["accepted", "value"]},
        )

        self.assertEqual(response.status_code, 200)
        worksheet = response.json()["worksheet"]
        self.assertEqual(worksheet["revision"], 2)
        self.assertEqual([column["name"] for column in worksheet["columns"]], ["value", "accepted"])
        self.assertEqual(worksheet["transformations"][-1]["operation"], "select_columns")

    def test_worksheet_column_rename_creates_a_revision(self) -> None:
        created = self.client.post("/v1/worksheets/import-csv", json={
            "file_name": "process.csv",
            "worksheet_name": "Measurements",
            "content_base64": base64.b64encode(b"value,part\n10,A\n").decode("ascii"),
        }).json()
        response = self.client.post(
            f"/v1/worksheets/{created['worksheet_id']}/rename-column",
            json={"expected_storage_version": 1, "column_name": "part", "new_column_name": "component"},
        )

        self.assertEqual(response.status_code, 200)
        worksheet = response.json()["worksheet"]
        self.assertEqual(worksheet["revision"], 2)
        self.assertEqual([column["name"] for column in worksheet["columns"]], ["value", "component"])

    def test_worksheet_filter_sort_and_derived_column_create_revisions(self) -> None:
        content = base64.b64encode(
            b"value,divisor,part\n2,2,A\n1,1,B\n,4,A\n"
        ).decode("ascii")
        created = self.client.post(
            "/v1/worksheets/import-csv",
            json={
                "file_name": "process.csv",
                "worksheet_name": "Process Measurements",
                "content_base64": content,
            },
        ).json()
        worksheet_id = created["worksheet_id"]

        filtered = self.client.post(
            f"/v1/worksheets/{worksheet_id}/filter-rows",
            json={
                "expected_storage_version": 1,
                "column_name": "part",
                "operator": "equals",
                "value": "A",
            },
        )
        self.assertEqual(filtered.status_code, 200)
        self.assertEqual(filtered.json()["worksheet"]["revision"], 2)
        self.assertEqual(filtered.json()["worksheet"]["row_count"], 2)
        self.assertEqual(filtered.json()["worksheet"]["columns"][0]["values"], [2.0, None])
        self.assertEqual(filtered.json()["worksheet"]["parent_digest"], created["worksheet"]["digest"])

        sorted_response = self.client.post(
            f"/v1/worksheets/{worksheet_id}/sort-rows",
            json={
                "expected_storage_version": 2,
                "column_name": "value",
                "descending": False,
            },
        )
        self.assertEqual(sorted_response.status_code, 200)
        self.assertEqual(sorted_response.json()["worksheet"]["revision"], 3)
        self.assertEqual(sorted_response.json()["worksheet"]["columns"][0]["values"], [2.0, None])

        derived = self.client.post(
            f"/v1/worksheets/{worksheet_id}/derived-columns",
            json={
                "expected_storage_version": 3,
                "column_name": "ratio",
                "source_column": "value",
                "operation": "divide",
                "operand_constant": 2,
            },
        )
        self.assertEqual(derived.status_code, 200)
        self.assertEqual(derived.json()["worksheet"]["revision"], 4)
        self.assertEqual(derived.json()["worksheet"]["columns"][-1]["name"], "ratio")
        self.assertEqual(derived.json()["worksheet"]["columns"][-1]["values"], [1.0, None])

    def test_dmaic_solution_selection_is_versioned_and_retrievable(self) -> None:
        created = self.client.post(
            "/v1/dmaic-projects",
            json={
                "project_id": "DMAIC-IMPROVE-API",
                "title": "Connector yield",
                "owner_ref": "quality.engineer",
            },
        )
        self.assertEqual(created.status_code, 201)
        run = self.client.post(
            "/v1/analysis-runs/imr",
            json={"run_id": "spc-imr-improve", "values": [10.0, 10.1, 9.9, 10.0]},
        )
        self.assertEqual(run.status_code, 201)
        revised = self.client.post(
            "/v1/dmaic-projects/DMAIC-IMPROVE-API/solution-selections",
            json={
                "expected_storage_version": 1,
                "problem_statement": "Connector defect rate increased",
                "candidate_solutions": ["Set torque window", "Add fixture guide"],
                "selected_solution": "Set torque window",
                "decision_rationale": "Lowest setup risk.",
                "validation_plan": "Validate the change with a blocked DOE.",
                "analysis_run_ids": ["spc-imr-improve"],
                "actor": "quality.engineer",
                "occurred_at": "2026-11-04T10:10:00+09:00",
            },
        )
        self.assertEqual(revised.status_code, 201)
        self.assertEqual(revised.json()["storage_version"], 2)
        reference = revised.json()["project"]["solution_selection"]
        self.assertEqual(reference["revision"], 1)
        self.assertNotIn("candidate_solutions", revised.json()["project"])

        selection = self.client.get(
            "/v1/dmaic-projects/DMAIC-IMPROVE-API/solution-selections/"
            f"{reference['document_id']}"
        )
        self.assertEqual(selection.status_code, 200)
        document = selection.json()["solution_selection"]
        self.assertEqual(document["selected_solution"], "Set torque window")
        self.assertEqual(document["analysis_evidence"][0]["run_id"], "spc-imr-improve")

    def test_dmaic_pilot_plan_is_versioned_and_retrievable(self) -> None:
        created = self.client.post(
            "/v1/dmaic-projects",
            json={
                "project_id": "DMAIC-PILOT-API",
                "title": "Connector yield",
                "owner_ref": "quality.engineer",
            },
        )
        self.assertEqual(created.status_code, 201)
        run = self.client.post(
            "/v1/analysis-runs/imr",
            json={"run_id": "spc-imr-pilot", "values": [10.0, 10.1, 9.9, 10.0]},
        )
        self.assertEqual(run.status_code, 201)
        revised = self.client.post(
            "/v1/dmaic-projects/DMAIC-PILOT-API/pilot-plans",
            json={
                "expected_storage_version": 1,
                "pilot_type": "before_after",
                "scope": "Line 2 assembly",
                "study_design": "Before and after comparison",
                "sample_plan": "30 units per shift",
                "duration": "Two shifts",
                "success_metrics": ["Defect rate below 1%"],
                "stop_criteria": ["Safety incident"],
                "risk_responses": ["Stop and restore the prior setting"],
                "analysis_run_ids": ["spc-imr-pilot"],
                "actor": "quality.engineer",
                "occurred_at": "2026-11-05T10:10:00+09:00",
            },
        )
        self.assertEqual(revised.status_code, 201)
        self.assertEqual(revised.json()["storage_version"], 2)
        reference = revised.json()["project"]["pilot_plan"]
        self.assertEqual(reference["revision"], 1)

        plan = self.client.get(
            "/v1/dmaic-projects/DMAIC-PILOT-API/pilot-plans/"
            f"{reference['document_id']}"
        )
        self.assertEqual(plan.status_code, 200)
        document = plan.json()["pilot_plan"]
        self.assertEqual(document["pilot_type"], "before_after")
        self.assertEqual(document["analysis_evidence"][0]["run_id"], "spc-imr-pilot")

    def test_dmaic_cost_benefit_analysis_is_versioned_and_retrievable(self) -> None:
        created = self.client.post(
            "/v1/dmaic-projects",
            json={
                "project_id": "DMAIC-COST-API",
                "title": "Connector yield",
                "owner_ref": "quality.engineer",
            },
        )
        self.assertEqual(created.status_code, 201)
        revised = self.client.post(
            "/v1/dmaic-projects/DMAIC-COST-API/cost-benefit-analyses",
            json={
                "expected_storage_version": 1,
                "currency": "KRW",
                "analysis_months": 12,
                "costs": [{"name": "Torque fixture", "amount": 1200000, "recurrence": "one_time"}],
                "benefits": [{"name": "Reduced scrap", "amount": 250000, "recurrence": "monthly"}],
                "assumptions": ["Monthly scrap reduction remains constant."],
                "actor": "quality.engineer",
                "occurred_at": "2026-11-08T10:10:00+09:00",
            },
        )
        self.assertEqual(revised.status_code, 201)
        reference = revised.json()["project"]["cost_benefit_analysis"]
        self.assertEqual(reference["revision"], 1)
        stored = self.client.get(
            "/v1/dmaic-projects/DMAIC-COST-API/cost-benefit-analyses/"
            f"{reference['document_id']}"
        )
        self.assertEqual(stored.status_code, 200)
        document = stored.json()["cost_benefit_analysis"]
        self.assertEqual(document["summary"]["net_benefit"], 1800000)
        self.assertIn("할인율", document["summary"]["limitations"][1])

    def test_dmaic_cost_benefit_analysis_rejects_non_iso_currency_at_boundary(self) -> None:
        created = self.client.post(
            "/v1/dmaic-projects",
            json={"project_id": "DMAIC-COST-CURRENCY", "title": "Currency", "owner_ref": "quality.engineer"},
        )
        response = self.client.post(
            "/v1/dmaic-projects/DMAIC-COST-CURRENCY/cost-benefit-analyses",
            json={
                "expected_storage_version": created.json()["storage_version"],
                "currency": "KR-W",
                "analysis_months": 12,
                "costs": [{"name": "Fixture", "amount": 1, "recurrence": "one_time"}],
                "benefits": [{"name": "Savings", "amount": 2, "recurrence": "monthly"}],
                "assumptions": ["Scenario only"],
                "actor": "quality.engineer",
                "occurred_at": "2026-11-08T10:00:00+09:00",
            },
        )
        self.assertEqual(response.status_code, 422)

    def test_dmaic_implementation_plan_is_versioned_and_retrievable(self) -> None:
        created = self.client.post(
            "/v1/dmaic-projects",
            json={
                "project_id": "DMAIC-IMPLEMENT-API",
                "title": "Connector yield",
                "owner_ref": "quality.engineer",
            },
        )
        self.assertEqual(created.status_code, 201)
        revised = self.client.post(
            "/v1/dmaic-projects/DMAIC-IMPLEMENT-API/implementation-plans",
            json={
                "expected_storage_version": 1,
                "strategy": "Pilot the torque window before controlled rollout.",
                "phases": [{
                    "phase_id": "pilot",
                    "name": "Pilot",
                    "owner_ref": "line.supervisor",
                    "target_date": "2026-12-01",
                    "completion_criteria": ["Pilot acceptance reviewed"],
                }],
                "communication_plan": "Review progress at the daily production meeting.",
                "quality_plan": "Use the approved control plan and reaction plan.",
                "training_plan": "Train each shift lead before release.",
                "completion_criteria": ["Pilot acceptance evidence recorded"],
                "actor": "quality.engineer",
                "occurred_at": "2026-11-08T10:10:00+09:00",
            },
        )
        self.assertEqual(revised.status_code, 201)
        reference = revised.json()["project"]["implementation_plan"]
        self.assertEqual(reference["revision"], 1)
        stored = self.client.get(
            "/v1/dmaic-projects/DMAIC-IMPLEMENT-API/implementation-plans/"
            f"{reference['document_id']}"
        )
        self.assertEqual(stored.status_code, 200)
        document = stored.json()["implementation_plan"]
        self.assertEqual(document["phases"][0]["owner_ref"], "line.supervisor")
        self.assertEqual(document["source_documents"], [])

    def test_dmaic_control_handoff_links_fmea_controls_and_spc_evidence(self) -> None:
        project = self.client.post(
            "/v1/dmaic-projects",
            json={
                "project_id": "DMAIC-CONTROL-API",
                "title": "Connector yield",
                "owner_ref": "quality.engineer",
            },
        )
        run = self.client.post(
            "/v1/analysis-runs/imr",
            json={"run_id": "spc-imr-control", "values": [10.0, 10.1, 9.9, 10.0]},
        )
        study = self.client.post(
            "/v1/fmea-studies",
            json={
                "study_id": "PFMEA-CONTROL-API",
                "name": "Connector Assembly",
                "study_type": "process",
                "standard_version": "customer-standard-2026",
                "actor": "quality.engineer",
                "occurred_at": "2026-11-05T10:00:00+09:00",
            },
        )
        step = self.client.post(
            "/v1/fmea-studies/PFMEA-CONTROL-API/process-steps",
            json={
                "expected_storage_version": study.json()["storage_version"],
                "step_id": "STEP-010",
                "sequence": 10,
                "name": "Connector insertion",
                "operation": "Seat connector in fixture",
                "actor": "process.engineer",
                "occurred_at": "2026-11-05T10:02:00+09:00",
            },
        )
        characteristic = self.client.post(
            "/v1/fmea-studies/PFMEA-CONTROL-API/process-characteristics",
            json={
                "expected_storage_version": step.json()["storage_version"],
                "characteristic_id": "CHAR-001",
                "process_step_id": "STEP-010",
                "name": "Insertion depth",
                "characteristic_type": "product",
                "specification": "12.0 +/- 0.2 mm",
                "actor": "quality.engineer",
                "occurred_at": "2026-11-05T10:04:00+09:00",
            },
        )
        failure = self.client.post(
            "/v1/fmea-studies/PFMEA-CONTROL-API/failure-analyses",
            json={
                "expected_storage_version": characteristic.json()["storage_version"],
                "item_id": "FA-001",
                "structure_element": "Connector",
                "function": "Maintain contact",
                "requirement": "Resistance within specification",
                "failure_mode": "Incomplete insertion",
                "effect": "Open circuit",
                "cause": "Fixture drift",
                "prevention_control": "Setup checklist",
                "detection_control": "Depth gauge",
                "ratings": {"severity": 8, "occurrence": 4, "detection": 5},
                "process_step_id": "STEP-010",
                "characteristic_ids": ["CHAR-001"],
                "actor": "quality.engineer",
                "occurred_at": "2026-11-05T10:06:00+09:00",
            },
        )
        control = self.client.post(
            "/v1/fmea-studies/PFMEA-CONTROL-API/control-plan-items",
            json={
                "expected_storage_version": failure.json()["storage_version"],
                "control_id": "CP-001",
                "phase": "production",
                "characteristic_id": "CHAR-001",
                "failure_item_ids": ["FA-001"],
                "measurement_method": "Digital depth gauge",
                "sample_size": 5,
                "frequency": "Every shift",
                "control_method": "I-MR chart",
                "reaction_plan": "Stop line and segregate lot",
                "reaction_owner": "line.supervisor",
                "actor": "quality.engineer",
                "occurred_at": "2026-11-05T10:10:00+09:00",
            },
        )
        self.assertEqual(project.status_code, 201)
        self.assertEqual(run.status_code, 201)
        self.assertEqual(study.status_code, 201)
        self.assertEqual(step.status_code, 200)
        self.assertEqual(characteristic.status_code, 200)
        self.assertEqual(failure.status_code, 200)
        self.assertEqual(control.status_code, 200)

        revised = self.client.post(
            "/v1/dmaic-projects/DMAIC-CONTROL-API/control-handoffs",
            json={
                "expected_storage_version": project.json()["storage_version"],
                "monitoring_plan": "Review I-MR signals at the end of each shift.",
                "review_frequency": "Every shift",
                "effectiveness_criteria": ["No Rule 1 signal for 20 observations"],
                "reaction_plans": [{
                    "trigger": "Any Rule 1 signal",
                    "action": "Stop the line and quarantine the current lot",
                    "owner_ref": "line.supervisor",
                    "escalation_ref": "quality.manager",
                    "response_time": "Within 15 minutes",
                }],
                "fmea_study_id": "PFMEA-CONTROL-API",
                "fmea_control_ids": ["CP-001"],
                "analysis_run_ids": ["spc-imr-control"],
                "actor": "quality.engineer",
                "occurred_at": "2026-11-05T11:00:00+09:00",
            },
        )
        self.assertEqual(revised.status_code, 201)
        reference = revised.json()["project"]["control_handoff"]
        stored = self.client.get(
            "/v1/dmaic-projects/DMAIC-CONTROL-API/control-handoffs/"
            f"{reference['document_id']}"
        )
        self.assertEqual(stored.status_code, 200)
        handoff = stored.json()["control_handoff"]
        self.assertEqual(handoff["fmea_control_plan"]["control_ids"], ["CP-001"])
        self.assertEqual(handoff["analysis_evidence"][0]["run_id"], "spc-imr-control")
        self.assertEqual(handoff["reaction_plans"][0]["owner_ref"], "line.supervisor")


class EnterpriseApiBoundaryTests(unittest.TestCase):
    def setUp(self) -> None:
        tenant_id = "11111111-2222-3333-4444-555555555555"
        configuration = EntraApprovalConfiguration.for_tenant(
            tenant_id=tenant_id,
            client_id="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
            policy_version="test-policy",
        )
        claims = VerifiedOidcClaims(
            tenant_id=tenant_id,
            audience=configuration.client_id,
            issuer=configuration.issuer,
            subject="entra-object-qa-001",
            user_id="M15001",
            display_name="Quality System Administrator",
            roles=("ROLE_SYS_ADMIN",),
            authentication_methods=("mfa",),
        )
        authenticator = EnterpriseApprovalAuthenticator(
            configuration,
            provided_reference_identities(),
            token_verifier=lambda token: claims if token == "verified" else (_ for _ in ()).throw(ValueError()),
        )
        self.client = TestClient(
            create_app(
                InMemoryDocumentRepository(), enterprise_api_authenticator=authenticator
            ),
            base_url="http://127.0.0.1",
        )

    def test_enterprise_boundary_requires_bearer_and_binds_actor(self) -> None:
        self.assertEqual(self.client.get("/health").status_code, 200)
        self.assertEqual(self.client.get("/v1/worksheets").status_code, 401)
        headers = {"Authorization": "Bearer verified"}
        listed = self.client.get("/v1/worksheets", headers=headers)
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed.headers["cache-control"], "no-store")
        self.assertEqual(listed.headers["x-content-type-options"], "nosniff")
        self.assertEqual(listed.headers["x-frame-options"], "DENY")
        mismatch = self.client.post(
            "/v1/worksheets",
            headers=headers,
            json={
                "worksheet_id": "enterprise-boundary", "name": "Incoming", "columns": ["value"],
                "rows": [[1]], "actor": "untrusted.actor",
            },
        )
        self.assertEqual(mismatch.status_code, 403)
        self.assertEqual(mismatch.json()["error"]["code"], "actor_identity_mismatch")
        created = self.client.post(
            "/v1/fmea-studies",
            headers=headers,
            json={
                "study_id": "PFMEA-ENTERPRISE-AUDIT", "name": "Enterprise audit",
                "study_type": "process", "standard_version": "customer-standard-2026",
                "actor": "M15001", "occurred_at": "2026-11-21T09:00:00+09:00",
            },
        )
        self.assertEqual(created.status_code, 201)
        verified = self.client.get("/v1/audit-ledger/verify", headers=headers)
        self.assertEqual(verified.status_code, 200)
        self.assertTrue(verified.json()["valid"])
        self.assertEqual(verified.json()["event_count"], 1)
        exported = self.client.get("/v1/audit-ledger/export", headers=headers)
        self.assertEqual(exported.status_code, 200)
        self.assertEqual(exported.json()["verification"]["event_count"], 1)
        self.assertIn("statpro-api-audit-ledger.json", exported.headers["content-disposition"])
        self.assertEqual(exported.headers["x-statpro-export-classification"], "controlled-audit-record")
