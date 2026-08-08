"use strict";

const MAX_FILES = 50;
const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;
const AI_CONCURRENCY_LIMIT = 2;
const DOCUMENT_PARSE_URL = "http://127.0.0.1:5000/api/documents/parse";
const AI_HEALTH_URL = "http://127.0.0.1:5000/api/ai/health";
const DOCUMENT_ANALYZE_URL = "http://127.0.0.1:5000/api/documents/analyze";
const AI_EXPORT_FILE_NAME = "ai_analysis_results_v0_7.json";
const AI_READ_VIEW_URL = "./data/terminology/ai_read_view_v1_1.json";

const TECHNOLOGY_CATEGORY_ORDER = ["数智化", "工业化", "绿碳化"];
const GRAPH_ELIGIBLE_AI_STATUSES = new Set(["success", "partial_success"]);
const EVIDENCE_SECTION_LABELS = {
  assessment_targets: "考核指标及技术经济效益",
  technical_route: "技术路线",
  research_purpose: "研究目的及国内外水平"
};
const BASE_GRAPH_VIEWBOX = { x: 0, y: 0, width: 960, height: 820 };
const GRAPH_CONFIG = {
  categories: TECHNOLOGY_CATEGORY_ORDER,
  colors: ["#38bdf8", "#818cf8", "#34d399"]
};

const state = {
  files: [],
  apiStatus: "未连接",
  aiServiceStatus: "未检查",
  isParsing: false,
  isAnalyzing: false,
  graphStatus: "等待生成",
  mode: "empty",
  directFileMode: window.location.protocol === "file:",
  terminologyPromise: null,
  engineeringTechnologies: [],
  frontierTechnologies: [],
  graphData: null,
  graphViewBox: { ...BASE_GRAPH_VIEWBOX },
  graphPan: null,
  graphDidPan: false
};

let dom = {};

document.addEventListener("DOMContentLoaded", initializeApp);

function initializeApp() {
  dom = {
    addWordButton: document.getElementById("addWordButton"),
    fileInput: document.getElementById("fileInput"),
    fileManagerButton: document.getElementById("fileManagerButton"),
    startParsingButton: document.getElementById("startParsingButton"),
    deepAnalysisButton: document.getElementById("deepAnalysisButton"),
    exportAiResultsButton: document.getElementById("exportAiResultsButton"),
    parseStatusButton: document.getElementById("parseStatusButton"),
    clearTaskButton: document.getElementById("clearTaskButton"),
    clearFilesButton: document.getElementById("clearFilesButton"),
    domainLibraryButton: document.getElementById("domainLibraryButton"),
    frontierLibraryButton: document.getElementById("frontierLibraryButton"),
    taskMessage: document.getElementById("taskMessage"),
    fileSummaryTitle: document.getElementById("fileSummaryTitle"),
    fileSummaryDetail: document.getElementById("fileSummaryDetail"),
    fileList: document.getElementById("fileList"),
    fileManagerSummary: document.getElementById("fileManagerSummary"),
    selectedFileCount: document.getElementById("selectedFileCount"),
    pendingFileCount: document.getElementById("pendingFileCount"),
    parseStatusLabel: document.getElementById("parseStatusLabel"),
    parsePendingCount: document.getElementById("parsePendingCount"),
    parseSuccessCount: document.getElementById("parseSuccessCount"),
    parseFailureCount: document.getElementById("parseFailureCount"),
    aiStatusLabel: document.getElementById("aiStatusLabel"),
    aiProgressText: document.getElementById("aiProgressText"),
    aiPendingCount: document.getElementById("aiPendingCount"),
    aiAnalyzingCount: document.getElementById("aiAnalyzingCount"),
    aiSuccessCount: document.getElementById("aiSuccessCount"),
    aiNoProductCount: document.getElementById("aiNoProductCount"),
    aiFailureCount: document.getElementById("aiFailureCount"),
    aiApiBadge: document.getElementById("aiApiBadge"),
    parseDrawerTotal: document.getElementById("parseDrawerTotal"),
    parseDrawerPending: document.getElementById("parseDrawerPending"),
    parseDrawerSuccess: document.getElementById("parseDrawerSuccess"),
    parseDrawerFailure: document.getElementById("parseDrawerFailure"),
    aiPerformanceSummary: document.getElementById("aiPerformanceSummary"),
    aiPerfDocumentCount: document.getElementById("aiPerfDocumentCount"),
    aiPerfAverageTotal: document.getElementById("aiPerfAverageTotal"),
    aiPerfAttemptCount: document.getElementById("aiPerfAttemptCount"),
    aiPerfRetryCount: document.getElementById("aiPerfRetryCount"),
    aiPerfPromptTokens: document.getElementById("aiPerfPromptTokens"),
    aiPerfCompletionTokens: document.getElementById("aiPerfCompletionTokens"),
    aiPerfCacheHitTokens: document.getElementById("aiPerfCacheHitTokens"),
    aiPerfCacheMissTokens: document.getElementById("aiPerfCacheMissTokens"),
    parseStatusList: document.getElementById("parseStatusList"),
    fieldDetailFileName: document.getElementById("fieldDetailFileName"),
    fieldDetailTitle: document.getElementById("fieldDetailTitle"),
    fieldDetailName: document.getElementById("fieldDetailName"),
    fieldDetailContent: document.getElementById("fieldDetailContent"),
    apiStatus: document.getElementById("apiStatus"),
    graphStatus: document.getElementById("graphStatus"),
    domainLibraryCount: document.getElementById("domainLibraryCount"),
    frontierLibraryCount: document.getElementById("frontierLibraryCount"),
    domainSearch: document.getElementById("domainSearch"),
    frontierSearch: document.getElementById("frontierSearch"),
    domainMatchCount: document.getElementById("domainMatchCount"),
    frontierMatchCount: document.getElementById("frontierMatchCount"),
    domainLibraryList: document.getElementById("domainLibraryList"),
    frontierLibraryList: document.getElementById("frontierLibraryList"),
    runtimeWarning: document.getElementById("runtimeWarning"),
    graphEmptyState: document.getElementById("graphEmptyState"),
    graphDescription: document.getElementById("graphDescription"),
    mEngineering: document.getElementById("mEngineering"),
    mFrontier: document.getElementById("mFrontier"),
    graphLegend: document.getElementById("graphLegend"),
    graphSectorLegend: document.getElementById("graphSectorLegend"),
    displayMode: document.getElementById("displayMode"),
    kgSvg: document.getElementById("kgSvg"),
    detailBox: document.getElementById("detailBox"),
    jsonBox: document.getElementById("jsonBox")
  };

  dom.addWordButton.addEventListener("click", () => dom.fileInput.click());
  dom.fileInput.addEventListener("change", handleFileSelection);
  dom.fileManagerButton.addEventListener("click", openFileManager);
  dom.startParsingButton.addEventListener("click", startDocumentParsing);
  dom.parseStatusButton.addEventListener("click", openParseStatus);
  dom.deepAnalysisButton.addEventListener("click", startDeepAnalysis);
  dom.exportAiResultsButton.addEventListener("click", exportAiResults);
  dom.clearTaskButton.addEventListener("click", clearCurrentTask);
  dom.clearFilesButton.addEventListener("click", clearAllFiles);
  dom.domainLibraryButton.addEventListener("click", loadEngineeringTechnologies);
  dom.frontierLibraryButton.addEventListener("click", loadFrontierTerms);
  dom.domainSearch.addEventListener("input", () => filterKnowledgeEntries("engineering", dom.domainSearch.value));
  dom.frontierSearch.addEventListener("input", () => filterKnowledgeEntries("frontier", dom.frontierSearch.value));
  dom.kgSvg.addEventListener("click", handleGraphCanvasClick);
  dom.kgSvg.addEventListener("wheel", handleGraphWheel, { passive: false });
  dom.kgSvg.addEventListener("pointerdown", handleGraphPointerDown);
  dom.kgSvg.addEventListener("pointermove", handleGraphPointerMove);
  dom.kgSvg.addEventListener("pointerup", finishGraphPan);
  dom.kgSvg.addEventListener("pointercancel", finishGraphPan);

  document.querySelectorAll("[data-close-dialog]").forEach(button => {
    button.addEventListener("click", () => closeDialog(button.dataset.closeDialog));
  });

  renderFileList();
  updateTaskStatus();
  renderEmptyResults();

  if (state.directFileMode) {
    dom.runtimeWarning.hidden = false;
    dom.domainLibraryCount.textContent = "需启动";
    dom.frontierLibraryCount.textContent = "需启动";
  } else {
    primeKnowledgeCounts();
  }
}

function handleFileSelection(event) {
  if (state.isParsing || state.isAnalyzing) {
    event.target.value = "";
    setTaskMessage(state.isParsing ? "文件正在解析，请等待当前请求完成。" : "AI分析任务正在进行，请等待当前批次完成。", "warning");
    return;
  }

  const selected = Array.from(event.target.files || []);
  let rejected = 0;
  let duplicates = 0;
  let overflow = 0;
  let added = 0;

  selected.forEach(file => {
    if (!file.name.toLowerCase().endsWith(".docx")) {
      rejected += 1;
      return;
    }

    const normalizedName = file.name.toLocaleLowerCase("zh-CN");
    if (state.files.some(item => item.file.name.toLocaleLowerCase("zh-CN") === normalizedName)) {
      duplicates += 1;
      return;
    }

    if (state.files.length >= MAX_FILES) {
      overflow += 1;
      return;
    }

    state.files.push({
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      file,
      parseStatus: "pending",
      parsedFields: {
        projectName: false,
        researchPurpose: false,
        assessmentTargets: false,
        technicalRoute: false
      },
      parseMessage: "等待开始解析",
      parseResult: null,
      ...createInitialAiState()
    });
    added += 1;
  });

  event.target.value = "";
  renderFileList();
  updateTaskStatus();

  const notes = [];
  if (added) notes.push(`已添加${added}份Word任务书。`);
  if (duplicates) notes.push(`${duplicates}份同名文件已忽略。`);
  if (rejected) notes.push(`${rejected}份非.docx文件已拒绝。`);
  if (overflow) notes.push(`${overflow}份文件因超过50份上限未加入。`);
  setTaskMessage(notes.join(" ") || "未选择文件。", rejected || overflow ? "warning" : "normal");
}

