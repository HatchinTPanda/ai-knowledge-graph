"use strict";

const MAX_FILES = 50;
const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;
const AI_CONCURRENCY_LIMIT = 2;
const DOCUMENT_PARSE_URL = "http://127.0.0.1:5000/api/documents/parse";
const AI_HEALTH_URL = "http://127.0.0.1:5000/api/ai/health";
const DOCUMENT_ANALYZE_URL = "http://127.0.0.1:5000/api/documents/analyze";
const AI_EXPORT_FILE_NAME = "ai_analysis_results_v0_5.json";
const AI_READ_VIEW_URL = "./data/terminology/ai_read_view_v0_3.json";
const SAMPLE_DATA_URL = "./data.json";

const KEY_TECHNOLOGY_SECTOR_ORDER = ["人工智能", "物联网", "工业互联网", "元宇宙", "区块链", "绿色技术"];
const FRONTIER_SECTOR_ORDER = ["工业化", "绿碳化", "数智化"];
const GRAPH_VIEW_KEY = "keyField";
const GRAPH_VIEW_FRONTIER = "frontier";
const GRAPH_ELIGIBLE_AI_STATUSES = new Set(["success", "partial_success"]);
const EVIDENCE_SECTION_LABELS = {
  assessment_targets: "考核指标及技术经济效益",
  technical_route: "技术路线",
  research_purpose: "研究目的及国内外水平"
};
const BASE_GRAPH_VIEWBOX = { x: 0, y: 0, width: 960, height: 820 };
const GRAPH_VIEW_CONFIG = {
  [GRAPH_VIEW_KEY]: {
    title: "关键领域技术",
    technologyLabel: "关键领域细分技术",
    collectionKey: "key_field_technologies",
    relationKey: "product_key_technology_relations",
    sectors: KEY_TECHNOLOGY_SECTOR_ORDER,
    colors: ["#38bdf8", "#22d3ee", "#818cf8", "#c084fc", "#f59e0b", "#34d399"]
  },
  [GRAPH_VIEW_FRONTIER]: {
    title: "共性前沿技术",
    technologyLabel: "共性前沿技术",
    collectionKey: "frontier_technologies",
    relationKey: "product_frontier_relations",
    sectors: FRONTIER_SECTOR_ORDER,
    colors: ["#38bdf8", "#34d399", "#818cf8"]
  }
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
  sampleData: null,
  terminologyPromise: null,
  keyFieldTechnologies: [],
  frontierTechnologies: [],
  activeGraphView: GRAPH_VIEW_KEY,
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
    sampleGraphButton: document.getElementById("sampleGraphButton"),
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
    exampleNotice: document.getElementById("exampleNotice"),
    graphEmptyState: document.getElementById("graphEmptyState"),
    graphDescription: document.getElementById("graphDescription"),
    keyTechnologyViewButton: document.getElementById("keyTechnologyViewButton"),
    frontierViewButton: document.getElementById("frontierViewButton"),
    technologyCountLabel: document.getElementById("technologyCountLabel"),
    mTechnology: document.getElementById("mTechnology"),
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
  dom.sampleGraphButton.addEventListener("click", showExampleGraph);
  dom.domainLibraryButton.addEventListener("click", loadKeyFieldTechnologies);
  dom.frontierLibraryButton.addEventListener("click", loadFrontierTerms);
  dom.domainSearch.addEventListener("input", () => filterKnowledgeEntries("domain", dom.domainSearch.value));
  dom.frontierSearch.addEventListener("input", () => filterKnowledgeEntries("frontier", dom.frontierSearch.value));
  dom.keyTechnologyViewButton.addEventListener("click", () => switchGraphView(GRAPH_VIEW_KEY));
  dom.frontierViewButton.addEventListener("click", () => switchGraphView(GRAPH_VIEW_FRONTIER));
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
  if (!product && !analysis.core_product_issue) {
    lines.push("核心产品：未识别", "该任务书不进入正式图谱。", "");
  } else {
    lines.push(`核心产品正式名称：${product.full_name}`, `图谱显示名称：${product.display_name}`);
    appendEvidenceLines(lines, product.evidence);
    lines.push("");
  }

  appendTechnologyResultLines(lines, "关键领域技术（入图）", analysis.key_field_technologies);
  appendTechnologyResultLines(lines, "共性前沿技术（入图）", analysis.frontier_technologies);
  appendTechnologyResultLines(
    lines,
    "关键领域技术（候选）",
    analysis.review_candidates?.key_field_technologies
  );
  appendTechnologyResultLines(
    lines,
    "共性前沿技术（候选）",
    analysis.review_candidates?.frontier_technologies
  );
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
    const category = item.category === "frontier" ? "共性前沿技术" : "关键领域技术";
    lines.push(`${index + 1}. ${category}第${item.candidate_index}项：${item.reason}`);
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

function appendTechnologyResultLines(lines, title, technologies) {
  const records = Array.isArray(technologies) ? technologies : [];
  lines.push(`${title}：${records.length}项`);
  if (!records.length) {
    lines.push("- 无", "");
    return;
  }
  records.forEach((technology, index) => {
    lines.push(
      `${index + 1}. ${technology.technology_name}`,
      `   sector：${technology.sector}`,
      `   匹配分数：${technology.match_score}`,
      `   处理结论：${technology.decision_reason}`
    );
    appendEvidenceLines(lines, technology.evidence, "   ");
  });
  lines.push("");
}

function appendEvidenceLines(lines, evidenceItems, prefix = "") {
  const records = Array.isArray(evidenceItems) ? evidenceItems : [];
  records.forEach((evidence, index) => {
    lines.push(`${prefix}证据${index + 1} [${evidence.section}]：${evidence.text}`);
  });
}

async function loadKeyFieldTechnologies() {
  openDialog("domainLibraryDialog");
  dom.domainSearch.value = "";
  dom.domainMatchCount.textContent = "正在加载…";
  dom.domainLibraryList.innerHTML = '<p class="empty-list-message">正在读取受控术语数据…</p>';

  try {
    await ensureControlledTerminology();
    renderKeyTechnologyLibrary(state.keyFieldTechnologies);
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
  const isDomain = kind === "domain";
  const matchElement = isDomain ? dom.domainMatchCount : dom.frontierMatchCount;
  const listElement = isDomain ? dom.domainLibraryList : dom.frontierLibraryList;
  const baseMessage = isDomain ? "关键领域技术库加载失败。" : "共性科学前沿技术库加载失败。";
  const runtimeHelp = state.directFileMode
    ? "请使用VS Code的Live Server打开index.html，并确认浏览器地址以http://开头。"
    : "请检查受控术语JSON是否可访问。";
  matchElement.textContent = "加载失败";
  listElement.innerHTML = `<p class="load-error">${baseMessage}<br>${runtimeHelp}</p>`;
}

function filterKnowledgeEntries(kind, query) {
  const keyword = query.trim().toLowerCase();

  if (kind === "domain") {
    const matches = state.keyFieldTechnologies.filter(item => item.technology_name.toLowerCase().includes(keyword));
    renderKeyTechnologyLibrary(matches);
    return;
  }

  const matches = state.frontierTechnologies.filter(item => item.technology_name.toLowerCase().includes(keyword));
  renderFrontierLibrary(matches);
}

function renderKeyTechnologyLibrary(entries) {
  renderSectorLibrary({
    entries,
    allEntries: state.keyFieldTechnologies,
    sectorOrder: KEY_TECHNOLOGY_SECTOR_ORDER,
    matchElement: dom.domainMatchCount,
    listElement: dom.domainLibraryList,
    emptyMessage: "没有匹配的关键领域细分技术。"
  });
}

function renderFrontierLibrary(entries) {
  renderSectorLibrary({
    entries,
    allEntries: state.frontierTechnologies,
    sectorOrder: FRONTIER_SECTOR_ORDER,
    matchElement: dom.frontierMatchCount,
    listElement: dom.frontierLibraryList,
    emptyMessage: "没有匹配的共性科学前沿技术。"
  });
}

function renderSectorLibrary({ entries, allEntries, sectorOrder, matchElement, listElement, emptyMessage }) {
  matchElement.textContent = `匹配 ${entries.length} / ${allEntries.length} 项`;
  listElement.replaceChildren();

  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "empty-list-message";
    empty.textContent = emptyMessage;
    listElement.appendChild(empty);
    return;
  }

  sectorOrder.forEach(sector => {
    const items = entries.filter(item => item.sector === sector);
    if (!items.length) return;
    const group = document.createElement("section");
    group.className = "term-group";
    const heading = document.createElement("h3");
    heading.textContent = `${sector}（${items.length}）`;
    group.appendChild(heading);

    items.forEach(item => {
      const entry = document.createElement("div");
      entry.className = "term-item compact-term";
      const title = document.createElement("strong");
      title.textContent = item.technology_name;
      entry.appendChild(title);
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
          ? "V0.3受控词库加载失败。"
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
      version: "V0.5B",
      model: successfulResult?.model || "deepseek-v4-flash",
      terminology_version: successfulResult?.analysis?.terminology_version || "V0.3",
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
  const keyFieldTechnologies = new Map();
  const frontierTechnologies = new Map();
  const keyRelations = [];
  const frontierRelations = [];
  const relationKeys = {
    keyField: new Set(),
    frontier: new Set()
  };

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
      review_candidates: analysis.review_candidates || {
        key_field_technologies: [],
        frontier_technologies: []
      },
      rejected_candidates: Array.isArray(analysis.rejected_candidates)
        ? analysis.rejected_candidates.map(candidate => ({ ...candidate }))
        : []
    });

    collectGraphTechnologies({
      productId,
      sourceFile,
      technologies: analysis.key_field_technologies,
      technologyMap: keyFieldTechnologies,
      relations: keyRelations,
      relationSet: relationKeys.keyField
    });
    collectGraphTechnologies({
      productId,
      sourceFile,
      technologies: analysis.frontier_technologies,
      technologyMap: frontierTechnologies,
      relations: frontierRelations,
      relationSet: relationKeys.frontier
    });
  });

  return {
    metadata: {
      mode: "real",
      source_document_count: coreProducts.length,
      generated_at: new Date().toISOString()
    },
    core_products: coreProducts,
    key_field_technologies: [...keyFieldTechnologies.values()],
    frontier_technologies: [...frontierTechnologies.values()],
    product_key_technology_relations: keyRelations,
    product_frontier_relations: frontierRelations
  };
}

function collectGraphTechnologies({
  productId,
  sourceFile,
  technologies,
  technologyMap,
  relations,
  relationSet
}) {
  const records = Array.isArray(technologies) ? technologies : [];
  records.forEach(technology => {
    if (!technology?.technology_name || !technology?.sector) return;
    const technologyKey = technologyGraphKey(technology);
    if (!technologyMap.has(technologyKey)) {
      technologyMap.set(technologyKey, {
        number: technology.number,
        technology_name: technology.technology_name,
        sector: technology.sector
      });
    }

    const relationKey = `${productId}::${technologyKey}`;
    if (relationSet.has(relationKey)) return;
    relationSet.add(relationKey);
    relations.push({
      product_id: productId,
      technology_key: technologyKey,
      source_file: sourceFile,
      evidence: cloneEvidence(technology.evidence),
      match_score: technology.match_score,
      decision_reason: technology.decision_reason
    });
  });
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

  if (state.mode !== "example") {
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
  }
  return { productCount: 0 };
}

function hasRealGraphResults() {
  return state.files.some(item =>
    GRAPH_ELIGIBLE_AI_STATUSES.has(item.aiStatus)
      && Boolean(item.aiResult?.analysis?.core_product)
  );
}

async function showExampleGraph() {
  if (hasRealGraphResults()) {
    setTaskMessage("当前已有真实任务书分析图谱。为避免示例与真实数据混淆，请清空当前任务后再查看示例图谱。", "warning");
    return;
  }
  if (state.directFileMode) {
    dom.graphDescription.textContent = "示例数据加载失败：请使用VS Code的Live Server打开页面";
    setTaskMessage("示例图谱无法在本地文件模式下加载，请使用Live Server打开index.html，并确认地址以http://开头。", "warning");
    return;
  }

  try {
    const [sample] = await Promise.all([loadExampleData(), ensureControlledTerminology()]);
    validateExampleGraphData(sample);
    state.mode = "example";
    state.graphStatus = "示例模式";
    state.graphData = sample;
    state.activeGraphView = GRAPH_VIEW_KEY;
    renderActiveGraph();
    updateTaskStatus();
    setTaskMessage("已加载示例图谱。当前为示例数据，非上传任务书分析结果。");
  } catch (error) {
    console.error(error);
    dom.graphDescription.textContent = "示例图谱加载失败";
    setTaskMessage("示例图谱加载失败，请检查本地演示服务和示例数据。", "warning");
  }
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
  state.activeGraphView = GRAPH_VIEW_KEY;
  dom.fileInput.value = "";
  renderFileList();
  renderEmptyResults();
  updateTaskStatus();
  setTaskMessage("当前任务已清空。可重新添加Word任务书。");
}

function renderEmptyResults(modeLabel = "空状态") {
  updateGraphViewControls();
  setResultCounts(0, 0);
  dom.kgSvg.replaceChildren();
  resetGraphViewport();
  dom.graphEmptyState.hidden = false;
  dom.exampleNotice.hidden = true;
  dom.graphDescription.textContent = `${getActiveGraphConfig().title}视图 · 核心产品与受控技术知识库的二维关联视图`;
  dom.displayMode.textContent = modeLabel;
  dom.detailBox.textContent = "当前暂无分析结果。";
  dom.jsonBox.textContent = "{}";
}

function switchGraphView(viewName) {
  if (!GRAPH_VIEW_CONFIG[viewName]) return;
  state.activeGraphView = viewName;
  clearGraphHighlight();
  if (state.graphData) renderActiveGraph();
  else renderEmptyResults();
}

function getActiveGraphConfig() {
  return GRAPH_VIEW_CONFIG[state.activeGraphView];
}

function updateGraphViewControls() {
  const config = getActiveGraphConfig();
  const isKeyView = state.activeGraphView === GRAPH_VIEW_KEY;
  dom.keyTechnologyViewButton.classList.toggle("active", isKeyView);
  dom.keyTechnologyViewButton.setAttribute("aria-pressed", String(isKeyView));
  dom.frontierViewButton.classList.toggle("active", !isKeyView);
  dom.frontierViewButton.setAttribute("aria-pressed", String(!isKeyView));
  dom.technologyCountLabel.textContent = config.technologyLabel;
  renderGraphLegend(config);
}

function renderGraphLegend(config) {
  dom.graphLegend.replaceChildren();
  dom.graphSectorLegend.replaceChildren();

  config.sectors.forEach((sector, index) => {
    const color = config.colors[index];
    const legend = document.createElement("span");
    const dot = document.createElement("i");
    dot.style.backgroundColor = color;
    legend.append(dot, document.createTextNode(sector));
    dom.graphLegend.appendChild(legend);

    const detailLegend = document.createElement("span");
    detailLegend.textContent = sector;
    detailLegend.style.setProperty("--legend-color", color);
    dom.graphSectorLegend.appendChild(detailLegend);
  });
}

function renderActiveGraph() {
  const data = state.graphData;
  const config = getActiveGraphConfig();
  const products = Array.isArray(data?.core_products) ? data.core_products : [];
  const relations = Array.isArray(data?.[config.relationKey]) ? data[config.relationKey] : [];
  const relatedTechnologyKeys = new Set(relations.map(item => item.technology_key));
  const technologies = deduplicateTechnologies(data?.[config.collectionKey] || [])
    .filter(item => relatedTechnologyKeys.has(technologyGraphKey(item)));

  updateGraphViewControls();
  setResultCounts(products.length, technologies.length);
  drawRadialGraph({ products, technologies, relations, config });
  dom.graphEmptyState.hidden = true;
  dom.exampleNotice.hidden = state.mode !== "example";
  const realDocumentCount = data?.metadata?.source_document_count || products.length;
  dom.graphDescription.textContent = state.mode === "real"
    ? `当前展示${realDocumentCount}份可入图任务书分析结果 · ${config.title}视图`
    : `${config.title}视图 · 核心产品与受控技术知识库的二维关联视图`;
  dom.displayMode.textContent = `${state.mode === "example" ? "示例图谱" : "任务分析结果"} · ${config.title}`;
  dom.detailBox.textContent = "点击核心产品或技术节点查看关联信息。";
  dom.jsonBox.textContent = JSON.stringify({
    mode: state.mode,
    active_view: state.activeGraphView,
    core_products: products,
    technologies,
    relations
  }, null, 2);
}

function setResultCounts(productCount, technologyCount) {
  document.getElementById("mProduct").textContent = productCount;
  dom.mTechnology.textContent = technologyCount;
}

function drawRadialGraph({ products, technologies, relations, config }) {
  const svg = dom.kgSvg;
  svg.replaceChildren();
  resetGraphViewport();

  const centerX = 480;
  const centerY = 410;
  drawTechnologySectors(svg, centerX, centerY, config);
  svg.append(
    createSvgElement("circle", { cx: centerX, cy: centerY, r: 125, class: "ring-line product-ring" }),
    createSvgElement("circle", { cx: centerX, cy: centerY, r: 305, class: "ring-line technology-ring" })
  );

  const productPositions = createProductPositions(products, centerX, centerY, 125);
  const technologyPositions = createTechnologyPositions(technologies, centerX, centerY, config);
  const productMap = new Map(productPositions.map(position => [position.item.product_id, position]));
  const technologyMap = new Map(technologyPositions.map(position => [technologyGraphKey(position.item), position]));

  relations.forEach((relation, index) => {
    const source = productMap.get(relation.product_id);
    const target = technologyMap.get(relation.technology_key);
    if (!source || !target) return;
    svg.appendChild(createRelationshipEdge(source, target, relation, index));
  });

  productPositions.forEach(position => {
    svg.appendChild(makeGraphNode(position, {
      type: "product",
      color: getCss("--product"),
      viewTitle: config.title
    }));
  });
  technologyPositions.forEach(position => {
    const sectorIndex = config.sectors.indexOf(position.item.sector);
    svg.appendChild(makeGraphNode(position, {
      type: "technology",
      color: config.colors[sectorIndex],
      viewTitle: config.title
    }));
  });
}

function drawTechnologySectors(svg, centerX, centerY, config) {
  const sectorSize = 360 / config.sectors.length;
  config.sectors.forEach((sector, index) => {
    const start = -90 + index * sectorSize;
    const end = start + sectorSize;
    const color = config.colors[index];
    svg.appendChild(createSvgElement("path", {
      d: describeAnnularSector(centerX, centerY, 230, 395, start, end),
      class: "technology-sector",
      fill: hexToRgba(color, 0.11),
      stroke: hexToRgba(color, 0.42)
    }));
    const labelPosition = polar(centerX, centerY, 368, start + sectorSize / 2);
    const label = createSvgText(labelPosition.x, labelPosition.y + 5, sector, "sector-label");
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

function createTechnologyPositions(technologies, centerX, centerY, config) {
  const positions = [];
  const sectorSize = 360 / config.sectors.length;
  config.sectors.forEach((sector, sectorIndex) => {
    const sectorItems = technologies.filter(item => item.sector === sector);
    const sectorStart = -90 + sectorIndex * sectorSize;
    sectorItems.forEach((item, itemIndex) => {
      const angle = sectorStart + sectorSize * ((itemIndex + 1) / (sectorItems.length + 1));
      const radius = sectorItems.length > 3 ? 286 + (itemIndex % 2) * 38 : 305;
      positions.push({ ...polar(centerX, centerY, radius, angle), angle, item });
    });
  });
  return positions;
}

function createRelationshipEdge(source, target, relation, index) {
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
    "data-product-id": relation.product_id,
    "data-technology-key": relation.technology_key
  });
  return edge;
}

function makeGraphNode(position, { type, color, viewTitle }) {
  const isProduct = type === "product";
  const nodeKey = isProduct ? position.item.product_id : technologyGraphKey(position.item);
  const fullName = isProduct ? position.item.name : position.item.technology_name;
  const group = createSvgElement("g", {
    class: `node graph-node ${isProduct ? "product-node" : "technology-node"}`,
    "data-node-type": type,
    "data-node-key": nodeKey
  });
  const circle = createSvgElement("circle", {
    cx: position.x,
    cy: position.y,
    r: isProduct ? 24 : 17,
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
    } else {
      highlightTechnology(nodeKey);
      showTechnologyDetail(position.item, viewTitle);
    }
  });
  return group;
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
    "关键领域技术",
    getProductTechnologies(product.product_id, "key_field_technologies", "product_key_technology_relations")
  );
  appendTechnologyTags(
    content,
    "共性前沿技术",
    getProductTechnologies(product.product_id, "frontier_technologies", "product_frontier_relations")
  );
  dom.detailBox.replaceChildren(content);
}

