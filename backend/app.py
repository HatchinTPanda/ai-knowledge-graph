"""Minimal local Flask service for V0.5A Word ordinary-paragraph parsing."""

from __future__ import annotations

from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import RequestEntityTooLarge

try:
    from .docx_parser import parse_docx_stream
except ImportError:  # Direct execution: python backend/app.py
    from docx_parser import parse_docx_stream


MAX_FILES = 50
MAX_REQUEST_BYTES = 200 * 1024 * 1024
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


@app.get("/api/health")
def health() -> tuple[object, int]:
    return jsonify({"status": "ok", "service": "document-ingestion-v05"}), 200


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


def _error_response(message: str, status_code: int) -> tuple[object, int]:
    return jsonify({"status": "error", "error": message}), status_code


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False, use_reloader=False)