function renderFileList() {
  dom.fileList.replaceChildren();
  dom.fileManagerSummary.textContent = `已选择${state.files.length}份任务书`;

  if (!state.files.length) {
    const empty = document.createElement("p");
    empty.className = "empty-list-message";
    empty.textContent = "当前没有已选文件。";
    dom.fileList.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  state.files.forEach(item => {
    const row = document.createElement("div");
    row.className = "file-row";

    const info = document.createElement("div");
    info.className = "file-info";
    const name = document.createElement("strong");
    name.textContent = item.file.name;
    const metadata = document.createElement("span");
    metadata.textContent = formatFileSize(item.file.size);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "remove-button";
    removeButton.textContent = "删除";
    removeButton.disabled = state.isParsing || state.isAnalyzing;
    removeButton.addEventListener("click", () => removeFile(item.id));

    info.append(name, metadata);
    row.append(info, removeButton);
    fragment.appendChild(row);
  });
  dom.fileList.appendChild(fragment);
}

function removeFile(fileId) {
  if (state.isParsing || state.isAnalyzing) {
    setTaskMessage(state.isParsing ? "文件正在解析，暂时不能删除。" : "AI分析任务正在进行，暂时不能删除。", "warning");
    return;
  }
  state.files = state.files.filter(item => item.id !== fileId);
  refreshRealGraphFromState();
  renderFileList();
  updateTaskStatus();
  setTaskMessage(`已删除文件，当前保留${state.files.length}份任务书。`);
}

function clearAllFiles() {
  if (state.isParsing || state.isAnalyzing) {
    setTaskMessage(state.isParsing ? "文件正在解析，暂时不能清空。" : "AI分析任务正在进行，暂时不能清空。", "warning");
    return;
  }
  state.files = [];
  dom.fileInput.value = "";
  refreshRealGraphFromState();
  renderFileList();
  updateTaskStatus();
  setTaskMessage("已清空全部已选文件。");
}

function openFileManager() {
  renderFileList();
  openDialog("fileManagerDialog");
}

function openParseStatus() {
  renderParseStatus();
  openDialog("parseStatusDialog");
}

function updateTaskStatus() {
  const fileCount = state.files.length;
  const parseStats = getParseStats();
  const aiStats = getAiStats();
  dom.selectedFileCount.textContent = fileCount;
  dom.pendingFileCount.textContent = parseStats.pending;
  dom.apiStatus.textContent = state.apiStatus;
  dom.aiApiBadge.textContent = `AI API：${state.aiServiceStatus}`;
  dom.graphStatus.textContent = state.graphStatus;
  dom.fileSummaryTitle.textContent = `已添加 ${fileCount} 份任务书`;
  dom.fileSummaryDetail.textContent = state.isParsing
    ? "文件正在发送至本地解析服务"
    : state.isAnalyzing
      ? "AI分析任务正在进行"
      : fileCount ? "文件已就绪，可开始解析" : "文件仅暂存在浏览器内存中";
  dom.parseStatusLabel.textContent = getParseStatusLabel(fileCount, parseStats);
  dom.parsePendingCount.textContent = parseStats.pending;
  dom.parseSuccessCount.textContent = parseStats.success;
  dom.parseFailureCount.textContent = parseStats.failed;
  dom.aiStatusLabel.textContent = getAiStatusLabel(fileCount, aiStats);
  dom.aiProgressText.textContent = `已完成 ${aiStats.completed}/${aiStats.total}`;
  dom.aiPendingCount.textContent = aiStats.pending;
  dom.aiAnalyzingCount.textContent = aiStats.analyzing;
  dom.aiSuccessCount.textContent = aiStats.success + aiStats.partial;
  dom.aiNoProductCount.textContent = aiStats.noProduct + aiStats.coreReview;
  dom.aiFailureCount.textContent = aiStats.failed;
  const taskLocked = state.isParsing || state.isAnalyzing;
  dom.startParsingButton.disabled = taskLocked;
  dom.deepAnalysisButton.disabled = taskLocked;
  dom.addWordButton.disabled = taskLocked;
  dom.clearFilesButton.disabled = taskLocked;
  dom.clearTaskButton.disabled = taskLocked;
  dom.exportAiResultsButton.disabled = taskLocked || !state.files.some(item =>
    ["success", "partial_success", "no_product", "core_product_review", "failed"].includes(item.aiStatus)
  );

  const parseDialog = document.getElementById("parseStatusDialog");
  if (parseDialog.open) renderParseStatus();
}

function getParseStatusLabel(fileCount, stats) {
  if (!fileCount) return "等待文件";
  if (state.isParsing) return "正在解析";
  if (stats.pending === fileCount) return "等待解析";
  return "解析完成";
}

function getParseStats() {
  return state.files.reduce((stats, item) => {
    if (item.parseStatus === "success") stats.success += 1;
    else if (item.parseStatus === "failed") stats.failed += 1;
    else stats.pending += 1;
    return stats;
  }, { total: state.files.length, pending: 0, success: 0, failed: 0 });
}

function getAiStats() {
  const stats = state.files.reduce((current, item) => {
    if (item.aiStatus === "analyzing") current.analyzing += 1;
    else if (item.aiStatus === "success") current.success += 1;
    else if (item.aiStatus === "partial_success") current.partial += 1;
    else if (item.aiStatus === "no_product") current.noProduct += 1;
    else if (item.aiStatus === "core_product_review") current.coreReview += 1;
    else if (item.aiStatus === "failed") current.failed += 1;
    else current.pending += 1;
    return current;
  }, {
    total: state.files.length,
    pending: 0,
    analyzing: 0,
    success: 0,
    partial: 0,
    noProduct: 0,
    coreReview: 0,
    failed: 0,
    completed: 0
  });
  stats.completed = stats.success + stats.partial + stats.noProduct + stats.coreReview + stats.failed;
  return stats;
}

function getAiStatusLabel(fileCount, stats) {
  if (!fileCount) return "等待文件";
  if (state.isAnalyzing || stats.analyzing) return "分析中";
  if (!state.files.some(item => item.parseStatus === "success")) return "等待解析";
  if (stats.pending) return "等待分析";
  return "分析完成";
}

function renderParseStatus() {
  const stats = getParseStats();
  dom.parseDrawerTotal.textContent = stats.total;
  dom.parseDrawerPending.textContent = stats.pending;
  dom.parseDrawerSuccess.textContent = stats.success;
  dom.parseDrawerFailure.textContent = stats.failed;
  renderAiPerformanceSummary();
  dom.parseStatusList.replaceChildren();

  if (!state.files.length) {
    const empty = document.createElement("p");
    empty.className = "empty-list-message";
    empty.textContent = "当前没有待解析文件。";
    dom.parseStatusList.appendChild(empty);
    return;
  }

  const fieldLabels = [
    ["projectName", "项目名称", null],
    ["researchPurpose", "研究目的", "research_purpose"],
    ["assessmentTargets", "考核指标", "assessment_targets"],
    ["technicalRoute", "技术路线", "technical_route"]
  ];
  const fragment = document.createDocumentFragment();

  state.files.forEach(item => {
    const card = document.createElement("article");
    card.className = "parse-file-card";

    const header = document.createElement("div");
    header.className = "parse-file-head";
    const name = document.createElement("strong");
    name.textContent = item.file.name;
    const status = document.createElement("span");
    status.className = `parse-status-pill ${item.parseStatus}`;
    status.textContent = item.parseStatus === "success"
      ? "解析成功"
      : item.parseStatus === "failed" ? "解析失败" : item.parseStatus === "parsing" ? "正在解析" : "待处理";
    header.append(name, status);

    const fields = document.createElement("div");
    fields.className = "parsed-field-list";
    fieldLabels.forEach(([fieldKey, label, contentKey]) => {
      const row = document.createElement("div");
      row.className = "parsed-field-row";
      const value = document.createElement("span");
      value.textContent = `${label}：${formatParsedField(item, fieldKey)}`;
      row.appendChild(value);
      if (contentKey && canShowFieldDetail(item, fieldKey, contentKey)) {
        const detailButton = document.createElement("button");
        detailButton.type = "button";
        detailButton.className = "field-detail-button";
        detailButton.textContent = "详情";
        detailButton.addEventListener("click", () => openFieldDetail(item, label, contentKey));
        row.appendChild(detailButton);
      }
      fields.appendChild(row);
    });

    const message = document.createElement("p");
    message.textContent = `提示：${item.parseMessage}`;
    const aiRow = document.createElement("div");
    aiRow.className = "parsed-field-row";
    const aiStatus = document.createElement("span");
    aiStatus.textContent = `AI分析：${formatAiStatus(item)}`;
    aiRow.appendChild(aiStatus);
    if (item.aiResult) {
      const aiDetailButton = document.createElement("button");
      aiDetailButton.type = "button";
      aiDetailButton.className = "field-detail-button";
      aiDetailButton.textContent = "查看AI结果";
      aiDetailButton.addEventListener("click", () => openAiResultDetail(item));
      aiRow.appendChild(aiDetailButton);
    }
    card.append(header, fields, message, aiRow);
    const performance = getAiPerformance(item);
    if (performance) card.appendChild(createAiPerformanceCard(performance));
    fragment.appendChild(card);
  });

  dom.parseStatusList.appendChild(fragment);
}

function renderAiPerformanceSummary() {
  const records = state.files.map(getAiPerformance).filter(Boolean);
  dom.aiPerformanceSummary.hidden = !records.length;
  if (!records.length) return;

  const totalElapsed = records.reduce((sum, item) => sum + (Number(item.total_elapsed_ms) || 0), 0);
  dom.aiPerfDocumentCount.textContent = records.length;
  dom.aiPerfAverageTotal.textContent = formatDurationMs(totalElapsed / records.length);
  dom.aiPerfAttemptCount.textContent = records.reduce((sum, item) => sum + (Number(item.attempt_count) || 0), 0);
  dom.aiPerfRetryCount.textContent = records.filter(item => item.retried).length;
  dom.aiPerfPromptTokens.textContent = formatAggregateToken(records, "prompt_tokens");
  dom.aiPerfCompletionTokens.textContent = formatAggregateToken(records, "completion_tokens");
  dom.aiPerfCacheHitTokens.textContent = formatAggregateToken(records, "cache_hit_tokens");
  dom.aiPerfCacheMissTokens.textContent = formatAggregateToken(records, "cache_miss_tokens");
}

function createAiPerformanceCard(performance) {
  const container = document.createElement("div");
  container.className = "ai-performance-card";
  const tokenUsage = performance.token_usage || {};
  const timing = document.createElement("p");
  timing.textContent = [
    `总耗时 ${formatDurationMs(performance.total_elapsed_ms)}`,
    `API ${formatDurationMs(performance.api_elapsed_ms)}`,
    `本地校验 ${formatDurationMs(performance.validation_elapsed_ms)}`,
    `实际调用 ${performance.attempt_count || 0}次`,
    `重试 ${performance.retried ? "是" : "否"}`
  ].join(" ｜ ");
  const tokens = document.createElement("p");
  tokens.textContent = [
    `输入Token ${formatTokenValue(tokenUsage.prompt_tokens)}`,
    `输出Token ${formatTokenValue(tokenUsage.completion_tokens)}`,
    `缓存命中 ${formatTokenValue(tokenUsage.cache_hit_tokens)}`,
    `缓存未命中 ${formatTokenValue(tokenUsage.cache_miss_tokens)}`
  ].join(" ｜ ");
  container.append(timing, tokens);
  return container;
}

function getAiPerformance(item) {
  return item.aiPerformance || item.aiResult?.performance || null;
}

function formatDurationMs(value) {
  const milliseconds = Number(value);
  if (!Number.isFinite(milliseconds)) return "—";
  if (milliseconds >= 1000) return `${(milliseconds / 1000).toFixed(2)}秒`;
  return `${milliseconds.toFixed(2)}毫秒`;
}

function formatTokenValue(value) {
  return Number.isInteger(value) ? value.toLocaleString("zh-CN") : "未返回";
}

function formatAggregateToken(records, fieldName) {
  const values = records
    .map(item => item.token_usage?.[fieldName])
    .filter(Number.isInteger);
  return values.length ? values.reduce((sum, value) => sum + value, 0).toLocaleString("zh-CN") : "未返回";
}

function formatAiStatus(item) {
  const labels = {
    pending: item.parseStatus === "success" ? "等待深度分析" : "等待Word解析完成",
    analyzing: "正在分析",
    success: "分析成功",
    partial_success: "部分通过",
    no_product: "未识别核心产品",
    core_product_review: "核心产品待复核",
    failed: "分析失败"
  };
  const label = labels[item.aiStatus] || "等待深度分析";
  return item.aiMessage ? `${label}（${item.aiMessage}）` : label;
}

function formatParsedField(item, fieldKey) {
  if (fieldKey === "projectName" && item.parsedFields.projectName) {
    return item.parseResult?.content?.project_name || "已识别";
  }
  if (item.parseStatus === "success") return item.parsedFields[fieldKey] ? "已识别" : "未识别";
  return "—";
}

function canShowFieldDetail(item, fieldKey, contentKey) {
  return item.parseStatus === "success"
    && item.parsedFields[fieldKey]
    && Boolean(item.parseResult?.content?.[contentKey]?.trim());
}

function openFieldDetail(item, fieldLabel, contentKey) {
  const content = item.parseResult?.content?.[contentKey]?.trim();
  if (!content) return;
  dom.fieldDetailTitle.textContent = "解析字段详情";
  dom.fieldDetailFileName.textContent = item.file.name;
  dom.fieldDetailName.textContent = fieldLabel;
  dom.fieldDetailContent.textContent = content;
  openDialog("fieldDetailDialog");
}

function openAiResultDetail(item) {
  if (!item.aiResult) return;
  dom.fieldDetailTitle.textContent = "AI分析结果";
  dom.fieldDetailFileName.textContent = item.file.name;
  const detailNames = {
    no_product: "未识别核心产品",
    core_product_review: "核心产品待复核",
    partial_success: "受控AI分析结果（部分通过）"
  };
  dom.fieldDetailName.textContent = detailNames[item.aiStatus] || "受控AI分析结果";
  dom.fieldDetailContent.textContent = formatAiAnalysisResult(item);
  openDialog("fieldDetailDialog");
}

function formatAiAnalysisResult(item) {
  const payload = item.aiResult || {};
  const analysis = payload.analysis || {};
  const lines = [
    `来源任务书：${item.file.name}`,
    `分析状态：${formatAiResultStatus(item.aiStatus)}`,
    `模型：${payload.model || "—"}`,
    `术语库版本：${analysis.terminology_version || "—"}`,
    ""
  ];

  appendAiPerformanceLines(lines, getAiPerformance(item));

  if (analysis.core_product_issue) {
    lines.push(
      "核心产品：待人工复核",
      `未通过原因：${analysis.core_product_issue}`,
      "该任务书及其技术结果暂不进入图谱。",
      ""
    );
  }

  const product = analysis.core_product;
  if (!product) {
    if (!analysis.core_product_issue) {
      lines.push("核心产品：未识别", "该任务书不进入正式图谱。", "");
    }
  } else {
    lines.push(`核心产品正式名称：${product.full_name}`, `图谱显示名称：${product.display_name}`);
    appendEvidenceLines(lines, product.evidence);
    lines.push("");
  }

  appendEngineeringResultLines(lines, analysis.engineering_technologies);
  appendFrontierResultLines(lines, analysis.frontier_technologies);
  if (analysis.engineering_technology_issue) {
    lines.push(`工程专业技术说明：${analysis.engineering_technology_issue}`, "");
  }
  appendRejectedCandidateLines(lines, analysis.rejected_candidates);
  return lines.join("\n").trim();
}

function formatAiResultStatus(status) {
  const labels = {
    success: "分析成功",
    partial_success: "部分通过",
    no_product: "未识别核心产品",
    core_product_review: "核心产品待复核",
    failed: "分析失败"
  };
  return labels[status] || status || "—";
}

function appendRejectedCandidateLines(lines, rejectedCandidates) {
  const records = Array.isArray(rejectedCandidates) ? rejectedCandidates : [];
  lines.push(`校验拒绝的技术候选：${records.length}项`);
  if (!records.length) {
    lines.push("- 无", "");
    return;
  }
  records.forEach((item, index) => {
    lines.push(`${index + 1}. 工程专业技术第${item.candidate_index}项：${item.reason}`);
  });
  lines.push("");
}

function appendAiPerformanceLines(lines, performance) {
  if (!performance) return;
  const tokenUsage = performance.token_usage || {};
  lines.push(
    "AI性能监测：",
    `总耗时：${formatDurationMs(performance.total_elapsed_ms)}`,
    `API耗时：${formatDurationMs(performance.api_elapsed_ms)}`,
    `本地校验耗时：${formatDurationMs(performance.validation_elapsed_ms)}`,
    `实际API调用：${performance.attempt_count || 0}次`,
    `是否重试：${performance.retried ? "是" : "否"}`,
    `输入Token：${formatTokenValue(tokenUsage.prompt_tokens)}`,
    `输出Token：${formatTokenValue(tokenUsage.completion_tokens)}`,
    `缓存命中Token：${formatTokenValue(tokenUsage.cache_hit_tokens)}`,
    `缓存未命中Token：${formatTokenValue(tokenUsage.cache_miss_tokens)}`,
    ""
  );
}

function appendEngineeringResultLines(lines, technologies) {
  const records = Array.isArray(technologies) ? technologies : [];
  lines.push(`工程专业技术：${records.length}项`);
  if (!records.length) {
    lines.push("- 无", "");
    return;
  }
  records.forEach((technology, index) => {
    lines.push(
      `${index + 1}. ${technology.technology_name}`,
      `   编号：${technology.engineering_id}`,
      `   分类：${technology.category}`,
      `   处理结论：${technology.decision_reason}`
    );
    appendEvidenceLines(lines, technology.evidence, "   ");
  });
  lines.push("");
}

function appendFrontierResultLines(lines, technologies) {
  const records = Array.isArray(technologies) ? technologies : [];
  lines.push(`共性前沿技术：${records.length}项`);
  if (!records.length) {
    lines.push("- 无", "");
    return;
  }
  records.forEach((technology, index) => {
    lines.push(
      `${index + 1}. ${technology.name}`,
      `   编号：${technology.frontier_id}`,
      `   分类：${technology.category}`,
      "   来源：《全球工程前沿2025》",
      `   权威得分：${technology.authority_score}`
    );
  });
  lines.push("");
}

function appendEvidenceLines(lines, evidenceItems, prefix = "") {
  const records = Array.isArray(evidenceItems) ? evidenceItems : [];
  records.forEach((evidence, index) => {
    lines.push(`${prefix}证据${index + 1} [${evidence.section}]：${evidence.text}`);
  });
}

async function loadEngineeringTechnologies() {
  openDialog("domainLibraryDialog");
  dom.domainSearch.value = "";
  dom.domainMatchCount.textContent = "正在加载…";
  dom.domainLibraryList.innerHTML = '<p class="empty-list-message">正在读取受控术语数据…</p>';

  try {
    await ensureControlledTerminology();
    renderEngineeringLibrary(state.engineeringTechnologies);
  } catch (error) {
    showKnowledgeLoadFailure("domain", error);
  }
}

async function loadFrontierTerms() {
  openDialog("frontierLibraryDialog");
  dom.frontierSearch.value = "";
  dom.frontierMatchCount.textContent = "正在加载…";
  dom.frontierLibraryList.innerHTML = '<p class="empty-list-message">正在读取受控术语数据…</p>';

  try {
    await ensureControlledTerminology();
    renderFrontierLibrary(state.frontierTechnologies);
  } catch (error) {
    showKnowledgeLoadFailure("frontier", error);
  }
}

function showKnowledgeLoadFailure(kind, error) {
  console.error(error);
  const isDomain = kind === "engineering";
  const matchElement = isDomain ? dom.domainMatchCount : dom.frontierMatchCount;
  const listElement = isDomain ? dom.domainLibraryList : dom.frontierLibraryList;
  const baseMessage = isDomain ? "工程专业技术库加载失败。" : "共性前沿技术库加载失败。";
  const runtimeHelp = state.directFileMode
    ? "请使用VS Code的Live Server打开index.html，并确认浏览器地址以http://开头。"
    : "请检查受控术语JSON是否可访问。";
  matchElement.textContent = "加载失败";
  listElement.innerHTML = `<p class="load-error">${baseMessage}<br>${runtimeHelp}</p>`;
}

function filterKnowledgeEntries(kind, query) {
  const keyword = query.trim().toLowerCase();

  if (kind === "engineering") {
    const matches = state.engineeringTechnologies.filter(item => item.name.toLowerCase().includes(keyword));
    renderEngineeringLibrary(matches);
    return;
  }

  const matches = state.frontierTechnologies.filter(item => item.name.toLowerCase().includes(keyword));
  renderFrontierLibrary(matches);
}

function renderEngineeringLibrary(entries) {
  renderSectorLibrary({
    entries,
    allEntries: state.engineeringTechnologies,
    categoryOrder: TECHNOLOGY_CATEGORY_ORDER,
    matchElement: dom.domainMatchCount,
    listElement: dom.domainLibraryList,
    emptyMessage: "没有匹配的工程专业技术。",
    kind: "engineering"
  });
}

function renderFrontierLibrary(entries) {
  renderSectorLibrary({
    entries,
    allEntries: state.frontierTechnologies,
    categoryOrder: TECHNOLOGY_CATEGORY_ORDER,
    matchElement: dom.frontierMatchCount,
    listElement: dom.frontierLibraryList,
    emptyMessage: "没有匹配的共性前沿技术。",
    kind: "frontier"
  });
}

function renderSectorLibrary({ entries, allEntries, categoryOrder, matchElement, listElement, emptyMessage, kind }) {
  matchElement.textContent = `匹配 ${entries.length} / ${allEntries.length} 项`;
  listElement.replaceChildren();

  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "empty-list-message";
    empty.textContent = emptyMessage;
    listElement.appendChild(empty);
    return;
  }

  categoryOrder.forEach(category => {
    const items = entries.filter(item => item.category === category);
    if (!items.length) return;
    const group = document.createElement("section");
    group.className = "term-group";
    const heading = document.createElement("h3");
    heading.textContent = `${category}（${items.length}）`;
    group.appendChild(heading);

    items.forEach(item => {
      const entry = document.createElement("div");
      entry.className = "term-item compact-term";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "term-entry-button";
      button.setAttribute("aria-expanded", "false");
      const title = document.createElement("strong");
      title.textContent = item.name;
      button.appendChild(title);

      const detail = document.createElement("div");
      detail.className = "term-entry-detail";
      detail.hidden = true;
      appendDetailText(detail, "分类", item.category);
      if (kind === "engineering") {
        appendDetailText(detail, "技术说明/依据", item.basis || "—");
      } else {
        appendDetailText(detail, "来源", "《全球工程前沿2025》");
        appendDetailText(detail, "权威得分", String(item.authority_score ?? "—"));
      }
      button.addEventListener("click", () => {
        detail.hidden = !detail.hidden;
        button.setAttribute("aria-expanded", String(!detail.hidden));
      });
      entry.append(button, detail);
      group.appendChild(entry);
    });
    listElement.appendChild(group);
  });
}