function showTechnologyDetail(technology, viewTitle) {
  const content = createNodeDetailHeader(technology.technology_name, viewTitle);
  const sector = document.createElement("span");
  sector.className = "node-sector-badge";
  sector.textContent = technology.sector;
  content.appendChild(sector);

  const products = new Map((state.graphData?.core_products || []).map(item => [item.product_id, item]));
  const relations = getActiveRelations().filter(
    item => item.technology_key === technologyGraphKey(technology)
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

function getProductTechnologies(productId, technologyCollectionKey, relationCollectionKey) {
  const technologies = new Map(
    (state.graphData?.[technologyCollectionKey] || []).map(item => [technologyGraphKey(item), item])
  );
  return (state.graphData?.[relationCollectionKey] || [])
    .filter(item => item.product_id === productId)
    .map(item => technologies.get(item.technology_key))
    .filter(Boolean);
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
    tag.textContent = technology.technology_name;
    tag.title = `${technology.sector}｜${technology.technology_name}`;
    tags.appendChild(tag);
  });
  section.append(heading, tags);
  container.appendChild(section);
}

function highlightProduct(productId) {
  const relations = getActiveRelations();
  const technologyKeys = new Set(relations.filter(item => item.product_id === productId).map(item => item.technology_key));
  applyGraphHighlight(new Set([productId]), technologyKeys);
}

