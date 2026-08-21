"""Local Flask service for V0.5A parsing and V0.5B controlled AI analysis."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from pydantic import ValidationError
from werkzeug.exceptions import RequestEntityTooLarge

try:
    from .ai_analyzer import (
        AIAnalysisError,
        AIConfigurationError,
        DEEPSEEK_MODEL,
        extract_core_product,
        get_deepseek_api_key_status,
        match_profile_engineering_candidates,
        save_deepseek_api_key,
    )
    from .ai_models import (
        AnalyzeDocumentRequest,
        AnalyzeDocumentResponse,
        AnalyzeProductRequest,
        AnalyzeProductResponse,
        EngineeringFrontierMapping,
        FrontierTechnology,
        ValidatedAnalysis,
    )
    from .docx_parser import parse_docx_stream
    from .terminology_repository import (
        ProfileAnalysisDisabledError,
        TerminologyRepository,
        UnknownProfileError,
        get_profile_repository,
    )
    from .terminology_validator import (
        TerminologyValidationError,
        get_terminology_catalog,
        validate_shared_core_product,
    )
except ImportError:  # Direct execution: python backend/app.py
    from ai_analyzer import (
        AIAnalysisError,
        AIConfigurationError,
        DEEPSEEK_MODEL,
        extract_core_product,
        get_deepseek_api_key_status,
        match_profile_engineering_candidates,
        save_deepseek_api_key,
    )
    from ai_models import (
        AnalyzeDocumentRequest,
        AnalyzeDocumentResponse,
        AnalyzeProductRequest,
        AnalyzeProductResponse,
        EngineeringFrontierMapping,
        FrontierTechnology,
        ValidatedAnalysis,
    )
    from docx_parser import parse_docx_stream
    from terminology_repository import (
        ProfileAnalysisDisabledError,
        TerminologyRepository,
        UnknownProfileError,
        get_profile_repository,
    )
    from terminology_validator import (
        TerminologyValidationError,
        get_terminology_catalog,
        validate_shared_core_product,
    )


MAX_FILES = 50
MAX_REQUEST_BYTES = 200 * 1024 * 1024
PROJECT_ROOT = Path(__file__).resolve().parents[1]
RUNTIME_ROOT = Path(
    os.getenv(
        "AI_KG_RUNTIME_ROOT",
        str(Path(sys.executable).resolve().parent if getattr(sys, "frozen", False) else PROJECT_ROOT),
    )
).resolve()
RESOURCE_ROOT = Path(
    os.getenv(
        "AI_KG_RESOURCE_ROOT",
        str(RUNTIME_ROOT / "web" if (RUNTIME_ROOT / "web" / "index.html").is_file() else RUNTIME_ROOT),
    )
).resolve()
DATA_ROOT = Path(
    os.getenv(
        "AI_KG_DATA_ROOT",
        str(RUNTIME_ROOT / "data" if (RUNTIME_ROOT / "data").is_dir() else RESOURCE_ROOT / "data"),
    )
).resolve()
FRONTEND_RESOURCE_PREFIXES = {"app.js", "style.css", "diagnostics.html", "vendor", "assets", "data"}
ALLOWED_ORIGINS = (
    "http://127.0.0.1:5500",
    "http://localhost:5500",
)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = MAX_REQUEST_BYTES
app.json.ensure_ascii = False
CORS(
    app,
    resources={r"/api/*": {"origins": list(ALLOWED_ORIGINS)}},
    methods=["GET", "POST", "OPTIONS"],
)


@app.get("/")
def serve_index() -> object:
    """Serve the existing frontend when Flask is used as the local web server."""

    return send_from_directory(RESOURCE_ROOT, "index.html")


@app.get("/<path:resource>")
def serve_frontend_resource(resource: str) -> object:
    """Serve only the existing frontend/data resource paths, leaving APIs unchanged."""

    first_segment = resource.split("/", 1)[0]
    if first_segment == "data":
        data_resource = resource.partition("/")[2]
        if not data_resource:
            return _error_response("资源不存在。", 404)
        return send_from_directory(DATA_ROOT, data_resource)
    if resource != "index.html" and first_segment not in FRONTEND_RESOURCE_PREFIXES - {"data"}:
        return _error_response("资源不存在。", 404)
    return send_from_directory(RESOURCE_ROOT, resource)


@app.get("/api/health")
def health() -> tuple[object, int]:
    return jsonify({"status": "ok", "service": "document-ingestion-v05"}), 200


@app.get("/api/config/status")
def api_config_status() -> tuple[object, int]:
    """Return API Key configuration state without exposing the secret."""

    key_status = get_deepseek_api_key_status()
    return jsonify({"status": "ok", "api_key_configured": key_status["configured"], "source": key_status["source"]}), 200


@app.post("/api/config/api-key")
def save_api_config() -> tuple[object, int]:
    """Save the DeepSeek API Key entered in the local UI."""

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return _error_response("请求体必须是JSON对象。", 400)
    api_key = payload.get("api_key")
    if not isinstance(api_key, str):
        return _error_response("API Key必须是文本。", 400)
    try:
        save_deepseek_api_key(api_key)
    except ValueError as error:
        return _error_response(str(error), 400)
    except OSError:
        app.logger.warning("API Key configuration could not be saved", exc_info=True)
        return _error_response("API Key配置文件无法保存。", 500)
    return jsonify({"status": "ok", "api_key_configured": True, "source": "config"}), 200


@app.get("/api/ai/health")
def ai_health() -> tuple[object, int]:
    profile_id = request.args.get("profile_id", "default").strip() or "default"
    key_configured = bool(get_deepseek_api_key_status()["configured"])
    terminology_loaded = False
    terminology_version = None
    profile_name = None
    analysis_enabled = False
    try:
        repository = get_profile_repository(profile_id)
        catalog = get_terminology_catalog(profile_id)
        terminology_loaded = True
        terminology_version = catalog.version
        profile_name = repository.profile_name
        analysis_enabled = repository.analysis_enabled
    except UnknownProfileError as error:
        return _error_response(str(error), 400, profile_id=profile_id)
    except (OSError, ValueError, json.JSONDecodeError):
        app.logger.warning("Controlled terminology loading failed", exc_info=True)

    ready = key_configured and terminology_loaded and analysis_enabled
    return (
        jsonify(
            {
                "status": "ready" if ready else "not_ready",
                "api_key_configured": key_configured,
                "model": DEEPSEEK_MODEL,
                "terminology_loaded": terminology_loaded,
                "terminology_version": terminology_version,
                "profile_id": profile_id,
                "profile_name": profile_name,
                "analysis_enabled": analysis_enabled,
            }
        ),
        200,
    )


@app.post("/api/documents/parse")
def parse_documents() -> tuple[object, int]:
    uploaded_files = request.files.getlist("files")
    if not uploaded_files:
        return _error_response("请至少上传一份Word任务书。", 400)
    if len(uploaded_files) > MAX_FILES:
        return _error_response(f"一次最多解析{MAX_FILES}份Word文件。", 400)

    documents = []
    for index, uploaded_file in enumerate(uploaded_files, start=1):
        document_id = f"doc-{index:03d}"
        file_name = Path(uploaded_file.filename or "").name
        if not file_name:
            documents.append(_failed_document(document_id, "未命名文件", "文件名为空。"))
            continue
        if not file_name.lower().endswith(".docx"):
            documents.append(_failed_document(document_id, file_name, "仅支持.docx文件。"))
            continue

        try:
            parsed = parse_docx_stream(uploaded_file.stream)
            documents.append(
                {
                    "document_id": document_id,
                    "file_name": file_name,
                    "parse_status": "success",
                    **parsed,
                    "message": "普通段落解析及目标字段提取完成。",
                }
            )
        except Exception:
            app.logger.warning("Word parsing failed for %s", file_name, exc_info=True)
            documents.append(_failed_document(document_id, file_name, "文件无法作为有效的.docx任务书读取。"))

    success_count = sum(item["parse_status"] == "success" for item in documents)
    return (
        jsonify(
            {
                "status": "completed",
                "total": len(documents),
                "success_count": success_count,
                "failed_count": len(documents) - success_count,
                "documents": documents,
            }
        ),
        200,
    )


@app.post("/api/documents/analyze")
def analyze_parsed_document() -> tuple[object, int]:
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return _error_response("请求体必须是JSON对象。", 400)

    try:
        analysis_request = AnalyzeDocumentRequest.model_validate(payload)
    except ValidationError as error:
        return _error_response(f"分析请求字段无效：{_first_validation_message(error)}", 400)

    try:
        repository = get_profile_repository(analysis_request.profile_id)
        repository.assert_analysis_enabled()
        catalog = get_terminology_catalog(analysis_request.profile_id)
        shared_core_product = validate_shared_core_product(
            analysis_request.shared_core_product,
            analysis_request.analysis_text,
        )
        analysis_run = match_profile_engineering_candidates(
            analysis_request.analysis_text,
            catalog=catalog,
        )
        engineering_analysis = analysis_run.analysis
        analysis = _resolve_analysis_frontiers(
            ValidatedAnalysis(
                terminology_version=engineering_analysis.terminology_version,
                core_product=shared_core_product,
                engineering_technologies=engineering_analysis.engineering_technologies,
                rejected_candidates=engineering_analysis.rejected_candidates,
                core_product_issue=None,
                engineering_technology_issue=engineering_analysis.engineering_technology_issue,
            ),
            repository,
        )
    except UnknownProfileError as error:
        return _error_response(str(error), 400, profile_id=analysis_request.profile_id)
    except ProfileAnalysisDisabledError as error:
        return _error_response(str(error), 409, profile_id=analysis_request.profile_id)
    except AIConfigurationError as error:
        return _error_response(str(error), 503)
    except TerminologyValidationError as error:
        return _error_response(f"共享核心产品校验失败：{error}", 400)
    except AIAnalysisError as error:
        app.logger.warning("AI analysis failed for %s: %s", analysis_request.file_name, error)
        performance = getattr(error, "performance", None)
        return _error_response(
            str(error),
            502,
            performance=performance.model_dump(mode="json") if performance else None,
        )
    except (OSError, ValueError):
        app.logger.warning("Local AI analysis configuration failed", exc_info=True)
        return _error_response("AI分析本地配置或受控词库加载失败。", 500)

    status = "partial_success" if analysis.rejected_candidates else "success"
    response = AnalyzeDocumentResponse(
        status=status,
        document_id=analysis_request.document_id,
        file_name=analysis_request.file_name,
        model=DEEPSEEK_MODEL,
        profile_id=repository.profile_id,
        profile_name=repository.profile_name,
        profile_version=repository.profile_version,
        analysis=analysis,
        performance=analysis_run.performance,
    )
    return jsonify(response.model_dump(mode="json")), 200


@app.post("/api/documents/product")
def analyze_core_product() -> tuple[object, int]:
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return _error_response("请求体必须是JSON对象。", 400)

    try:
        product_request = AnalyzeProductRequest.model_validate(payload)
    except ValidationError as error:
        return _error_response(f"核心产品识别请求字段无效：{_first_validation_message(error)}", 400)

    try:
        analysis_run = extract_core_product(product_request.analysis_text)
    except AIConfigurationError as error:
        return _error_response(str(error), 503)
    except AIAnalysisError as error:
        app.logger.warning("Core product analysis failed for %s: %s", product_request.file_name, error)
        performance = getattr(error, "performance", None)
        return _error_response(
            str(error),
            502,
            performance=performance.model_dump(mode="json") if performance else None,
        )

    product_analysis = analysis_run.analysis
    if product_analysis.core_product_issue:
        status = "core_product_review"
    elif product_analysis.core_product is None:
        status = "no_product"
    else:
        status = "success"
    response = AnalyzeProductResponse(
        status=status,
        document_id=product_request.document_id,
        file_name=product_request.file_name,
        model=DEEPSEEK_MODEL,
        product_analysis=product_analysis,
        performance=analysis_run.performance,
    )
    return jsonify(response.model_dump(mode="json")), 200


def _resolve_analysis_frontiers(
    analysis: ValidatedAnalysis,
    repository: TerminologyRepository | None = None,
) -> ValidatedAnalysis:
    engineering_ids = [
        technology.engineering_id for technology in analysis.engineering_technologies
    ]
    if not engineering_ids:
        return analysis

    active_repository = repository or get_profile_repository("default")
    resolution = active_repository.resolve_engineering_frontiers(engineering_ids)
    return analysis.model_copy(
        update={
            "frontier_technologies": [
                FrontierTechnology.model_validate(item)
                for item in resolution["frontier_technologies"]
            ],
            "engineering_frontier_mappings": [
                EngineeringFrontierMapping.model_validate(item)
                for item in resolution["mappings"]
            ],
        }
    )


@app.errorhandler(RequestEntityTooLarge)
def request_too_large(_error: RequestEntityTooLarge) -> tuple[object, int]:
    return _error_response("本次上传总大小超过200MB限制。", 413)


def _failed_document(document_id: str, file_name: str, error: str) -> dict[str, str]:
    return {
        "document_id": document_id,
        "file_name": file_name,
        "parse_status": "failed",
        "error": error,
    }


def _error_response(
    message: str,
    status_code: int,
    **details: object,
) -> tuple[object, int]:
    payload = {"status": "error", "error": message}
    payload.update({key: value for key, value in details.items() if value is not None})
    return jsonify(payload), status_code


def _first_validation_message(error: ValidationError) -> str:
    details = error.errors(include_input=False)
    return str(details[0].get("msg") or "字段校验失败") if details else "字段校验失败"


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False, use_reloader=False)