async function startDocumentParsing() {
  if (state.isAnalyzing) {
    setTaskMessage("AI分析任务正在进行，请等待当前批次完成。", "warning");
    return;
  }
  if (state.isParsing) {
    setTaskMessage("当前文件正在解析，请勿重复提交。", "warning");
    return;
  }
  if (!state.files.length) {
    setTaskMessage("请先添加Word任务书。", "warning");
    return;
  }
  if (state.directFileMode) {
    setTaskMessage("请使用VS Code的Live Server打开index.html后再开始解析。", "warning");
    return;
  }

  const parseTargets = state.files.filter(item => ["pending", "failed"].includes(item.parseStatus));
  if (!parseTargets.length) {
    setTaskMessage("当前没有新的待解析文件，已解析成功的文件不会重复提交。", "warning");
    return;
  }

  const totalBytes = parseTargets.reduce((sum, item) => sum + item.file.size, 0);
  if (totalBytes > MAX_UPLOAD_BYTES) {
    setTaskMessage("本次上传总大小超过200MB限制。", "warning");
    return;
  }

  state.isParsing = true;
  state.apiStatus = "连接中";
  parseTargets.forEach(item => {
    item.parseStatus = "parsing";
    item.parsedFields = emptyParsedFields();
    item.parseMessage = "正在通过本地Python服务解析";
    item.parseResult = null;
    resetFileAiState(item, "等待Word解析完成");
  });
  renderFileList();
  updateTaskStatus();
  renderParseStatus();
  setTaskMessage(`正在解析${parseTargets.length}份Word任务书，请稍候。`);

  const formData = new FormData();
  parseTargets.forEach(item => formData.append("files", item.file, item.file.name));

  try {
    const response = await fetch(DOCUMENT_PARSE_URL, { method: "POST", body: formData });
    const payload = await readJsonResponse(response);
    if (!response.ok) throw new Error(payload.error || `解析服务返回HTTP ${response.status}`);
    if (payload.status !== "completed" || !Array.isArray(payload.documents)) {
      throw new Error("解析服务返回的数据结构不完整。");
    }

    const documentsByName = new Map(
      payload.documents.map(document => [document.file_name.toLocaleLowerCase("zh-CN"), document])
    );
    parseTargets.forEach(item => applyDocumentResult(
      item,
      documentsByName.get(item.file.name.toLocaleLowerCase("zh-CN"))
    ));
    state.apiStatus = "已连接";
    setTaskMessage(`解析完成：成功${payload.success_count}份，失败${payload.failed_count}份。`, payload.failed_count ? "warning" : "normal");
  } catch (error) {
    console.error(error);
    state.apiStatus = "连接失败";
    parseTargets.forEach(item => {
      if (item.parseStatus !== "parsing") return;
      item.parseStatus = "failed";
      item.parseMessage = error.message || "无法连接本地解析服务。";
    });
    setTaskMessage(`Word解析失败：${error.message || "无法连接本地解析服务。"}`, "warning");
  } finally {
    state.isParsing = false;
    renderFileList();
    updateTaskStatus();
    renderParseStatus();
  }
}

