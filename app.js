"use strict";

const MAX_FILES = 10;
const AI_READ_VIEW_URL = "./data/terminology/ai_read_view_v0_2.json";
const DOMAIN_SOURCE_URL = "./data/terminology/professional_domains_app2026q3.json";
const SAMPLE_DATA_URL = "./data.json";

const CATEGORY_PRODUCT = "核心产品";
const CATEGORY_DOMAIN = "专业技术领域";
const CATEGORY_FRONTIER = "共性科学前沿技术";
const CATEGORY_ORDER = [CATEGORY_PRODUCT, CATEGORY_DOMAIN, CATEGORY_FRONTIER];

const state = {
  files: [],
  apiStatus: "未接入",
  graphStatus: "等待生成",
  mode: "empty",
  directFileMode: window.location.protocol === "file:",
  sampleData: null,
  terminologyPromise: null,
  professionalDomains: [],
  frontierTerms: [],
  engineeringFieldNames: new Map()
};

let dom = {};

document.addEventListener("DOMContentLoaded", initializeApp);

function initializeApp() {
  dom = {
    addWordButton: document.getElementById("addWordButton"),
    fileInput: document.getElementById("fileInput"),
    fileManagerButton: document.getElementById("fileManagerButton"),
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
    parseDrawerTotal: document.getElementById("parseDrawerTotal"),
    parseDrawerPending: document.getElementById("parseDrawerPending"),
    parseDrawerSuccess: document.getElementById("parseDrawerSuccess"),
    parseDrawerFailure: document.getElementById("parseDrawerFailure"),
    parseStatusList: document.getElementById("parseStatusList"),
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
    displayMode: document.getElementById("displayMode"),
    kgSvg: document.getElementById("kgSvg"),
    detailBox: document.getElementById("detailBox"),
    jsonBox: document.getElementById("jsonBox")
  };

  dom.addWordButton.addEventListener("click", () => dom.fileInput.click());
  dom.fileInput.addEventListener("change", handleFileSelection);
  dom.fileManagerButton.addEventListener("click", openFileManager);
  dom.parseStatusButton.addEventListener("click", openParseStatus);
  dom.deepAnalysisButton.addEventListener("click", startDeepAnalysis);
  dom.clearTaskButton.addEventListener("click", clearCurrentTask);
  dom.clearFilesButton.addEventListener("click", clearAllFiles);
  dom.sampleGraphButton.addEventListener("click", showExampleGraph);
  dom.domainLibraryButton.addEventListener("click", loadProfessionalDomains);
  dom.frontierLibraryButton.addEventListener("click", loadFrontierTerms);
  dom.domainSearch.addEventListener("input", () => filterKnowledgeEntries("domain", dom.domainSearch.value));
  dom.frontierSearch.addEventListener("input", () => filterKnowledgeEntries("frontier", dom.frontierSearch.value));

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

    if (state.files.some(item => item.file.name === file.name && item.file.size === file.size)) {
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
      parseMessage: "等待解析服务接入"
    });
    added += 1;
  });

  event.target.value = "";
  renderFileList();
  updateTaskStatus();

  const notes = [];
  if (added) notes.push(`已添加${added}份Word任务书。`);
  if (duplicates) notes.push(`${duplicates}份同名同大小文件已忽略。`);
  if (rejected) notes.push(`${rejected}份非.docx文件已拒绝。`);
  if (overflow) notes.push(`${overflow}份文件因超过10份上限未加入。`);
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
    removeButton.addEventListener("click", () => removeFile(item.id));

    info.append(name, metadata);
    row.append(info, removeButton);
    fragment.appendChild(row);
  });
  dom.fileList.appendChild(fragment);
}

function removeFile(fileId) {
  state.files = state.files.filter(item => item.id !== fileId);
  renderFileList();
  updateTaskStatus();
  setTaskMessage(`已删除文件，当前保留${state.files.length}份任务书。`);
}

function clearAllFiles() {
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
  dom.selectedFileCount.textContent = fileCount;
  dom.pendingFileCount.textContent = parseStats.pending;
  dom.apiStatus.textContent = state.apiStatus;
  dom.graphStatus.textContent = state.graphStatus;
  dom.fileSummaryTitle.textContent = `已添加 ${fileCount} 份任务书`;
  dom.fileSummaryDetail.textContent = fileCount ? "文件已就绪，等待解析服务" : "文件仅暂存在浏览器内存中";
  dom.parseStatusLabel.textContent = fileCount ? "等待解析" : "等待文件";
  dom.parsePendingCount.textContent = parseStats.pending;
  dom.parseSuccessCount.textContent = parseStats.success;
  dom.parseFailureCount.textContent = parseStats.failed;

  const parseDialog = document.getElementById("parseStatusDialog");
  if (parseDialog.open) renderParseStatus();
}