function highlightTechnology(technologyKey) {
  const relations = getActiveRelations();
  const productIds = new Set(relations.filter(item => item.technology_key === technologyKey).map(item => item.product_id));
  applyGraphHighlight(productIds, new Set([technologyKey]));
}

function getActiveRelations() {
  const relationKey = getActiveGraphConfig().relationKey;
  return Array.isArray(state.graphData?.[relationKey]) ? state.graphData[relationKey] : [];
}

function applyGraphHighlight(productIds, technologyKeys) {
  dom.kgSvg.querySelectorAll(".graph-node").forEach(node => {
    const active = node.dataset.nodeType === "product"
      ? productIds.has(node.dataset.nodeKey)
      : technologyKeys.has(node.dataset.nodeKey);
    node.classList.toggle("is-highlighted", active);
    node.classList.toggle("is-muted", !active);
  });
  dom.kgSvg.querySelectorAll(".relationship-edge").forEach(edge => {
    const active = productIds.has(edge.dataset.productId) && technologyKeys.has(edge.dataset.technologyKey);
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
  if (state.graphData) dom.detailBox.textContent = "点击核心产品或技术节点查看关联信息。";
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

function deduplicateTechnologies(technologies) {
  const unique = new Map();
  technologies.forEach(item => {
    const key = technologyGraphKey(item);
    if (!unique.has(key)) unique.set(key, item);
  });
  return [...unique.values()];
}

function technologyGraphKey(technology) {
  return `${technology.sector}::${technology.technology_name}`;
}

function validateExampleGraphData(data) {
  const products = Array.isArray(data.core_products) ? data.core_products : [];
  const productIds = new Set(products.map(item => item.product_id));
  if (!products.length || productIds.size !== products.length) throw new Error("示例核心产品数据无效。");

  validateExampleTechnologySet(
    data.key_field_technologies,
    data.product_key_technology_relations,
    state.keyFieldTechnologies,
    KEY_TECHNOLOGY_SECTOR_ORDER,
    productIds
  );
  validateExampleTechnologySet(
    data.frontier_technologies,
    data.product_frontier_relations,
    state.frontierTechnologies,
    FRONTIER_SECTOR_ORDER,
    productIds
  );
}

function validateExampleTechnologySet(technologies, relations, controlledTerms, allowedSectors, productIds) {
  if (!Array.isArray(technologies) || !Array.isArray(relations)) throw new Error("示例技术关系结构不完整。");
  const controlled = new Set(controlledTerms.map(item => `${item.number}::${item.sector}::${item.technology_name}`));
  const technologyKeys = new Set();
  technologies.forEach(item => {
    if (!allowedSectors.includes(item.sector)) throw new Error(`示例技术sector无效：${item.sector}`);
    if (!controlled.has(`${item.number}::${item.sector}::${item.technology_name}`)) {
      throw new Error(`示例技术不在V0.3受控词库中：${item.technology_name}`);
    }
    technologyKeys.add(technologyGraphKey(item));
  });
  relations.forEach(item => {
    if (!productIds.has(item.product_id) || !technologyKeys.has(item.technology_key)) {
      throw new Error("示例产品—技术关系引用无效。");
    }
  });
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
  if (state.keyFieldTechnologies.length && state.frontierTechnologies.length) return;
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
  if (!Array.isArray(aiData.key_field_technologies) || !Array.isArray(aiData.frontier_technologies)) {
    throw new Error("AI读取视图数据结构不完整。");
  }

  state.keyFieldTechnologies = aiData.key_field_technologies;
  state.frontierTechnologies = aiData.frontier_technologies;
}

async function primeKnowledgeCounts() {
  try {
    await ensureControlledTerminology();
    dom.domainLibraryCount.textContent = `${state.keyFieldTechnologies.length} 项`;
    dom.frontierLibraryCount.textContent = `${state.frontierTechnologies.length} 项`;
  } catch (error) {
    console.error(error);
    dom.domainLibraryCount.textContent = "加载失败";
    dom.frontierLibraryCount.textContent = "加载失败";
  }
}

async function loadExampleData() {
  if (state.sampleData) return state.sampleData;
  const response = await fetch(SAMPLE_DATA_URL);
  if (!response.ok) throw new Error(`示例数据加载失败：${response.status}`);
  state.sampleData = await response.json();
  return state.sampleData;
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