function applyDocumentResult(item, document) {
  if (!document) {
    item.parseStatus = "failed";
    item.parseMessage = "解析服务未返回该文件的结果。";
    resetFileAiState(item, "等待Word解析成功");
    return;
  }

  item.parseResult = document;
  item.parseStatus = document.parse_status === "success" ? "success" : "failed";
  if (item.parseStatus === "failed") {
    item.parsedFields = emptyParsedFields();
    item.parseMessage = document.error || "文件解析失败。";
    resetFileAiState(item, "等待Word解析成功");
    return;
  }

  const parsedFields = document.parsed_fields || {};
  item.parsedFields = {
    projectName: Boolean(parsedFields.project_name),
    researchPurpose: Boolean(parsedFields.research_purpose),
    assessmentTargets: Boolean(parsedFields.assessment_targets),
    technicalRoute: Boolean(parsedFields.technical_route)
  };
  const recognizedCount = Object.values(item.parsedFields).filter(Boolean).length;
  item.parseMessage = `提取${document.paragraph_count || 0}个普通段落，识别${recognizedCount}/4个目标字段`;
  resetFileAiState(item, "AI分析服务尚未接入");
}

function emptyParsedFields() {
  return {
    projectName: false,
    researchPurpose: false,
    assessmentTargets: false,
    technicalRoute: false
  };
}

function createInitialAiState() {
  return {
    aiStatus: "pending",
    aiMessage: "等待Word解析完成",
    aiResult: null,
    aiPerformance: null
  };
}

function resetFileAiState(item, message = "等待AI分析") {
  item.aiStatus = "pending";
  item.aiMessage = message;
  item.aiResult = null;
  item.aiPerformance = null;
}

function getPendingAnalysisFiles() {
  return state.files.filter(item => item.parseStatus === "success" && item.aiStatus === "pending");
}

async function readJsonResponse(response) {
  try {
    return await response.json();
  } catch (_error) {
    return {};
  }
}