function getParseStats() {
  return state.files.reduce((stats, item) => {
    if (item.parseStatus === "success") stats.success += 1;
    else if (item.parseStatus === "failed") stats.failed += 1;
    else stats.pending += 1;
    return stats;
  }, { total: state.files.length, pending: 0, success: 0, failed: 0 });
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
    ["projectName", "项目名称"],
    ["researchPurpose", "研究目的"],
    ["assessmentTargets", "考核指标"],
    ["technicalRoute", "技术路线"]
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
    status.textContent = item.parseStatus === "success" ? "解析成功" : item.parseStatus === "failed" ? "解析失败" : "待处理";
    header.append(name, status);

    const fields = document.createElement("div");
    fields.className = "parsed-field-list";
    fieldLabels.forEach(([fieldKey, label]) => {
      const row = document.createElement("span");
      row.textContent = `${label}：${item.parsedFields[fieldKey] ? "已识别" : "—"}`;
      fields.appendChild(row);
    });

    const message = document.createElement("p");
    message.textContent = `提示：${item.parseMessage}`;
    card.append(header, fields, message);
    fragment.appendChild(card);
  });

  dom.parseStatusList.appendChild(fragment);
}

async function loadProfessionalDomains() {
  openDialog("domainLibraryDialog");
  dom.domainSearch.value = "";
  dom.domainMatchCount.textContent = "正在加载…";
  dom.domainLibraryList.innerHTML = '<p class="empty-list-message">正在读取受控术语数据…</p>';

  try {
    await ensureControlledTerminology();
    renderDomainLibrary(state.professionalDomains);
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
    renderFrontierLibrary(state.frontierTerms);
  } catch (error) {
    showKnowledgeLoadFailure("frontier", error);
  }
}

function showKnowledgeLoadFailure(kind, error) {
  console.error(error);
  const isDomain = kind === "domain";
  const matchElement = isDomain ? dom.domainMatchCount : dom.frontierMatchCount;
  const listElement = isDomain ? dom.domainLibraryList : dom.frontierLibraryList;
  const baseMessage = isDomain ? "专业技术领域库加载失败。" : "共性科学前沿技术库加载失败。";
  const runtimeHelp = state.directFileMode
    ? "请使用VS Code的Live Server打开index.html，并确认浏览器地址以http://开头。"
    : "请检查受控术语JSON是否可访问。";
  matchElement.textContent = "加载失败";
  listElement.innerHTML = `<p class="load-error">${baseMessage}<br>${runtimeHelp}</p>`;
}

function filterKnowledgeEntries(kind, query) {
  const keyword = query.trim().toLowerCase();

  if (kind === "domain") {
    const matches = state.professionalDomains.filter(item => {
      const content = [item.domain_name, item.domain_id, ...(item.aliases || [])].join(" ").toLowerCase();
      return content.includes(keyword);
    });
    renderDomainLibrary(matches);
    return;
  }

  const matches = state.frontierTerms.filter(item => {
    const fieldName = state.engineeringFieldNames.get(item.engineering_field_id) || item.engineering_field_id;
    const typeName = getFrontierTypeName(item.frontier_type);
    return [item.official_name_cn, item.official_term_id, item.engineering_field_id, fieldName, typeName]
      .join(" ")
      .toLowerCase()
      .includes(keyword);
  });
  renderFrontierLibrary(matches);
}

function renderDomainLibrary(entries) {
  dom.domainMatchCount.textContent = `匹配 ${entries.length} / ${state.professionalDomains.length} 项`;
  dom.domainLibraryList.replaceChildren();

  if (!entries.length) {
    dom.domainLibraryList.innerHTML = '<p class="empty-list-message">没有匹配的专业技术领域。</p>';
    return;
  }

  const fragment = document.createDocumentFragment();
  entries.forEach(item => {
    const entry = document.createElement("div");
    entry.className = "term-item";
    const title = document.createElement("strong");
    title.textContent = item.domain_name;
    const aliases = document.createElement("span");
    aliases.textContent = item.aliases?.length ? `别名：${item.aliases.join("、")}` : "暂无别名";
    entry.append(title, aliases);
    fragment.appendChild(entry);
  });
  dom.domainLibraryList.appendChild(fragment);
}

