"use strict";

const MAX_FILES = 50;
const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;
const AI_CONCURRENCY_LIMIT = 2;
const DOCUMENT_PARSE_URL = "http://127.0.0.1:5000/api/documents/parse";
const AI_READ_VIEW_URL = "./data/terminology/ai_read_view_v0_3.json";
const SAMPLE_DATA_URL = "./data.json";

const KEY_TECHNOLOGY_SECTOR_ORDER = ["人工智能", "物联网", "工业互联网", "元宇宙", "区块链", "绿色技术"];
const FRONTIER_SECTOR_ORDER = ["工业化", "绿碳化", "数智化"];
const GRAPH_VIEW_KEY = "keyField";
const GRAPH_VIEW_FRONTIER = "frontier";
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
    parseDrawerTotal: document.getElementById("parseDrawerTotal"),
    parseDrawerPending: document.getElementById("parseDrawerPending"),
    parseDrawerSuccess: document.getElementById("parseDrawerSuccess"),
    parseDrawerFailure: document.getElementById("parseDrawerFailure"),
    parseStatusList: document.getElementById("parseStatusList"),
    fieldDetailFileName: document.getElementById("fieldDetailFileName"),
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
  dom.aiSuccessCount.textContent = aiStats.success;
  dom.aiNoProductCount.textContent = aiStats.noProduct;
  dom.aiFailureCount.textContent = aiStats.failed;
  const taskLocked = state.isParsing || state.isAnalyzing;
  dom.startParsingButton.disabled = taskLocked;
  dom.deepAnalysisButton.disabled = taskLocked;
  dom.addWordButton.disabled = taskLocked;
  dom.clearFilesButton.disabled = taskLocked;
  dom.clearTaskButton.disabled = taskLocked;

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
    else if (item.aiStatus === "no_product") current.noProduct += 1;
    else if (item.aiStatus === "failed") current.failed += 1;
    else current.pending += 1;
    return current;
  }, {
    total: state.files.length,
    pending: 0,
    analyzing: 0,
    success: 0,
    noProduct: 0,
    failed: 0,
    completed: 0
  });
  stats.completed = stats.success + stats.noProduct + stats.failed;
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
    const aiStatus = document.createElement("p");
    aiStatus.textContent = `AI分析：${formatAiStatus(item)}`;
    card.append(header, fields, message, aiStatus);
    fragment.appendChild(card);
  });

  dom.parseStatusList.appendChild(fragment);
}

function formatAiStatus(item) {
  const labels = {
    pending: item.parseStatus === "success" ? "等待深度分析" : "等待Word解析完成",
    analyzing: "正在分析",
    success: "分析成功",
    no_product: "未识别核心产品",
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
  dom.fieldDetailFileName.textContent = item.file.name;
  dom.fieldDetailName.textContent = fieldLabel;
  dom.fieldDetailContent.textContent = content;
  openDialog("fieldDetailDialog");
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

  const totalBytes = state.files.reduce((sum, item) => sum + item.file.size, 0);
  if (totalBytes > MAX_UPLOAD_BYTES) {
    setTaskMessage("本次上传总大小超过200MB限制。", "warning");
    return;
  }

  state.isParsing = true;
  state.apiStatus = "连接中";
  state.files.forEach(item => {
    item.parseStatus = "parsing";
    item.parsedFields = emptyParsedFields();
    item.parseMessage = "正在通过本地Python服务解析";
    item.parseResult = null;
    resetFileAiState(item, "等待Word解析完成");
  });
  renderFileList();
  updateTaskStatus();
  renderParseStatus();
  setTaskMessage(`正在解析${state.files.length}份Word任务书，请稍候。`);

  const formData = new FormData();
  state.files.forEach(item => formData.append("files", item.file, item.file.name));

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
    state.files.forEach(item => applyDocumentResult(
      item,
      documentsByName.get(item.file.name.toLocaleLowerCase("zh-CN"))
    ));
    state.apiStatus = "已连接";
    setTaskMessage(`解析完成：成功${payload.success_count}份，失败${payload.failed_count}份。`, payload.failed_count ? "warning" : "normal");
  } catch (error) {
    console.error(error);
    state.apiStatus = "连接失败";
    state.files.forEach(item => {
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
    aiResult: null
  };
}

function resetFileAiState(item, message = "等待AI分析") {
  item.aiStatus = "pending";
  item.aiMessage = message;
  item.aiResult = null;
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

function startDeepAnalysis() {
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
  setTaskMessage(`已准备${pendingFiles.length}份待分析任务书；后续将按并发${AI_CONCURRENCY_LIMIT}逐份处理，AI服务尚未接入。`, "warning");
}

async function showExampleGraph() {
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
  dom.graphDescription.textContent = `${config.title}视图 · 核心产品与受控技术知识库的二维关联视图`;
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
  const title = document.createElement("b");
  title.textContent = product.name;
  const text = document.createElement("span");
  text.textContent = product.desc || "暂无说明";
  dom.detailBox.replaceChildren(title, document.createElement("br"), text);
}

function showTechnologyDetail(technology, viewTitle) {
  const title = document.createElement("b");
  title.textContent = technology.technology_name;
  const sector = document.createElement("span");
  sector.textContent = `sector：${technology.sector}`;
  const view = document.createElement("span");
  view.textContent = `当前所属视图：${viewTitle}`;
  dom.detailBox.replaceChildren(title, document.createElement("br"), sector, document.createElement("br"), view);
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