async function startDeepAnalysis() {
  if (state.isAnalyzing) {
    setTaskMessage("当前已有AI分析任务正在进行，请等待本批次完成。", "warning");
    return;
  }
  if (!state.files.length) {
    setTaskMessage("请先添加Word任务书。", "warning");
    return;
  }

  const pendingFiles = getPendingAnalysisFiles();
  if (!state.files.some(item => item.parseStatus === "success")) {
    setTaskMessage("请先点击“开始解析”并完成Word解析。", "warning");
    return;
  }
  if (!pendingFiles.length) {
    setTaskMessage("当前没有新的待分析任务书，已完成或正在处理的文件不会重复提交。", "warning");
    return;
  }
  if (state.directFileMode) {
    setTaskMessage("请使用VS Code的Live Server打开index.html后再启动深度解读。", "warning");
    return;
  }

  state.isAnalyzing = true;
  state.aiServiceStatus = "检查中";
  renderFileList();
  updateTaskStatus();
  setTaskMessage("正在检查DeepSeek后端和受控词库状态。", "normal");

  try {
    const health = await checkAiHealth();
    if (health.status !== "ready") {
      const reason = health.api_key_configured === false
        ? "后端尚未配置DEEPSEEK_API_KEY。"
        : health.terminology_loaded === false
          ? "V1.1受控词库加载失败。"
          : "AI后端尚未就绪。";
      throw new Error(reason);
    }
    state.aiServiceStatus = "已就绪";
    updateTaskStatus();
    setTaskMessage(`正在按并发${AI_CONCURRENCY_LIMIT}分析${pendingFiles.length}份任务书。`);
    await runAnalysisQueue(pendingFiles);
    const graphSummary = refreshRealGraphFromState();

    const completedThisBatch = pendingFiles.filter(item =>
      ["success", "partial_success", "no_product", "core_product_review", "failed"].includes(item.aiStatus)
    ).length;
    const successThisBatch = pendingFiles.filter(item => item.aiStatus === "success").length;
    const partialThisBatch = pendingFiles.filter(item => item.aiStatus === "partial_success").length;
    const noProductThisBatch = pendingFiles.filter(item => item.aiStatus === "no_product").length;
    const reviewThisBatch = pendingFiles.filter(item => item.aiStatus === "core_product_review").length;
    const failedThisBatch = pendingFiles.filter(item => item.aiStatus === "failed").length;
    setTaskMessage(
      `本批次完成${completedThisBatch}/${pendingFiles.length}份：成功${successThisBatch}份，部分通过${partialThisBatch}份，未识别核心产品${noProductThisBatch}份，核心产品待复核${reviewThisBatch}份，失败${failedThisBatch}份；图谱汇总${graphSummary.productCount}个核心产品。`,
      failedThisBatch || reviewThisBatch ? "warning" : "normal"
    );
  } catch (error) {
    console.error(error);
    state.aiServiceStatus = "不可用";
    setTaskMessage(`无法启动深度解读：${error.message || "AI后端连接失败。"}`, "warning");
  } finally {
    state.isAnalyzing = false;
    renderFileList();
    updateTaskStatus();
    renderParseStatus();
  }
}

async function checkAiHealth() {
  const response = await fetch(AI_HEALTH_URL, { method: "GET" });
  const payload = await readJsonResponse(response);
  if (!response.ok) throw new Error(payload.error || `AI健康检查返回HTTP ${response.status}`);
  return payload;
}

async function runAnalysisQueue(items) {
  let nextIndex = 0;
  async function worker() {
    while (nextIndex < items.length) {
      const item = items[nextIndex];
      nextIndex += 1;
      await analyzeSingleDocument(item);
    }
  }
  const workerCount = Math.min(AI_CONCURRENCY_LIMIT, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
}

async function analyzeSingleDocument(item) {
  const analysisText = item.parseResult?.analysis_text?.trim();
  if (!analysisText) {
    item.aiStatus = "failed";
    item.aiMessage = "解析结果中没有可供AI分析的analysis_text";
    item.aiResult = null;
    updateTaskStatus();
    renderParseStatus();
    return;
  }

  item.aiStatus = "analyzing";
  item.aiMessage = "正在调用DeepSeek并执行本地受控校验";
  item.aiResult = null;
  item.aiPerformance = null;
  updateTaskStatus();
  renderParseStatus();

  let payload = {};
  try {
    const response = await fetch(DOCUMENT_ANALYZE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        document_id: item.id,
        file_name: item.file.name,
        analysis_text: analysisText
      })
    });
    payload = await readJsonResponse(response);
    item.aiPerformance = payload.performance || null;
    if (!response.ok) throw new Error(payload.error || `AI分析接口返回HTTP ${response.status}`);
    if (!["success", "partial_success", "no_product", "core_product_review"].includes(payload.status) || !payload.analysis) {
      throw new Error("AI分析接口返回的数据结构不完整。");
    }
    item.aiStatus = payload.status;
    const resultMessages = {
      success: "AI分析和本地校验完成",
      partial_success: `部分技术候选未通过校验，其余有效结果已保留`,
      no_product: "未识别到符合规则的核心产品",
      core_product_review: "核心产品未通过证据校验，等待人工复核"
    };
    item.aiMessage = resultMessages[payload.status];
    item.aiResult = payload;
  } catch (error) {
    console.error(error);
    item.aiStatus = "failed";
    item.aiMessage = error.message || "AI分析失败";
    item.aiResult = null;
  } finally {
    updateTaskStatus();
    renderParseStatus();
  }
}

function exportAiResults() {
  const completed = state.files.filter(item =>
    ["success", "partial_success", "no_product", "core_product_review", "failed"].includes(item.aiStatus)
  );
  if (!completed.length) {
    setTaskMessage("当前没有可导出的AI分析结果。", "warning");
    return;
  }

  const successfulResult = completed.find(item => item.aiResult)?.aiResult;
  const exportPayload = {
    metadata: {
      version: "V0.7",
      model: successfulResult?.model || "deepseek-v4-flash",
      terminology_version: successfulResult?.analysis?.terminology_version || "V1.1",
      exported_at: new Date().toISOString(),
      analysis_text_included: false
    },
    documents: completed.map(item => ({
      document_id: item.id,
      file_name: item.file.name,
      ai_status: item.aiStatus,
      ai_message: item.aiMessage,
      model: item.aiResult?.model || null,
      analysis: item.aiResult?.analysis || null,
      performance: getAiPerformance(item)
    }))
  };
  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = AI_EXPORT_FILE_NAME;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  setTaskMessage(`已导出${completed.length}份任务书的AI结果，文件不包含analysis_text。`);
}

function buildRealGraphData(files) {
  const coreProducts = [];
  const engineeringTechnologies = new Map();
  const frontierTechnologies = new Map();
  const productEngineeringRelations = [];
  const engineeringFrontierMappings = [];
  const productEngineeringKeys = new Set();
  const engineeringFrontierKeys = new Set();

  files.forEach(item => {
    if (!GRAPH_ELIGIBLE_AI_STATUSES.has(item.aiStatus)) return;
    const payload = item.aiResult;
    const analysis = payload?.analysis;
    const product = analysis?.core_product;
    if (!payload || !analysis || !product) return;

    const productId = payload.document_id || item.id;
    const sourceFile = payload.file_name || item.file.name;
    coreProducts.push({
      product_id: productId,
      name: product.display_name,
      full_name: product.full_name,
      desc: `来源任务书：${sourceFile}`,
      source_file: sourceFile,
      analysis_status: item.aiStatus,
      evidence: cloneEvidence(product.evidence),
      rejected_candidates: Array.isArray(analysis.rejected_candidates)
        ? analysis.rejected_candidates.map(candidate => ({ ...candidate }))
        : []
    });

    const selectedEngineeringIds = new Set();
    (Array.isArray(analysis.engineering_technologies) ? analysis.engineering_technologies : []).forEach(technology => {
      if (!technology?.engineering_id || !technology?.technology_name || !technology?.category) return;
      selectedEngineeringIds.add(technology.engineering_id);
      if (!engineeringTechnologies.has(technology.engineering_id)) {
        engineeringTechnologies.set(technology.engineering_id, {
          engineering_id: technology.engineering_id,
          technology_name: technology.technology_name,
          category: technology.category
        });
      }

      const relationKey = `${productId}::${technology.engineering_id}`;
      if (productEngineeringKeys.has(relationKey)) return;
      productEngineeringKeys.add(relationKey);
      productEngineeringRelations.push({
        product_id: productId,
        engineering_id: technology.engineering_id,
        source_file: sourceFile,
        evidence: cloneEvidence(technology.evidence),
        decision_reason: technology.decision_reason
      });
    });

    (Array.isArray(analysis.frontier_technologies) ? analysis.frontier_technologies : []).forEach(technology => {
      if (!technology?.frontier_id || !technology?.name || !technology?.category) return;
      if (!frontierTechnologies.has(technology.frontier_id)) {
        frontierTechnologies.set(technology.frontier_id, { ...technology });
      }
    });

    (Array.isArray(analysis.engineering_frontier_mappings) ? analysis.engineering_frontier_mappings : []).forEach(mapping => {
      if (!selectedEngineeringIds.has(mapping?.engineering_id)) return;
      if (!frontierTechnologies.has(mapping?.frontier_id)) return;
      const relationKey = `${mapping.engineering_id}::${mapping.frontier_id}`;
      if (engineeringFrontierKeys.has(relationKey)) return;
      engineeringFrontierKeys.add(relationKey);
      engineeringFrontierMappings.push({
        mapping_id: mapping.mapping_id,
        engineering_id: mapping.engineering_id,
        frontier_id: mapping.frontier_id
      });
    });
  });

  return {
    metadata: {
      mode: "real",
      source_document_count: coreProducts.length,
      generated_at: new Date().toISOString()
    },
    core_products: coreProducts,
    engineering_technologies: [...engineeringTechnologies.values()],
    frontier_technologies: [...frontierTechnologies.values()],
    product_engineering_relations: productEngineeringRelations,
    engineering_frontier_mappings: engineeringFrontierMappings
  };
}