function renderFrontierLibrary(entries) {
  dom.frontierMatchCount.textContent = `匹配 ${entries.length} / ${state.frontierTerms.length} 项`;
  dom.frontierLibraryList.replaceChildren();

  if (!entries.length) {
    dom.frontierLibraryList.innerHTML = '<p class="empty-list-message">没有匹配的共性科学前沿技术。</p>';
    return;
  }

  const groups = new Map();
  entries.forEach(item => {
    const key = `${item.engineering_field_id}|${item.frontier_type}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  });

  [...groups.entries()].sort(([left], [right]) => left.localeCompare(right)).forEach(([groupKey, items]) => {
    const [fieldId, frontierType] = groupKey.split("|");
    const group = document.createElement("section");
    group.className = "term-group";
    const heading = document.createElement("h3");
    const fieldName = state.engineeringFieldNames.get(fieldId) || fieldId;
    heading.textContent = `${fieldId} ${fieldName} · ${getFrontierTypeName(frontierType)}（${items.length}）`;
    group.appendChild(heading);

    items.forEach(item => {
      const entry = document.createElement("div");
      entry.className = "term-item compact-term";
      const title = document.createElement("strong");
      title.textContent = item.official_name_cn;
      const identifier = document.createElement("span");
      identifier.textContent = item.official_term_id;
      entry.append(title, identifier);
      group.appendChild(entry);
    });
    dom.frontierLibraryList.appendChild(group);
  });
}

function startDeepAnalysis() {
  if (!state.files.length) {
    setTaskMessage("请先添加Word任务书。", "warning");
    return;
  }

  setTaskMessage("文件解析及AI深度分析服务尚未接入，当前任务书仍处于待处理状态。", "warning");
}

async function showExampleGraph() {
  if (state.directFileMode) {
    dom.graphDescription.textContent = "示例数据加载失败：请使用VS Code的Live Server打开页面";
    setTaskMessage("示例图谱无法在本地文件模式下加载，请使用Live Server打开index.html，并确认地址以http://开头。", "warning");
    return;
  }

  try {
    const [sample] = await Promise.all([loadExampleData(), ensureControlledTerminology()]);
    const sourceCategories = Object.values(sample.categories || {});
    const domainItems = state.professionalDomains.slice(0, 4).map(item => ({
      name: item.domain_name,
      desc: "示例模式引用的院内专业技术领域。"
    }));
    const frontierItems = state.frontierTerms
      .filter(item => item.engineering_field_id === "ENG05")
      .slice(0, 5)
      .map(item => ({
        name: item.official_name_cn,
        desc: `${getFrontierTypeName(item.frontier_type)} · ${item.official_term_id}`
      }));

    const exampleData = {
      categories: {
        [CATEGORY_PRODUCT]: sourceCategories[0] || [],
        [CATEGORY_DOMAIN]: domainItems,
        [CATEGORY_FRONTIER]: frontierItems
      }
    };

    state.mode = "example";
    state.graphStatus = "示例模式";
    renderGraphData(exampleData);
    updateTaskStatus();
    dom.graphDescription.textContent = "三层同心圆示例 · 非任务书分析结果";
    setTaskMessage("已加载示例图谱。当前为示例数据，非上传任务书分析结果。");
  } catch (error) {
    console.error(error);
    dom.graphDescription.textContent = "示例图谱加载失败";
    setTaskMessage("示例图谱加载失败，请检查本地演示服务和示例数据。", "warning");
  }
}

function clearCurrentTask() {
  if (!window.confirm("确认清空当前任务吗？已选文件和当前图谱状态将被清除。")) return;

  state.files = [];
  state.mode = "empty";
  state.apiStatus = "未接入";
  state.graphStatus = "等待生成";
  dom.fileInput.value = "";
  renderFileList();
  renderEmptyResults();
  updateTaskStatus();
  setTaskMessage("当前任务已清空。可重新添加Word任务书。");
}

function renderEmptyResults(modeLabel = "空状态") {
  setResultCounts(0, 0, 0);
  dom.kgSvg.replaceChildren();
  dom.graphEmptyState.hidden = false;
  dom.exampleNotice.hidden = true;
  dom.graphDescription.textContent = modeLabel === "空状态" ? "等待任务书分析结果" : modeLabel;
  dom.displayMode.textContent = modeLabel;
  dom.detailBox.textContent = "当前暂无分析结果。";
  dom.jsonBox.textContent = "{}";
}

function renderGraphData(data) {
  const productCount = getCategoryItems(data, CATEGORY_PRODUCT).length;
  const domainCount = getCategoryItems(data, CATEGORY_DOMAIN).length;
  const frontierCount = getCategoryItems(data, CATEGORY_FRONTIER).length;
  setResultCounts(productCount, domainCount, frontierCount);
  drawConcentricGraph(data);
  dom.graphEmptyState.hidden = true;
  dom.exampleNotice.hidden = state.mode !== "example";
  dom.displayMode.textContent = state.mode === "example" ? "示例图谱" : "任务分析结果";
  dom.detailBox.textContent = "点击同心圆中的节点，可查看该知识单元的说明。";
  dom.jsonBox.textContent = JSON.stringify({ mode: state.mode, ...data }, null, 2);
}

function setResultCounts(productCount, domainCount, frontierCount) {
  document.getElementById("mProduct").textContent = productCount;
  document.getElementById("mDomain").textContent = domainCount;
  document.getElementById("mFrontier").textContent = frontierCount;
}

function drawConcentricGraph(data) {
  const svg = dom.kgSvg;
  svg.replaceChildren();

  const centerX = 480;
  const centerY = 410;
  const layerConfig = [
    { category: CATEGORY_PRODUCT, radius: 112, color: getCss("--product") },
    { category: CATEGORY_DOMAIN, radius: 220, color: getCss("--domain") },
    { category: CATEGORY_FRONTIER, radius: 320, color: getCss("--frontier") }
  ];

  drawDirectionSectors(svg, centerX, centerY);

  layerConfig.forEach(layer => {
    svg.appendChild(createSvgElement("circle", {
      cx: centerX,
      cy: centerY,
      r: layer.radius,
      class: "ring-line"
    }));
  });

  const positionsByCategory = new Map();
  layerConfig.forEach((layer, layerIndex) => {
    const items = getCategoryItems(data, layer.category);
    const positions = createLayerPositions(items, centerX, centerY, layer.radius, layerIndex);
    positionsByCategory.set(layer.category, positions);
  });

  drawLayerConnections(
    svg,
    positionsByCategory.get(CATEGORY_PRODUCT),
    positionsByCategory.get(CATEGORY_DOMAIN),
    "product-domain-edge"
  );
  drawLayerConnections(
    svg,
    positionsByCategory.get(CATEGORY_DOMAIN),
    positionsByCategory.get(CATEGORY_FRONTIER),
    "domain-frontier-edge"
  );

  const centerNode = createSvgElement("g", { class: "center-node node" });
  centerNode.append(
    createSvgElement("circle", { cx: centerX, cy: centerY, r: 54, class: "center-disc" }),
    createSvgText(centerX, centerY - 4, "科研成果", "center-main"),
    createSvgText(centerX, centerY + 18, "汇总", "center-sub")
  );
  centerNode.addEventListener("click", () => showNodeDetail("科研成果汇总", "多份任务书分析结果的汇总入口。"));
  svg.appendChild(centerNode);

  layerConfig.forEach(layer => {
    positionsByCategory.get(layer.category).forEach(position => {
      svg.appendChild(makeRingNode(position, layer.color, centerX, centerY));
    });
  });
}

function drawDirectionSectors(svg, centerX, centerY) {
  const sectors = [
    { start: -210, end: -90, labelAngle: -150, label: "工业化", className: "sector-industrial" },
    { start: -90, end: 30, labelAngle: -30, label: "数智化", className: "sector-digital" },
    { start: 30, end: 150, labelAngle: 90, label: "绿碳化", className: "sector-green" }
  ];

  sectors.forEach(sector => {
    svg.appendChild(createSvgElement("path", {
      d: describeAnnularSector(centerX, centerY, 340, 400, sector.start, sector.end),
      class: `direction-sector ${sector.className}`
    }));
    const labelPosition = polar(centerX, centerY, 370, sector.labelAngle);
    svg.appendChild(createSvgText(labelPosition.x, labelPosition.y + 7, sector.label, "sector-label"));
  });
}

function createLayerPositions(items, centerX, centerY, radius, layerIndex) {
  if (!items.length) return [];
  const startAngle = -90 + layerIndex * 18;
  return items.map((item, index) => {
    const angle = startAngle + (360 / items.length) * index;
    return { ...polar(centerX, centerY, radius, angle), angle, item };
  });
}

function drawLayerConnections(svg, sourcePositions, targetPositions, className) {
  if (!sourcePositions.length || !targetPositions.length) return;

  sourcePositions.forEach((source, index) => {
    const target = targetPositions[index % targetPositions.length];
    svg.appendChild(createCurvedEdge(source, target, className, index % 2 === 0 ? 16 : -16));
  });

  targetPositions.forEach((target, index) => {
    if (index < sourcePositions.length) return;
    const source = sourcePositions[index % sourcePositions.length];
    svg.appendChild(createCurvedEdge(source, target, className, index % 2 === 0 ? 12 : -12));
  });
}

function createCurvedEdge(source, target, className, bend) {
  const middleX = (source.x + target.x) / 2;
  const middleY = (source.y + target.y) / 2;
  const deltaX = target.x - source.x;
  const deltaY = target.y - source.y;
  const length = Math.hypot(deltaX, deltaY) || 1;
  const controlX = middleX - (deltaY / length) * bend;
  const controlY = middleY + (deltaX / length) * bend;
  return createSvgElement("path", {
    d: `M ${source.x} ${source.y} Q ${controlX} ${controlY} ${target.x} ${target.y}`,
    class: `layer-edge ${className}`
  });
}

function makeRingNode(position, color, centerX, centerY) {
  const group = createSvgElement("g", { class: "node ring-node" });
  const circle = createSvgElement("circle", {
    cx: position.x,
    cy: position.y,
    r: 18,
    fill: color,
    class: "node-circle"
  });

  const horizontalOffset = position.x < centerX - 30 ? -28 : position.x > centerX + 30 ? 28 : 0;
  const verticalOffset = horizontalOffset === 0 ? (position.y < centerY ? 30 : -28) : 5;
  const anchor = horizontalOffset < 0 ? "end" : horizontalOffset > 0 ? "start" : "middle";
  const label = createSvgElement("text", {
    x: position.x + horizontalOffset,
    y: position.y + verticalOffset,
    "text-anchor": anchor,
    class: "ring-node-label"
  });
  wrapLabel(position.item.name, 10).forEach((text, index) => {
    const line = createSvgElement("tspan", {
      x: position.x + horizontalOffset,
      dy: index === 0 ? 0 : 15
    });
    line.textContent = text;
    label.appendChild(line);
  });

  group.append(circle, label);
  group.addEventListener("click", () => showNodeDetail(position.item.name, position.item.desc || "暂无说明"));
  return group;
}

function showNodeDetail(label, description) {
  const title = document.createElement("b");
  title.textContent = label;
  const text = document.createElement("span");
  text.textContent = description || "暂无说明";
  dom.detailBox.replaceChildren(title, document.createElement("br"), text);
}

async function ensureControlledTerminology() {
  if (state.directFileMode) throw new Error("DIRECT_FILE_MODE");
  if (state.professionalDomains.length && state.frontierTerms.length) return;
  if (!state.terminologyPromise) state.terminologyPromise = fetchControlledTerminology();

  try {
    await state.terminologyPromise;
  } catch (error) {
    state.terminologyPromise = null;
    throw error;
  }
}

async function fetchControlledTerminology() {
  const [aiResponse, domainResponse] = await Promise.all([fetch(AI_READ_VIEW_URL), fetch(DOMAIN_SOURCE_URL)]);
  if (!aiResponse.ok) throw new Error(`AI读取视图加载失败：${aiResponse.status}`);
  const aiData = await aiResponse.json();
  if (!Array.isArray(aiData.professional_domains) || !Array.isArray(aiData.frontier_terms)) {
    throw new Error("AI读取视图数据结构不完整。");
  }

  state.professionalDomains = aiData.professional_domains;
  state.frontierTerms = aiData.frontier_terms;

  if (domainResponse.ok) {
    const domainData = await domainResponse.json();
    domainData.filter(item => item.level === "primary").forEach(item => {
      state.engineeringFieldNames.set(item.id, item.display_name || item.canonical_name);
    });
  }
}

async function primeKnowledgeCounts() {
  try {
    await ensureControlledTerminology();
    dom.domainLibraryCount.textContent = `${state.professionalDomains.length} 项`;
    dom.frontierLibraryCount.textContent = `${state.frontierTerms.length} 项`;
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

function getCategoryItems(data, category) {
  const items = data?.categories?.[category];
  return Array.isArray(items) ? items : [];
}

function getFrontierTypeName(frontierType) {
  return frontierType === "research" ? "研究前沿" : "开发前沿";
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