function cloneEvidence(evidenceItems) {
  return Array.isArray(evidenceItems)
    ? evidenceItems.map(item => ({ text: item.text, section: item.section }))
    : [];
}

function refreshRealGraphFromState() {
  const graphData = buildRealGraphData(state.files);
  const productCount = graphData.core_products.length;
  if (productCount) {
    state.mode = "real";
    state.graphStatus = "真实结果";
    state.graphData = graphData;
    renderActiveGraph();
    updateTaskStatus();
    return { productCount };
  }

  const hasCompletedAnalysis = state.files.some(item =>
    ["success", "partial_success", "no_product", "core_product_review", "failed"].includes(item.aiStatus)
  );
  state.mode = "empty";
  state.graphData = null;
  state.graphStatus = !state.files.length
    ? "等待生成"
    : hasCompletedAnalysis ? "无可入图结果" : "等待分析";
  renderEmptyResults(
    hasCompletedAnalysis ? "任务分析结果 · 暂无可入图成果" : "空状态"
  );
  updateTaskStatus();
  return { productCount: 0 };
}

function clearCurrentTask() {
  if (state.isParsing || state.isAnalyzing) {
    setTaskMessage(state.isParsing ? "文件正在解析，暂时不能清空当前任务。" : "AI分析任务正在进行，暂时不能清空当前任务。", "warning");
    return;
  }
  if (!window.confirm("确认清空当前任务吗？已选文件和当前图谱状态将被清除。")) return;

  state.files = [];
  state.mode = "empty";
  state.apiStatus = "未连接";
  state.aiServiceStatus = "未检查";
  state.graphStatus = "等待生成";
  state.graphData = null;
  dom.fileInput.value = "";
  renderFileList();
  renderEmptyResults();
  updateTaskStatus();
  setTaskMessage("当前任务已清空。可重新添加Word任务书。");
}

function renderEmptyResults(modeLabel = "空状态") {
  renderGraphLegend();
  setResultCounts(0, 0, 0);
  dom.kgSvg.replaceChildren();
  resetGraphViewport();
  dom.graphEmptyState.hidden = false;
  dom.graphDescription.textContent = "核心产品—工程专业技术—共性前沿技术三层关联视图";
  dom.displayMode.textContent = modeLabel;
  dom.detailBox.textContent = "当前暂无分析结果。";
  dom.jsonBox.textContent = "{}";
}

function renderGraphLegend() {
  dom.graphLegend.replaceChildren();
  dom.graphSectorLegend.replaceChildren();

  GRAPH_CONFIG.categories.forEach((category, index) => {
    const color = GRAPH_CONFIG.colors[index];
    const legend = document.createElement("span");
    const dot = document.createElement("i");
    dot.style.backgroundColor = color;
    legend.append(dot, document.createTextNode(category));
    dom.graphLegend.appendChild(legend);

    const detailLegend = document.createElement("span");
    detailLegend.textContent = category;
    detailLegend.style.setProperty("--legend-color", color);
    dom.graphSectorLegend.appendChild(detailLegend);
  });
}

function renderActiveGraph() {
  const data = state.graphData;
  const products = Array.isArray(data?.core_products) ? data.core_products : [];
  const engineeringTechnologies = Array.isArray(data?.engineering_technologies)
    ? data.engineering_technologies
    : [];
  const frontierTechnologies = Array.isArray(data?.frontier_technologies)
    ? data.frontier_technologies
    : [];
  const productEngineeringRelations = Array.isArray(data?.product_engineering_relations)
    ? data.product_engineering_relations
    : [];
  const engineeringFrontierMappings = Array.isArray(data?.engineering_frontier_mappings)
    ? data.engineering_frontier_mappings
    : [];

  renderGraphLegend();
  setResultCounts(products.length, engineeringTechnologies.length, frontierTechnologies.length);
  drawThreeLayerGraph({
    products,
    engineeringTechnologies,
    frontierTechnologies,
    productEngineeringRelations,
    engineeringFrontierMappings
  });
  dom.graphEmptyState.hidden = true;
  const realDocumentCount = data?.metadata?.source_document_count || products.length;
  dom.graphDescription.textContent = `当前展示${realDocumentCount}份可入图任务书分析结果 · 三层关联视图`;
  dom.displayMode.textContent = "任务分析结果 · 三层图谱";
  dom.detailBox.textContent = "点击核心产品、工程专业技术或共性前沿技术节点查看信息。";
  dom.jsonBox.textContent = JSON.stringify(data, null, 2);
}

function setResultCounts(productCount, engineeringCount, frontierCount) {
  document.getElementById("mProduct").textContent = productCount;
  dom.mEngineering.textContent = engineeringCount;
  dom.mFrontier.textContent = frontierCount;
}

function drawThreeLayerGraph({
  products,
  engineeringTechnologies,
  frontierTechnologies,
  productEngineeringRelations,
  engineeringFrontierMappings
}) {
  const svg = dom.kgSvg;
  svg.replaceChildren();
  resetGraphViewport();

  const centerX = 480;
  const centerY = 410;
  drawCategorySectors(svg, centerX, centerY);
  svg.append(
    createSvgElement("circle", { cx: centerX, cy: centerY, r: 85, class: "ring-line product-ring" }),
    createSvgElement("circle", { cx: centerX, cy: centerY, r: 225, class: "ring-line technology-ring" }),
    createSvgElement("circle", { cx: centerX, cy: centerY, r: 350, class: "ring-line technology-ring" })
  );

  const productPositions = createProductPositions(products, centerX, centerY, products.length === 1 ? 0 : 70);
  const engineeringPositions = createLayerPositions(engineeringTechnologies, centerX, centerY, 225);
  const frontierPositions = createLayerPositions(frontierTechnologies, centerX, centerY, 350);
  const productMap = new Map(productPositions.map(position => [position.item.product_id, position]));
  const engineeringMap = new Map(
    engineeringPositions.map(position => [position.item.engineering_id, position])
  );
  const frontierMap = new Map(
    frontierPositions.map(position => [position.item.frontier_id, position])
  );

  productEngineeringRelations.forEach((relation, index) => {
    const source = productMap.get(relation.product_id);
    const target = engineeringMap.get(relation.engineering_id);
    if (!source || !target) return;
    svg.appendChild(createRelationshipEdge(
      source,
      target,
      `product:${relation.product_id}->engineering:${relation.engineering_id}`,
      index
    ));
  });
  engineeringFrontierMappings.forEach((mapping, index) => {
    const source = engineeringMap.get(mapping.engineering_id);
    const target = frontierMap.get(mapping.frontier_id);
    if (!source || !target) return;
    svg.appendChild(createRelationshipEdge(
      source,
      target,
      `engineering:${mapping.engineering_id}->frontier:${mapping.frontier_id}`,
      productEngineeringRelations.length + index
    ));
  });

  productPositions.forEach(position => {
    svg.appendChild(makeGraphNode(position, {
      type: "product",
      color: getCss("--product"),
      viewTitle: "核心产品"
    }));
  });
  engineeringPositions.forEach(position => {
    svg.appendChild(makeGraphNode(position, {
      type: "engineering",
      color: getCategoryColor(position.item.category),
      viewTitle: "工程专业技术"
    }));
  });
  frontierPositions.forEach(position => {
    svg.appendChild(makeGraphNode(position, {
      type: "frontier",
      color: getCategoryColor(position.item.category),
      viewTitle: "共性前沿技术"
    }));
  });
}

function drawCategorySectors(svg, centerX, centerY) {
  const sectorSize = 360 / GRAPH_CONFIG.categories.length;
  GRAPH_CONFIG.categories.forEach((category, index) => {
    const start = -90 + index * sectorSize;
    const end = start + sectorSize;
    const color = GRAPH_CONFIG.colors[index];
    svg.appendChild(createSvgElement("path", {
      d: describeAnnularSector(centerX, centerY, 165, 395, start, end),
      class: "technology-sector",
      fill: hexToRgba(color, 0.11),
      stroke: hexToRgba(color, 0.42)
    }));
    const labelPosition = polar(centerX, centerY, 368, start + sectorSize / 2);
    const label = createSvgText(labelPosition.x, labelPosition.y + 5, category, "sector-label");
    label.setAttribute("fill", color);
    svg.appendChild(label);
  });
}

function createProductPositions(products, centerX, centerY, radius) {
  if (!products.length) return [];
  return products.map((item, index) => {
    const angle = -90 + (360 / products.length) * index;
    return { ...polar(centerX, centerY, radius, angle), angle, item };
  });
}

function createLayerPositions(technologies, centerX, centerY, radius) {
  const positions = [];
  const sectorSize = 360 / GRAPH_CONFIG.categories.length;
  GRAPH_CONFIG.categories.forEach((category, sectorIndex) => {
    const sectorItems = technologies.filter(item => item.category === category);
    const sectorStart = -90 + sectorIndex * sectorSize;
    sectorItems.forEach((item, itemIndex) => {
      const angle = sectorStart + sectorSize * ((itemIndex + 1) / (sectorItems.length + 1));
      const adjustedRadius = sectorItems.length > 4
        ? radius + (itemIndex % 2 === 0 ? -16 : 16)
        : radius;
      positions.push({ ...polar(centerX, centerY, adjustedRadius, angle), angle, item });
    });
  });
  return positions;
}

function getCategoryColor(category) {
  const index = GRAPH_CONFIG.categories.indexOf(category);
  return GRAPH_CONFIG.colors[index >= 0 ? index : 0];
}

function createRelationshipEdge(source, target, edgeKey, index) {
  const bend = index % 2 === 0 ? 15 : -15;
  const middleX = (source.x + target.x) / 2;
  const middleY = (source.y + target.y) / 2;
  const deltaX = target.x - source.x;
  const deltaY = target.y - source.y;
  const length = Math.hypot(deltaX, deltaY) || 1;
  const controlX = middleX - (deltaY / length) * bend;
  const controlY = middleY + (deltaX / length) * bend;
  const edge = createSvgElement("path", {
    d: `M ${source.x} ${source.y} Q ${controlX} ${controlY} ${target.x} ${target.y}`,
    class: "relationship-edge",
    "data-edge-key": edgeKey
  });
  return edge;
}

function makeGraphNode(position, { type, color, viewTitle }) {
  const isProduct = type === "product";
  const nodeKey = graphNodeKey(type, position.item);
  const fullName = isProduct
    ? position.item.name
    : type === "engineering" ? position.item.technology_name : position.item.name;
  const group = createSvgElement("g", {
    class: `node graph-node ${isProduct ? "product-node" : `technology-node ${type}-node`}`,
    "data-node-type": type,
    "data-node-key": nodeKey
  });
  const circle = createSvgElement("circle", {
    cx: position.x,
    cy: position.y,
    r: isProduct ? 24 : type === "engineering" ? 18 : 15,
    fill: color,
    class: "node-circle"
  });

  const horizontalOffset = position.x < 450 ? -30 : position.x > 510 ? 30 : 0;
  const verticalOffset = horizontalOffset === 0 ? (position.y < 410 ? 34 : -30) : 5;
  const anchor = horizontalOffset < 0 ? "end" : horizontalOffset > 0 ? "start" : "middle";
  const label = createSvgElement("text", {
    x: position.x + horizontalOffset,
    y: position.y + verticalOffset,
    "text-anchor": anchor,
    class: `ring-node-label ${isProduct ? "product-node-label" : "technology-node-label"}`
  });
  wrapLabel(fullName, isProduct ? 11 : 10).forEach((text, index) => {
    const line = createSvgElement("tspan", {
      x: position.x + horizontalOffset,
      dy: index === 0 ? 0 : 15
    });
    line.textContent = text;
    label.appendChild(line);
  });

  const title = createSvgElement("title");
  title.textContent = fullName;
  group.append(circle, label, title);
  group.addEventListener("click", event => {
    event.stopPropagation();
    if (isProduct) {
      highlightProduct(position.item.product_id);
      showProductDetail(position.item);
    } else if (type === "engineering") {
      highlightEngineering(position.item.engineering_id);
      showEngineeringDetail(position.item);
    } else {
      highlightFrontier(position.item.frontier_id);
      showFrontierDetail(position.item);
    }
  });
  return group;
}

function graphNodeKey(type, item) {
  if (type === "product") return `product:${item.product_id}`;
  if (type === "engineering") return `engineering:${item.engineering_id}`;
  return `frontier:${item.frontier_id}`;
}

function showProductDetail(product) {
  const content = createNodeDetailHeader(product.name, "核心产品");
  if (product.full_name && product.full_name !== product.name) {
    appendDetailText(content, "正式名称", product.full_name);
  }
  if (product.source_file) appendDetailText(content, "来源任务书", product.source_file);
  if (!product.source_file && product.desc) appendDetailText(content, "说明", product.desc);
  appendEvidenceDetails(content, "核心产品认定证据", product.evidence);

  appendTechnologyTags(
    content,
    "工程专业技术",
    getProductEngineeringTechnologies(product.product_id)
  );
  appendTechnologyTags(
    content,
    "共性前沿技术",
    getProductFrontierTechnologies(product.product_id)
  );
  dom.detailBox.replaceChildren(content);
}

function showEngineeringDetail(technology) {
  const content = createNodeDetailHeader(technology.technology_name, "工程专业技术");
  const sector = document.createElement("span");
  sector.className = "node-sector-badge";
  sector.textContent = technology.category;
  content.appendChild(sector);

  const controlled = state.engineeringTechnologies.find(
    item => item.engineering_id === technology.engineering_id
  );
  appendDetailText(content, "技术说明/依据", controlled?.basis || "—");

  const products = new Map((state.graphData?.core_products || []).map(item => [item.product_id, item]));
  const relations = (state.graphData?.product_engineering_relations || []).filter(
    item => item.engineering_id === technology.engineering_id
  );
  const section = document.createElement("section");
  section.className = "node-detail-section";
  const heading = document.createElement("h4");
  heading.textContent = `关联核心产品（${relations.length}）`;
  section.appendChild(heading);

  relations.forEach(relation => {
    const product = products.get(relation.product_id);
    if (!product) return;
    const card = document.createElement("article");
    card.className = "related-product-card";
    const productName = document.createElement("strong");
    productName.textContent = product.name;
    card.appendChild(productName);
    const sourceFile = relation.source_file || product.source_file;
    if (sourceFile) {
      const source = document.createElement("small");
      source.textContent = sourceFile;
      card.appendChild(source);
    }
    appendEvidenceDetails(card, "关系证据", relation.evidence);
    section.appendChild(card);
  });

  if (!relations.length) {
    const empty = document.createElement("p");
    empty.className = "node-detail-empty";
    empty.textContent = "暂无关联核心产品。";
    section.appendChild(empty);
  }
  content.appendChild(section);
  appendTechnologyTags(
    content,
    "关联共性前沿技术",
    getEngineeringFrontierTechnologies(technology.engineering_id)
  );
  dom.detailBox.replaceChildren(content);
}

function showFrontierDetail(technology) {
  const content = createNodeDetailHeader(technology.name, "共性前沿技术");
  const sector = document.createElement("span");
  sector.className = "node-sector-badge";
  sector.textContent = technology.category;
  content.appendChild(sector);
  appendDetailText(content, "来源", "《全球工程前沿2025》");
  appendDetailText(content, "权威得分", String(technology.authority_score ?? "—"));

  const engineering = new Map(
    (state.graphData?.engineering_technologies || []).map(item => [item.engineering_id, item])
  );
  const relatedEngineering = (state.graphData?.engineering_frontier_mappings || [])
    .filter(mapping => mapping.frontier_id === technology.frontier_id)
    .map(mapping => engineering.get(mapping.engineering_id))
    .filter(Boolean);
  appendTechnologyTags(content, "关联工程专业技术", relatedEngineering);
  dom.detailBox.replaceChildren(content);
}

function createNodeDetailHeader(titleText, typeText) {
  const content = document.createElement("div");
  content.className = "node-detail-content";
  const type = document.createElement("span");
  type.className = "node-detail-type";
  type.textContent = typeText;
  const title = document.createElement("h3");
  title.textContent = titleText;
  content.append(type, title);
  return content;
}

function appendDetailText(container, label, value) {
  const row = document.createElement("p");
  row.className = "node-detail-meta";
  const labelElement = document.createElement("span");
  labelElement.textContent = `${label}：`;
  const valueElement = document.createElement("strong");
  valueElement.textContent = value;
  row.append(labelElement, valueElement);
  container.appendChild(row);
}

function appendEvidenceDetails(container, label, evidenceItems) {
  const evidence = Array.isArray(evidenceItems)
    ? evidenceItems.filter(item => item?.text)
    : [];
  if (!evidence.length) return;

  const details = document.createElement("details");
  details.className = "node-evidence-details";
  const summary = document.createElement("summary");
  summary.textContent = `${label}（${evidence.length}）`;
  details.appendChild(summary);
  evidence.forEach(item => {
    const evidenceItem = document.createElement("div");
    evidenceItem.className = "node-evidence-item";
    const section = document.createElement("span");
    section.textContent = EVIDENCE_SECTION_LABELS[item.section] || item.section || "原文";
    const quote = document.createElement("blockquote");
    quote.textContent = item.text;
    evidenceItem.append(section, quote);
    details.appendChild(evidenceItem);
  });
  container.appendChild(details);
}

function getProductEngineeringTechnologies(productId) {
  const technologies = new Map(
    (state.graphData?.engineering_technologies || []).map(item => [item.engineering_id, item])
  );
  return (state.graphData?.product_engineering_relations || [])
    .filter(item => item.product_id === productId)
    .map(item => technologies.get(item.engineering_id))
    .filter(Boolean);
}

function getEngineeringFrontierTechnologies(engineeringId) {
  const technologies = new Map(
    (state.graphData?.frontier_technologies || []).map(item => [item.frontier_id, item])
  );
  return (state.graphData?.engineering_frontier_mappings || [])
    .filter(item => item.engineering_id === engineeringId)
    .map(item => technologies.get(item.frontier_id))
    .filter(Boolean);
}

function getProductFrontierTechnologies(productId) {
  const unique = new Map();
  getProductEngineeringTechnologies(productId).forEach(engineering => {
    getEngineeringFrontierTechnologies(engineering.engineering_id).forEach(frontier => {
      if (!unique.has(frontier.frontier_id)) unique.set(frontier.frontier_id, frontier);
    });
  });
  return [...unique.values()];
}

function appendTechnologyTags(container, titleText, technologies) {
  if (!technologies.length) return;
  const section = document.createElement("section");
  section.className = "node-detail-section";
  const heading = document.createElement("h4");
  heading.textContent = `${titleText}（${technologies.length}）`;
  const tags = document.createElement("div");
  tags.className = "node-technology-tags";
  technologies.forEach(technology => {
    const tag = document.createElement("span");
    const name = technology.technology_name || technology.name;
    tag.textContent = name;
    tag.title = `${technology.category}｜${name}`;
    tags.appendChild(tag);
  });
  section.append(heading, tags);
  container.appendChild(section);
}

function highlightProduct(productId) {
  const engineeringIds = new Set(
    (state.graphData?.product_engineering_relations || [])
      .filter(item => item.product_id === productId)
      .map(item => item.engineering_id)
  );
  const frontierIds = new Set(
    (state.graphData?.engineering_frontier_mappings || [])
      .filter(item => engineeringIds.has(item.engineering_id))
      .map(item => item.frontier_id)
  );
  const nodeKeys = new Set([
    `product:${productId}`,
    ...[...engineeringIds].map(id => `engineering:${id}`),
    ...[...frontierIds].map(id => `frontier:${id}`)
  ]);
  applyGraphHighlight(nodeKeys, collectRelatedEdgeKeys(nodeKeys));
}

function highlightEngineering(engineeringId) {
  const productIds = new Set(
    (state.graphData?.product_engineering_relations || [])
      .filter(item => item.engineering_id === engineeringId)
      .map(item => item.product_id)
  );
  const frontierIds = new Set(
    (state.graphData?.engineering_frontier_mappings || [])
      .filter(item => item.engineering_id === engineeringId)
      .map(item => item.frontier_id)
  );
  const nodeKeys = new Set([
    `engineering:${engineeringId}`,
    ...[...productIds].map(id => `product:${id}`),
    ...[...frontierIds].map(id => `frontier:${id}`)
  ]);
  applyGraphHighlight(nodeKeys, collectRelatedEdgeKeys(nodeKeys));
}

function highlightFrontier(frontierId) {
  const engineeringIds = new Set(
    (state.graphData?.engineering_frontier_mappings || [])
      .filter(item => item.frontier_id === frontierId)
      .map(item => item.engineering_id)
  );
  const productIds = new Set(
    (state.graphData?.product_engineering_relations || [])
      .filter(item => engineeringIds.has(item.engineering_id))
      .map(item => item.product_id)
  );
  const nodeKeys = new Set([
    `frontier:${frontierId}`,
    ...[...engineeringIds].map(id => `engineering:${id}`),
    ...[...productIds].map(id => `product:${id}`)
  ]);
  applyGraphHighlight(nodeKeys, collectRelatedEdgeKeys(nodeKeys));
}

function collectRelatedEdgeKeys(nodeKeys) {
  return new Set(
    [...dom.kgSvg.querySelectorAll(".relationship-edge")]
      .map(edge => edge.dataset.edgeKey)
      .filter(edgeKey => {
        const [source, target] = edgeKey.split("->");
        return nodeKeys.has(source) && nodeKeys.has(target);
      })
  );
}

function applyGraphHighlight(nodeKeys, edgeKeys) {
  dom.kgSvg.querySelectorAll(".graph-node").forEach(node => {
    const active = nodeKeys.has(node.dataset.nodeKey);
    node.classList.toggle("is-highlighted", active);
    node.classList.toggle("is-muted", !active);
  });
  dom.kgSvg.querySelectorAll(".relationship-edge").forEach(edge => {
    const active = edgeKeys.has(edge.dataset.edgeKey);
    edge.classList.toggle("is-highlighted", active);
    edge.classList.toggle("is-muted", !active);
  });
}

function clearGraphHighlight() {
  dom.kgSvg?.querySelectorAll(".is-highlighted, .is-muted").forEach(element => {
    element.classList.remove("is-highlighted", "is-muted");
  });
}

function handleGraphCanvasClick(event) {
  if (state.graphDidPan) {
    state.graphDidPan = false;
    return;
  }
  if (event.target.closest(".graph-node")) return;
  clearGraphHighlight();
  if (state.graphData) {
    dom.detailBox.textContent = "点击核心产品、工程专业技术或共性前沿技术节点查看信息。";
  }
}

function handleGraphWheel(event) {
  if (!state.graphData) return;
  event.preventDefault();
  const box = dom.kgSvg.getBoundingClientRect();
  const pointerX = state.graphViewBox.x + ((event.clientX - box.left) / box.width) * state.graphViewBox.width;
  const pointerY = state.graphViewBox.y + ((event.clientY - box.top) / box.height) * state.graphViewBox.height;
  const factor = event.deltaY < 0 ? 0.88 : 1.14;
  const nextWidth = Math.min(1500, Math.max(480, state.graphViewBox.width * factor));
  const nextHeight = nextWidth * BASE_GRAPH_VIEWBOX.height / BASE_GRAPH_VIEWBOX.width;
  const widthRatio = nextWidth / state.graphViewBox.width;
  const heightRatio = nextHeight / state.graphViewBox.height;
  state.graphViewBox = {
    x: pointerX - (pointerX - state.graphViewBox.x) * widthRatio,
    y: pointerY - (pointerY - state.graphViewBox.y) * heightRatio,
    width: nextWidth,
    height: nextHeight
  };
  applyGraphViewBox();
}

function handleGraphPointerDown(event) {
  if (!state.graphData || event.button !== 0 || event.target.closest(".graph-node")) return;
  state.graphPan = {
    pointerId: event.pointerId,
    clientX: event.clientX,
    clientY: event.clientY,
    viewBox: { ...state.graphViewBox }
  };
  state.graphDidPan = false;
  dom.kgSvg.setPointerCapture(event.pointerId);
  dom.kgSvg.classList.add("is-panning");
}

function handleGraphPointerMove(event) {
  if (!state.graphPan || state.graphPan.pointerId !== event.pointerId) return;
  const box = dom.kgSvg.getBoundingClientRect();
  const deltaX = (event.clientX - state.graphPan.clientX) * state.graphPan.viewBox.width / box.width;
  const deltaY = (event.clientY - state.graphPan.clientY) * state.graphPan.viewBox.height / box.height;
  if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) state.graphDidPan = true;
  state.graphViewBox = {
    ...state.graphPan.viewBox,
    x: state.graphPan.viewBox.x - deltaX,
    y: state.graphPan.viewBox.y - deltaY
  };
  applyGraphViewBox();
}

function finishGraphPan(event) {
  if (!state.graphPan || state.graphPan.pointerId !== event.pointerId) return;
  if (dom.kgSvg.hasPointerCapture(event.pointerId)) dom.kgSvg.releasePointerCapture(event.pointerId);
  state.graphPan = null;
  dom.kgSvg.classList.remove("is-panning");
  window.setTimeout(() => { state.graphDidPan = false; }, 0);
}

function resetGraphViewport() {
  state.graphViewBox = { ...BASE_GRAPH_VIEWBOX };
  applyGraphViewBox();
}

function applyGraphViewBox() {
  const { x, y, width, height } = state.graphViewBox;
  dom.kgSvg.setAttribute("viewBox", `${x} ${y} ${width} ${height}`);
}

function hexToRgba(hex, alpha) {
  const value = hex.replace("#", "");
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

async function ensureControlledTerminology() {
  if (state.directFileMode) throw new Error("DIRECT_FILE_MODE");
  if (state.engineeringTechnologies.length && state.frontierTechnologies.length) return;
  if (!state.terminologyPromise) state.terminologyPromise = fetchControlledTerminology();

  try {
    await state.terminologyPromise;
  } catch (error) {
    state.terminologyPromise = null;
    throw error;
  }
}

async function fetchControlledTerminology() {
  const aiResponse = await fetch(AI_READ_VIEW_URL);
  if (!aiResponse.ok) throw new Error(`AI读取视图加载失败：${aiResponse.status}`);
  const aiData = await aiResponse.json();
  if (!Array.isArray(aiData.engineering_technologies) || !Array.isArray(aiData.frontier_technologies)) {
    throw new Error("AI读取视图数据结构不完整。");
  }

  state.engineeringTechnologies = aiData.engineering_technologies;
  state.frontierTechnologies = aiData.frontier_technologies;
}

async function primeKnowledgeCounts() {
  try {
    await ensureControlledTerminology();
    dom.domainLibraryCount.textContent = `${state.engineeringTechnologies.length} 项`;
    dom.frontierLibraryCount.textContent = `${state.frontierTechnologies.length} 项`;
  } catch (error) {
    console.error(error);
    dom.domainLibraryCount.textContent = "加载失败";
    dom.frontierLibraryCount.textContent = "加载失败";
  }
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function setTaskMessage(message, tone = "normal") {
  dom.taskMessage.textContent = message;
  dom.taskMessage.dataset.tone = tone;
}

function openDialog(dialogId) {
  const dialog = document.getElementById(dialogId);
  if (!dialog.open) dialog.showModal();
}

function closeDialog(dialogId) {
  const dialog = document.getElementById(dialogId);
  if (dialog.open) dialog.close();
}

function getCss(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function wrapLabel(text, maxLength) {
  if (text.length <= maxLength) return [text];
  const lines = [];
  let remaining = text;
  while (remaining.length > maxLength && lines.length < 2) {
    lines.push(remaining.slice(0, maxLength));
    remaining = remaining.slice(maxLength);
  }
  if (remaining.length) lines.push(remaining.length > maxLength ? `${remaining.slice(0, maxLength - 1)}…` : remaining);
  return lines.slice(0, 3);
}

function polar(centerX, centerY, radius, angleDegrees) {
  const angle = angleDegrees * Math.PI / 180;
  return {
    x: centerX + radius * Math.cos(angle),
    y: centerY + radius * Math.sin(angle)
  };
}

function describeAnnularSector(centerX, centerY, innerRadius, outerRadius, startAngle, endAngle) {
  const outerStart = polar(centerX, centerY, outerRadius, startAngle);
  const outerEnd = polar(centerX, centerY, outerRadius, endAngle);
  const innerEnd = polar(centerX, centerY, innerRadius, endAngle);
  const innerStart = polar(centerX, centerY, innerRadius, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
    "Z"
  ].join(" ");
}

function createSvgText(x, y, content, className) {
  const text = createSvgElement("text", { x, y, "text-anchor": "middle", class: className });
  text.textContent = content;
  return text;
}

function createSvgElement(name, attributes = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
  return node;
}
