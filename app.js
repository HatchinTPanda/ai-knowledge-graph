"use strict";

const MAX_FILES = 50;
const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;
const AI_CONCURRENCY_LIMIT = 2;
const DOCUMENT_PARSE_URL = "http://127.0.0.1:5000/api/documents/parse";
const API_CONFIG_STATUS_URL = "http://127.0.0.1:5000/api/config/status";
const API_CONFIG_SAVE_URL = "http://127.0.0.1:5000/api/config/api-key";
const AI_HEALTH_URL = "http://127.0.0.1:5000/api/ai/health";
const PRODUCT_ANALYZE_URL = "http://127.0.0.1:5000/api/documents/product";
const DOCUMENT_ANALYZE_URL = "http://127.0.0.1:5000/api/documents/analyze";
const AI_EXPORT_FILE_NAME = "ai_analysis_results_v0_8.json";
const PROFILE_REGISTRY_URL = "./data/terminology/profile_registry.json";
const GRAPH_VISUAL_ASSETS = {
  galaxyCore: "./assets/images/graph-galaxy-core-01.png"
};

const TECHNOLOGY_CATEGORY_ORDER = ["数智化", "工业化", "绿碳化"];
const GRAPH_ELIGIBLE_AI_STATUSES = new Set(["success", "partial_success"]);
const EVIDENCE_SECTION_LABELS = {
  assessment_targets: "考核指标及技术经济效益",
  technical_route: "技术路线",
  research_purpose: "研究目的及国内外水平",
  research_content: "主要研究内容"
};
const BASE_GRAPH_VIEWBOX = { x: 0, y: 10, width: 960, height: 800 };
const GRAPH_VIEWBOX_MIN_WIDTH = 480;
const GRAPH_VIEWBOX_MAX_WIDTH = 1500;
const GRAPH_CENTER = { x: 480, y: 410 };
const GRAPH_GEOMETRY = {
  xScale: 1.4
};
const GRAPH_LAYOUT_CONFIG = {
  engineeringRadius: 205,
  engineeringRadiusVariance: 75,
  frontierRadius: 305,
  frontierRadiusVariance: 60,
  settleDurationMs: 1350,
  stopAlpha: 0.028
};
const PRODUCT_ORBITAL_BAND = Object.freeze({
  centerRadius: 73,
  bandWidth: 14
});
const GRAPH_CONFIG = {
  categories: TECHNOLOGY_CATEGORY_ORDER,
  colors: ["#00D7FF", "#966BFF", "#20E6A7"],
  categoryZones: [
    { category: TECHNOLOGY_CATEGORY_ORDER[0], startAngle: -90, endAngle: 30, color: "#00D7FF" },
    { category: TECHNOLOGY_CATEGORY_ORDER[1], startAngle: 30, endAngle: 150, color: "#966BFF" },
    { category: TECHNOLOGY_CATEGORY_ORDER[2], startAngle: 150, endAngle: 270, color: "#20E6A7" }
  ],
  radialZones: {
    product: {
      min: PRODUCT_ORBITAL_BAND.centerRadius - PRODUCT_ORBITAL_BAND.bandWidth / 2,
      max: PRODUCT_ORBITAL_BAND.centerRadius + PRODUCT_ORBITAL_BAND.bandWidth / 2
    },
    engineering: { min: 145, max: 250 },
    frontier: { min: 295, max: 390 }
  }
};

const SECTOR_FIELD_LAYOUTS = Object.freeze({
  "数智化": { cx: 705, cy: 318, rx: 300, ry: 224, rotation: -14, labelAngle: -70, labelRadius: 458 },
  "工业化": { cx: 486, cy: 602, rx: 382, ry: 218, rotation: -3, labelAngle: 72, labelRadius: 470 },
  "绿碳化": { cx: 255, cy: 322, rx: 300, ry: 224, rotation: 14, labelAngle: -103, labelRadius: 449 }
});

const VISUAL_TUNER_STORAGE_KEY = "ai-kg-v07-visual-tuner-v6";
const BACKGROUND_PRESETS = Object.freeze({
  "cosmic-a": "./assets/images/graph-bg-cosmic-01.png",
  "cosmic-b": "./assets/images/graph-bg-cosmic-02.png"
});
const VISUAL_TUNER_DEFAULTS = Object.freeze({
  backgroundPreset: "cosmic-a",
  backgroundBrightness: 1.09,
  backgroundSaturation: 0.78,
  backgroundOpacity: 0.78,
  backgroundScale: 1.32,
  backgroundOffsetX: 0,
  backgroundOffsetY: 36,
  backgroundBlur: 1.25,
  twinkleEnabled: true,
  twinkleCount: 120,
  twinkleBrightness: 2,
  twinkleSpeed: 1,
  twinkleSize: 1,
  twinkleGlow: 1,
  orbitMotionEnabled: true,
  orbitMotionSpeed: 0.15,
  orbitMotionDirection: "counterclockwise",
  orbitalStarsEnabled: true,
  orbitalStarsCount: 120,
  orbitalStarsOpacity: 0.8,
  orbitalStarsSize: 2.07,
  galaxyOpacity: 0.56,
  galaxyScale: 1.29,
  graphTilt: 8,
  graphAspectRatio: 2.05,
  productRadiusCenter: 58,
  productBandWidth: 8,
  engineeringRadiusCenter: 187,
  engineeringBandWidth: 120,
  qRadialExpansion: 0.9,
  qTrackDirection: -1,
  qTrackTilt: -0.08,
  qRadialStagger: 0,
  frontierRadiusCenter: 327,
  frontierBandWidth: 100,
  edgeCurvature: 1.5,
  edgeDirection: "clockwise",
  galaxyRotation: 12,
  galaxyOffsetX: -39,
  galaxyOffsetY: -1,
  galaxyBrightness: 0.71,
  galaxySaturation: 1.31,
  galaxyContrast: 1.55,
  sectorStrength: 0,
  sectorFeather: 51,
  sectorScale: 1.5,
  sectorRotation: 0,
  sectorRotationDigital: 0,
  sectorRotationIndustrial: 0,
  sectorRotationGreen: 0,
  sectorLabelAngleDigital: -70,
  sectorLabelRadiusDigital: 458,
  sectorLabelAngleIndustrial: 72,
  sectorLabelRadiusIndustrial: 470,
  sectorLabelAngleGreen: -103,
  sectorLabelRadiusGreen: 449,
  shellOpacity: 0,
  nodeScale: 1.53,
  productScale: 0.83,
  engineeringScale: 1.00,
  frontierScale: 1.22,
  recognitionPulseScale: 1.09,
  engineeringGlow: 1.39,
  frontierGlow: 4,
  engineeringGlowRange: 6.25,
  engineeringGlowFalloff: 5,
  frontierGlowRange: 12.8,
  frontierGlowFalloff: 8,
  labelSize: 14,
  labelStrokeWidth: 0.5,
  sectorColors: {
    digital: "#00e5ff",
    industrial: "#9d72ff",
    green: "#23efad"
  },
  nodeColors: {
    digital: "#00e5ff",
    industrial: "#9d72ff",
    green: "#23efad"
  },
  engineeringGlowColors: {
    digital: "#ffffff",
    industrial: "#ffffff",
    green: "#ffffff"
  },
  frontierGlowColors: {
    digital: "#ffffff",
    industrial: "#ffffff",
    green: "#ffffff"
  }
});

let visualSettings = cloneVisualSettings(VISUAL_TUNER_DEFAULTS);
let appliedGraphTilt = Number(VISUAL_TUNER_DEFAULTS.graphTilt || 0);
let appliedGraphAspectRatio = Number(VISUAL_TUNER_DEFAULTS.graphAspectRatio || GRAPH_GEOMETRY.xScale);
let appliedRadialZoneSnapshot = null;
let appliedQRadialExpansion = Number(VISUAL_TUNER_DEFAULTS.qRadialExpansion);
let appliedQTrackDirection = Number(VISUAL_TUNER_DEFAULTS.qTrackDirection);
let appliedQTrackTilt = Number(VISUAL_TUNER_DEFAULTS.qTrackTilt);
let appliedQRadialStagger = Number(VISUAL_TUNER_DEFAULTS.qRadialStagger);
let customBackgroundObjectUrl = null;
let customBackgroundFileName = "";
let twinkleStars = [];
let twinkleAnimationFrame = null;
let twinkleResizeObserver = null;
let twinkleCanvasWidth = 0;
let twinkleCanvasHeight = 0;
let orbitMotionPaused = false;
let orbitMotionOffset = 0;
let orbitMotionLastTimestamp = null;
let orbitalStars = [];
let orbitalStarLayer = null;

const state = {
  files: [],
  apiStatus: "未连接",
  apiKeyConfigured: false,
  aiServiceStatus: "未检查",
  isParsing: false,
  isAnalyzing: false,
  isProfileLoading: false,
  graphStatus: "等待生成",
  mode: "empty",
  directFileMode: window.location.protocol === "file:",
  activeProfileId: "default",
  profileRegistry: null,
  profileRegistryPromise: null,
  profileRuntimeViews: new Map(),
  profileRuntimePromises: new Map(),
  sharedFrontierPromise: null,
  sharedFrontierTechnologies: [],
  aiResultsByProfile: new Map(),
  engineeringTechnologies: [],
  frontierTechnologies: [],
  strongMappings: [],
  graphData: null,
  graphViewBox: { ...BASE_GRAPH_VIEWBOX },
  graphPan: null,
  graphDidPan: false,
  graphTouchPointers: new Map(),
  graphPinch: null,
  touchGestureSuppressedPointerIds: new Set(),
  suppressTouchClickUntil: 0,
  selectedNodeKey: null,
  legendFilter: null,
  leftDrawerOpen: false,
  rightDrawerOpen: false,
  graphLayoutPositions: new Map(),
  graphSimulation: null,
  graphSimulationTimer: null,
  graphSimulationNodes: [],
  d3WarningShown: false,
  graphLayoutNodes: [],
  graphEdgeBindings: [],
  graphNodeBindings: new Map(),
  graphPrimaryParentByFrontierId: new Map(),
  graphPinnedNodes: new Set(),
  graphNodeDrag: null,
  suppressNodeClickKey: null,
  coreProductDisplayOverrides: new Map(),
  coreProductManagerOpen: false,
  coreProductEditingId: null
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
    apiKeyInput: document.getElementById("apiKeyInput"),
    apiKeySaveButton: document.getElementById("apiKeySaveButton"),
    apiConnectionStatus: document.getElementById("apiConnectionStatus"),
    apiConfigMessage: document.getElementById("apiConfigMessage"),
    coreProductManagerToggle: document.getElementById("coreProductManagerToggle"),
    coreProductManagerCount: document.getElementById("coreProductManagerCount"),
    coreProductManagerPanel: document.getElementById("coreProductManagerPanel"),
    coreProductManagerSummary: document.getElementById("coreProductManagerSummary"),
    coreProductManagerList: document.getElementById("coreProductManagerList"),
    clearFilesButton: document.getElementById("clearFilesButton"),
    domainLibraryButton: document.getElementById("domainLibraryButton"),
    frontierLibraryButton: document.getElementById("frontierLibraryButton"),
    activeProfileStatus: document.getElementById("activeProfileStatus"),
    knowledgeLibrarySummary: document.getElementById("knowledgeLibrarySummary"),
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
    jsonBox: document.getElementById("jsonBox"),
    visualTunerToggle: document.getElementById("visualTunerToggle"),
    visualTunerPanel: document.getElementById("visualTunerPanel"),
    visualTunerClose: document.getElementById("visualTunerClose"),
    visualTunerReset: document.getElementById("visualTunerReset"),
    visualTunerCopy: document.getElementById("visualTunerCopy"),
    visualTunerStatus: document.getElementById("visualTunerStatus"),
    graphViewportScale: document.getElementById("graphViewportScale"),
    graphViewportRange: document.getElementById("graphViewportRange"),
    graphViewportReset: document.getElementById("graphViewportReset"),
    cosmicSpaceImageLayer: document.getElementById("cosmicSpaceImageLayer"),
    cosmicTwinkleLayer: document.getElementById("cosmicTwinkleLayer"),
    customBackgroundButton: document.getElementById("customBackgroundButton"),
    customBackgroundInput: document.getElementById("customBackgroundInput"),
    customBackgroundName: document.getElementById("customBackgroundName")
  };

  dom.profileSwitchers = [...document.querySelectorAll("[data-profile-switcher]")];

  dom.stage = document.getElementById("knowledgeGraphStage");
  dom.leftDrawerToggle = document.getElementById("leftDrawerToggle");
  dom.rightDrawerToggle = document.getElementById("rightDrawerToggle");

  dom.addWordButton.addEventListener("click", () => dom.fileInput.click());
  dom.fileInput.addEventListener("change", handleFileSelection);
  dom.fileManagerButton.addEventListener("click", openFileManager);
  dom.startParsingButton.addEventListener("click", startDocumentParsing);
  dom.parseStatusButton.addEventListener("click", openParseStatus);
  dom.deepAnalysisButton.addEventListener("click", startDeepAnalysis);
  dom.exportAiResultsButton.addEventListener("click", exportAiResults);
  dom.clearTaskButton.addEventListener("click", clearCurrentTask);
  dom.apiKeySaveButton.addEventListener("click", saveApiKeyConfiguration);
  dom.coreProductManagerToggle.addEventListener("click", toggleCoreProductManager);
  dom.clearFilesButton.addEventListener("click", clearAllFiles);
  dom.domainLibraryButton.addEventListener("click", loadEngineeringTechnologies);
  dom.frontierLibraryButton.addEventListener("click", loadFrontierTerms);
  dom.domainSearch.addEventListener("input", () => filterKnowledgeEntries("engineering", dom.domainSearch.value));
  dom.frontierSearch.addEventListener("input", () => filterKnowledgeEntries("frontier", dom.frontierSearch.value));
  dom.leftDrawerToggle.addEventListener("click", () => {
    pauseOrbitMotion();
    const willOpen = !state.leftDrawerOpen;
    if (willOpen) {
      setDrawerState("right", false);
      setVisualTunerOpen(false);
    }
    setDrawerState("left", willOpen);
  });
  dom.rightDrawerToggle.addEventListener("click", () => {
    pauseOrbitMotion();
    const willOpen = !state.rightDrawerOpen;
    if (willOpen) {
      setDrawerState("left", false);
      setVisualTunerOpen(false);
    }
    setDrawerState("right", willOpen);
  });
  dom.kgSvg.addEventListener("click", handleGraphCanvasClick);
  dom.kgSvg.addEventListener("wheel", handleGraphWheel, { passive: false });
  dom.kgSvg.addEventListener("pointerdown", handleGraphPointerDown);
  dom.kgSvg.addEventListener("pointermove", handleGraphPointerMove);
  dom.kgSvg.addEventListener("pointerup", finishGraphPan);
  dom.kgSvg.addEventListener("pointercancel", finishGraphPan);
  dom.kgSvg.addEventListener("pointerdown", handleGraphTouchPointerDown, { capture: true });
  dom.kgSvg.addEventListener("pointermove", handleGraphTouchPointerMove, { capture: true });
  dom.kgSvg.addEventListener("pointerup", handleGraphTouchPointerEnd, { capture: true });
  dom.kgSvg.addEventListener("pointercancel", handleGraphTouchPointerEnd, { capture: true });

  initializeTwinkleLayer();
  initializeVisualTuner();
  setDrawerState("right", false);

  document.querySelectorAll("[data-close-dialog]").forEach(button => {
    button.addEventListener("click", () => closeDialog(button.dataset.closeDialog));
  });

  renderFileList();
  updateTaskStatus();
  renderEmptyResults();
  initializeApiConfiguration();

  if (state.directFileMode) {
    dom.runtimeWarning.hidden = false;
    dom.domainLibraryCount.textContent = "需启动";
    dom.frontierLibraryCount.textContent = "需启动";
  } else {
    primeKnowledgeCounts();
  }
}

function cloneVisualSettings(source) {
  return {
    ...source,
    sectorColors: { ...source.sectorColors },
    nodeColors: { ...source.nodeColors },
    engineeringGlowColors: { ...source.engineeringGlowColors },
    frontierGlowColors: { ...source.frontierGlowColors }
  };
}

function getVisualCategoryKey(category) {
  if (category === "数智化") return "digital";
  if (category === "工业化") return "industrial";
  return "green";
}

function getSectorVisualColor(category) {
  return visualSettings.sectorColors[getVisualCategoryKey(category)] || "#00e5ff";
}

function getNodeVisualColor(category) {
  return visualSettings.nodeColors[getVisualCategoryKey(category)] || "#00e5ff";
}

function getNodeGlowVisualColor(category, type = "engineering") {
  const colors = type === "frontier"
    ? visualSettings.frontierGlowColors
    : visualSettings.engineeringGlowColors;
  return colors[getVisualCategoryKey(category)] || getNodeVisualColor(category);
}

function getSectorRotationOffset(category) {
  const key = getVisualCategoryKey(category);
  const individual = key === "digital"
    ? visualSettings.sectorRotationDigital
    : key === "industrial"
      ? visualSettings.sectorRotationIndustrial
      : visualSettings.sectorRotationGreen;
  return Number(visualSettings.sectorRotation || 0) + Number(individual || 0);
}

function loadVisualSettings() {
  try {
    const stored = window.localStorage.getItem(VISUAL_TUNER_STORAGE_KEY);
    if (!stored) return cloneVisualSettings(VISUAL_TUNER_DEFAULTS);
    const parsed = JSON.parse(stored);
    const legacyGlowColors = parsed.nodeGlowColors || {};
    const merged = {
      ...cloneVisualSettings(VISUAL_TUNER_DEFAULTS),
      ...parsed,
      sectorColors: { ...VISUAL_TUNER_DEFAULTS.sectorColors, ...(parsed.sectorColors || {}) },
      nodeColors: { ...VISUAL_TUNER_DEFAULTS.nodeColors, ...(parsed.nodeColors || {}) },
      engineeringGlowColors: {
        ...VISUAL_TUNER_DEFAULTS.engineeringGlowColors,
        ...legacyGlowColors,
        ...(parsed.engineeringGlowColors || {})
      },
      frontierGlowColors: {
        ...VISUAL_TUNER_DEFAULTS.frontierGlowColors,
        ...legacyGlowColors,
        ...(parsed.frontierGlowColors || {})
      }
    };
    if (!Object.prototype.hasOwnProperty.call(parsed, "engineeringGlow") && Number.isFinite(Number(parsed.nodeGlow))) {
      merged.engineeringGlow = Number(parsed.nodeGlow);
    }
    if (!Object.prototype.hasOwnProperty.call(parsed, "frontierGlow") && Number.isFinite(Number(parsed.nodeGlow))) {
      merged.frontierGlow = Number(parsed.nodeGlow);
    }
    if (
      !Object.prototype.hasOwnProperty.call(parsed, "qRadialExpansion")
      && Number.isFinite(Number(parsed.qTrackCurvature))
    ) {
      merged.qRadialExpansion = Number(parsed.qTrackCurvature);
    }
    delete merged.nodeGlow;
    delete merged.nodeGlowColors;
    delete merged.engineeringStrokeWidth;
    delete merged.frontierStrokeWidth;
    delete merged.qTrackCurvature;
    delete merged.orbitMotionAngle;
    delete merged.sectorLabelSize;
    merged.orbitMotionSpeed = Math.min(
      1,
      Math.max(0.05, Number(merged.orbitMotionSpeed) || VISUAL_TUNER_DEFAULTS.orbitMotionSpeed)
    );
    // 自定义图片使用浏览器临时对象URL，刷新后无法自动恢复，退回A预设。
    if (merged.backgroundPreset === "custom") merged.backgroundPreset = "cosmic-a";
    return merged;
  } catch (error) {
    console.warn("视觉调节参数读取失败，已恢复默认值。", error);
    return cloneVisualSettings(VISUAL_TUNER_DEFAULTS);
  }
}

function saveVisualSettings() {
  try {
    window.localStorage.setItem(VISUAL_TUNER_STORAGE_KEY, JSON.stringify(visualSettings));
  } catch (error) {
    console.warn("视觉调节参数保存失败。", error);
  }
}

function initializeVisualTuner() {
  if (!dom.visualTunerPanel) return;
  visualSettings = loadVisualSettings();
  appliedGraphTilt = Number(visualSettings.graphTilt || 0);
  appliedGraphAspectRatio = getGraphXScale(visualSettings);
  appliedRadialZoneSnapshot = getRadialZonesSnapshot(visualSettings);
  appliedQRadialExpansion = getQRadialExpansion(visualSettings);
  appliedQTrackDirection = getQTrackDirection(visualSettings);
  appliedQTrackTilt = getQTrackTilt(visualSettings);
  appliedQRadialStagger = getQRadialStagger(visualSettings);

  dom.visualTunerToggle?.addEventListener("click", () => {
    pauseOrbitMotion();
    setDrawerState("left", false);
    setDrawerState("right", false);
    setVisualTunerOpen(true);
  });
  dom.visualTunerClose?.addEventListener("click", () => setVisualTunerOpen(false));
  dom.visualTunerReset?.addEventListener("click", () => {
    visualSettings = cloneVisualSettings(VISUAL_TUNER_DEFAULTS);
    syncVisualTunerControls();
    applyVisualSettings();
    setVisualTunerStatus("已恢复本版默认视觉参数。");
  });
  dom.visualTunerCopy?.addEventListener("click", copyVisualSettings);
  dom.graphViewportRange?.addEventListener("input", () => {
    applyGraphZoomScale(Number(dom.graphViewportRange.value) / 100);
  });
  dom.graphViewportReset?.addEventListener("click", () => {
    pauseOrbitMotion();
    resetGraphViewport();
  });
  dom.visualTunerPanel.querySelectorAll("[data-background-preset]").forEach(button => {
    button.addEventListener("click", () => {
      visualSettings.backgroundPreset = button.dataset.backgroundPreset;
      applyVisualSettings();
      syncBackgroundPresetControls();
      setVisualTunerStatus(`已切换至${button.textContent.trim()}。`);
    });
  });
  dom.customBackgroundButton?.addEventListener("click", () => dom.customBackgroundInput?.click());
  dom.customBackgroundInput?.addEventListener("change", handleCustomBackgroundSelection);

  dom.visualTunerPanel.querySelectorAll("[data-edge-direction]").forEach(button => {
    button.addEventListener("click", () => {
      visualSettings.edgeDirection = button.dataset.edgeDirection;
      syncEdgeDirectionControls();
      applyVisualSettings();
    });
  });

  dom.visualTunerPanel.querySelectorAll("[data-orbit-motion-direction]").forEach(button => {
    button.addEventListener("click", () => {
      visualSettings.orbitMotionDirection = button.dataset.orbitMotionDirection;
      syncOrbitMotionDirectionControls();
      applyVisualSettings();
    });
  });

  dom.visualTunerPanel.querySelectorAll("[data-visual-key]").forEach(input => {
    input.addEventListener("input", () => {
      visualSettings[input.dataset.visualKey] = input.type === "checkbox"
        ? input.checked
        : Number(input.value);
      updateVisualControlOutput(input.dataset.visualKey);
      applyVisualSettings();
    });
  });

  dom.visualTunerPanel.querySelectorAll("[data-visual-color]").forEach(input => {
    input.addEventListener("input", () => {
      visualSettings.sectorColors[input.dataset.visualColor] = input.value;
      applyVisualSettings();
    });
  });

  dom.visualTunerPanel.querySelectorAll("[data-node-color]").forEach(input => {
    input.addEventListener("input", () => {
      visualSettings.nodeColors[input.dataset.nodeColor] = input.value;
      applyVisualSettings();
    });
  });

  dom.visualTunerPanel.querySelectorAll("[data-engineering-glow-color]").forEach(input => {
    input.addEventListener("input", () => {
      visualSettings.engineeringGlowColors[input.dataset.engineeringGlowColor] = input.value;
      applyVisualSettings();
    });
  });
  dom.visualTunerPanel.querySelectorAll("[data-frontier-glow-color]").forEach(input => {
    input.addEventListener("input", () => {
      visualSettings.frontierGlowColors[input.dataset.frontierGlowColor] = input.value;
      applyVisualSettings();
    });
  });

  syncVisualTunerControls();
  syncGraphViewportControls();
  applyVisualSettings({ save: false });
  setVisualTunerOpen(false);
}

function setVisualTunerOpen(isOpen) {
  if (!dom.visualTunerPanel || !dom.visualTunerToggle) return;
  dom.visualTunerPanel.classList.toggle("is-open", isOpen);
  dom.visualTunerToggle.hidden = isOpen;
  dom.visualTunerToggle.setAttribute("aria-expanded", String(isOpen));
}

function syncVisualTunerControls() {
  if (!dom.visualTunerPanel) return;
  dom.visualTunerPanel.querySelectorAll("[data-visual-key]").forEach(input => {
    const key = input.dataset.visualKey;
    if (input.type === "checkbox") input.checked = Boolean(visualSettings[key]);
    else input.value = String(visualSettings[key]);
    updateVisualControlOutput(key);
  });
  dom.visualTunerPanel.querySelectorAll("[data-visual-color]").forEach(input => {
    input.value = visualSettings.sectorColors[input.dataset.visualColor];
  });
  dom.visualTunerPanel.querySelectorAll("[data-node-color]").forEach(input => {
    input.value = visualSettings.nodeColors[input.dataset.nodeColor];
  });
  dom.visualTunerPanel.querySelectorAll("[data-engineering-glow-color]").forEach(input => {
    input.value = visualSettings.engineeringGlowColors[input.dataset.engineeringGlowColor];
  });
  dom.visualTunerPanel.querySelectorAll("[data-frontier-glow-color]").forEach(input => {
    input.value = visualSettings.frontierGlowColors[input.dataset.frontierGlowColor];
  });
  syncBackgroundPresetControls();
  syncEdgeDirectionControls();
  syncOrbitMotionDirectionControls();
  syncProfileSpecificVisualControls();
  syncGraphViewportControls();
}

async function initializeApiConfiguration() {
  setApiConfigView("checking", "检查中…", "正在读取本机API配置。", false);
  try {
    const response = await fetch(API_CONFIG_STATUS_URL, { method: "GET" });
    const payload = await readJsonResponse(response);
    if (!response.ok) throw new Error(payload.error || `API配置状态读取失败：${response.status}`);
    const configured = payload.api_key_configured === true;
    state.apiKeyConfigured = configured;
    setApiConfigView(
      configured ? "connected" : "disconnected",
      configured ? "API已连接" : "API未连接",
      configured && payload.source === "environment"
        ? "当前使用环境变量配置。保存新Key后将优先使用配置文件。"
        : configured
          ? "API Key已保存到本机配置。"
          : "请输入Key并保存后开始AI分析。",
      false
    );
  } catch (error) {
    state.apiKeyConfigured = false;
    setApiConfigView("disconnected", "API未连接", error.message || "无法读取API配置。", false);
  }
}

async function saveApiKeyConfiguration() {
  const apiKey = dom.apiKeyInput.value.trim();
  if (!apiKey) {
    setApiConfigView("disconnected", "API未连接", "请输入API Key后再保存。", false);
    dom.apiKeyInput.focus();
    return;
  }

  dom.apiKeySaveButton.disabled = true;
  setApiConfigView("checking", "保存中…", "正在保存API Key，请稍候。", true);
  try {
    const response = await fetch(API_CONFIG_SAVE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey })
    });
    const payload = await readJsonResponse(response);
    if (!response.ok) throw new Error(payload.error || `API Key保存失败：${response.status}`);
    state.apiKeyConfigured = true;
    dom.apiKeyInput.value = "";
    setApiConfigView("connected", "API已连接", "API Key已保存到本机配置。", false);
  } catch (error) {
    setApiConfigView("disconnected", "API未连接", error.message || "API Key保存失败。", false);
  } finally {
    dom.apiKeySaveButton.disabled = false;
  }
}

function setApiConfigView(stateName, label, message, saving) {
  if (!dom.apiConnectionStatus || !dom.apiConfigMessage) return;
  dom.apiConnectionStatus.dataset.state = stateName;
  dom.apiConnectionStatus.textContent = label;
  dom.apiConfigMessage.textContent = message;
  dom.apiKeySaveButton.disabled = Boolean(saving);
}

function syncProfileSpecificVisualControls() {
  const academic = state.activeProfileId === "academic";
  ["qRadialExpansion", "qTrackDirection", "qTrackTilt", "qRadialStagger"].forEach(key => {
    const control = dom.visualTunerPanel?.querySelector(`[data-visual-key="${key}"]`);
    if (!control) return;
    control.disabled = academic;
    control.closest("label")?.classList.toggle("is-disabled", academic);
    control.title = academic ? "学术研究视角使用独立Q布局，不应用该参数。" : "";
  });
}

function syncEdgeDirectionControls() {
  if (!dom.visualTunerPanel) return;
  dom.visualTunerPanel.querySelectorAll("[data-edge-direction]").forEach(button => {
    const isActive = button.dataset.edgeDirection === visualSettings.edgeDirection;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

function updateVisualControlOutput(key) {
  const output = dom.visualTunerPanel?.querySelector(`[data-output-for="${key}"]`);
  if (!output) return;
  const value = visualSettings[key];
  const formats = {
    backgroundBrightness: current => `${current.toFixed(2)}×`,
    backgroundSaturation: current => `${current.toFixed(2)}×`,
    backgroundOpacity: current => current.toFixed(2),
    backgroundScale: current => `${current.toFixed(2)}×`,
    backgroundOffsetX: current => `${Math.round(current)}px`,
    backgroundOffsetY: current => `${Math.round(current)}px`,
    backgroundBlur: current => `${current.toFixed(2)}px`,
    galaxyOpacity: current => current.toFixed(2),
    galaxyScale: current => `${current.toFixed(2)}×`,
    graphTilt: current => `${current.toFixed(1)}°`,
    graphAspectRatio: current => `${current.toFixed(2)} : 1`,
    productRadiusCenter: current => `${Math.round(current)}`,
    productBandWidth: current => `${Math.round(current)}`,
    engineeringRadiusCenter: current => `${Math.round(current)}`,
    engineeringBandWidth: current => `${Math.round(current)}`,
    qRadialExpansion: current => current.toFixed(2),
    qTrackDirection: current => current < 0 ? "反向" : "正向",
    qTrackTilt: current => current.toFixed(2),
    qRadialStagger: current => current.toFixed(2),
    frontierRadiusCenter: current => `${Math.round(current)}`,
    frontierBandWidth: current => `${Math.round(current)}`,
    edgeCurvature: current => `${current.toFixed(2)}×`,
    galaxyRotation: current => `${current.toFixed(1)}°`,
    galaxyOffsetX: current => `${Math.round(current)}px`,
    galaxyOffsetY: current => `${Math.round(current)}px`,
    galaxyBrightness: current => `${current.toFixed(2)}×`,
    galaxySaturation: current => `${current.toFixed(2)}×`,
    galaxyContrast: current => `${current.toFixed(2)}×`,
    sectorStrength: current => current.toFixed(2),
    sectorFeather: current => `${Math.round(current)}px`,
    sectorScale: current => `${current.toFixed(2)}×`,
    sectorRotation: current => `${current.toFixed(1)}°`,
    sectorRotationDigital: current => `${current.toFixed(1)}°`,
    sectorRotationIndustrial: current => `${current.toFixed(1)}°`,
    sectorRotationGreen: current => `${current.toFixed(1)}°`,
    sectorLabelAngleDigital: current => `${current.toFixed(1)}°`,
    sectorLabelRadiusDigital: current => `${Math.round(current)}`,
    sectorLabelAngleIndustrial: current => `${current.toFixed(1)}°`,
    sectorLabelRadiusIndustrial: current => `${Math.round(current)}`,
    sectorLabelAngleGreen: current => `${current.toFixed(1)}°`,
    sectorLabelRadiusGreen: current => `${Math.round(current)}`,
    shellOpacity: current => current.toFixed(2),
    nodeScale: current => `${current.toFixed(2)}×`,
    productScale: current => `${current.toFixed(2)}×`,
    engineeringScale: current => `${current.toFixed(2)}×`,
    frontierScale: current => `${current.toFixed(2)}×`,
    recognitionPulseScale: current => `${current.toFixed(3)}×`,
    engineeringGlow: current => `${current.toFixed(2)}×`,
    frontierGlow: current => `${current.toFixed(2)}×`,
    engineeringGlowRange: current => `${current.toFixed(1)}px`,
    engineeringGlowFalloff: current => `${current.toFixed(1)}px`,
    frontierGlowRange: current => `${current.toFixed(1)}px`,
    frontierGlowFalloff: current => `${current.toFixed(1)}px`,
    twinkleCount: current => `${Math.round(current)}`,
    twinkleBrightness: current => `${current.toFixed(2)}×`,
    twinkleSpeed: current => `${current.toFixed(2)}×`,
    twinkleSize: current => `${current.toFixed(2)}×`,
    twinkleGlow: current => `${current.toFixed(2)}×`,
    orbitMotionSpeed: current => `${current.toFixed(2)}×`,
    orbitalStarsCount: current => `${Math.round(current)}`,
    orbitalStarsOpacity: current => current.toFixed(2),
    orbitalStarsSize: current => `${current.toFixed(2)}×`,
    labelSize: current => `${current.toFixed(1)}px`,
    labelStrokeWidth: current => `${current.toFixed(2)}px`
  };
  output.value = formats[key] ? formats[key](Number(value)) : String(value);
  output.textContent = output.value;
}

function applyVisualSettings({ save = true } = {}) {
  const root = document.documentElement;
  root.style.setProperty("--visual-bg-brightness", visualSettings.backgroundBrightness);
  root.style.setProperty("--visual-bg-saturation", visualSettings.backgroundSaturation);
  root.style.setProperty("--visual-bg-opacity", visualSettings.backgroundOpacity);
  root.style.setProperty("--visual-bg-scale", visualSettings.backgroundScale);
  root.style.setProperty("--visual-bg-offset-x", `${visualSettings.backgroundOffsetX}px`);
  root.style.setProperty("--visual-bg-offset-y", `${visualSettings.backgroundOffsetY}px`);
  root.style.setProperty("--visual-bg-blur", `${visualSettings.backgroundBlur}px`);
  root.style.setProperty("--visual-galaxy-opacity", visualSettings.galaxyOpacity);
  root.style.setProperty("--visual-galaxy-brightness", visualSettings.galaxyBrightness);
  root.style.setProperty("--visual-galaxy-saturation", visualSettings.galaxySaturation);
  root.style.setProperty("--visual-galaxy-contrast", visualSettings.galaxyContrast);
  root.style.setProperty("--visual-sector-strength", visualSettings.sectorStrength);
  root.style.setProperty("--visual-sector-feather", `${visualSettings.sectorFeather}px`);
  root.style.setProperty("--visual-sector-scale", visualSettings.sectorScale);
  root.style.setProperty("--visual-shell-opacity", visualSettings.shellOpacity);
  root.style.setProperty("--visual-node-label-size", `${visualSettings.labelSize}px`);
  root.style.setProperty("--visual-label-stroke-width", `${visualSettings.labelStrokeWidth}px`);
  root.style.setProperty("--visual-recognition-pulse-scale", visualSettings.recognitionPulseScale);
  const engineeringGlowOpacity = Math.min(96, Math.max(0, visualSettings.engineeringGlow * 55));
  const frontierGlowOpacity = Math.min(96, Math.max(0, visualSettings.frontierGlow * 24));
  root.style.setProperty("--visual-engineering-glow-range", `${visualSettings.engineeringGlowRange}px`);
  root.style.setProperty("--visual-engineering-glow-falloff", `${visualSettings.engineeringGlowFalloff}px`);
  root.style.setProperty("--visual-engineering-glow-opacity", `${engineeringGlowOpacity}%`);
  root.style.setProperty("--visual-engineering-glow-soft-opacity", `${engineeringGlowOpacity * 0.38}%`);
  root.style.setProperty("--visual-frontier-glow-range", `${visualSettings.frontierGlowRange}px`);
  root.style.setProperty("--visual-frontier-glow-falloff", `${visualSettings.frontierGlowFalloff}px`);
  root.style.setProperty("--visual-frontier-glow-opacity", `${frontierGlowOpacity}%`);
  root.style.setProperty("--visual-frontier-glow-soft-opacity", `${frontierGlowOpacity * 0.38}%`);
  root.style.setProperty("--category-digital", visualSettings.nodeColors.digital);
  root.style.setProperty("--category-industrial", visualSettings.nodeColors.industrial);
  root.style.setProperty("--category-green", visualSettings.nodeColors.green);
  applyTwinkleSettings();
  applyOrbitalStarSettings();

  GRAPH_CONFIG.colors = GRAPH_CONFIG.categories.map(category => getNodeVisualColor(category));
  applyUnifiedGraphGeometry();
  applyBackgroundVisual();
  applyGalaxyVisualTransform();
  applySectorVisualTransforms();
  applyTechnologyNodeScale();
  applyRelationshipEdgePaths();
  applyLiveCategoryColors();
  if (dom.graphLegend && dom.graphSectorLegend) renderGraphLegend();
  if (save) saveVisualSettings();
}

function applyBackgroundVisual() {
  if (!dom.cosmicSpaceImageLayer) return;
  let imageUrl = BACKGROUND_PRESETS[visualSettings.backgroundPreset] || BACKGROUND_PRESETS["cosmic-a"];
  if (visualSettings.backgroundPreset === "custom" && customBackgroundObjectUrl) {
    imageUrl = customBackgroundObjectUrl;
  }
  dom.cosmicSpaceImageLayer.style.backgroundImage = `url("${imageUrl}")`;
  syncBackgroundPresetControls();
}

function initializeTwinkleLayer() {
  const canvas = dom.cosmicTwinkleLayer;
  if (!canvas) return;
  resizeTwinkleCanvas();
  if (typeof ResizeObserver === "function") {
    twinkleResizeObserver = new ResizeObserver(resizeTwinkleCanvas);
    twinkleResizeObserver.observe(canvas.parentElement);
  } else {
    window.addEventListener("resize", resizeTwinkleCanvas);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopTwinkleAnimation(false);
    else applyTwinkleSettings();
  });
}

function createTwinkleStar() {
  const sizeRoll = Math.random();
  const radius = sizeRoll < 0.7
    ? 0.5 + Math.random() * 0.5
    : sizeRoll < 0.95
      ? 1 + Math.random() * 0.5
      : 1.5 + Math.random() * 0.7;
  const isBright = sizeRoll >= 0.95;
  return {
    x: Math.random(),
    y: Math.random(),
    radius,
    baseOpacity: isBright ? 0.48 : 0.27 + Math.random() * 0.14,
    amplitude: isBright ? 0.2 + Math.random() * 0.03 : 0.08 + Math.random() * 0.08,
    period: 2.5 + Math.random() * 3.5,
    phase: Math.random() * Math.PI * 2,
    color: Math.random() < 0.12 ? "#DDF8FF" : "#F2FCFF",
    isBright
  };
}

function ensureTwinkleStarCount(count) {
  const targetCount = Math.round(clamp(Number(count) || 0, 0, 120));
  if (twinkleStars.length > targetCount) {
    twinkleStars.length = targetCount;
    return;
  }
  while (twinkleStars.length < targetCount) twinkleStars.push(createTwinkleStar());
}

function resizeTwinkleCanvas() {
  const canvas = dom.cosmicTwinkleLayer;
  if (!canvas) return;
  const bounds = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.round(bounds.width));
  const height = Math.max(1, Math.round(bounds.height));
  const pixelRatio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const pixelWidth = Math.round(width * pixelRatio);
  const pixelHeight = Math.round(height * pixelRatio);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  twinkleCanvasWidth = width;
  twinkleCanvasHeight = height;
}

function clearTwinkleCanvas() {
  const canvas = dom.cosmicTwinkleLayer;
  const context = canvas?.getContext("2d");
  if (!canvas || !context) return;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
}

function stopTwinkleAnimation(clearCanvas = true) {
  if (twinkleAnimationFrame !== null) {
    window.cancelAnimationFrame(twinkleAnimationFrame);
    twinkleAnimationFrame = null;
  }
  if (clearCanvas) clearTwinkleCanvas();
}

function applyTwinkleSettings() {
  const enabled = Boolean(visualSettings.twinkleEnabled);
  const count = Math.round(Number(visualSettings.twinkleCount) || 0);
  ensureTwinkleStarCount(count);
  if (enabled && count > 0) resizeTwinkleCanvas();
  else clearTwinkleCanvas();
  if (!visualSettings.orbitMotionEnabled && orbitMotionOffset !== 0) {
    applyOrbitMotionDelta(-orbitMotionOffset);
    orbitMotionOffset = 0;
  }
  if (!document.hidden && shouldRunVisualAnimation() && twinkleAnimationFrame === null) {
    twinkleAnimationFrame = window.requestAnimationFrame(renderTwinkleFrame);
  }
}

function syncOrbitMotionDirectionControls() {
  if (!dom.visualTunerPanel) return;
  dom.visualTunerPanel.querySelectorAll("[data-orbit-motion-direction]").forEach(button => {
    const isActive = button.dataset.orbitMotionDirection === visualSettings.orbitMotionDirection;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

function shouldRunVisualAnimation() {
  const twinkleActive = Boolean(visualSettings.twinkleEnabled) && twinkleStars.length > 0;
  const orbitActive = Boolean(visualSettings.orbitMotionEnabled) && state.graphLayoutNodes.length > 0;
  return twinkleActive || orbitActive;
}

function renderTwinkleFrame(timestamp) {
  twinkleAnimationFrame = null;
  if (document.hidden) return;
  updateOrbitMotion(timestamp);
  const twinkleActive = Boolean(visualSettings.twinkleEnabled) && twinkleStars.length > 0;
  const canvas = dom.cosmicTwinkleLayer;
  const context = canvas?.getContext("2d");
  if (twinkleActive && canvas && context && twinkleCanvasWidth && twinkleCanvasHeight) {
    const pixelRatio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const brightness = Math.max(0, Number(visualSettings.twinkleBrightness) || 0);
    const speed = Math.max(0.01, Number(visualSettings.twinkleSpeed) || 1);
    const sizeScale = Math.max(0, Number(visualSettings.twinkleSize) || 1);
    const glow = Math.max(0, Number(visualSettings.twinkleGlow) || 0);
    const timeSeconds = timestamp / 1000;

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    twinkleStars.forEach(star => {
      const oscillation = Math.sin(timeSeconds * speed * Math.PI * 2 / star.period + star.phase);
      const maximumOpacity = star.isBright ? 0.75 : 0.55;
      const baseOpacity = clamp(star.baseOpacity + oscillation * star.amplitude, 0.15, maximumOpacity);
      const opacity = Math.min(1, baseOpacity * brightness);
      const radius = star.radius * sizeScale;
      if (opacity <= 0 || radius <= 0) return;

      context.globalAlpha = Math.min(1, opacity);
      context.fillStyle = star.color;
      context.shadowColor = star.isBright ? star.color : "transparent";
      context.shadowBlur = star.isBright ? radius * glow * 3.2 : 0;
      context.beginPath();
      context.arc(star.x * twinkleCanvasWidth, star.y * twinkleCanvasHeight, radius, 0, Math.PI * 2);
      context.fill();
    });

    context.globalAlpha = 1;
    context.shadowBlur = 0;
  }
  if (shouldRunVisualAnimation()) {
    twinkleAnimationFrame = window.requestAnimationFrame(renderTwinkleFrame);
  }
}

function updateOrbitMotion(timestamp) {
  const previousTimestamp = orbitMotionLastTimestamp;
  orbitMotionLastTimestamp = timestamp;
  if (
    !visualSettings.orbitMotionEnabled
    || orbitMotionPaused
    || !state.graphLayoutNodes.length
    || state.graphSimulation
  ) return;
  if (previousTimestamp !== null) {
    const elapsedMs = Math.min(100, Math.max(0, timestamp - previousTimestamp));
    const speed = clamp(Number(visualSettings.orbitMotionSpeed) || 0.15, 0.05, 1);
    const direction = visualSettings.orbitMotionDirection === "counterclockwise" ? -1 : 1;
    const delta = direction * elapsedMs * 360 * speed / 60000;
    if (Math.abs(delta) > 1e-6) applyOrbitMotionDelta(delta);
    orbitMotionOffset = (orbitMotionOffset + delta) % 360;
  }
}

function applyOrbitMotionDelta(deltaAngle) {
  if (!state.graphLayoutNodes.length || !Number.isFinite(deltaAngle)) return;
  state.graphLayoutNodes.forEach(node => {
    const polar = graphPointToLogicalPolar(node, GRAPH_CENTER.x, GRAPH_CENTER.y);
    const point = graphPolar(GRAPH_CENTER.x, GRAPH_CENTER.y, polar.radius, polar.angle + deltaAngle);
    node.x = point.x;
    node.y = point.y;
    if (node.fx != null || node.fy != null) {
      node.fx = point.x;
      node.fy = point.y;
    }
    const element = state.graphNodeBindings.get(node.id);
    if (element) updateGraphNodeGeometry(element, node, GRAPH_CENTER.x, GRAPH_CENTER.y);
  });
  updateOrbitalStarPositions(orbitMotionOffset + deltaAngle);
  applyRelationshipEdgePaths();
}

function seededOrbitalStarValue(index, salt) {
  const value = Math.sin((index + 1) * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function createOrbitalStar(index) {
  return {
    angle: seededOrbitalStarValue(index, 1) * 360,
    radialT: seededOrbitalStarValue(index, 2),
    radius: 0.45 + seededOrbitalStarValue(index, 3) * 0.65,
    opacity: 0.5 + seededOrbitalStarValue(index, 4) * 0.5,
    color: seededOrbitalStarValue(index, 5) > 0.78 ? "#dff7ff" : "#f3fbff"
  };
}

function ensureOrbitalStarCount(count) {
  const targetCount = clamp(Math.round(Number(count) || 0), 0, 120);
  if (orbitalStars.length > targetCount) orbitalStars.length = targetCount;
  while (orbitalStars.length < targetCount) {
    orbitalStars.push(createOrbitalStar(orbitalStars.length));
  }
}

function syncOrbitalStarElements() {
  if (!orbitalStarLayer) return;
  while (orbitalStarLayer.children.length > orbitalStars.length) {
    orbitalStarLayer.lastElementChild?.remove();
  }
  while (orbitalStarLayer.children.length < orbitalStars.length) {
    orbitalStarLayer.appendChild(createSvgElement("circle", { class: "orbital-star" }));
  }
}

function updateOrbitalStarPositions(angleOffset = orbitMotionOffset) {
  if (!orbitalStarLayer) return;
  const productZone = getRadialZone("product");
  const innerRadius = Math.min(170, productZone.max + 20);
  const outerRadius = 384;
  const innerSquared = innerRadius * innerRadius;
  const radialSpanSquared = outerRadius * outerRadius - innerSquared;
  const sizeScale = clamp(Number(visualSettings.orbitalStarsSize) || 0, 0.4, 2.5);
  const opacityScale = clamp(Number(visualSettings.orbitalStarsOpacity) || 0, 0, 1);

  orbitalStars.forEach((star, index) => {
    const element = orbitalStarLayer.children[index];
    if (!element) return;
    const radius = Math.sqrt(innerSquared + star.radialT * radialSpanSquared);
    const point = graphPolar(
      GRAPH_CENTER.x,
      GRAPH_CENTER.y,
      radius,
      star.angle + angleOffset
    );
    element.setAttribute("cx", point.x);
    element.setAttribute("cy", point.y);
    element.setAttribute("r", star.radius * sizeScale);
    element.setAttribute("fill", star.color);
    element.setAttribute("opacity", star.opacity * opacityScale);
  });
}

function applyOrbitalStarSettings() {
  ensureOrbitalStarCount(visualSettings.orbitalStarsCount);
  syncOrbitalStarElements();
  if (!orbitalStarLayer) return;
  orbitalStarLayer.classList.toggle(
    "is-disabled",
    !visualSettings.orbitalStarsEnabled || orbitalStars.length === 0
  );
  updateOrbitalStarPositions();
}

function pauseOrbitMotion() {
  orbitMotionPaused = true;
}

function resumeOrbitMotion() {
  orbitMotionPaused = false;
  orbitMotionLastTimestamp = null;
  applyTwinkleSettings();
}

function syncBackgroundPresetControls() {
  if (!dom.visualTunerPanel) return;
  dom.visualTunerPanel.querySelectorAll("[data-background-preset]").forEach(button => {
    button.classList.toggle("is-active", button.dataset.backgroundPreset === visualSettings.backgroundPreset);
  });
  dom.customBackgroundButton?.classList.toggle("is-active", visualSettings.backgroundPreset === "custom");
  if (dom.customBackgroundName) {
    dom.customBackgroundName.textContent = customBackgroundFileName
      ? `当前自定义：${customBackgroundFileName}`
      : "自定义图片仅在当前页面会话中预览";
  }
}

function handleCustomBackgroundSelection(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    setVisualTunerStatus("请选择PNG、JPG、WebP或其他浏览器支持的图片格式。");
    return;
  }
  if (customBackgroundObjectUrl) URL.revokeObjectURL(customBackgroundObjectUrl);
  customBackgroundObjectUrl = URL.createObjectURL(file);
  customBackgroundFileName = file.name;
  visualSettings.backgroundPreset = "custom";
  applyVisualSettings();
  syncBackgroundPresetControls();
  setVisualTunerStatus(`已临时载入背景：${file.name}。刷新页面后需重新选择该文件。`);
}

function applyGalaxyVisualTransform() {
  const galaxy = dom.kgSvg?.querySelector(".technology-galaxy-image");
  if (!galaxy) return;
  const centerX = GRAPH_CENTER.x;
  const centerY = GRAPH_CENTER.y;
  const totalGalaxyRotation = Number(visualSettings.graphTilt || 0) + Number(visualSettings.galaxyRotation || 0);
  galaxy.setAttribute(
    "transform",
    `translate(${visualSettings.galaxyOffsetX} ${visualSettings.galaxyOffsetY}) ` +
    `translate(${centerX} ${centerY}) rotate(${totalGalaxyRotation}) ` +
    `scale(${visualSettings.galaxyScale}) translate(${-centerX} ${-centerY})`
  );
  const coreShade = dom.kgSvg?.querySelector(".technology-galaxy-core-shade");
  if (coreShade) {
    coreShade.setAttribute("transform", `rotate(${totalGalaxyRotation.toFixed(3)} ${centerX} ${centerY})`);
  }
}

function rotatePointAround(x, y, centerX, centerY, angleDegrees) {
  const angle = angleDegrees * Math.PI / 180;
  const dx = x - centerX;
  const dy = y - centerY;
  return {
    x: centerX + dx * Math.cos(angle) - dy * Math.sin(angle),
    y: centerY + dx * Math.sin(angle) + dy * Math.cos(angle)
  };
}

function getGraphXScale(settings = visualSettings) {
  return clamp(Number(settings?.graphAspectRatio ?? VISUAL_TUNER_DEFAULTS.graphAspectRatio), 1.05, 2.1);
}

function getQRadialStagger(settings = visualSettings) {
  return clamp(Number(settings?.qRadialStagger ?? VISUAL_TUNER_DEFAULTS.qRadialStagger), 0, 1);
}

function getQRadialExpansion(settings = visualSettings) {
  return clamp(Number(settings?.qRadialExpansion ?? VISUAL_TUNER_DEFAULTS.qRadialExpansion), 0, 1);
}

function getQTrackDirection(settings = visualSettings) {
  return Number(settings?.qTrackDirection ?? VISUAL_TUNER_DEFAULTS.qTrackDirection) < 0 ? -1 : 1;
}

function getQTrackTilt(settings = visualSettings) {
  return clamp(Number(settings?.qTrackTilt ?? VISUAL_TUNER_DEFAULTS.qTrackTilt), -1, 1);
}

function getRadialZone(type, settings = visualSettings) {
  if (type === "product") {
    const center = Number(settings?.productRadiusCenter ?? VISUAL_TUNER_DEFAULTS.productRadiusCenter);
    const width = Math.max(8, Number(settings?.productBandWidth ?? VISUAL_TUNER_DEFAULTS.productBandWidth));
    return {
      min: Math.max(30, center - width / 2),
      max: Math.min(150, center + width / 2)
    };
  }
  if (type === "engineering") {
    const center = Number(settings?.engineeringRadiusCenter ?? VISUAL_TUNER_DEFAULTS.engineeringRadiusCenter);
    const width = Math.max(20, Number(settings?.engineeringBandWidth ?? VISUAL_TUNER_DEFAULTS.engineeringBandWidth));
    return { min: Math.max(115, center - width / 2), max: Math.min(285, center + width / 2) };
  }
  if (type === "frontier") {
    const center = Number(settings?.frontierRadiusCenter ?? VISUAL_TUNER_DEFAULTS.frontierRadiusCenter);
    const width = Math.max(30, Number(settings?.frontierBandWidth ?? VISUAL_TUNER_DEFAULTS.frontierBandWidth));
    return { min: Math.max(255, center - width / 2), max: Math.min(398, center + width / 2) };
  }
  return { ...GRAPH_CONFIG.radialZones.product };
}

function getRadialZonesSnapshot(settings = visualSettings) {
  return {
    product: getRadialZone("product", settings),
    engineering: getRadialZone("engineering", settings),
    frontier: getRadialZone("frontier", settings)
  };
}

function graphPolarWithGeometry(centerX, centerY, radius, angleDegrees, xScale, tiltDegrees) {
  const angle = angleDegrees * Math.PI / 180;
  const unrotated = {
    x: centerX + radius * xScale * Math.cos(angle),
    y: centerY + radius * Math.sin(angle)
  };
  return rotatePointAround(unrotated.x, unrotated.y, centerX, centerY, tiltDegrees);
}

function graphPointToLogicalPolarWithGeometry(point, centerX, centerY, xScale, tiltDegrees) {
  const unrotated = rotatePointAround(point.x, point.y, centerX, centerY, -tiltDegrees);
  const logicalX = (unrotated.x - centerX) / xScale;
  const logicalY = unrotated.y - centerY;
  return {
    radius: Math.hypot(logicalX, logicalY),
    angle: Math.atan2(logicalY, logicalX) * 180 / Math.PI
  };
}

function mapRadiusBetweenZones(radius, oldZone, newZone) {
  if (!oldZone || !newZone) return radius;
  const oldSpan = Math.max(1, oldZone.max - oldZone.min);
  const t = clamp((radius - oldZone.min) / oldSpan, 0, 1);
  return newZone.min + t * Math.max(1, newZone.max - newZone.min);
}

function applyUnifiedGraphGeometry() {
  const nextTilt = Number(visualSettings.graphTilt || 0);
  const nextXScale = getGraphXScale();
  const nextZones = getRadialZonesSnapshot();
  const nextQRadialExpansion = getQRadialExpansion();
  const nextQTrackDirection = getQTrackDirection();
  const nextQTrackTilt = getQTrackTilt();
  const nextQRadialStagger = getQRadialStagger();
  const qTrackChanged = Math.abs(nextQRadialExpansion - appliedQRadialExpansion) > 1e-6
    || nextQTrackDirection !== appliedQTrackDirection
    || Math.abs(nextQTrackTilt - appliedQTrackTilt) > 1e-6
    || Math.abs(nextQRadialStagger - appliedQRadialStagger) > 1e-6;
  const previousZones = appliedRadialZoneSnapshot || getRadialZonesSnapshot(VISUAL_TUNER_DEFAULTS);
  const productZoneChanged = ["min", "max"].some(boundary =>
    Math.abs(previousZones.product[boundary] - nextZones.product[boundary]) > 1e-6
  );
  const geometryChanged = Math.abs(nextTilt - appliedGraphTilt) > 1e-6
    || Math.abs(nextXScale - appliedGraphAspectRatio) > 1e-6
    || ["engineering", "frontier"].some(type => {
      const previous = previousZones[type];
      const next = nextZones[type];
      return Math.abs(previous.min - next.min) > 1e-6 || Math.abs(previous.max - next.max) > 1e-6;
    });

  if (geometryChanged && state.graphLayoutNodes.length) {
    stopGraphLayoutSimulation();
    state.graphLayoutNodes.forEach(node => {
      const oldPolar = graphPointToLogicalPolarWithGeometry(
        node,
        GRAPH_CENTER.x,
        GRAPH_CENTER.y,
        appliedGraphAspectRatio,
        appliedGraphTilt
      );
      const nextRadius = node.type === "product"
        ? clamp(oldPolar.radius, nextZones.product.min, nextZones.product.max)
        : mapRadiusBetweenZones(oldPolar.radius, previousZones[node.type], nextZones[node.type]);
      const nextPoint = graphPolarWithGeometry(
        GRAPH_CENTER.x,
        GRAPH_CENTER.y,
        nextRadius,
        oldPolar.angle,
        nextXScale,
        nextTilt
      );
      node.x = nextPoint.x;
      node.y = nextPoint.y;
      node.targetRadius = nextRadius;
      if (node.fx != null || node.fy != null) {
        node.fx = nextPoint.x;
        node.fy = nextPoint.y;
      }
    });

    updateGraphLayoutDom(
      state.graphLayoutNodes,
      state.graphEdgeBindings,
      state.graphNodeBindings,
      GRAPH_CENTER.x,
      GRAPH_CENTER.y
    );
    cacheGraphLayoutPositions(state.graphLayoutNodes);
  }

  appliedGraphTilt = nextTilt;
  appliedGraphAspectRatio = nextXScale;
  appliedRadialZoneSnapshot = nextZones;
  appliedQRadialExpansion = nextQRadialExpansion;
  appliedQTrackDirection = nextQTrackDirection;
  appliedQTrackTilt = nextQTrackTilt;
  appliedQRadialStagger = nextQRadialStagger;
  if (qTrackChanged) applyCurrentEngineeringTrackLayout();
  if (productZoneChanged) applyCurrentProductOrbitalLayout();
  applyGraphShellGeometry();
  updateOrbitalStarPositions();
}

function applyCurrentProductOrbitalLayout() {
  const products = Array.isArray(state.graphData?.core_products) ? state.graphData.core_products : [];
  const productEngineeringRelations = Array.isArray(state.graphData?.product_engineering_relations)
    ? state.graphData.product_engineering_relations
    : [];
  if (!products.length || !state.graphLayoutNodes.length) return;

  const engineeringPositions = state.graphLayoutNodes
    .filter(node => node.type === "engineering")
    .map(node => {
      const logicalPoint = graphPointToLogicalPolar(node, GRAPH_CENTER.x, GRAPH_CENTER.y);
      return {
        x: node.x,
        y: node.y,
        angle: logicalPoint.angle,
        radius: logicalPoint.radius,
        item: node.item
      };
    });
  const productPositions = computeProductAnchoredLayout({
    products,
    productEngineeringRelations,
    engineeringPositions,
    centerX: GRAPH_CENTER.x,
    centerY: GRAPH_CENTER.y
  });
  const positionByProductId = new Map(
    productPositions.map(position => [String(position.item.product_id), position])
  );

  state.graphLayoutNodes.filter(node => node.type === "product").forEach(node => {
    const position = positionByProductId.get(String(node.item.product_id));
    if (!position) return;
    node.x = position.x;
    node.y = position.y;
    node.fx = position.x;
    node.fy = position.y;
    node.anchorX = position.x;
    node.anchorY = position.y;
    node.targetRadius = position.radius;
    node.labelAngle = position.angle * Math.PI / 180;
    const element = state.graphNodeBindings.get(node.id);
    if (element) updateGraphNodeGeometry(element, node, GRAPH_CENTER.x, GRAPH_CENTER.y);
  });
  cacheGraphLayoutPositions(state.graphLayoutNodes);
  applyRelationshipEdgePaths();
}

function applyGraphShellGeometry() {
  if (!dom.kgSvg) return;
  const tilt = Number(visualSettings.graphTilt || 0);
  const xScale = getGraphXScale();
  const transform = `rotate(${tilt.toFixed(3)} ${GRAPH_CENTER.x} ${GRAPH_CENTER.y})`;
  const shellGeometry = [
    [".technology-shell-halo", 400, 400],
    [".technology-shell-rim", 398, 398],
    [".technology-shell-inner-rim", 393, 394]
  ];
  shellGeometry.forEach(([selector, radiusXBase, radiusY]) => {
    const element = dom.kgSvg.querySelector(selector);
    if (!element) return;
    element.setAttribute("rx", (radiusXBase * xScale).toFixed(3));
    element.setAttribute("ry", Number(radiusY).toFixed(3));
    element.setAttribute("transform", transform);
  });
  dom.kgSvg.querySelectorAll(".orbital-trace[data-logical-radius]").forEach(element => {
    const radius = Number(element.dataset.logicalRadius);
    element.setAttribute("rx", (radius * xScale).toFixed(3));
    element.setAttribute("ry", radius.toFixed(3));
    element.setAttribute("transform", transform);
  });
}

function applyRelationshipEdgePaths() {
  state.graphEdgeBindings.forEach(({ element, link }) => {
    if (!element || !link?.source || !link?.target) return;
    element.setAttribute("d", createOrbitalFlowPath(link.source, link.target, {
      relationType: link.relationType
    }));
  });
}

function applySectorVisualTransforms() {
  if (!dom.kgSvg) return;
  const graphTilt = Number(visualSettings.graphTilt || 0);
  const aspectFactor = getGraphXScale() / GRAPH_GEOMETRY.xScale;
  Object.entries(SECTOR_FIELD_LAYOUTS).forEach(([category, layout]) => {
    const visualOffset = getSectorRotationOffset(category);
    const totalVisualAngle = graphTilt + visualOffset;
    const stretchedBaseCenter = {
      x: GRAPH_CENTER.x + (layout.cx - GRAPH_CENTER.x) * aspectFactor,
      y: layout.cy
    };
    const rotatedCenter = rotatePointAround(stretchedBaseCenter.x, stretchedBaseCenter.y, GRAPH_CENTER.x, GRAPH_CENTER.y, totalVisualAngle);
    const field = dom.kgSvg.querySelector(`.technology-sector[data-category="${category}"]`);
    if (field) {
      field.setAttribute("cx", rotatedCenter.x.toFixed(3));
      field.setAttribute("cy", rotatedCenter.y.toFixed(3));
      field.setAttribute("rx", (layout.rx * aspectFactor * visualSettings.sectorScale).toFixed(3));
      field.setAttribute("ry", (layout.ry * visualSettings.sectorScale).toFixed(3));
      field.setAttribute("transform", `rotate(${(layout.rotation + totalVisualAngle).toFixed(3)} ${rotatedCenter.x.toFixed(3)} ${rotatedCenter.y.toFixed(3)})`);
    }

    const labelPoint = getSectorLabelAnchor(category, layout, visualOffset);
    const { guideStart, guideEnd } = getSectorLabelGuidePoints(labelPoint);
    const guide = dom.kgSvg.querySelector(`.sector-label-guide[data-category="${category}"]`);
    if (guide) {
      guide.setAttribute("x1", guideStart.x.toFixed(3));
      guide.setAttribute("y1", guideStart.y.toFixed(3));
      guide.setAttribute("x2", guideEnd.x.toFixed(3));
      guide.setAttribute("y2", guideEnd.y.toFixed(3));
    }
    const dot = dom.kgSvg.querySelector(`.sector-label-dot[data-category="${category}"]`);
    if (dot) {
      dot.setAttribute("cx", guideEnd.x.toFixed(3));
      dot.setAttribute("cy", guideEnd.y.toFixed(3));
    }
    const label = dom.kgSvg.querySelector(`.sector-label[data-category="${category}"]`);
    if (label) {
      label.setAttribute("x", labelPoint.x.toFixed(3));
      label.setAttribute("y", labelPoint.y.toFixed(3));
    }
  });
}

function getSectorLabelAnchor(category, layout, visualOffset = 0) {
  const categoryKey = getVisualCategoryKey(category);
  const suffix = categoryKey === "digital" ? "Digital" : categoryKey === "industrial" ? "Industrial" : "Green";
  const labelAngle = Number(visualSettings[`sectorLabelAngle${suffix}`] ?? layout.labelAngle);
  const labelRadius = Number(visualSettings[`sectorLabelRadius${suffix}`] ?? layout.labelRadius);
  const rawPoint = graphPolar(
    GRAPH_CENTER.x,
    GRAPH_CENTER.y,
    labelRadius,
    labelAngle + visualOffset
  );
  return {
    x: clamp(rawPoint.x, BASE_GRAPH_VIEWBOX.x + 80, BASE_GRAPH_VIEWBOX.x + BASE_GRAPH_VIEWBOX.width - 80),
    y: clamp(rawPoint.y, BASE_GRAPH_VIEWBOX.y + 94, BASE_GRAPH_VIEWBOX.y + BASE_GRAPH_VIEWBOX.height - 36)
  };
}

function getSectorLabelGuidePoints(labelPoint) {
  const deltaX = labelPoint.x - GRAPH_CENTER.x;
  const deltaY = labelPoint.y - GRAPH_CENTER.y;
  const distance = Math.max(1, Math.hypot(deltaX, deltaY));
  const directionX = deltaX / distance;
  const directionY = deltaY / distance;
  return {
    guideStart: {
      x: labelPoint.x - directionX * 48,
      y: labelPoint.y - directionY * 48
    },
    guideEnd: {
      x: labelPoint.x - directionX * 25,
      y: labelPoint.y - directionY * 25
    }
  };
}

function applyTechnologyNodeScale() {
  if (!dom.kgSvg) return;
  dom.kgSvg.querySelectorAll(".graph-node circle[data-base-r]").forEach(circle => {
    const baseRadius = Number(circle.dataset.baseR);
    if (!Number.isFinite(baseRadius)) return;
    const node = circle.closest(".graph-node");
    let scale = 1;
    if (node?.classList.contains("product-node")) {
      scale = visualSettings.productScale;
    } else if (node?.classList.contains("engineering-node")) {
      scale = visualSettings.nodeScale * visualSettings.engineeringScale;
    } else if (node?.classList.contains("frontier-node")) {
      scale = visualSettings.nodeScale * visualSettings.frontierScale;
    }
    circle.setAttribute("r", (baseRadius * scale).toFixed(3));
  });
  state.graphLayoutNodes.forEach(node => {
    const group = state.graphNodeBindings.get(node.id);
    if (group) updateGraphNodeGeometry(group, node, GRAPH_CENTER.x, GRAPH_CENTER.y);
  });
}

function applyLiveCategoryColors() {
  if (!dom.kgSvg) return;
  dom.kgSvg.querySelectorAll(".graph-node[data-category]").forEach(node => {
    node.style.setProperty("--node-color", getNodeVisualColor(node.dataset.category));
    const nodeType = node.classList.contains("frontier-node") ? "frontier" : "engineering";
    node.style.setProperty("--node-glow-color", getNodeGlowVisualColor(node.dataset.category, nodeType));
  });
  dom.kgSvg.querySelectorAll(".technology-sector[data-category], .technology-sector-gradient[data-category]").forEach(field => {
    field.style.setProperty("--sector-color", getSectorVisualColor(field.dataset.category));
  });
  dom.kgSvg.querySelectorAll(".sector-label[data-category]").forEach(label => {
    label.setAttribute("fill", getSectorVisualColor(label.dataset.category));
  });
  dom.kgSvg.querySelectorAll(".sector-label-guide[data-category]").forEach(guide => {
    guide.setAttribute("stroke", getSectorVisualColor(guide.dataset.category));
  });
  dom.kgSvg.querySelectorAll(".sector-label-dot[data-category]").forEach(dot => {
    dot.setAttribute("fill", getSectorVisualColor(dot.dataset.category));
  });
}

async function copyVisualSettings() {
  const exportSettings = {
    ...visualSettings,
    ...(visualSettings.backgroundPreset === "custom" && customBackgroundFileName
      ? { customBackgroundName: customBackgroundFileName }
      : {})
  };
  const payload = JSON.stringify(exportSettings, null, 2);
  try {
    await navigator.clipboard.writeText(payload);
    setVisualTunerStatus("当前视觉参数已复制，可直接发给我固化为默认值。");
  } catch (error) {
    const textarea = document.createElement("textarea");
    textarea.value = payload;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
    setVisualTunerStatus("当前视觉参数已复制。");
  }
}

function setVisualTunerStatus(message) {
  if (!dom.visualTunerStatus) return;
  dom.visualTunerStatus.textContent = message;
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
        researchContent: false,
        assessmentTargets: false,
        technicalRoute: false
      },
      parseMessage: "等待开始解析",
      parseResult: null,
      ...createInitialSharedProductState(),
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
  state.coreProductDisplayOverrides.delete(String(fileId));
  if (state.coreProductEditingId === String(fileId)) state.coreProductEditingId = null;
  state.aiResultsByProfile.forEach(profileResults => profileResults.delete(fileId));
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
  state.aiResultsByProfile.clear();
  state.coreProductDisplayOverrides.clear();
  state.coreProductEditingId = null;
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
  const activeProfile = getActiveProfileDefinition();
  dom.selectedFileCount.textContent = fileCount;
  dom.pendingFileCount.textContent = parseStats.pending;
  dom.apiStatus.textContent = state.apiStatus;
  dom.aiApiBadge.textContent = `AI SERVICE · ${state.aiServiceStatus}`;
  dom.aiApiBadge.dataset.state = state.aiServiceStatus;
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
  dom.deepAnalysisButton.disabled = taskLocked || activeProfile?.analysis_enabled === false;
  dom.profileSwitchers.forEach(container => {
    container.querySelectorAll("button").forEach(button => {
      button.disabled = taskLocked || state.isProfileLoading;
    });
  });
  dom.addWordButton.disabled = taskLocked;
  dom.clearFilesButton.disabled = taskLocked;
  dom.clearTaskButton.disabled = taskLocked;
  dom.coreProductManagerToggle.disabled = taskLocked;
  dom.exportAiResultsButton.disabled = taskLocked || !state.files.some(item =>
    ["success", "partial_success", "no_product", "core_product_review", "failed"].includes(item.aiStatus)
  );

  const parseDialog = document.getElementById("parseStatusDialog");
  if (parseDialog.open) renderParseStatus();
  renderCoreProductManager();
}

function toggleCoreProductManager() {
  state.coreProductManagerOpen = !state.coreProductManagerOpen;
  renderCoreProductManager();
}

function getCoreProductRecord(item) {
  if (!item || !GRAPH_ELIGIBLE_AI_STATUSES.has(item.aiStatus)) return null;
  const payload = item.aiResult;
  const analysis = payload?.analysis;
  const product = item.sharedCoreProduct;
  if (!payload || !analysis || !product) return null;

  const productId = String(payload.document_id || item.id);
  const override = state.coreProductDisplayOverrides.get(productId) || {};
  return {
    product_id: productId,
    name: override.display_name || product.display_name,
    original_display_name: product.display_name,
    full_name: product.full_name,
    source_file: payload.file_name || item.file.name,
    hidden: Boolean(override.hidden),
    payload,
    analysis,
    product
  };
}

function getRecognizedCoreProducts(files = state.files) {
  return files.map(getCoreProductRecord).filter(Boolean);
}

function renderCoreProductManager() {
  if (!dom.coreProductManagerToggle || !dom.coreProductManagerList) return;

  const products = getRecognizedCoreProducts();
  const visibleCount = products.filter(product => !product.hidden).length;
  dom.coreProductManagerCount.textContent = products.length;
  dom.coreProductManagerToggle.setAttribute("aria-expanded", String(state.coreProductManagerOpen));
  dom.coreProductManagerPanel.hidden = !state.coreProductManagerOpen;
  dom.coreProductManagerSummary.textContent = products.length
    ? `已识别${products.length}项，当前显示${visibleCount}项。修改仅影响当前图谱显示。`
    : "分析完成后可管理图谱中的核心产品。";
  dom.coreProductManagerList.replaceChildren();

  if (!products.length) {
    const empty = document.createElement("p");
    empty.className = "core-product-manager-empty";
    empty.textContent = "当前尚未识别到核心产品。";
    dom.coreProductManagerList.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  products.forEach(product => {
    const card = document.createElement("article");
    card.className = `core-product-manager-card${product.hidden ? " is-hidden" : ""}`;

    const head = document.createElement("div");
    head.className = "core-product-manager-card-head";
    const name = document.createElement("strong");
    name.textContent = product.name;
    head.appendChild(name);
    if (product.hidden) {
      const status = document.createElement("span");
      status.className = "core-product-manager-status";
      status.textContent = "已隐藏";
      head.appendChild(status);
    }
    card.appendChild(head);

    if (product.full_name && product.full_name !== product.name) {
      const formalName = document.createElement("small");
      formalName.className = "core-product-manager-formal-name";
      formalName.textContent = `正式名称：${product.full_name}`;
      card.appendChild(formalName);
    }
    if (product.source_file) {
      const source = document.createElement("small");
      source.className = "core-product-manager-source";
      source.textContent = `来源：${product.source_file}`;
      card.appendChild(source);
    }

    if (state.coreProductEditingId === product.product_id) {
      const form = document.createElement("form");
      form.className = "core-product-manager-edit-form";
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 16;
      input.required = true;
      input.value = product.name;
      input.className = "core-product-manager-input";
      input.setAttribute("aria-label", `修改${product.name}的显示名称`);
      const actions = document.createElement("div");
      actions.className = "core-product-manager-actions";
      const save = document.createElement("button");
      save.type = "submit";
      save.className = "primary core-product-manager-action";
      save.textContent = "保存";
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "secondary core-product-manager-action";
      cancel.textContent = "取消";
      cancel.addEventListener("click", () => {
        state.coreProductEditingId = null;
        renderCoreProductManager();
      });
      actions.append(save, cancel);
      form.append(input, actions);
      form.addEventListener("submit", event => {
        event.preventDefault();
        saveCoreProductDisplayName(product.product_id, input.value);
      });
      card.appendChild(form);
      fragment.appendChild(card);
      requestAnimationFrame(() => input.focus());
      return;
    }

    const actions = document.createElement("div");
    actions.className = "core-product-manager-actions";
    const rename = document.createElement("button");
    rename.type = "button";
    rename.className = "secondary core-product-manager-action";
    rename.textContent = "修改名称";
    rename.disabled = state.isParsing || state.isAnalyzing;
    rename.addEventListener("click", () => {
      state.coreProductEditingId = product.product_id;
      renderCoreProductManager();
    });
    const visibility = document.createElement("button");
    visibility.type = "button";
    visibility.className = `${product.hidden ? "primary" : "secondary"} core-product-manager-action`;
    visibility.textContent = product.hidden ? "恢复显示" : "隐藏";
    visibility.disabled = state.isParsing || state.isAnalyzing;
    visibility.addEventListener("click", () => toggleCoreProductVisibility(product));
    actions.append(rename, visibility);
    card.appendChild(actions);
    fragment.appendChild(card);
  });
  dom.coreProductManagerList.appendChild(fragment);
}

function setCoreProductDisplayOverride(productId, changes) {
  const key = String(productId);
  const current = state.coreProductDisplayOverrides.get(key) || {};
  const next = { ...current, ...changes };
  if (!next.display_name && !next.hidden) state.coreProductDisplayOverrides.delete(key);
  else state.coreProductDisplayOverrides.set(key, next);
}

function saveCoreProductDisplayName(productId, displayName) {
  const normalized = String(displayName || "").trim();
  if (!normalized) {
    setTaskMessage("核心产品显示名称不能为空。", "warning");
    return;
  }
  setCoreProductDisplayOverride(productId, { display_name: normalized });
  state.coreProductEditingId = null;
  refreshRealGraphFromState();
  setTaskMessage("核心产品显示名称已更新，仅影响当前图谱显示。", "normal");
}

function toggleCoreProductVisibility(product) {
  setCoreProductDisplayOverride(product.product_id, { hidden: !product.hidden });
  state.coreProductEditingId = null;
  if (state.selectedNodeKey === `product:${product.product_id}`) {
    state.selectedNodeKey = null;
    setDrawerState("right", false);
  }
  refreshRealGraphFromState();
  setTaskMessage(
    product.hidden ? "核心产品已恢复显示。" : "核心产品节点及其关联线已隐藏。",
    "normal"
  );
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
  if (getActiveProfileDefinition()?.analysis_enabled === false) return "视角待建设";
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
    ["researchContent", "主要研究内容", "research_content"],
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

  const product = item.sharedCoreProduct || analysis.core_product;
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
  lines.push(`机械校验拒绝的技术候选：${records.length}项`);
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
  const academic = state.activeProfileId === "academic";
  lines.push(`${academic ? "学术研究领域" : "工程专业技术"}：${records.length}项`);
  if (!records.length) {
    lines.push("- 无", "");
    return;
  }
  records.forEach((technology, index) => {
    lines.push(
      `${index + 1}. ${technology.technology_name}`,
      `   编号：${technology.engineering_id}`,
      ...(technology.category ? [`   分类：${technology.category}`] : []),
      `   关联方式：${formatEngineeringRelationType(technology.relation_type) || technology.relation_type || "—"}`,
      `   判断理由：${technology.relation_reason || "—"}`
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
      `   来源：${technology.source || "—"}`,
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
  const isDomain = kind === "domain" || kind === "engineering";
  const matchElement = isDomain ? dom.domainMatchCount : dom.frontierMatchCount;
  const listElement = isDomain ? dom.domainLibraryList : dom.frontierLibraryList;
  const baseMessage = isDomain ? "专业领域技术库加载失败。" : "共性前沿技术库加载失败。";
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
  const profile = getActiveProfileDefinition();
  if (profile?.status === "planned" && !state.engineeringTechnologies.length) {
    dom.domainMatchCount.textContent = `${profile.name}术语库待建设，当前0项`;
    dom.domainLibraryList.replaceChildren();
    const empty = document.createElement("p");
    empty.className = "empty-list-message";
    empty.textContent = `${profile.name}术语库待建设，当前0项。`;
    dom.domainLibraryList.appendChild(empty);
    return;
  }
  if (profile?.profile_id === "academic") {
    renderAcademicLibrary(entries);
    return;
  }
  renderSectorLibrary({
    entries,
    allEntries: state.engineeringTechnologies,
    categoryOrder: TECHNOLOGY_CATEGORY_ORDER,
    matchElement: dom.domainMatchCount,
    listElement: dom.domainLibraryList,
    emptyMessage: "没有匹配的专业领域技术。",
    kind: "engineering"
  });
}

function renderAcademicLibrary(entries) {
  dom.domainMatchCount.textContent = `匹配 ${entries.length} / ${state.engineeringTechnologies.length} 项`;
  dom.domainLibraryList.replaceChildren();
  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "empty-list-message";
    empty.textContent = "没有匹配的学术研究领域。";
    dom.domainLibraryList.appendChild(empty);
    return;
  }

  const groupKeys = [...new Set(entries.map(item => item.primary_discipline_code))];
  groupKeys.forEach(primaryCode => {
    const items = entries.filter(item => item.primary_discipline_code === primaryCode);
    const group = document.createElement("section");
    group.className = "term-group";
    const heading = document.createElement("h3");
    heading.textContent = `${primaryCode} ${items[0].primary_discipline_name}（${items.length}）`;
    group.appendChild(heading);
    items.forEach(item => {
      const entry = document.createElement("div");
      entry.className = "term-item compact-term";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "term-entry-button";
      button.setAttribute("aria-expanded", "false");
      const title = document.createElement("strong");
      title.textContent = item.secondary_discipline_name;
      button.appendChild(title);
      const detail = document.createElement("div");
      detail.className = "term-entry-detail";
      detail.hidden = true;
      appendDetailText(detail, "一级学科", `${item.primary_discipline_code} ${item.primary_discipline_name}`);
      appendDetailText(detail, "二级学科", `${item.secondary_discipline_code} ${item.secondary_discipline_name}`);
      appendDetailText(detail, "来源", item.source || "—");
      button.addEventListener("click", () => {
        detail.hidden = !detail.hidden;
        button.setAttribute("aria-expanded", String(!detail.hidden));
      });
      entry.append(button, detail);
      group.appendChild(entry);
    });
    dom.domainLibraryList.appendChild(group);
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
      appendDetailText(
        detail,
        "编号",
        kind === "engineering" ? item.engineering_id : item.frontier_id
      );
      appendDetailText(detail, "分类", item.category);
      if (kind === "engineering") {
        if (item.major_category) appendDetailText(detail, "权威专业分类", item.major_category);
        appendDetailText(detail, "来源", item.source || "—");
        appendDetailText(detail, "技术说明/依据", item.basis || "—");
      } else {
        appendDetailText(detail, "来源", item.source || "—");
        appendDetailText(detail, "参考场景", item.reference_scenario || "—");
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
    researchContent: Boolean(parsedFields.research_content),
    assessmentTargets: Boolean(parsedFields.assessment_targets),
    technicalRoute: Boolean(parsedFields.technical_route)
  };
  const recognizedCount = Object.values(item.parsedFields).filter(Boolean).length;
  item.parseMessage = `提取${document.paragraph_count || 0}个普通段落，识别${recognizedCount}/5个目标字段`;
  resetFileAiState(item, "AI分析服务尚未接入");
}

function emptyParsedFields() {
  return {
    projectName: false,
    researchPurpose: false,
    researchContent: false,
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


function createInitialSharedProductState() {
  return {
    sharedProductStatus: "pending",
    sharedCoreProduct: null,
    sharedProductIssue: null,
    sharedProductPerformance: null
  };
}


function getSharedProductStatusMessage(status) {
  const messages = {
    no_product: "未识别到符合规则的核心产品",
    core_product_review: "核心产品未通过证据校验，等待人工复核",
    failed: "共享核心产品识别失败，可再次点击深度分析重试"
  };
  return messages[status] || "等待共享核心产品识别";
}


function createSharedProductOnlyResult(item, model = "deepseek-v4-flash") {
  return {
    status: item.sharedProductStatus,
    document_id: item.id,
    file_name: item.file.name,
    model,
    profile_id: state.activeProfileId,
    profile_name: getActiveProfileDefinition()?.name || state.activeProfileId,
    profile_version: null,
    analysis: {
      terminology_version: null,
      core_product: item.sharedCoreProduct,
      engineering_technologies: [],
      frontier_technologies: [],
      engineering_frontier_mappings: [],
      rejected_candidates: [],
      core_product_issue: item.sharedProductIssue,
      engineering_technology_issue: null
    },
    performance: item.sharedProductPerformance
  };
}


function resetFileAiState(item, message = "等待AI分析") {
  Object.assign(item, createInitialSharedProductState());
  item.aiStatus = "pending";
  item.aiMessage = message;
  item.aiResult = null;
  item.aiPerformance = null;
  state.aiResultsByProfile.forEach(profileResults => profileResults.delete(item.id));
}

function saveActiveProfileResults() {
  const profileResults = new Map();
  state.files.forEach(item => {
    profileResults.set(item.id, {
      aiStatus: item.aiStatus,
      aiMessage: item.aiMessage,
      aiResult: item.aiResult,
      aiPerformance: item.aiPerformance
    });
  });
  state.aiResultsByProfile.set(state.activeProfileId, profileResults);
}

function restoreProfileResults(profileId) {
  const profileResults = state.aiResultsByProfile.get(profileId);
  state.files.forEach(item => {
    const cached = profileResults?.get(item.id);
    if (cached) {
      item.aiStatus = cached.aiStatus;
      item.aiMessage = cached.aiMessage;
      item.aiResult = cached.aiResult;
      item.aiPerformance = cached.aiPerformance;
      return;
    }
    if (["no_product", "core_product_review", "failed"].includes(item.sharedProductStatus)) {
      item.aiStatus = item.sharedProductStatus;
      item.aiMessage = getSharedProductStatusMessage(item.sharedProductStatus);
      item.aiResult = createSharedProductOnlyResult(item);
      item.aiPerformance = item.sharedProductPerformance;
      return;
    }
    item.aiStatus = "pending";
    item.aiMessage = item.parseStatus === "success" ? "等待当前知识视角AI分析" : "等待Word解析完成";
    item.aiResult = null;
    item.aiPerformance = null;
  });
}

function getPendingAnalysisFiles() {
  return state.files.filter(item => {
    if (item.parseStatus !== "success") return false;
    if (["pending", "failed"].includes(item.sharedProductStatus)) return true;
    return item.sharedProductStatus === "success" && ["pending", "failed"].includes(item.aiStatus);
  });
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
  const activeProfile = getActiveProfileDefinition();
  if (!activeProfile || activeProfile.analysis_enabled === false) {
    const profileName = activeProfile?.name || state.activeProfileId;
    setTaskMessage(`${profileName}术语库尚未建设，当前不能执行深度分析。`, "warning");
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
      const reason = health.analysis_enabled === false
        ? `${activeProfile.name}术语库尚未建设。`
        : health.api_key_configured === false
        ? "后端尚未配置DeepSeek API Key。"
        : health.terminology_loaded === false
          ? "V1.2受控词库加载失败。"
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
  const url = `${AI_HEALTH_URL}?profile_id=${encodeURIComponent(state.activeProfileId)}`;
  const response = await fetch(url, { method: "GET" });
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
  item.aiMessage = item.sharedProductStatus === "success"
    ? "正在使用共享核心产品匹配当前知识视角技术"
    : "正在识别共享核心产品";
  item.aiResult = null;
  item.aiPerformance = null;
  updateTaskStatus();
  renderParseStatus();

  let payload = {};
  let stage = item.sharedProductStatus === "success" ? "engineering" : "product";
  try {
    if (item.sharedProductStatus !== "success") {
      item.sharedProductStatus = "analyzing";
      const productResponse = await fetch(PRODUCT_ANALYZE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document_id: item.id,
          file_name: item.file.name,
          analysis_text: analysisText
        })
      });
      const productPayload = await readJsonResponse(productResponse);
      item.sharedProductPerformance = productPayload.performance || null;
      if (!productResponse.ok) {
        throw new Error(productPayload.error || `核心产品识别接口返回HTTP ${productResponse.status}`);
      }
      if (!["success", "no_product", "core_product_review"].includes(productPayload.status)
        || !productPayload.product_analysis) {
        throw new Error("核心产品识别接口返回的数据结构不完整。");
      }

      item.sharedProductStatus = productPayload.status;
      item.sharedCoreProduct = productPayload.product_analysis.core_product || null;
      item.sharedProductIssue = productPayload.product_analysis.core_product_issue || null;
      if (productPayload.status !== "success") {
        item.aiStatus = productPayload.status;
        item.aiMessage = getSharedProductStatusMessage(productPayload.status);
        item.aiResult = createSharedProductOnlyResult(item, productPayload.model);
        item.aiPerformance = item.sharedProductPerformance;
        return;
      }
      if (!item.sharedCoreProduct) throw new Error("核心产品识别成功但未返回核心产品。");

      state.aiResultsByProfile.forEach(profileResults => profileResults.delete(item.id));
      stage = "engineering";
      item.aiMessage = "共享核心产品已确认，正在匹配当前知识视角技术";
      updateTaskStatus();
      renderParseStatus();
    }

    const response = await fetch(DOCUMENT_ANALYZE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        document_id: item.id,
        file_name: item.file.name,
        analysis_text: analysisText,
        profile_id: state.activeProfileId,
        shared_core_product: item.sharedCoreProduct
      })
    });
    payload = await readJsonResponse(response);
    item.aiPerformance = payload.performance || null;
    if (!response.ok) throw new Error(payload.error || `AI分析接口返回HTTP ${response.status}`);
    if (!["success", "partial_success"].includes(payload.status) || !payload.analysis) {
      throw new Error("AI分析接口返回的数据结构不完整。");
    }
    if (payload.profile_id !== state.activeProfileId) {
      throw new Error("AI分析接口返回的知识视角与当前选择不一致。");
    }
    if (JSON.stringify(payload.analysis.core_product) !== JSON.stringify(item.sharedCoreProduct)) {
      throw new Error("AI分析接口返回的核心产品与共享核心产品不一致。");
    }
    item.aiStatus = payload.status;
    const resultMessages = {
      success: "AI分析和机械合法性校验完成",
      partial_success: "部分技术候选未通过机械合法性校验，其余有效结果已保留"
    };
    item.aiMessage = resultMessages[payload.status];
    item.aiResult = payload;
  } catch (error) {
    console.error(error);
    if (stage === "product") {
      item.sharedProductStatus = "failed";
      item.sharedCoreProduct = null;
      item.sharedProductIssue = error.message || "核心产品识别失败";
    }
    item.aiStatus = "failed";
    item.aiMessage = stage === "product"
      ? `核心产品识别失败：${error.message || "AI服务不可用"}`
      : `当前知识视角技术匹配失败：${error.message || "AI分析失败"}`;
    item.aiResult = stage === "product" ? createSharedProductOnlyResult(item) : null;
  } finally {
    saveActiveProfileResults();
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
      version: "V0.8A",
      model: successfulResult?.model || "deepseek-v4-flash",
      terminology_version: successfulResult?.analysis?.terminology_version || "V1.2",
      profile_id: state.activeProfileId,
      profile_name: successfulResult?.profile_name || getActiveProfileDefinition()?.name || state.activeProfileId,
      profile_version: successfulResult?.profile_version ?? null,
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
  const engineeringTechnologies = new Map(
    state.engineeringTechnologies.map(technology => [
      technology.engineering_id,
      {
        ...technology,
        engineering_id: technology.engineering_id,
        technology_name: technology.name,
        is_active: false
      }
    ])
  );
  const frontierTechnologies = new Map(
    state.frontierTechnologies.map(technology => [
      technology.frontier_id,
      { ...technology, is_active: false }
    ])
  );
  const productEngineeringRelations = [];
  const productEngineeringKeys = new Set();
  const activeEngineeringIds = new Set();
  const activeFrontierIds = new Set();
  const activeMappingKeys = new Set();

  files.forEach(item => {
    const coreProduct = getCoreProductRecord(item);
    if (!coreProduct || coreProduct.hidden) return;
    const { payload, analysis, product } = coreProduct;
    const productId = coreProduct.product_id;
    const sourceFile = coreProduct.source_file;
    coreProducts.push({
      product_id: productId,
      name: coreProduct.name,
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
      if (!technology?.engineering_id || !technology?.technology_name) return;
      selectedEngineeringIds.add(technology.engineering_id);
      activeEngineeringIds.add(technology.engineering_id);
      if (!engineeringTechnologies.has(technology.engineering_id)) {
        engineeringTechnologies.set(technology.engineering_id, {
          engineering_id: technology.engineering_id,
          technology_name: technology.technology_name,
          category: technology.category,
          basis: "",
          is_active: true
        });
      }

      const relationKey = `${productId}::${technology.engineering_id}`;
      if (productEngineeringKeys.has(relationKey)) return;
      productEngineeringKeys.add(relationKey);
      productEngineeringRelations.push({
        product_id: productId,
        engineering_id: technology.engineering_id,
        technology_name: technology.technology_name,
        source_file: sourceFile,
        evidence: cloneEvidence(technology.evidence),
        relation_type: technology.relation_type || null,
        relation_reason: technology.relation_reason || null
      });
    });

    (Array.isArray(analysis.frontier_technologies) ? analysis.frontier_technologies : []).forEach(technology => {
      if (!technology?.frontier_id || !technology?.name || !technology?.category) return;
      if (!frontierTechnologies.has(technology.frontier_id)) {
        frontierTechnologies.set(technology.frontier_id, { ...technology, is_active: false });
      }
    });

    (Array.isArray(analysis.engineering_frontier_mappings) ? analysis.engineering_frontier_mappings : []).forEach(mapping => {
      if (!selectedEngineeringIds.has(mapping?.engineering_id)) return;
      if (!frontierTechnologies.has(mapping?.frontier_id)) return;
      const relationKey = `${mapping.engineering_id}::${mapping.frontier_id}`;
      activeMappingKeys.add(relationKey);
      activeFrontierIds.add(mapping.frontier_id);
    });
  });

  activeEngineeringIds.forEach(engineeringId => {
    const technology = engineeringTechnologies.get(engineeringId);
    if (technology) technology.is_active = true;
  });
  activeFrontierIds.forEach(frontierId => {
    const technology = frontierTechnologies.get(frontierId);
    if (technology) technology.is_active = true;
  });

  const engineeringFrontierMappings = state.strongMappings.map(mapping => ({
    ...mapping,
    is_active: activeMappingKeys.has(`${mapping.engineering_id}::${mapping.frontier_id}`)
  }));

  return {
    metadata: {
      mode: coreProducts.length ? "real" : "panorama",
      profile_id: state.activeProfileId,
      profile_name: getActiveProfileDefinition()?.name || state.activeProfileId,
      source_document_count: coreProducts.length,
      panorama_engineering_count: engineeringTechnologies.size,
      panorama_frontier_count: frontierTechnologies.size,
      panorama_mapping_count: engineeringFrontierMappings.length,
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
  const hasPanorama = graphData.frontier_technologies.length > 0;
  if (hasPanorama) {
    state.mode = productCount ? "real" : "panorama";
    state.graphStatus = productCount ? "关系点亮" : "技术全景";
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
  state.aiResultsByProfile.clear();
  state.coreProductDisplayOverrides.clear();
  state.coreProductEditingId = null;
  state.mode = "empty";
  state.apiStatus = "未连接";
  state.aiServiceStatus = "未检查";
  dom.fileInput.value = "";
  renderFileList();
  refreshRealGraphFromState();
  updateTaskStatus();
  setTaskMessage("当前任务已清空，技术全景继续保留。可重新添加Word任务书。");
}

function renderEmptyResults(modeLabel = "空状态") {
  stopGraphLayoutSimulation();
  state.graphLayoutNodes = [];
  state.graphEdgeBindings = [];
  state.graphNodeBindings = new Map();
  state.graphPrimaryParentByFrontierId = new Map();
  state.legendFilter = null;
  clearGraphLegendFilterClasses();
  renderGraphLegend();
  setResultCounts(0, 0, 0);
  dom.kgSvg.replaceChildren();
  dom.kgSvg.classList.remove("is-recognition-breathing");
  resetGraphViewport();
  dom.graphEmptyState.hidden = false;
  dom.graphDescription.textContent = "核心产品—专业领域技术—共性前沿技术三层关联视图";
  dom.displayMode.textContent = modeLabel;
  dom.detailBox.textContent = "当前暂无分析结果。";
  dom.jsonBox.textContent = "{}";
}

function renderGraphLegend() {
  dom.graphLegend.replaceChildren();
  dom.graphSectorLegend.replaceChildren();

  [
    ["全部显示", "all", "all"],
    ["核心产品", "product", "type:product"],
    ["专业领域技术", "engineering", "type:engineering"],
    ["共性前沿技术", "frontier", "type:frontier"]
  ].forEach(([label, type, filterId]) => {
    const legend = createGraphLegendButton(label, filterId);
    legend.classList.add("graph-type-legend");
    const marker = document.createElement("i");
    marker.className = `graph-type-marker ${type}`;
    legend.append(marker, document.createTextNode(label));
    dom.graphLegend.appendChild(legend);
  });

  GRAPH_CONFIG.categories.forEach(category => {
    const color = getCategoryColor(category);
    const legend = createGraphLegendButton(category, `category:${category}`);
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

function applyCurrentEngineeringTrackLayout() {
  if (state.activeProfileId === "academic" || !state.graphLayoutNodes.length) return;
  const engineeringTechnologies = Array.isArray(state.graphData?.engineering_technologies)
    ? state.graphData.engineering_technologies
    : [];
  if (!engineeringTechnologies.length) return;

  const preservedNonEngineeringPositions = new Map(
    state.graphLayoutNodes
      .filter(node => node.type !== "engineering")
      .map(node => [node.id, { x: node.x, y: node.y, fx: node.fx, fy: node.fy }])
  );
  stopGraphLayoutSimulation();
  state.graphLayoutNodes.filter(node => node.type !== "engineering").forEach(node => {
    const preserved = preservedNonEngineeringPositions.get(node.id);
    if (!preserved) return;
    node.x = preserved.x;
    node.y = preserved.y;
    node.fx = preserved.fx;
    node.fy = preserved.fy;
  });
  const positions = createEngineeringPositions(
    engineeringTechnologies,
    GRAPH_CENTER.x,
    GRAPH_CENTER.y
  );
  const positionById = new Map(
    positions.map(position => [String(position.item.engineering_id), position])
  );
  state.graphLayoutNodes.filter(node => node.type === "engineering").forEach(node => {
    const position = positionById.get(String(node.item.engineering_id));
    if (!position) return;
    const displayedPosition = Math.abs(orbitMotionOffset) > 0.0001
      ? graphPolar(
        GRAPH_CENTER.x,
        GRAPH_CENTER.y,
        position.radius,
        position.angle + orbitMotionOffset
      )
      : position;
    node.x = displayedPosition.x;
    node.y = displayedPosition.y;
    node.anchorX = displayedPosition.x;
    node.anchorY = displayedPosition.y;
    node.targetRadius = position.radius;
    node.labelAngle = (position.angle + orbitMotionOffset) * Math.PI / 180;
    if (node.fx != null || node.fy != null) {
      node.fx = displayedPosition.x;
      node.fy = displayedPosition.y;
    }
    const element = state.graphNodeBindings.get(node.id);
    if (element) updateGraphNodeGeometry(element, node, GRAPH_CENTER.x, GRAPH_CENTER.y);
  });
  state.graphLayoutNodes.filter(node => node.type === "engineering").forEach(node => {
    state.graphLayoutPositions.set(node.id, { x: node.x, y: node.y });
  });
  applyRelationshipEdgePaths();
}

function createGraphLegendButton(label, filterId) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "graph-legend-filter";
  button.dataset.legendFilter = filterId;
  button.setAttribute("aria-label", `按${label}聚焦图谱`);
  button.setAttribute("aria-pressed", String(state.legendFilter === filterId));
  button.classList.toggle("is-active", state.legendFilter === filterId);
  button.addEventListener("click", () => setGraphLegendFilter(filterId));
  return button;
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

  state.legendFilter = null;
  clearGraphLegendFilterClasses();
  renderGraphLegend();
  const currentStats = computeCurrentGraphStats(data);
  setResultCounts(currentStats.productCount, currentStats.engineeringCount, currentStats.frontierCount);
  state.selectedNodeKey = null;
  drawThreeLayerGraph({
    products,
    engineeringTechnologies,
    frontierTechnologies,
    productEngineeringRelations,
    engineeringFrontierMappings
  });
  syncRecognitionBreathingState();
  dom.graphEmptyState.hidden = true;
  const realDocumentCount = data?.metadata?.source_document_count || products.length;
  const profile = getActiveProfileDefinition();
  const qLabel = profile?.profile_id === "academic" ? "学术研究领域" : "专业领域技术";
  dom.graphDescription.textContent = products.length
    ? `${profile?.name || "当前视角"} · 已汇总${realDocumentCount}份任务书 · 相关技术链路点亮，其余技术保留为全景背景`
    : profile?.status === "planned"
      ? `${profile.name}术语库待建设 · 当前展示${frontierTechnologies.length}项共享共性前沿技术`
      : `${profile?.name || "当前视角"}技术全景 · ${engineeringTechnologies.length}项${qLabel}、${frontierTechnologies.length}项共性前沿技术与${engineeringFrontierMappings.length}条固定映射`;
  dom.displayMode.textContent = products.length ? "科研产品链路聚焦" : "技术全景预展示";
  dom.detailBox.textContent = products.length
    ? "点击节点查看当前科研产品的三层技术链路。"
    : profile?.status === "planned"
      ? `${profile.name}专业领域技术库尚未建设；可查看共享共性前沿技术节点。`
      : `当前展示${profile?.name || "当前视角"}技术全景。点击${qLabel}或共性前沿技术查看详情。`;
  dom.jsonBox.textContent = JSON.stringify(data, null, 2);
}

function setResultCounts(productCount, engineeringCount, frontierCount) {
  document.getElementById("mProduct").textContent = productCount;
  dom.mEngineering.textContent = engineeringCount;
  dom.mFrontier.textContent = frontierCount;
}

function computeCurrentGraphStats(data = state.graphData) {
  const products = Array.isArray(data?.core_products) ? data.core_products : [];
  if (!products.length) {
    return { productCount: 0, engineeringCount: 0, frontierCount: 0 };
  }

  const productIds = new Set(products.map(product => product.product_id).filter(Boolean));
  const engineeringIds = new Set(
    (Array.isArray(data?.product_engineering_relations) ? data.product_engineering_relations : [])
      .filter(relation => productIds.has(relation.product_id))
      .map(relation => relation.engineering_id)
      .filter(Boolean)
  );
  const frontierIds = new Set(
    (Array.isArray(data?.engineering_frontier_mappings) ? data.engineering_frontier_mappings : [])
      .filter(mapping => engineeringIds.has(mapping.engineering_id))
      .map(mapping => mapping.frontier_id)
      .filter(Boolean)
  );

  return {
    productCount: productIds.size,
    engineeringCount: engineeringIds.size,
    frontierCount: frontierIds.size
  };
}

function drawThreeLayerGraph({
  products,
  engineeringTechnologies,
  frontierTechnologies,
  productEngineeringRelations,
  engineeringFrontierMappings
}) {
  stopGraphLayoutSimulation();
  orbitMotionOffset = 0;
  orbitMotionLastTimestamp = null;
  const svg = dom.kgSvg;
  svg.replaceChildren();
  resetGraphViewport();

  const centerX = GRAPH_CENTER.x;
  const centerY = GRAPH_CENTER.y;
  const hasProducts = products.length > 0;
  drawTechnologyGalaxyFoundation(svg, centerX, centerY);
  drawCategorySectors(svg, centerX, centerY);
  drawTechnologyShell(svg, centerX, centerY);
  drawOrbitalTraces(svg, centerX, centerY);
  orbitalStarLayer = createSvgElement("g", {
    class: "orbital-star-layer",
    "aria-hidden": "true"
  });
  svg.appendChild(orbitalStarLayer);
  applyOrbitalStarSettings();
  if (!hasProducts) drawProductLandingZone(svg, centerX, centerY);

  const orbitalLayout = computeOrbitalLayout({
    engineeringTechnologies,
    frontierTechnologies,
    productEngineeringRelations,
    engineeringFrontierMappings,
    hasProducts,
    centerX,
    centerY
  });
  state.graphPrimaryParentByFrontierId = orbitalLayout.primaryParentByFrontierId;
  const productPositions = computeProductAnchoredLayout({
    products,
    productEngineeringRelations,
    engineeringPositions: orbitalLayout.engineeringPositions,
    centerX,
    centerY
  });
  const layoutNodes = createGalaxyLayoutNodes(
    products,
    engineeringTechnologies,
    frontierTechnologies,
    orbitalLayout,
    productPositions,
    centerX,
    centerY
  );
  const nodeById = new Map(layoutNodes.map(node => [node.id, node]));
  const layoutLinks = createGalaxyLayoutLinks(
    productEngineeringRelations,
    engineeringFrontierMappings,
    nodeById,
    hasProducts,
    orbitalLayout.primaryParentByFrontierId
  );
  applyDefaultGraphLabelVisibility(layoutNodes, hasProducts);
  const edgeBindings = [];
  const nodeBindings = new Map();
  const edgeLayers = createGraphEdgeLayers(svg);
  const nodeLayers = createGraphNodeLayers(svg);

  layoutLinks.forEach(link => {
    const edge = createRelationshipEdge(link.source, link.target, link.edgeKey, {
      relationType: link.relationType,
      isPrimary: link.isPrimary,
      isTaskRelation: link.isTaskRelation
    });
    const defaultLayer = getDefaultRelationshipEdgeLayer(edgeLayers, link);
    const activeLayer = link.relationType === "product-engineering"
      ? edgeLayers.activeProductEngineering
      : edgeLayers.activeEngineeringFrontier;
    edgeBindings.push({ element: edge, link, defaultLayer, activeLayer });
    defaultLayer.appendChild(edge);
  });

  ["frontier", "engineering", "product"].forEach(type => {
    layoutNodes.filter(node => node.type === type).forEach(node => {
      const academicEngineering = state.activeProfileId === "academic" && node.type === "engineering";
      const color = academicEngineering
        ? "#f4fbff"
        : node.type === "product"
        ? getCss("--product")
        : getCategoryColor(node.category);
      const element = makeGraphNode(node, {
        type: node.type,
        color,
        hasProducts
      });
      nodeBindings.set(node.id, element);
      nodeLayers[type].appendChild(element);
    });
  });

  state.graphLayoutNodes = layoutNodes;
  state.graphEdgeBindings = edgeBindings;
  state.graphNodeBindings = nodeBindings;
  updateGraphLayoutDom(layoutNodes, edgeBindings, nodeBindings, centerX, centerY);
  updateVisibleGraphEdges();
  applyVisualSettings({ save: false });
  if (isD3LayoutAvailable()) {
    startGraphLayoutSimulation(layoutNodes, layoutLinks, edgeBindings, nodeBindings, centerX, centerY);
  }
}

function createGraphEdgeLayers(svg) {
  const layers = {
    backgroundEngineeringFrontier: createSvgElement("g", { class: "graph-edge-layer background-pq-edge-layer" }),
    taskEngineeringFrontier: createSvgElement("g", { class: "graph-edge-layer task-pq-edge-layer" }),
    taskProductEngineering: createSvgElement("g", { class: "graph-edge-layer task-product-edge-layer" }),
    activeEngineeringFrontier: createSvgElement("g", { class: "graph-edge-layer active-pq-edge-layer" }),
    activeProductEngineering: createSvgElement("g", { class: "graph-edge-layer active-product-edge-layer" })
  };
  svg.append(
    layers.backgroundEngineeringFrontier,
    layers.taskEngineeringFrontier,
    layers.taskProductEngineering,
    layers.activeEngineeringFrontier,
    layers.activeProductEngineering
  );
  return layers;
}

function getDefaultRelationshipEdgeLayer(edgeLayers, link) {
  if (link.relationType === "product-engineering") return edgeLayers.taskProductEngineering;
  return getEdgeVisualState(link) === "task"
    ? edgeLayers.taskEngineeringFrontier
    : edgeLayers.backgroundEngineeringFrontier;
}

function createGraphNodeLayers(svg) {
  const layers = {
    frontier: createSvgElement("g", { class: "graph-node-layer frontier-node-layer" }),
    engineering: createSvgElement("g", { class: "graph-node-layer engineering-node-layer" }),
    product: createSvgElement("g", { class: "graph-node-layer product-node-layer" })
  };
  svg.append(layers.frontier, layers.engineering, layers.product);
  return layers;
}

function drawTechnologyGalaxyFoundation(svg, centerX, centerY) {
  const outerRadius = 398;
  const radiusX = outerRadius * getGraphXScale();
  const radiusY = outerRadius;

  const galaxy = createSvgElement("image", {
    href: GRAPH_VISUAL_ASSETS.galaxyCore,
    x: centerX - radiusX,
    y: centerY - radiusY,
    width: radiusX * 2,
    height: radiusY * 2,
    preserveAspectRatio: "xMidYMid meet",
    class: "technology-galaxy-image"
  });

  const coreShade = createSvgElement("ellipse", {
    cx: centerX,
    cy: centerY,
    rx: 118,
    ry: 82,
    class: "technology-galaxy-core-shade"
  });

  svg.append(galaxy, coreShade);
  applyGalaxyVisualTransform();
}

function drawTechnologyShell(svg, centerX, centerY) {
  const outerRadius = 398;
  const radiusX = outerRadius * getGraphXScale();
  const radiusY = outerRadius;
  svg.append(
    createSvgElement("ellipse", {
      cx: centerX,
      cy: centerY,
      rx: radiusX + 2,
      ry: radiusY + 2,
      class: "technology-shell technology-shell-halo"
    }),
    createSvgElement("ellipse", {
      cx: centerX,
      cy: centerY,
      rx: radiusX,
      ry: radiusY,
      class: "technology-shell technology-shell-rim"
    }),
    createSvgElement("ellipse", {
      cx: centerX,
      cy: centerY,
      rx: Math.max(0, radiusX - 5),
      ry: Math.max(0, radiusY - 4),
      class: "technology-shell technology-shell-inner-rim"
    })
  );
}

function drawProductLandingZone(svg, centerX, centerY) {
  svg.append(
    createSvgElement("circle", { cx: centerX, cy: centerY, r: 52, class: "center-disc" }),
    createSvgText(centerX, centerY - 3, "核心产品", "center-main"),
    createSvgText(centerX, centerY + 18, "等待任务书识别", "center-sub")
  );
}

function drawOrbitalTraces(svg, centerX, centerY) {
  [
    { radius: 125, className: "orbital-trace orbital-trace-inner" },
    { radius: 272, className: "orbital-trace orbital-trace-separator" }
  ].forEach(({ radius, className }) => {
    svg.appendChild(createSvgElement("ellipse", {
      cx: centerX,
      cy: centerY,
      rx: radius * getGraphXScale(),
      ry: radius,
      class: className,
      "data-logical-radius": radius
    }));
  });
}

function drawCategorySectors(svg, centerX, centerY) {
  const defs = createSvgElement("defs");
  GRAPH_CONFIG.categoryZones.forEach((zone, index) => {
    const layout = SECTOR_FIELD_LAYOUTS[zone.category];
    if (!layout) return;
    const color = getSectorVisualColor(zone.category);
    const gradientId = `category-zone-gradient-${index}`;
    const gradient = createSvgElement("radialGradient", {
      id: gradientId,
      cx: "50%",
      cy: "50%",
      r: "50%",
      fx: "50%",
      fy: "50%",
      class: "technology-sector-gradient",
      "data-category": zone.category,
      style: `--sector-color: ${color}`
    });
    gradient.append(
      createSvgElement("stop", { offset: "0%", class: "technology-sector-stop-core" }),
      createSvgElement("stop", { offset: "42%", class: "technology-sector-stop-mid" }),
      createSvgElement("stop", { offset: "72%", class: "technology-sector-stop-edge" }),
      createSvgElement("stop", { offset: "100%", class: "technology-sector-stop-fade" })
    );
    defs.appendChild(gradient);

    const field = createSvgElement("ellipse", {
      cx: layout.cx,
      cy: layout.cy,
      rx: layout.rx,
      ry: layout.ry,
      class: "technology-sector",
      fill: `url(#${gradientId})`,
      transform: `rotate(${layout.rotation} ${layout.cx} ${layout.cy})`,
      "data-category": zone.category,
      style: `--sector-color: ${color}`
    });
    svg.appendChild(field);

  });
  svg.prepend(defs);
  applySectorVisualTransforms();
}

function computeProductAnchoredLayout({
  products,
  productEngineeringRelations,
  engineeringPositions,
  centerX,
  centerY
}) {
  if (!products.length) return [];

  const engineeringPositionById = new Map(
    engineeringPositions.map(position => [String(position.item.engineering_id), position])
  );
  const engineeringIdsByProductId = new Map();
  productEngineeringRelations.forEach(relation => {
    const productId = String(relation.product_id);
    const engineeringId = String(relation.engineering_id);
    if (!engineeringPositionById.has(engineeringId)) return;
    if (!engineeringIdsByProductId.has(productId)) engineeringIdsByProductId.set(productId, new Set());
    engineeringIdsByProductId.get(productId).add(engineeringId);
  });

  const stableProducts = [...products].sort((left, right) =>
    compareStableTechnologyIds(left, right, "product_id")
  );
  const descriptors = stableProducts.map((item, index) => {
    const productId = String(item.product_id);
    const linkedEngineering = [...(engineeringIdsByProductId.get(productId) || [])]
      .sort((left, right) => left.localeCompare(right, "zh-CN"))
      .map(engineeringId => ({
        engineeringId,
        position: engineeringPositionById.get(engineeringId)
      }));
    const fallbackAngle = -90 + (360 * index) / Math.max(1, stableProducts.length);
    return {
      item,
      productId,
      linkedEngineering,
      preferredAngle: computeProductPreferredAngle(
        linkedEngineering,
        fallbackAngle,
        centerX,
        centerY
      )
    };
  }).sort((left, right) => {
    if (left.linkedEngineering.length !== right.linkedEngineering.length) {
      return right.linkedEngineering.length - left.linkedEngineering.length;
    }
    if (left.preferredAngle !== right.preferredAngle) return left.preferredAngle - right.preferredAngle;
    return left.productId.localeCompare(right.productId, "zh-CN");
  });

  const productZone = getRadialZone("product");
  const productTrackRadius = (productZone.min + productZone.max) / 2;
  const minimumAngleSpacing = clamp(330 / Math.max(1, descriptors.length), 10, 28);
  const angleOffsets = [0];
  for (let offset = 2; offset <= 180; offset += 2) angleOffsets.push(-offset, offset);
  const placedProducts = [];

  descriptors.forEach(descriptor => {
    let bestCandidate = null;
    angleOffsets.forEach((angleOffset, offsetIndex) => {
      const angle = descriptor.preferredAngle + angleOffset;
      const point = graphPolar(centerX, centerY, productTrackRadius, angle);
      const respectsMinimumSpacing = placedProducts.every(placed =>
        angularDistanceDegrees(angle, placed.position.angle) >= minimumAngleSpacing
      );
      const relationshipCost = computeProductRelationshipDistanceCost(
        point,
        descriptor.linkedEngineering
      );
      const crossingPenalty = computeProductEdgeCrossingPenalty(
        point,
        descriptor.linkedEngineering,
        placedProducts
      );
      const collisionPenalty = computeProductCollisionPenalty(point, placedProducts);
      const deviationPenalty = angularDistanceDegrees(angle, descriptor.preferredAngle) * 2;
      const score = relationshipCost
        + crossingPenalty
        + collisionPenalty
        + deviationPenalty;
      const candidate = {
        ...point,
        angle,
        radius: productTrackRadius,
        radialLane: 0,
        respectsMinimumSpacing,
        score,
        stableOrder: offsetIndex
      };
      if (
        !bestCandidate
        || (candidate.respectsMinimumSpacing && !bestCandidate.respectsMinimumSpacing)
        || (candidate.respectsMinimumSpacing === bestCandidate.respectsMinimumSpacing
          && (candidate.score < bestCandidate.score
            || (candidate.score === bestCandidate.score && candidate.stableOrder < bestCandidate.stableOrder)))
      ) {
        bestCandidate = candidate;
      }
    });

    const position = {
      ...bestCandidate,
      preferredAngle: descriptor.preferredAngle,
      item: descriptor.item
    };
    placedProducts.push({
      productId: descriptor.productId,
      position,
      linkedEngineering: descriptor.linkedEngineering
    });
  });

  return placedProducts.map(entry => entry.position);
}

function computeProductPreferredAngle(linkedEngineering, fallbackAngle, centerX, centerY) {
  if (!linkedEngineering.length) return fallbackAngle;
  const centroid = linkedEngineering.reduce((sum, entry) => {
    sum.x += entry.position.x;
    sum.y += entry.position.y;
    return sum;
  }, { x: 0, y: 0 });
  centroid.x /= linkedEngineering.length;
  centroid.y /= linkedEngineering.length;
  const centroidPolar = graphPointToLogicalPolar(centroid, centerX, centerY);
  if (centroidPolar.radius >= 8) return centroidPolar.angle;

  const angles = linkedEngineering.map(entry => entry.position.angle);
  const vector = angles.reduce((sum, angle) => {
    const radians = angle * Math.PI / 180;
    sum.x += Math.cos(radians);
    sum.y += Math.sin(radians);
    return sum;
  }, { x: 0, y: 0 });
  const coherence = Math.hypot(vector.x, vector.y) / angles.length;
  if (coherence >= 0.18) return Math.atan2(vector.y, vector.x) * 180 / Math.PI;

  return [...angles].sort((left, right) => {
    const leftCost = angles.reduce((sum, angle) => sum + angularDistanceDegrees(left, angle), 0);
    const rightCost = angles.reduce((sum, angle) => sum + angularDistanceDegrees(right, angle), 0);
    if (leftCost !== rightCost) return leftCost - rightCost;
    return left - right;
  })[0];
}

function computeProductRelationshipDistanceCost(point, linkedEngineering) {
  if (!linkedEngineering.length) return 0;
  const totalDistance = linkedEngineering.reduce((sum, entry) =>
    sum + Math.hypot(point.x - entry.position.x, point.y - entry.position.y), 0
  );
  return totalDistance / linkedEngineering.length;
}

function computeProductCollisionPenalty(point, placedProducts) {
  return placedProducts.reduce((penalty, placed) => {
    const distance = Math.hypot(
      point.x - placed.position.x,
      point.y - placed.position.y
    );
    if (distance < 56) return penalty + 6000 + (56 - distance) * 320;
    if (distance < 78) return penalty + (78 - distance) * 14;
    return penalty;
  }, 0);
}

function computeProductEdgeCrossingPenalty(point, linkedEngineering, placedProducts) {
  let crossings = 0;
  linkedEngineering.forEach(currentLink => {
    placedProducts.forEach(placed => {
      placed.linkedEngineering.forEach(placedLink => {
        if (currentLink.engineeringId === placedLink.engineeringId) return;
        if (lineSegmentsProperlyIntersect(
          point,
          currentLink.position,
          placed.position,
          placedLink.position
        )) crossings += 1;
      });
    });
  });
  return crossings * 95;
}

function lineSegmentsProperlyIntersect(firstStart, firstEnd, secondStart, secondEnd) {
  const orientation = (start, end, point) =>
    (end.x - start.x) * (point.y - start.y) - (end.y - start.y) * (point.x - start.x);
  const firstSideA = orientation(firstStart, firstEnd, secondStart);
  const firstSideB = orientation(firstStart, firstEnd, secondEnd);
  const secondSideA = orientation(secondStart, secondEnd, firstStart);
  const secondSideB = orientation(secondStart, secondEnd, firstEnd);
  return firstSideA * firstSideB < 0 && secondSideA * secondSideB < 0;
}

function createRadiusSteps(zone, count = 4, padding = 6) {
  const start = zone.min + padding;
  const end = zone.max - padding;
  if (count <= 1 || end <= start) return [(zone.min + zone.max) / 2];
  return Array.from({ length: count }, (_, index) => start + (end - start) * index / (count - 1));
}

function compareStableTechnologyIds(left, right, idField) {
  const leftKey = String(left?.[idField] || left?.name || left?.technology_name || "");
  const rightKey = String(right?.[idField] || right?.name || right?.technology_name || "");
  return leftKey.localeCompare(rightKey, "zh-CN");
}

function createEngineeringPositions(technologies, centerX, centerY) {
  const positions = [];
  const radialZone = getRadialZone("engineering");
  const radialCenter = (radialZone.min + radialZone.max) / 2;
  const radialSpan = radialZone.max - radialZone.min;
  const radialLaneFactors = [0, -0.22, 0.22, -0.38, 0.38];
  const radialExpansion = getQRadialExpansion();
  const trackDirection = getQTrackDirection();
  const trackTilt = getQTrackTilt();
  const radialStagger = getQRadialStagger();

  GRAPH_CONFIG.categoryZones.forEach((zone, categoryIndex) => {
    const sectorItems = technologies
      .filter(item => item.category === zone.category)
      .sort((left, right) => compareStableTechnologyIds(left, right, "engineering_id"));
    const angleStart = zone.startAngle + 8;
    const angleEnd = zone.endAngle - 8;
    sectorItems.forEach((item, slotIndex) => {
      const t = sectorItems.length <= 1 ? 0.5 : slotIndex / (sectorItems.length - 1);
      const baseAngle = angleStart + (angleEnd - angleStart) * ((slotIndex + 1) / (sectorItems.length + 1));
      const angle = clamp(
        baseAngle + trackTilt * 10 * (2 * t - 1),
        angleStart,
        angleEnd
      );
      const laneIndex = (slotIndex + categoryIndex * 2) % radialLaneFactors.length;
      const directedT = trackDirection > 0 ? t : 1 - t;
      const expansionSpan = radialSpan * 0.56 * radialExpansion;
      const expansionBaseRadius = radialCenter - expansionSpan / 2;
      const trackRadius = expansionBaseRadius + expansionSpan * directedT;
      const thicknessOffset = radialLaneFactors[laneIndex] * radialSpan * radialStagger;
      const radius = clamp(
        trackRadius + thicknessOffset,
        radialZone.min + 3,
        radialZone.max - 3
      );
      positions.push({
        ...graphPolar(centerX, centerY, radius, angle),
        angle,
        radius,
        slotIndex,
        radialLane: laneIndex,
        item
      });
    });
  });
  return positions;
}

function createAcademicEngineeringPositions(
  technologies,
  frontierTechnologies,
  engineeringFrontierMappings,
  centerX,
  centerY
) {
  const intrinsicAngleByFrontierId = new Map();
  GRAPH_CONFIG.categoryZones.forEach(zone => {
    const items = frontierTechnologies
      .filter(item => item.category === zone.category)
      .sort((left, right) => compareStableTechnologyIds(left, right, "frontier_id"));
    items.forEach((item, index) => {
      intrinsicAngleByFrontierId.set(
        item.frontier_id,
        zone.startAngle + 7 + (zone.endAngle - zone.startAngle - 14) * ((index + 1) / (items.length + 1))
      );
    });
  });

  const frontierIdsByEngineeringId = new Map();
  engineeringFrontierMappings.forEach(mapping => {
    if (!frontierIdsByEngineeringId.has(mapping.engineering_id)) {
      frontierIdsByEngineeringId.set(mapping.engineering_id, []);
    }
    frontierIdsByEngineeringId.get(mapping.engineering_id).push(mapping.frontier_id);
  });
  const entries = technologies.map((item, index) => {
    const angles = (frontierIdsByEngineeringId.get(item.engineering_id) || [])
      .map(frontierId => intrinsicAngleByFrontierId.get(frontierId))
      .filter(Number.isFinite);
    let desiredAngle = -90 + 360 * ((index + 1) / (technologies.length + 1));
    if (angles.length) {
      const vector = angles.reduce((sum, angle) => {
        const radians = angle * Math.PI / 180;
        return { x: sum.x + Math.cos(radians), y: sum.y + Math.sin(radians) };
      }, { x: 0, y: 0 });
      desiredAngle = Math.atan2(vector.y, vector.x) * 180 / Math.PI;
      while (desiredAngle < -90) desiredAngle += 360;
      while (desiredAngle >= 270) desiredAngle -= 360;
    }
    return { item, desiredAngle, angle: desiredAngle };
  });
  resolveDeterministicCategoryAngles(entries, -84, 264);

  const radiusSteps = createRadiusSteps(getRadialZone("engineering"), 5, 5);
  return entries.map((entry, index) => {
    const radiusIndex = index % radiusSteps.length;
    const radius = radiusSteps[radiusIndex];
    return {
      ...graphPolar(centerX, centerY, radius, entry.angle),
      angle: entry.angle,
      radius,
      slotIndex: index,
      radialLane: radiusIndex,
      item: entry.item
    };
  });
}

function getMappingStrengthRank(mapping) {
  const rawValue = mapping?.relation_strength
    ?? mapping?.strength
    ?? mapping?.relation_level
    ?? mapping?.level
    ?? "strong";
  const value = String(rawValue).trim().toLowerCase();
  if (["强", "strong", "high", "3"].includes(value)) return 3;
  if (["中", "medium", "middle", "2"].includes(value)) return 2;
  if (["弱", "weak", "low", "1"].includes(value)) return 1;
  return 0;
}

function angularDistanceDegrees(leftAngle, rightAngle) {
  return Math.abs(shortestAngleDelta(leftAngle, rightAngle));
}

function comparePrimaryParentCandidates(left, right) {
  const fields = ["categoryPenalty", "activePenalty", "strengthPenalty", "distanceBucket", "load", "distance"];
  for (const field of fields) {
    if (left[field] !== right[field]) return left[field] - right[field];
  }
  return left.engineeringId.localeCompare(right.engineeringId, "zh-CN");
}

function computePrimaryParents({
  frontierEntries,
  engineeringPositions,
  engineeringFrontierMappings,
  productEngineeringRelations,
  hasProducts
}) {
  const engineeringPositionById = new Map(
    engineeringPositions.map(position => [position.item.engineering_id, position])
  );
  const activeEngineeringIds = new Set(
    productEngineeringRelations.map(relation => relation.engineering_id)
  );
  const mappingsByFrontierId = new Map();
  engineeringFrontierMappings.forEach(mapping => {
    if (!engineeringPositionById.has(mapping.engineering_id)) return;
    if (!mappingsByFrontierId.has(mapping.frontier_id)) mappingsByFrontierId.set(mapping.frontier_id, []);
    mappingsByFrontierId.get(mapping.frontier_id).push(mapping);
  });

  const loadByEngineeringId = new Map();
  const primaryParentByFrontierId = new Map();
  const assignmentOrder = [...frontierEntries].sort((left, right) => {
    const leftCount = mappingsByFrontierId.get(left.item.frontier_id)?.length || 0;
    const rightCount = mappingsByFrontierId.get(right.item.frontier_id)?.length || 0;
    if (leftCount !== rightCount) return leftCount - rightCount;
    return compareStableTechnologyIds(left.item, right.item, "frontier_id");
  });

  assignmentOrder.forEach(entry => {
    const zone = getCategoryZone(entry.item.category);
    const candidates = (mappingsByFrontierId.get(entry.item.frontier_id) || []).map(mapping => {
      const engineeringPosition = engineeringPositionById.get(mapping.engineering_id);
      const parentAngleInCategory = clampAngleToZone(
        engineeringPosition.angle,
        zone.startAngle + 7,
        zone.endAngle - 7
      );
      const distance = angularDistanceDegrees(entry.intrinsicAngle, parentAngleInCategory);
      return {
        mapping,
        engineeringId: mapping.engineering_id,
        categoryPenalty: engineeringPosition.item.category === entry.item.category ? 0 : 1,
        activePenalty: hasProducts && activeEngineeringIds.has(mapping.engineering_id) ? 0 : hasProducts ? 1 : 0,
        strengthPenalty: -getMappingStrengthRank(mapping),
        distanceBucket: Math.floor(distance / 7),
        load: loadByEngineeringId.get(mapping.engineering_id) || 0,
        distance
      };
    });
    candidates.sort(comparePrimaryParentCandidates);
    const primary = candidates[0];
    if (!primary) return;
    primaryParentByFrontierId.set(entry.item.frontier_id, primary.engineeringId);
    loadByEngineeringId.set(primary.engineeringId, primary.load + 1);
  });

  return primaryParentByFrontierId;
}

function resolveDeterministicCategoryAngles(entries, startAngle, endAngle) {
  if (!entries.length) return;
  const span = endAngle - startAngle;
  const minimumSpacing = clamp((span / Math.max(1, entries.length + 1)) * 0.72, 4.25, 8.5);
  entries.sort((left, right) => {
    if (left.desiredAngle !== right.desiredAngle) return left.desiredAngle - right.desiredAngle;
    return compareStableTechnologyIds(left.item, right.item, "frontier_id");
  });

  entries.forEach((entry, index) => {
    const minimum = index === 0 ? startAngle : entries[index - 1].angle + minimumSpacing;
    entry.angle = Math.max(minimum, clamp(entry.desiredAngle, startAngle, endAngle));
  });
  const overflow = entries[entries.length - 1].angle - endAngle;
  if (overflow > 0) entries.forEach(entry => { entry.angle -= overflow; });
  for (let index = entries.length - 2; index >= 0; index -= 1) {
    entries[index].angle = Math.min(entries[index].angle, entries[index + 1].angle - minimumSpacing);
  }
  const underflow = startAngle - entries[0].angle;
  if (underflow > 0) entries.forEach(entry => { entry.angle += underflow; });
}

function createFrontierPositions({
  technologies,
  engineeringPositions,
  engineeringFrontierMappings,
  productEngineeringRelations,
  hasProducts,
  centerX,
  centerY
}) {
  const engineeringPositionById = new Map(
    engineeringPositions.map(position => [position.item.engineering_id, position])
  );
  const frontierEntries = [];
  GRAPH_CONFIG.categoryZones.forEach(zone => {
    const sectorItems = technologies
      .filter(item => item.category === zone.category)
      .sort((left, right) => compareStableTechnologyIds(left, right, "frontier_id"));
    const angleStart = zone.startAngle + 7;
    const angleEnd = zone.endAngle - 7;
    sectorItems.forEach((item, slotIndex) => {
      frontierEntries.push({
        item,
        slotIndex,
        intrinsicAngle: angleStart + (angleEnd - angleStart) * ((slotIndex + 1) / (sectorItems.length + 1))
      });
    });
  });

  const primaryParentByFrontierId = computePrimaryParents({
    frontierEntries,
    engineeringPositions,
    engineeringFrontierMappings,
    productEngineeringRelations,
    hasProducts
  });
  const radiusSteps = createRadiusSteps(getRadialZone("frontier"), 5, 7);
  const directionSign = getRelationshipDirectionSign();
  const positions = [];

  GRAPH_CONFIG.categoryZones.forEach((zone, categoryIndex) => {
    const angleStart = zone.startAngle + 7;
    const angleEnd = zone.endAngle - 7;
    const categoryEntries = frontierEntries.filter(entry => entry.item.category === zone.category);
    const groups = new Map();
    categoryEntries.forEach(entry => {
      const primaryParentId = primaryParentByFrontierId.get(entry.item.frontier_id) || null;
      const groupKey = primaryParentId || `unparented:${entry.item.frontier_id}`;
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey).push({ ...entry, primaryParentId });
    });

    const orderedGroups = [...groups.entries()].map(([groupKey, entries]) => {
      entries.sort((left, right) => compareStableTechnologyIds(left.item, right.item, "frontier_id"));
      const parentPosition = engineeringPositionById.get(entries[0].primaryParentId);
      const anchorAngle = parentPosition
        ? clampAngleToZone(parentPosition.angle, angleStart, angleEnd)
        : entries[0].intrinsicAngle;
      return { groupKey, entries, anchorAngle };
    }).sort((left, right) => {
      if (left.anchorAngle !== right.anchorAngle) return left.anchorAngle - right.anchorAngle;
      return left.groupKey.localeCompare(right.groupKey, "zh-CN");
    });

    const pending = [];
    orderedGroups.forEach((group, groupIndex) => {
      const localSpacing = clamp(10 - group.entries.length * 0.8, 5.5, 8.5);
      group.entries.forEach((entry, clusterIndex) => {
        const centeredIndex = clusterIndex - (group.entries.length - 1) / 2;
        pending.push({
          ...entry,
          groupIndex,
          clusterIndex,
          desiredAngle: clamp(
            group.anchorAngle + directionSign * centeredIndex * localSpacing,
            angleStart,
            angleEnd
          )
        });
      });
    });
    resolveDeterministicCategoryAngles(pending, angleStart, angleEnd);
    pending.forEach(entry => {
      const radiusIndex = (entry.clusterIndex + entry.groupIndex * 2 + categoryIndex) % radiusSteps.length;
      const radius = radiusSteps[radiusIndex];
      positions.push({
        ...graphPolar(centerX, centerY, radius, entry.angle),
        angle: entry.angle,
        radius,
        radialLane: radiusIndex,
        primaryParentId: entry.primaryParentId,
        item: entry.item
      });
    });
  });

  return { positions, primaryParentByFrontierId };
}

function computeOrbitalLayout({
  engineeringTechnologies,
  frontierTechnologies,
  productEngineeringRelations,
  engineeringFrontierMappings,
  hasProducts,
  centerX,
  centerY
}) {
  const engineeringPositions = state.activeProfileId === "academic"
    ? createAcademicEngineeringPositions(
        engineeringTechnologies,
        frontierTechnologies,
        engineeringFrontierMappings,
        centerX,
        centerY
      )
    : createEngineeringPositions(engineeringTechnologies, centerX, centerY);
  const frontierLayout = createFrontierPositions({
    technologies: frontierTechnologies,
    engineeringPositions,
    engineeringFrontierMappings,
    productEngineeringRelations,
    hasProducts,
    centerX,
    centerY
  });
  return {
    engineeringPositions,
    frontierPositions: frontierLayout.positions,
    primaryParentByFrontierId: frontierLayout.primaryParentByFrontierId
  };
}

function createEngineeringVisualScale(technologies) {
  const degreeById = new Map(technologies.map(item => [item.engineering_id, 0]));
  state.strongMappings.forEach(mapping => {
    if (!degreeById.has(mapping.engineering_id)) return;
    degreeById.set(mapping.engineering_id, degreeById.get(mapping.engineering_id) + 1);
  });
  const degrees = [...degreeById.values()];
  const minimum = Math.min(...degrees);
  const maximum = Math.max(...degrees);
  const span = maximum - minimum || 1;
  return new Map(technologies.map(item => {
    const degree = degreeById.get(item.engineering_id) || 0;
    const normalized = Math.max(0, Math.min(1, (degree - minimum) / span));
    return [item.engineering_id, {
      radius: 5 + Math.sqrt(normalized) * 2,
      priority: degree,
      connectionDegree: degree
    }];
  }));
}

function createFrontierVisualScale(technologies) {
  const validScores = technologies
    .map(item => Number(item.authority_score))
    .filter(Number.isFinite)
    .sort((left, right) => left - right);
  const lowerBound = quantileSorted(validScores, 0.1);
  const upperBound = quantileSorted(validScores, 0.9);
  const span = upperBound - lowerBound || 1;
  return new Map(technologies.map(item => {
    const score = Number(item.authority_score);
    if (!Number.isFinite(score)) {
      return [item.frontier_id, { radius: 4.1, priority: -Infinity }];
    }
    const clipped = Math.max(lowerBound, Math.min(upperBound, score));
    const normalized = Math.max(0, Math.min(1, (clipped - lowerBound) / span));
    return [item.frontier_id, {
      radius: 2.6 + Math.sqrt(normalized) * 3.4,
      priority: score
    }];
  }));
}

function quantileSorted(values, percentile) {
  if (!values.length) return 0;
  const index = (values.length - 1) * percentile;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return values[lower];
  const weight = index - lower;
  return values[lower] * (1 - weight) + values[upper] * weight;
}

function applyDefaultGraphLabelVisibility(nodes, hasProducts) {
  const selectBackgroundLabels = (type, limitPerCategory) => GRAPH_CONFIG.categoryZones.flatMap(zone => nodes
    .filter(node => node.type === type && node.category === zone.category && !node.item.is_active)
    .sort((left, right) => right.visualPriority - left.visualPriority)
    .slice(0, limitPerCategory));
  const engineeringBackground = selectBackgroundLabels("engineering", 2);
  const frontierBackground = selectBackgroundLabels("frontier", hasProducts ? 1 : 2);
  const visibleKeys = new Set([
    ...engineeringBackground.map(node => node.id),
    ...frontierBackground.map(node => node.id)
  ]);
  nodes.forEach(node => {
    node.defaultLabelVisible = node.type === "product"
      || Boolean(node.item.is_active)
      || visibleKeys.has(node.id);
  });
}

function isD3LayoutAvailable() {
  const d3 = window.d3;
  return Boolean(
    d3
    && typeof d3.forceSimulation === "function"
    && typeof d3.forceCollide === "function"
    && typeof d3.forceX === "function"
    && typeof d3.forceY === "function"
  );
}

function createGalaxyLayoutNodes(
  products,
  engineeringTechnologies,
  frontierTechnologies,
  orbitalLayout,
  productPositions,
  centerX,
  centerY
) {
  const engineeringVisuals = createEngineeringVisualScale(engineeringTechnologies);
  const frontierVisuals = createFrontierVisualScale(frontierTechnologies);
  const engineeringPositions = orbitalLayout.engineeringPositions;
  const frontierPositions = orbitalLayout.frontierPositions;
  const productFallback = new Map(
    productPositions
      .map(position => [position.item.product_id, position])
  );
  const engineeringFallback = new Map(
    engineeringPositions
      .map(position => [position.item.engineering_id, position])
  );
  const frontierFallback = new Map(
    frontierPositions
      .map(position => [position.item.frontier_id, position])
  );

  return [
    ...products.map(item => createGalaxyLayoutNode(
      "product",
      item,
      productFallback.get(item.product_id),
      centerX,
      centerY,
      { radius: 8.2, priority: 1 }
    )),
    ...engineeringTechnologies.map(item => createGalaxyLayoutNode(
      "engineering",
      item,
      engineeringFallback.get(item.engineering_id),
      centerX,
      centerY,
      engineeringVisuals.get(item.engineering_id)
    )),
    ...frontierTechnologies.map(item => createGalaxyLayoutNode(
      "frontier",
      item,
      frontierFallback.get(item.frontier_id),
      centerX,
      centerY,
      frontierVisuals.get(item.frontier_id)
    ))
  ];
}

function createGalaxyLayoutNode(type, item, fallback, centerX, centerY, visual) {
  const id = graphNodeKey(type, item);
  const category = type === "product" ? null : item.category;
  const cachedPosition = state.graphLayoutPositions.get(id);
  const hasCachedPosition = Number.isFinite(cachedPosition?.x) && Number.isFinite(cachedPosition?.y);
  const isPinned = type !== "product" && hasCachedPosition && state.graphPinnedNodes.has(id);
  const validatedCachedPosition = hasCachedPosition
    ? clampNodeToAllowedZone({ type, category }, cachedPosition, centerX, centerY)
    : null;
  if (validatedCachedPosition) {
    state.graphLayoutPositions.set(id, validatedCachedPosition);
  }
  const position = isPinned ? { ...fallback, ...validatedCachedPosition } : fallback;
  const node = {
    id,
    type,
    category,
    item,
    visualRadius: visual.radius,
    visualPriority: visual.priority,
    x: position.x,
    y: position.y,
    labelAngle: position.angle * Math.PI / 180,
    primaryParentId: type === "frontier" ? position.primaryParentId || null : null
  };
  const radialZone = getRadialZone(type);
  node.targetRadius = clamp(
    Number(position.radius ?? ((radialZone.min + radialZone.max) / 2)),
    radialZone.min,
    radialZone.max
  );
  if (category) {
    const categoryZone = getCategoryZone(category);
    const categoryAngle = (categoryZone.startAngle + categoryZone.endAngle) / 2;
    const categoryAnchor = graphPolar(centerX, centerY, node.targetRadius, categoryAngle);
    node.categoryAnchorX = categoryAnchor.x;
    node.categoryAnchorY = categoryAnchor.y;
  } else {
    node.categoryAnchorX = centerX;
    node.categoryAnchorY = centerY;
  }
  node.anchorX = node.x;
  node.anchorY = node.y;
  if (isPinned || type === "product") {
    node.fx = position.x;
    node.fy = position.y;
  }
  return node;
}

function createGalaxyLayoutLinks(
  productEngineeringRelations,
  engineeringFrontierMappings,
  nodeById,
  hasProducts,
  primaryParentByFrontierId
) {
  const links = [];
  const taskEngineeringIds = new Set(
    productEngineeringRelations.map(relation => String(relation.engineering_id))
  );
  engineeringFrontierMappings.forEach(mapping => {
    const source = nodeById.get(`engineering:${mapping.engineering_id}`);
    const target = nodeById.get(`frontier:${mapping.frontier_id}`);
    if (!source || !target) return;
    links.push({
      source,
      target,
      edgeKey: `${source.id}->${target.id}`,
      relationType: "engineering-frontier",
      isTaskRelation: hasProducts && taskEngineeringIds.has(String(mapping.engineering_id)),
      isPrimary: primaryParentByFrontierId.get(mapping.frontier_id) === mapping.engineering_id,
      hasProducts
    });
  });
  productEngineeringRelations.forEach(relation => {
    const source = nodeById.get(`product:${relation.product_id}`);
    const target = nodeById.get(`engineering:${relation.engineering_id}`);
    if (!source || !target) return;
    links.push({
      source,
      target,
      edgeKey: `${source.id}->${target.id}`,
      relationType: "product-engineering",
      isTaskRelation: true,
      isPrimary: true,
      hasProducts
    });
  });
  return links;
}

function getVisibleGraphEdges(focusedNodeKey = null) {
  const visibleEdgeKeys = new Set();
  const bindings = state.graphEdgeBindings;
  if (!focusedNodeKey) {
    bindings.forEach(({ link }) => {
      if (link.relationType === "product-engineering" || link.isPrimary) {
        visibleEdgeKeys.add(link.edgeKey);
      }
    });
    return visibleEdgeKeys;
  }

  const [focusedType] = focusedNodeKey.split(":");
  if (focusedType === "product") {
    const subgraph = getActiveSubgraphForProduct(focusedNodeKey.slice("product:".length));
    return new Set([
      ...subgraph.productEngineeringEdges,
      ...subgraph.primaryPQEdges,
      ...subgraph.secondaryPQEdges
    ]);
  }

  const relatedEngineeringKeys = new Set();
  if (focusedType === "engineering") {
    relatedEngineeringKeys.add(focusedNodeKey);
  } else if (focusedType === "frontier") {
    bindings.forEach(({ link }) => {
      if (link.relationType === "engineering-frontier" && link.target.id === focusedNodeKey) {
        relatedEngineeringKeys.add(link.source.id);
      }
    });
  }

  bindings.forEach(({ link }) => {
    if (link.relationType === "product-engineering") {
      const visible = relatedEngineeringKeys.has(link.target.id);
      if (visible) visibleEdgeKeys.add(link.edgeKey);
      return;
    }
    const visible = focusedType === "frontier"
      ? link.target.id === focusedNodeKey
      : relatedEngineeringKeys.has(link.source.id);
    if (visible) visibleEdgeKeys.add(link.edgeKey);
  });
  return visibleEdgeKeys;
}

function getActiveSubgraphForProduct(productId) {
  const normalizedProductId = String(productId);
  const productEngineeringRelations = state.graphData?.product_engineering_relations || [];
  const engineeringFrontierMappings = state.graphData?.engineering_frontier_mappings || [];
  const engineeringIds = new Set(
    productEngineeringRelations
      .filter(relation => String(relation.product_id) === normalizedProductId)
      .map(relation => String(relation.engineering_id))
  );
  const productEngineeringEdges = new Set(
    [...engineeringIds].map(engineeringId => `product:${normalizedProductId}->engineering:${engineeringId}`)
  );
  const frontierIds = new Set();
  const primaryPQEdges = new Set();
  const secondaryPQEdges = new Set();

  engineeringFrontierMappings.forEach(mapping => {
    const engineeringId = String(mapping.engineering_id);
    if (!engineeringIds.has(engineeringId)) return;
    const frontierId = String(mapping.frontier_id);
    const edgeKey = `engineering:${engineeringId}->frontier:${frontierId}`;
    const primaryParentId = state.graphPrimaryParentByFrontierId.get(mapping.frontier_id);
    frontierIds.add(frontierId);
    if (String(primaryParentId) === engineeringId) primaryPQEdges.add(edgeKey);
    else secondaryPQEdges.add(edgeKey);
  });

  return {
    products: new Set([`product:${normalizedProductId}`]),
    engineeringNodes: new Set([...engineeringIds].map(id => `engineering:${id}`)),
    frontierNodes: new Set([...frontierIds].map(id => `frontier:${id}`)),
    productEngineeringEdges,
    primaryPQEdges,
    secondaryPQEdges
  };
}

function updateVisibleGraphEdges(focusedNodeKey = null) {
  const visibleEdgeKeys = getVisibleGraphEdges(focusedNodeKey);
  state.graphEdgeBindings.forEach(({ element, link }) => {
    const isVisible = visibleEdgeKeys.has(link.edgeKey);
    element.classList.toggle("is-edge-hidden", !isVisible);
    element.classList.toggle(
      "is-interaction-visible",
      Boolean(focusedNodeKey) && isVisible && link.relationType === "engineering-frontier"
    );
  });
}

function startGraphLayoutSimulation(nodes, _links, edgeBindings, nodeBindings, centerX, centerY) {
  const d3 = window.d3;
  const simulation = d3.forceSimulation(nodes)
    .alpha(0.34)
    .alphaMin(0.025)
    .alphaDecay(0.085)
    .velocityDecay(0.52)
    .force("collide", d3.forceCollide()
      .radius(node => {
        if (node.type === "product") return 27;
        const scale = node.type === "engineering"
          ? visualSettings.nodeScale * visualSettings.engineeringScale
          : visualSettings.nodeScale * visualSettings.frontierScale;
        if (node.type === "engineering") return node.visualRadius * scale + 8;
        return node.visualRadius * scale + 6;
      })
      .strength(0.86)
      .iterations(2))
    .force("anchorX", d3.forceX(node => node.anchorX)
      .strength(node => node.type === "product" ? 0 : 0.22))
    .force("anchorY", d3.forceY(node => node.anchorY)
      .strength(node => node.type === "product" ? 0 : 0.22));

  let settled = false;
  const settle = () => {
    if (settled) return;
    settled = true;
    simulation.stop();
    updateGraphLayoutDom(nodes, edgeBindings, nodeBindings, centerX, centerY);
    cacheGraphLayoutPositions(nodes);
    if (state.graphSimulation === simulation) {
      state.graphSimulation = null;
      state.graphSimulationNodes = [];
      if (state.graphSimulationTimer) window.clearTimeout(state.graphSimulationTimer);
      state.graphSimulationTimer = null;
    }
  };

  simulation.on("tick", () => {
    updateGraphLayoutDom(nodes, edgeBindings, nodeBindings, centerX, centerY);
    if (simulation.alpha() < GRAPH_LAYOUT_CONFIG.stopAlpha) settle();
  });
  simulation.on("end", settle);

  state.graphSimulation = simulation;
  state.graphSimulationNodes = nodes;
  state.graphSimulationTimer = window.setTimeout(settle, GRAPH_LAYOUT_CONFIG.settleDurationMs);
}

function stopGraphLayoutSimulation() {
  if (state.graphSimulationTimer) window.clearTimeout(state.graphSimulationTimer);
  if (state.graphSimulation) {
    state.graphSimulation.stop();
    cacheGraphLayoutPositions(state.graphSimulationNodes);
  }
  state.graphSimulation = null;
  state.graphSimulationTimer = null;
  state.graphSimulationNodes = [];
}

function cacheGraphLayoutPositions(nodes) {
  nodes.forEach(node => {
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
    const position = clampNodeToAllowedZone(node, node, GRAPH_CENTER.x, GRAPH_CENTER.y);
    node.x = position.x;
    node.y = position.y;
    state.graphLayoutPositions.set(node.id, position);
  });
}

function updateGraphLayoutDom(nodes, edgeBindings, nodeBindings, centerX, centerY) {
  nodes.forEach(node => {
    const position = clampNodeToAllowedZone(node, node, centerX, centerY);
    node.x = position.x;
    node.y = position.y;
    if (node.fx != null) node.fx = position.x;
    if (node.fy != null) node.fy = position.y;
    const element = nodeBindings.get(node.id);
    if (element) updateGraphNodeGeometry(element, node, centerX, centerY);
  });
  edgeBindings.forEach(({ element, link }) => {
    element.setAttribute("d", createOrbitalFlowPath(link.source, link.target, {
      relationType: link.relationType
    }));
  });
}

function updateGraphNodeGeometry(group, node, centerX, centerY) {
  const label = group.querySelector(".ring-node-label");
  group.querySelectorAll(".node-position-circle").forEach(circle => {
    circle.setAttribute("cx", node.x);
    circle.setAttribute("cy", node.y);
  });
  const engineeringStar = group.querySelector(".engineering-star");
  if (engineeringStar) {
    const baseRadius = Number(engineeringStar.dataset.baseRadius);
    if (Number.isFinite(baseRadius)) {
      const starRadius = baseRadius
        * visualSettings.nodeScale
        * visualSettings.engineeringScale
        * 1.12;
      engineeringStar.setAttribute(
        "points",
        createEngineeringStarPoints(node.x, node.y, starRadius)
      );
    }
  }

  const deltaX = node.x - centerX;
  const deltaY = node.y - centerY;
  const angleRadians = Math.hypot(deltaX, deltaY) > 1
    ? Math.atan2(deltaY, deltaX)
    : node.labelAngle;
  const directionX = Math.cos(angleRadians);
  const directionY = Math.sin(angleRadians);
  const nodeVisualScale = node.type === "product"
    ? visualSettings.productScale
    : node.type === "engineering"
      ? visualSettings.nodeScale * visualSettings.engineeringScale
      : visualSettings.nodeScale * visualSettings.frontierScale;
  const baseLabelDistance = node.type === "product" ? 40 : node.type === "engineering" ? 29 : 25;
  const labelDistance = baseLabelDistance + Math.max(0, nodeVisualScale - 1) * (node.type === "product" ? 11 : 8);
  const labelX = node.x + directionX * labelDistance;
  const lineCount = label.querySelectorAll("tspan").length;
  const labelLineHeight = Number(visualSettings.labelSize) * 1.15;
  let labelY = node.y + directionY * labelDistance + 4;
  if (directionY < -0.45) labelY -= (lineCount - 1) * labelLineHeight;
  const anchor = directionX < -0.22 ? "end" : directionX > 0.22 ? "start" : "middle";
  label.setAttribute("x", labelX);
  label.setAttribute("y", labelY);
  label.setAttribute("text-anchor", anchor);
  label.querySelectorAll("tspan").forEach((line, index) => {
    line.setAttribute("x", labelX);
    line.setAttribute("dy", index === 0 ? 0 : labelLineHeight);
  });
}

function createEngineeringStarPoints(centerX, centerY, radius) {
  const verticalOuter = radius * 0.94;
  const horizontalOuter = radius * 0.78;
  const innerX = radius * 0.3;
  const innerY = radius * 0.3;
  return [
    [centerX, centerY - verticalOuter],
    [centerX + innerX, centerY - innerY],
    [centerX + horizontalOuter, centerY],
    [centerX + innerX, centerY + innerY],
    [centerX, centerY + verticalOuter],
    [centerX - innerX, centerY + innerY],
    [centerX - horizontalOuter, centerY],
    [centerX - innerX, centerY - innerY]
  ].map(point => point.map(value => value.toFixed(3)).join(",")).join(" ");
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function clampAngleToZone(angle, startAngle, endAngle) {
  const centerAngle = (startAngle + endAngle) / 2;
  let normalized = angle;
  while (normalized - centerAngle > 180) normalized -= 360;
  while (normalized - centerAngle < -180) normalized += 360;
  return clamp(normalized, startAngle, endAngle);
}

function shortestAngleDelta(startAngle, endAngle) {
  let delta = endAngle - startAngle;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;
  return delta;
}

function getCategoryZone(category) {
  return GRAPH_CONFIG.categoryZones.find(zone => zone.category === category)
    || GRAPH_CONFIG.categoryZones[0];
}

function clampNodeToAllowedZone(node, point, centerX = GRAPH_CENTER.x, centerY = GRAPH_CENTER.y) {
  const logicalPoint = graphPointToLogicalPolar(point, centerX, centerY);
  const radialZone = getRadialZone(node.type);
  const radius = node.type === "product"
    ? (radialZone.min + radialZone.max) / 2
    : clamp(logicalPoint.radius, radialZone.min, radialZone.max);
  if (node.type === "product" || (node.type === "engineering" && state.activeProfileId === "academic")) {
    return graphPolar(centerX, centerY, radius, logicalPoint.angle);
  }
  const categoryZone = getCategoryZone(node.category);
  const angle = clampAngleToZone(logicalPoint.angle, categoryZone.startAngle, categoryZone.endAngle);
  return graphPolar(centerX, centerY, radius, angle);
}

function getCategoryColor(category) {
  return getNodeVisualColor(category);
}

function createRelationshipEdge(
  source,
  target,
  edgeKey,
  { relationType, isPrimary, isTaskRelation }
) {
  const visualState = getEdgeVisualState({ relationType, isTaskRelation });
  const edge = createSvgElement("path", {
    d: createOrbitalFlowPath(source, target, { relationType }),
    class: [
      "relationship-edge",
      `${relationType}-edge`,
      `is-${visualState}-edge`,
      relationType === "engineering-frontier" && isPrimary ? "is-primary-edge" : "",
      relationType === "engineering-frontier" && !isPrimary ? "is-secondary-edge" : ""
    ].filter(Boolean).join(" "),
    "data-edge-key": edgeKey
  });
  return edge;
}

function getEdgeVisualState(edge, isFocused = false) {
  if (isFocused) return "active";
  if (edge.relationType === "product-engineering" || edge.isTaskRelation) return "task";
  return "background";
}

function applyEdgeVisualState(element, link, isFocused = false) {
  const visualState = getEdgeVisualState(link, isFocused);
  element.classList.remove("is-background-edge", "is-task-edge", "is-active-edge");
  element.classList.add(`is-${visualState}-edge`);
}

function getRelationshipDirectionSign() {
  return visualSettings.edgeDirection === "counterclockwise" ? -1 : 1;
}

function createOrbitalFlowPath(source, target, { relationType } = {}) {
  const deltaX = target.x - source.x;
  const deltaY = target.y - source.y;
  const distance = Math.hypot(deltaX, deltaY);
  if (distance < 1) return `M ${source.x} ${source.y} L ${target.x} ${target.y}`;

  const midpoint = {
    x: (source.x + target.x) / 2,
    y: (source.y + target.y) / 2
  };
  const chordNormal = {
    x: -deltaY / distance,
    y: deltaX / distance
  };
  const directionSign = getRelationshipDirectionSign();
  const curvature = clamp(Number(visualSettings.edgeCurvature || 0.72), 0.05, 1.8);
  const midpointRadius = Math.hypot(
    midpoint.x - GRAPH_CENTER.x,
    midpoint.y - GRAPH_CENTER.y
  );
  const centerFactor = clamp(1 + (250 - midpointRadius) / 1250, 0.88, 1.12);
  const isProductEngineering = relationType === "product-engineering";
  const relationCurvatureMultiplier = isProductEngineering ? 0.70 : 1.20;
  const relationFactor = 0.20 * relationCurvatureMultiplier;
  const minimumBend = isProductEngineering ? 12 : 20;
  const maximumBend = isProductEngineering ? 68 : 118;
  const signedBend = directionSign * clamp(
    distance * curvature * relationFactor * centerFactor,
    minimumBend,
    maximumBend
  );
  const control = {
    x: midpoint.x + chordNormal.x * signedBend,
    y: midpoint.y + chordNormal.y * signedBend
  };

  return `M ${source.x} ${source.y} Q ${control.x} ${control.y} ${target.x} ${target.y}`;
}

function makeGraphNode(position, { type, color, hasProducts }) {
  const isProduct = type === "product";
  const academicEngineering = state.activeProfileId === "academic" && type === "engineering";
  const nodeKey = graphNodeKey(type, position.item);
  const isActive = isProduct || Boolean(position.item.is_active);
  const displayRadius = isProduct ? position.visualRadius : position.visualRadius * (isActive ? 1.18 : 1);
  const fullName = isProduct
    ? position.item.name
    : type === "engineering" ? position.item.technology_name : position.item.name;
  const group = createSvgElement("g", {
    class: [
      "node graph-node",
      isProduct ? "product-node" : `technology-node ${type}-node`,
      academicEngineering ? "academic-engineering-node" : "",
      isActive ? "is-related" : "",
      hasProducts && !isActive ? "is-panorama-muted" : "",
      !hasProducts && !isProduct ? "panorama-node" : "",
      position.defaultLabelVisible ? "label-default-visible" : ""
    ].filter(Boolean).join(" "),
    "data-node-type": type,
    "data-node-key": nodeKey,
    "data-category": position.category || "",
    style: `--node-color: ${color}; --node-glow-color: ${isProduct ? "#d8f7ff" : academicEngineering ? "#d9f3ff" : getNodeGlowVisualColor(position.category, type)}`
  });
  const hitAreaBaseRadius = isProduct ? 25 : Math.max(11, displayRadius + 6);
  const hitArea = createSvgElement("circle", {
    cx: 0,
    cy: 0,
    r: hitAreaBaseRadius,
    "data-base-r": hitAreaBaseRadius,
    class: "node-position-circle node-hit-area"
  });
  const visualElements = [hitArea];
  if (isProduct) {
    visualElements.push(
      createSvgElement("circle", { cx: 0, cy: 0, r: 22, "data-base-r": 22, class: "node-position-circle product-halo product-halo-outer" }),
      createSvgElement("circle", { cx: 0, cy: 0, r: 13, "data-base-r": 13, class: "node-position-circle product-ring" }),
      createSvgElement("circle", { cx: 0, cy: 0, r: position.visualRadius, "data-base-r": position.visualRadius, class: "node-position-circle node-circle product-core" })
    );
  } else if (type === "engineering") {
    visualElements.push(
      createSvgElement("polygon", {
        points: createEngineeringStarPoints(0, 0, displayRadius * 1.12),
        "data-base-radius": displayRadius,
        class: "node-position-shape engineering-core engineering-star"
      })
    );
  } else {
    visualElements.push(
      createSvgElement("circle", { cx: 0, cy: 0, r: displayRadius, "data-base-r": displayRadius, class: "node-position-circle node-circle frontier-star" })
    );
  }

  const lines = wrapLabel(fullName, isProduct ? 11 : 10);
  const label = createSvgElement("text", {
    x: 0,
    y: 0,
    "text-anchor": "middle",
    class: `ring-node-label ${isProduct ? "product-node-label" : "technology-node-label"}`
  });
  lines.forEach((text, index) => {
    const line = createSvgElement("tspan", {
      x: 0,
      dy: index === 0 ? 0 : Number(visualSettings.labelSize) * 1.15
    });
    line.textContent = text;
    label.appendChild(line);
  });

  const title = createSvgElement("title");
  title.textContent = fullName;
  group.append(...visualElements, label, title);
  updateGraphNodeGeometry(group, position, GRAPH_CENTER.x, GRAPH_CENTER.y);
  group.addEventListener("pointerdown", event => startGraphNodeDrag(event, group, position));
  group.addEventListener("pointermove", event => moveGraphNodeDrag(event));
  group.addEventListener("pointerup", event => finishGraphNodeDrag(event));
  group.addEventListener("pointercancel", event => finishGraphNodeDrag(event));
  group.addEventListener("click", event => {
    event.stopPropagation();
    if (shouldSuppressTouchClick(event)) return;
    if (state.suppressNodeClickKey === nodeKey) {
      state.suppressNodeClickKey = null;
      return;
    }
    clearGraphLegendFilter();
    state.selectedNodeKey = nodeKey;
    syncRecognitionBreathingState();
    setDrawerState("left", false);
    setVisualTunerOpen(false);
    setDrawerState("right", true);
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
  group.addEventListener("mouseenter", () => {
    if (!state.selectedNodeKey) focusGraphNode(type, position.item);
  });
  group.addEventListener("mouseleave", () => {
    if (!state.selectedNodeKey) clearGraphHighlight();
  });
  return group;
}

function startGraphNodeDrag(event, group, node) {
  if (event.button !== 0 || state.graphNodeDrag) return;
  pauseOrbitMotion();
  event.stopPropagation();
  state.graphNodeDrag = {
    pointerId: event.pointerId,
    startClientX: event.clientX,
    startClientY: event.clientY,
    group,
    node,
    moved: false
  };
  group.setPointerCapture(event.pointerId);
}

function moveGraphNodeDrag(event) {
  const drag = state.graphNodeDrag;
  if (!drag || drag.pointerId !== event.pointerId) return;
  const distance = Math.hypot(
    event.clientX - drag.startClientX,
    event.clientY - drag.startClientY
  );
  if (!drag.moved && distance < 4) return;
  if (!drag.moved) {
    drag.moved = true;
    stopGraphLayoutSimulation();
    drag.group.classList.add("is-dragging");
  }

  const point = graphClientPointToViewBox(event.clientX, event.clientY);
  const constrainedPoint = clampNodeToAllowedZone(drag.node, point, GRAPH_CENTER.x, GRAPH_CENTER.y);
  drag.node.x = constrainedPoint.x;
  drag.node.y = constrainedPoint.y;
  drag.node.fx = drag.node.x;
  drag.node.fy = drag.node.y;
  state.graphLayoutPositions.set(drag.node.id, { x: drag.node.x, y: drag.node.y });
  updateGraphNodeGeometry(drag.group, drag.node, GRAPH_CENTER.x, GRAPH_CENTER.y);
  updateIncidentGraphEdges(drag.node);
}

function finishGraphNodeDrag(event) {
  const drag = state.graphNodeDrag;
  if (!drag || drag.pointerId !== event.pointerId) return;
  if (drag.group.hasPointerCapture(event.pointerId)) drag.group.releasePointerCapture(event.pointerId);
  drag.group.classList.remove("is-dragging");
  if (drag.moved) {
    state.graphPinnedNodes.add(drag.node.id);
    state.graphLayoutPositions.set(drag.node.id, { x: drag.node.x, y: drag.node.y });
    state.suppressNodeClickKey = drag.node.id;
    window.setTimeout(() => {
      if (state.suppressNodeClickKey === drag.node.id) state.suppressNodeClickKey = null;
    }, 250);
  }
  state.graphNodeDrag = null;
}

function graphClientPointToViewBox(clientX, clientY) {
  return graphClientPointToViewBoxAt(clientX, clientY, state.graphViewBox);
}

function graphClientPointToViewBoxAt(clientX, clientY, viewBox) {
  const box = dom.kgSvg.getBoundingClientRect();
  return {
    x: viewBox.x + ((clientX - box.left) / box.width) * viewBox.width,
    y: viewBox.y + ((clientY - box.top) / box.height) * viewBox.height
  };
}

function updateIncidentGraphEdges(node) {
  state.graphEdgeBindings.forEach(({ element, link }) => {
    if (link.source !== node && link.target !== node) return;
    element.setAttribute("d", createOrbitalFlowPath(link.source, link.target, {
      relationType: link.relationType
    }));
  });
}

function resetControlledGraphLayout() {
  stopGraphLayoutSimulation();
  state.graphLayoutPositions.clear();
  state.graphPinnedNodes.clear();
  if (state.graphData) renderActiveGraph();
}

function focusGraphNode(type, item) {
  if (type === "product") highlightProduct(item.product_id);
  else if (type === "engineering") highlightEngineering(item.engineering_id);
  else highlightFrontier(item.frontier_id);
}

function setDrawerState(side, isOpen) {
  const isLeft = side === "left";
  const stateKey = isLeft ? "leftDrawerOpen" : "rightDrawerOpen";
  const toggle = isLeft ? dom.leftDrawerToggle : dom.rightDrawerToggle;
  const openClass = isLeft ? "left-drawer-open" : "right-drawer-open";
  const panelName = isLeft ? "任务控制" : "技术链路解读";
  const icon = toggle.querySelector(".drawer-toggle-icon");

  state[stateKey] = isOpen;
  dom.stage.classList.toggle(openClass, isOpen);
  toggle.setAttribute("aria-expanded", String(isOpen));
  toggle.title = `${isOpen ? "收起" : "展开"}${panelName}`;
  icon.textContent = isLeft
    ? (isOpen ? "‹" : "›")
    : (isOpen ? "›" : "‹");
}

function graphNodeKey(type, item) {
  if (type === "product") return `product:${item.product_id}`;
  if (type === "engineering") return `engineering:${item.engineering_id}`;
  return `frontier:${item.frontier_id}`;
}

function showProductDetail(product) {
  const content = createNodeDetailHeader(product.name, "核心产品");
  const evidenceBlock = document.createElement("div");
  evidenceBlock.className = "core-product-evidence-block";
  appendEvidenceDetails(evidenceBlock, "核心产品认定证据", product.evidence);
  if (evidenceBlock.childNodes.length) content.appendChild(evidenceBlock);
  appendProductEngineeringRelations(content, product);
  appendTechnologyTags(
    content,
    "连接共性前沿技术",
    getProductFrontierTechnologies(product.product_id)
  );

  const metadata = document.createElement("div");
  metadata.className = "node-detail-metadata";
  if (product.full_name && product.full_name !== product.name) {
    appendDetailText(metadata, "正式名称", product.full_name);
  }
  if (product.source_file) appendDetailText(metadata, "来源任务书", product.source_file);
  if (!product.source_file && product.desc) appendDetailText(metadata, "说明", product.desc);
  if (metadata.childNodes.length) content.appendChild(metadata);
  dom.detailBox.replaceChildren(content);
}

function showEngineeringDetail(technology) {
  const controlled = state.engineeringTechnologies.find(
    item => item.engineering_id === technology.engineering_id
  );
  const academic = state.activeProfileId === "academic";
  const content = createNodeDetailHeader(
    technology.technology_name,
    academic ? "学术研究领域" : "工程专业技术"
  );
  if (technology.category) {
    const sector = document.createElement("span");
    sector.className = "node-sector-badge";
    sector.textContent = technology.category;
    content.appendChild(sector);
  }
  const products = new Map((state.graphData?.core_products || []).map(item => [item.product_id, item]));
  const relations = (state.graphData?.product_engineering_relations || []).filter(
    item => item.engineering_id === technology.engineering_id
  );
  const section = document.createElement("section");
  section.className = "node-detail-section";
  const heading = document.createElement("h4");
  heading.textContent = `连接核心产品（${relations.length}）`;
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
    const relationLabel = formatEngineeringRelationType(relation.relation_type);
    if (relationLabel) appendDetailText(card, "关联方式", relationLabel);
    appendRelationReason(card, relation.relation_reason);
    appendEvidenceDetails(card, "关系证据", relation.evidence);
    section.appendChild(card);
  });

  if (!relations.length) {
    const empty = document.createElement("p");
    empty.className = "node-detail-empty";
    empty.textContent = "暂无连接核心产品。";
    section.appendChild(empty);
  }
  content.appendChild(section);
  appendTechnologyTags(
    content,
    "连接共性前沿技术",
    getEngineeringFrontierTechnologies(technology.engineering_id)
  );

  const metadata = document.createElement("div");
  metadata.className = "node-detail-metadata";
  if (academic) {
    appendDetailText(metadata, "一级学科", `${controlled?.primary_discipline_code || "—"} ${controlled?.primary_discipline_name || ""}`.trim());
    appendDetailText(metadata, "二级学科代码", controlled?.secondary_discipline_code || technology.engineering_id);
  } else {
    appendDetailText(metadata, "编号", technology.engineering_id);
  }
  if (controlled?.major_category) appendDetailText(metadata, "权威专业分类", controlled.major_category);
  appendDetailText(metadata, "来源", controlled?.source || "—");
  if (!academic) appendDetailText(metadata, "技术说明", controlled?.basis || "—");
  content.appendChild(metadata);
  dom.detailBox.replaceChildren(content);
}

function showFrontierDetail(technology) {
  const content = createNodeDetailHeader(technology.name, "共性前沿技术");
  const sector = document.createElement("span");
  sector.className = "node-sector-badge";
  sector.textContent = technology.category;
  content.appendChild(sector);

  const engineering = new Map(
    (state.graphData?.engineering_technologies || []).map(item => [item.engineering_id, item])
  );
  const relatedEngineering = (state.graphData?.engineering_frontier_mappings || [])
    .filter(mapping => mapping.frontier_id === technology.frontier_id)
    .map(mapping => engineering.get(mapping.engineering_id))
    .filter(Boolean);
  appendTechnologyTags(content, "连接工程专业技术", relatedEngineering);

  const metadata = document.createElement("div");
  metadata.className = "node-detail-metadata";
  appendDetailText(metadata, "编号", technology.frontier_id);
  appendDetailText(metadata, "来源", technology.source || "—");
  appendDetailText(metadata, "权威得分", String(technology.authority_score ?? "—"));
  appendDetailText(metadata, "参考场景", technology.reference_scenario || "—");
  content.appendChild(metadata);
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

function appendRelationReason(container, reason) {
  if (!reason) return;
  appendDetailText(container, "判断理由", reason);
  container.lastElementChild?.classList.add("node-detail-reason");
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

function getProductRelationProfileCopy() {
  if (state.activeProfileId === "industry") {
    return {
      title: "关联行业专业技术",
      description: "以下技术表示项目实际应用、涉及、服务、改进或提升的行业技术。",
      empty: "当前任务书未识别到符合受控技术边界的行业专业技术。"
    };
  }
  if (state.activeProfileId === "academic") {
    return {
      title: "关联学术研究领域",
      description: "以下领域根据项目研究对象、工程问题、学科背景或专业知识归属识别。",
      empty: "当前任务书未识别到可由原文支持的学术研究领域。"
    };
  }
  return {
    title: "关联工程专业技术",
    description: "以下技术由当前任务书的工程实践内容识别。",
    empty: "当前任务书未识别到有效关联的工程专业技术。"
  };
}

function getProductEngineeringRelations(productId) {
  return (state.graphData?.product_engineering_relations || [])
    .filter(item => item.product_id === productId);
}

function formatEngineeringRelationType(relationType) {
  if (!relationType) return "";
  const labels = {
    default: {
      research: "研究该技术",
      apply: "应用该技术",
      implement: "实施该技术",
      capability: "体现该工程能力",
      support: "支撑专业能力"
    },
    industry: {
      apply: "应用该行业技术",
      involve: "涉及该行业技术",
      support: "服务支撑该行业技术",
      improve: "改进提升该行业技术"
    },
    academic: {
      discipline_context: "学科应用背景",
      discipline_knowledge: "使用该学科知识",
      research_object: "研究对象归属",
      supporting_discipline: "学科支撑关系"
    }
  };
  return labels[state.activeProfileId]?.[relationType] || relationType;
}

function appendProductEngineeringRelations(container, product) {
  const copy = getProductRelationProfileCopy();
  const relations = getProductEngineeringRelations(product.product_id);
  const rejected = Array.isArray(product.rejected_candidates)
    ? product.rejected_candidates.filter(Boolean)
    : [];
  const section = document.createElement("section");
  section.className = "node-detail-section";
  const heading = document.createElement("h4");
  heading.textContent = `${copy.title}（${relations.length}）`;
  section.appendChild(heading);
  const profile = document.createElement("p");
  profile.className = "node-detail-empty";
  profile.textContent = `当前视角：${getActiveProfileDefinition()?.name || state.activeProfileId}`;
  section.appendChild(profile);
  const description = document.createElement("p");
  description.className = "node-detail-empty";
  description.textContent = copy.description;
  section.appendChild(description);

  if (!relations.length) {
    const empty = document.createElement("p");
    empty.className = "node-detail-empty";
    empty.textContent = copy.empty;
    section.appendChild(empty);
  }

  if (relations.length || rejected.length) {
    const summary = document.createElement("p");
    summary.className = "node-detail-empty";
    summary.textContent = `AI候选：${relations.length + rejected.length}项；机械校验拒绝：${rejected.length}项。`;
    section.appendChild(summary);
    rejected.forEach(candidate => {
      const reason = document.createElement("p");
      reason.className = "node-detail-empty";
      reason.textContent = `机械拒绝第${candidate.candidate_index}项：${candidate.reason}`;
      section.appendChild(reason);
    });
  } else {
    const directEmpty = document.createElement("p");
    directEmpty.className = "node-detail-empty";
    directEmpty.textContent = "AI本轮未返回受控Q候选。";
    section.appendChild(directEmpty);
  }

  relations.forEach((relation, index) => {
    const card = document.createElement("article");
    card.className = "related-product-card";
    const technology = document.createElement("strong");
    technology.textContent = `${index + 1}. ${relation.technology_name || relation.engineering_id}`;
    card.appendChild(technology);

    const relationLabel = formatEngineeringRelationType(relation.relation_type);
    if (relationLabel) appendDetailText(card, "关联方式", relationLabel);
    appendRelationReason(card, relation.relation_reason);
    appendEvidenceDetails(card, "任务书依据", relation.evidence);
    section.appendChild(card);
  });
  container.appendChild(section);
}

function getProductEngineeringTechnologies(productId) {
  const technologies = new Map(
    (state.graphData?.engineering_technologies || []).map(item => [item.engineering_id, item])
  );
  return getProductEngineeringRelations(productId)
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
  const records = Array.isArray(technologies) ? technologies : [];
  const section = document.createElement("section");
  section.className = "node-detail-section";
  const heading = document.createElement("h4");
  heading.textContent = `${titleText}（${records.length}）`;
  const tags = document.createElement("div");
  tags.className = "node-technology-tags";
  records.forEach(technology => {
    const tag = document.createElement("span");
    const name = technology.technology_name || technology.name;
    tag.textContent = name;
    tag.title = technology.category ? `${technology.category}｜${name}` : name;
    tags.appendChild(tag);
  });
  section.appendChild(heading);
  if (records.length) {
    section.appendChild(tags);
  } else {
    const empty = document.createElement("p");
    empty.className = "node-detail-empty";
    empty.textContent = `暂无${titleText}。`;
    section.appendChild(empty);
  }
  container.appendChild(section);
}

function highlightProduct(productId) {
  const subgraph = getActiveSubgraphForProduct(productId);
  const nodeKeys = new Set([
    ...subgraph.products,
    ...subgraph.engineeringNodes,
    ...subgraph.frontierNodes
  ]);
  const edgeKeys = new Set([
    ...subgraph.productEngineeringEdges,
    ...subgraph.primaryPQEdges,
    ...subgraph.secondaryPQEdges
  ]);
  applyGraphHighlight(nodeKeys, edgeKeys, `product:${productId}`, {
    strongNodeKeys: new Set([...subgraph.products, ...subgraph.engineeringNodes]),
    mediumNodeKeys: subgraph.frontierNodes,
    primaryPQEdgeKeys: subgraph.primaryPQEdges,
    secondaryPQEdgeKeys: subgraph.secondaryPQEdges
  });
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
  applyGraphHighlight(nodeKeys, collectRelatedEdgeKeys(nodeKeys), `engineering:${engineeringId}`);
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
  applyGraphHighlight(nodeKeys, collectRelatedEdgeKeys(nodeKeys), `frontier:${frontierId}`);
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

function applyGraphHighlight(nodeKeys, edgeKeys, focusedNodeKey, {
  strongNodeKeys = new Set(),
  mediumNodeKeys = new Set(),
  primaryPQEdgeKeys = new Set(),
  secondaryPQEdgeKeys = new Set()
} = {}) {
  dom.kgSvg.classList.add("is-node-highlight-active");
  updateVisibleGraphEdges(focusedNodeKey);
  dom.kgSvg.querySelectorAll(".graph-node").forEach(node => {
    const active = nodeKeys.has(node.dataset.nodeKey);
    const focusAnchor = state.selectedNodeKey === focusedNodeKey
      && node.dataset.nodeKey === focusedNodeKey;
    node.classList.toggle("is-highlighted", active);
    node.classList.toggle("is-muted", !active);
    node.classList.toggle("is-context-label-visible", active);
    node.classList.toggle("is-chain-strong", strongNodeKeys.has(node.dataset.nodeKey));
    node.classList.toggle("is-chain-medium", mediumNodeKeys.has(node.dataset.nodeKey));
    node.classList.toggle("is-focus-anchor", focusAnchor);
  });
  state.graphEdgeBindings.forEach(binding => {
    const { element: edge } = binding;
    const edgeKey = edge.dataset.edgeKey;
    const active = edgeKeys.has(edgeKey);
    edge.classList.toggle("is-highlighted", active);
    edge.classList.toggle("is-muted", !active);
    edge.classList.toggle("is-product-chain-primary", primaryPQEdgeKeys.has(edgeKey));
    edge.classList.toggle("is-product-chain-secondary", secondaryPQEdgeKeys.has(edgeKey));
    applyEdgeVisualState(edge, binding.link, active);
    setRelationshipEdgeLayer(binding, active);
  });
}

function setRelationshipEdgeLayer(binding, isActive) {
  const targetLayer = isActive ? binding.activeLayer : binding.defaultLayer;
  if (targetLayer && binding.element.parentNode !== targetLayer) {
    targetLayer.appendChild(binding.element);
  }
}

function clearGraphHighlight() {
  dom.kgSvg?.classList.remove("is-node-highlight-active");
  dom.kgSvg?.querySelectorAll(
    ".is-highlighted, .is-muted, .is-context-label-visible, .is-chain-strong, .is-chain-medium, .is-focus-anchor, .is-product-chain-primary, .is-product-chain-secondary"
  ).forEach(element => {
    element.classList.remove(
      "is-highlighted",
      "is-muted",
      "is-context-label-visible",
      "is-chain-strong",
      "is-chain-medium",
      "is-focus-anchor",
      "is-product-chain-primary",
      "is-product-chain-secondary"
    );
  });
  state.graphEdgeBindings.forEach(binding => {
    applyEdgeVisualState(binding.element, binding.link, false);
    setRelationshipEdgeLayer(binding, false);
  });
  updateVisibleGraphEdges();
}

function setGraphLegendFilter(filterId) {
  state.selectedNodeKey = null;
  clearGraphHighlight();
  state.legendFilter = filterId;
  applyGraphLegendFilter();
  syncGraphLegendButtons();
  syncRecognitionBreathingState();
  setDrawerState("right", false);
}

function applyGraphLegendFilter() {
  if (!dom.kgSvg) return;
  clearGraphLegendFilterClasses();
  if (!state.legendFilter) return;
  if (state.legendFilter === "all") {
    dom.kgSvg.classList.add("is-legend-panorama");
    return;
  }

  const [filterKind, filterValue] = state.legendFilter.split(":");
  dom.kgSvg.classList.add("is-legend-filtering");
  dom.kgSvg.querySelectorAll(".graph-node").forEach(node => {
    const matchesType = filterKind === "type" && node.dataset.nodeType === filterValue;
    const matchesCategory = filterKind === "category"
      && node.dataset.category === filterValue
      && (state.activeProfileId !== "academic" || node.dataset.nodeType === "frontier");
    const isTarget = matchesType || matchesCategory;
    node.classList.toggle("is-legend-target", isTarget);
    node.classList.toggle("is-legend-muted", !isTarget);
    node.classList.toggle("is-legend-label-visible", isTarget);
  });
}

function clearGraphLegendFilter({ resetState = true } = {}) {
  if (resetState) state.legendFilter = null;
  clearGraphLegendFilterClasses();
  syncGraphLegendButtons();
}

function clearGraphLegendFilterClasses() {
  if (!dom.kgSvg) return;
  dom.kgSvg.classList.remove("is-legend-panorama", "is-legend-filtering");
  dom.kgSvg.querySelectorAll(".is-legend-target, .is-legend-muted, .is-legend-label-visible")
    .forEach(node => node.classList.remove(
      "is-legend-target",
      "is-legend-muted",
      "is-legend-label-visible"
    ));
}

function syncGraphLegendButtons() {
  dom.graphLegend?.querySelectorAll("[data-legend-filter]").forEach(button => {
    const active = button.dataset.legendFilter === state.legendFilter;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function syncRecognitionBreathingState() {
  const hasRecognizedProducts = Array.isArray(state.graphData?.core_products)
    && state.graphData.core_products.length > 0;
  dom.kgSvg?.classList.toggle(
    "is-recognition-breathing",
    hasRecognizedProducts && !state.selectedNodeKey && !state.legendFilter
  );
}

function handleGraphCanvasClick(event) {
  if (shouldSuppressTouchClick(event)) {
    state.graphDidPan = false;
    return;
  }
  if (state.graphDidPan) {
    state.graphDidPan = false;
    return;
  }
  if (event.target.closest(".graph-node")) return;
  clearGraphLegendFilter();
  state.selectedNodeKey = null;
  clearGraphHighlight();
  syncRecognitionBreathingState();
  setDrawerState("right", false);
  if (state.graphData) {
    dom.detailBox.textContent = "点击核心产品、专业领域技术或共性前沿技术节点查看信息。";
  }
  resumeOrbitMotion();
}

function shouldSuppressTouchClick(event) {
  if (!state.suppressTouchClickUntil) return false;
  const isRecent = performance.now() < state.suppressTouchClickUntil;
  if (!isRecent) {
    state.suppressTouchClickUntil = 0;
    return false;
  }
  return event.pointerType === "touch" || !event.pointerType;
}

function handleGraphWheel(event) {
  if (!state.graphData) return;
  pauseOrbitMotion();
  event.preventDefault();
  const factor = event.deltaY < 0 ? 0.88 : 1.14;
  applyGraphZoomAtClient(event.clientX, event.clientY, factor);
}

function handleGraphTouchPointerDown(event) {
  if (event.pointerType !== "touch") return;
  if (state.graphPinch) {
    state.touchGestureSuppressedPointerIds.add(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  state.graphTouchPointers.set(event.pointerId, {
    clientX: event.clientX,
    clientY: event.clientY
  });
  if (state.graphTouchPointers.size < 2) return;

  startGraphPinch();
  event.preventDefault();
  event.stopPropagation();
}

function handleGraphTouchPointerMove(event) {
  if (event.pointerType !== "touch") return;
  const pointer = state.graphTouchPointers.get(event.pointerId);
  if (pointer) {
    pointer.clientX = event.clientX;
    pointer.clientY = event.clientY;
  }
  if (state.graphPinch) {
    updateGraphPinch();
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  if (state.touchGestureSuppressedPointerIds.has(event.pointerId)) {
    event.preventDefault();
    event.stopPropagation();
  }
}

function handleGraphTouchPointerEnd(event) {
  if (event.pointerType !== "touch") return;
  const wasPinching = Boolean(state.graphPinch);
  state.graphTouchPointers.delete(event.pointerId);
  if (wasPinching) {
    if (state.graphTouchPointers.size < 2) endGraphPinch();
    state.touchGestureSuppressedPointerIds.delete(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  if (state.touchGestureSuppressedPointerIds.delete(event.pointerId)) {
    event.preventDefault();
    event.stopPropagation();
  }
}

function startGraphPinch() {
  const entries = [...state.graphTouchPointers.entries()].slice(0, 2);
  if (entries.length < 2) return;
  pauseOrbitMotion();
  cancelGraphNodeDragForPinch();
  cancelGraphPanForPinch();
  const [, first] = entries[0];
  const [, second] = entries[1];
  const midpoint = getPointerMidpoint(first, second);
  const distance = Math.max(1, getPointerDistance(first, second));
  state.graphPinch = {
    pointerIds: entries.map(([pointerId]) => pointerId),
    startDistance: distance,
    startMidpoint: midpoint,
    startViewBox: { ...state.graphViewBox },
    startAnchor: graphClientPointToViewBoxAt(midpoint.x, midpoint.y, state.graphViewBox)
  };
  state.graphDidPan = true;
  state.suppressTouchClickUntil = performance.now() + 500;
  state.graphPinch.pointerIds.forEach(pointerId => {
    try {
      dom.kgSvg.setPointerCapture(pointerId);
    } catch (error) {
      // Pointer capture can fail if the browser already cancelled one finger.
    }
  });
  dom.kgSvg.classList.add("is-pinching");
}

function updateGraphPinch() {
  const pinch = state.graphPinch;
  if (!pinch) return;
  const first = state.graphTouchPointers.get(pinch.pointerIds[0]);
  const second = state.graphTouchPointers.get(pinch.pointerIds[1]);
  if (!first || !second) return;
  const box = dom.kgSvg.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const midpoint = getPointerMidpoint(first, second);
  const distance = Math.max(1, getPointerDistance(first, second));
  const nextWidth = clampGraphViewBoxWidth(pinch.startViewBox.width * pinch.startDistance / distance);
  const nextHeight = nextWidth * BASE_GRAPH_VIEWBOX.height / BASE_GRAPH_VIEWBOX.width;
  const midpointRatioX = (midpoint.x - box.left) / box.width;
  const midpointRatioY = (midpoint.y - box.top) / box.height;
  state.graphViewBox = {
    x: pinch.startAnchor.x - midpointRatioX * nextWidth,
    y: pinch.startAnchor.y - midpointRatioY * nextHeight,
    width: nextWidth,
    height: nextHeight
  };
  applyGraphViewBox();
}

function endGraphPinch() {
  if (!state.graphPinch) return;
  state.graphPinch.pointerIds.forEach(pointerId => {
    if (state.graphTouchPointers.has(pointerId)) {
      state.touchGestureSuppressedPointerIds.add(pointerId);
    }
    try {
      if (dom.kgSvg.hasPointerCapture(pointerId)) dom.kgSvg.releasePointerCapture(pointerId);
    } catch (error) {
      // The pointer may already have been cancelled by the browser.
    }
  });
  state.graphPinch = null;
  state.graphDidPan = true;
  state.suppressTouchClickUntil = performance.now() + 500;
  dom.kgSvg.classList.remove("is-pinching");
}

function cancelGraphNodeDragForPinch() {
  const drag = state.graphNodeDrag;
  if (!drag) return;
  if (drag.group.hasPointerCapture(drag.pointerId)) drag.group.releasePointerCapture(drag.pointerId);
  drag.group.classList.remove("is-dragging");
  state.suppressNodeClickKey = drag.node.id;
  window.setTimeout(() => {
    if (state.suppressNodeClickKey === drag.node.id) state.suppressNodeClickKey = null;
  }, 500);
  state.graphNodeDrag = null;
}

function cancelGraphPanForPinch() {
  if (!state.graphPan) return;
  if (dom.kgSvg.hasPointerCapture(state.graphPan.pointerId)) {
    dom.kgSvg.releasePointerCapture(state.graphPan.pointerId);
  }
  state.graphPan = null;
  dom.kgSvg.classList.remove("is-panning");
}

function getPointerMidpoint(first, second) {
  return {
    x: (first.clientX + second.clientX) / 2,
    y: (first.clientY + second.clientY) / 2
  };
}

function getPointerDistance(first, second) {
  return Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY);
}

function handleGraphPointerDown(event) {
  if (!state.graphData || event.button !== 0 || event.target.closest(".graph-node")) return;
  pauseOrbitMotion();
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
  if (state.graphNodeDrag) {
    moveGraphNodeDrag(event);
    return;
  }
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
  if (state.graphNodeDrag) {
    finishGraphNodeDrag(event);
    return;
  }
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

function applyGraphZoomAtClient(clientX, clientY, factor) {
  const box = dom.kgSvg?.getBoundingClientRect();
  if (!box?.width || !box?.height) return;
  const anchor = graphClientPointToViewBoxAt(clientX, clientY, state.graphViewBox);
  const nextWidth = clampGraphViewBoxWidth(state.graphViewBox.width * factor);
  const nextHeight = nextWidth * BASE_GRAPH_VIEWBOX.height / BASE_GRAPH_VIEWBOX.width;
  const widthRatio = nextWidth / state.graphViewBox.width;
  const heightRatio = nextHeight / state.graphViewBox.height;
  state.graphViewBox = {
    x: anchor.x - (anchor.x - state.graphViewBox.x) * widthRatio,
    y: anchor.y - (anchor.y - state.graphViewBox.y) * heightRatio,
    width: nextWidth,
    height: nextHeight
  };
  applyGraphViewBox();
}

function applyGraphZoomScale(zoomScale) {
  const boundedScale = Math.min(2, Math.max(0.64, zoomScale));
  const targetWidth = BASE_GRAPH_VIEWBOX.width / boundedScale;
  applyGraphZoomAtClientFromWidth(targetWidth);
}

function applyGraphZoomAtClientFromWidth(targetWidth) {
  const box = dom.kgSvg?.getBoundingClientRect();
  if (!box?.width || !box?.height) return;
  pauseOrbitMotion();
  const factor = targetWidth / state.graphViewBox.width;
  applyGraphZoomAtClient(box.left + box.width / 2, box.top + box.height / 2, factor);
}

function clampGraphViewBoxWidth(width) {
  return Math.min(GRAPH_VIEWBOX_MAX_WIDTH, Math.max(GRAPH_VIEWBOX_MIN_WIDTH, width));
}

function syncGraphViewportControls() {
  const zoomScale = BASE_GRAPH_VIEWBOX.width / state.graphViewBox.width;
  if (dom.graphViewportScale) dom.graphViewportScale.textContent = `${Math.round(zoomScale * 100)}%`;
  if (dom.graphViewportRange) dom.graphViewportRange.value = String(Math.round(zoomScale * 100));
}

function applyGraphViewBox() {
  const { x, y, width, height } = state.graphViewBox;
  dom.kgSvg.setAttribute("viewBox", `${x} ${y} ${width} ${height}`);
  syncGraphViewportControls();
}

function hexToRgba(hex, alpha) {
  const value = hex.replace("#", "");
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function resolveProfileDataUrl(relativePath) {
  const registryUrl = new URL(PROFILE_REGISTRY_URL, window.location.href);
  return new URL(relativePath, registryUrl).href;
}

function getActiveProfileDefinition() {
  return state.profileRegistry?.profiles?.find(
    profile => profile.profile_id === state.activeProfileId
  ) || null;
}

async function ensureProfileRegistry() {
  if (state.directFileMode) throw new Error("DIRECT_FILE_MODE");
  if (state.profileRegistry) return state.profileRegistry;
  if (!state.profileRegistryPromise) {
    state.profileRegistryPromise = fetch(PROFILE_REGISTRY_URL)
      .then(async response => {
        if (!response.ok) throw new Error(`Profile注册表加载失败：${response.status}`);
        const registry = await response.json();
        if (
          registry?.schema_version !== "0.8.0"
          || !Array.isArray(registry.profiles)
          || !registry.default_profile_id
          || !registry.shared_frontier_path
        ) {
          throw new Error("Profile注册表数据结构不完整。");
        }
        const ids = new Set();
        registry.profiles.forEach(profile => {
          if (!profile?.profile_id || ids.has(profile.profile_id) || !profile.data_path) {
            throw new Error("Profile注册表包含无效或重复条目。");
          }
          ids.add(profile.profile_id);
        });
        if (!ids.has(registry.default_profile_id)) {
          throw new Error("Profile注册表没有有效的默认视角。");
        }
        state.profileRegistry = registry;
        state.activeProfileId = registry.default_profile_id;
        renderProfileSwitchers();
        return registry;
      })
      .catch(error => {
        state.profileRegistryPromise = null;
        throw error;
      });
  }
  return state.profileRegistryPromise;
}

async function ensureSharedFrontierTechnologies() {
  if (state.sharedFrontierTechnologies.length) return state.sharedFrontierTechnologies;
  const registry = await ensureProfileRegistry();
  if (!state.sharedFrontierPromise) {
    state.sharedFrontierPromise = fetch(resolveProfileDataUrl(registry.shared_frontier_path))
      .then(async response => {
        if (!response.ok) throw new Error(`共享共性前沿技术库加载失败：${response.status}`);
        const payload = await response.json();
        if (!Array.isArray(payload?.frontier_technologies)) {
          throw new Error("共享共性前沿技术库数据结构不完整。");
        }
        state.sharedFrontierTechnologies = payload.frontier_technologies;
        return state.sharedFrontierTechnologies;
      })
      .catch(error => {
        state.sharedFrontierPromise = null;
        throw error;
      });
  }
  return state.sharedFrontierPromise;
}

async function loadProfileRuntimeView(profileId) {
  if (state.profileRuntimeViews.has(profileId)) return state.profileRuntimeViews.get(profileId);
  if (state.profileRuntimePromises.has(profileId)) return state.profileRuntimePromises.get(profileId);

  const promise = (async () => {
    const registry = await ensureProfileRegistry();
    const profile = registry.profiles.find(item => item.profile_id === profileId);
    if (!profile) throw new Error(`未知知识视角：${profileId}`);
    const [profileResponse, frontierTechnologies] = await Promise.all([
      fetch(resolveProfileDataUrl(profile.data_path)),
      ensureSharedFrontierTechnologies()
    ]);
    if (!profileResponse.ok) throw new Error(`${profile.name}数据加载失败：${profileResponse.status}`);
    const profileData = await profileResponse.json();
    if (
      profileData?.metadata?.profile_id !== profileId
      || !Array.isArray(profileData.engineering_technologies)
      || !Array.isArray(profileData.strong_mappings)
    ) {
      throw new Error(`${profile.name}数据结构不完整。`);
    }

    const engineeringTechnologies = profileData.metadata.q_schema === "academic_discipline_v1"
      ? profileData.engineering_technologies.map(item => ({
          ...item,
          engineering_id: item.secondary_discipline_code,
          name: item.secondary_discipline_name,
          category: null,
          basis: `${item.primary_discipline_code} ${item.primary_discipline_name}`
        }))
      : profileData.engineering_technologies;
    const engineeringIds = new Set(engineeringTechnologies.map(item => item.engineering_id));
    const frontierIds = new Set(frontierTechnologies.map(item => item.frontier_id));
    profileData.strong_mappings.forEach(mapping => {
      if (!engineeringIds.has(mapping.engineering_id) || !frontierIds.has(mapping.frontier_id)) {
        throw new Error(`${profile.name}包含无效的Q-R映射引用。`);
      }
    });
    const runtimeView = {
      profile,
      metadata: profileData.metadata,
      engineering_technologies: engineeringTechnologies,
      frontier_technologies: frontierTechnologies,
      strong_mappings: profileData.strong_mappings
    };
    state.profileRuntimeViews.set(profileId, runtimeView);
    return runtimeView;
  })();

  state.profileRuntimePromises.set(profileId, promise);
  try {
    return await promise;
  } finally {
    state.profileRuntimePromises.delete(profileId);
  }
}

function applyProfileRuntimeView(runtimeView) {
  state.engineeringTechnologies = runtimeView.engineering_technologies;
  state.frontierTechnologies = runtimeView.frontier_technologies;
  state.strongMappings = runtimeView.strong_mappings;
  dom.domainLibraryCount.textContent = `${state.engineeringTechnologies.length} 项`;
  dom.frontierLibraryCount.textContent = `${state.frontierTechnologies.length} 项`;
  updateProfileUi();
}

async function ensureControlledTerminology(profileId = state.activeProfileId) {
  if (state.directFileMode) throw new Error("DIRECT_FILE_MODE");
  const runtimeView = await loadProfileRuntimeView(profileId);
  if (profileId === state.activeProfileId) applyProfileRuntimeView(runtimeView);
  return runtimeView;
}

function renderProfileSwitchers() {
  const profiles = state.profileRegistry?.profiles || [];
  dom.profileSwitchers.forEach(container => {
    container.replaceChildren();
    profiles.filter(profile => profile.selectable).forEach(profile => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "profile-option";
      button.classList.toggle("is-active", profile.profile_id === state.activeProfileId);
      button.disabled = state.isParsing || state.isAnalyzing || state.isProfileLoading;
      button.dataset.profileId = profile.profile_id;
      button.setAttribute("aria-pressed", String(profile.profile_id === state.activeProfileId));
      button.append(document.createTextNode(profile.name));
      if (profile.status === "planned") {
        const status = document.createElement("small");
        status.textContent = "待建设";
        button.appendChild(status);
      }
      button.addEventListener("click", () => activateProfile(profile.profile_id));
      container.appendChild(button);
    });
  });
}

function updateProfileUi() {
  const profile = getActiveProfileDefinition();
  if (!profile) return;
  syncProfileSpecificVisualControls();
  const qLabel = profile.profile_id === "academic" ? "学术研究领域" : "专业领域技术";
  const libraryTitle = document.querySelector("#domainLibraryDialog h2");
  const libraryDescription = document.querySelector("#domainLibraryDialog .modal-header p");
  const libraryButtonLabel = document.querySelector("#domainLibraryButton span");
  if (libraryTitle) libraryTitle.textContent = profile.profile_id === "academic" ? "学术研究领域库" : "专业领域技术库";
  if (libraryDescription) {
    libraryDescription.textContent = profile.profile_id === "academic"
      ? "按国家自然科学基金一级学科分组，只读。"
      : "按数智化、工业化、绿碳化分组，只读。";
  }
  if (libraryButtonLabel) libraryButtonLabel.textContent = profile.profile_id === "academic" ? "学术研究领域库" : "专业领域技术库";
  dom.domainSearch.placeholder = profile.profile_id === "academic" ? "输入学术研究领域名称" : "输入专业领域技术名称";
  renderProfileSwitchers();
  const planned = profile.analysis_enabled === false;
  dom.activeProfileStatus.textContent = planned
    ? `${profile.name}术语库尚未建设，当前不可执行深度分析。`
    : `${profile.name}已启用，深度分析仅从当前Q受控库选择技术。`;
  dom.activeProfileStatus.classList.toggle("is-planned", planned);
  dom.knowledgeLibrarySummary.textContent = planned
    ? `${profile.name} · 待建设 · 0项${qLabel} / ${state.frontierTechnologies.length}项共享前沿技术`
    : `${profile.name} · ${state.engineeringTechnologies.length}项${qLabel} / ${state.frontierTechnologies.length}项共享前沿技术`;
  dom.deepAnalysisButton.title = planned ? "当前知识视角术语库尚未建设" : "";
  updateTaskStatus();
}

async function activateProfile(profileId) {
  if (profileId === state.activeProfileId || state.isAnalyzing || state.isParsing || state.isProfileLoading) {
    if (state.isAnalyzing || state.isParsing || state.isProfileLoading) {
      setTaskMessage(state.isAnalyzing
        ? "AI分析进行中，暂时不能切换知识视角。"
        : state.isParsing
          ? "任务书解析进行中，暂时不能切换知识视角。"
          : "知识视角正在加载，请稍候。", "warning");
    }
    return;
  }
  const profile = state.profileRegistry?.profiles?.find(item => item.profile_id === profileId);
  if (!profile || !profile.selectable) {
    setTaskMessage(`未知或不可选择的知识视角：${profileId}`, "warning");
    return;
  }

  saveActiveProfileResults();
  state.activeProfileId = profileId;
  state.isProfileLoading = true;
  state.aiServiceStatus = "未检查";
  renderProfileSwitchers();
  try {
    const runtimeView = await ensureControlledTerminology(profileId);
    applyProfileRuntimeView(runtimeView);
    restoreProfileResults(profileId);
    state.graphLayoutPositions = new Map();
    state.graphPinnedNodes = new Set();
    state.selectedNodeKey = null;
    state.legendFilter = null;
    dom.domainSearch.value = "";
    refreshRealGraphFromState();
    if (document.getElementById("domainLibraryDialog").open) {
      renderEngineeringLibrary(state.engineeringTechnologies);
    }
    setTaskMessage(
      profile.analysis_enabled
        ? `已切换至${profile.name}。`
        : `已切换至${profile.name}；当前知识视角术语库尚未建设。`,
      profile.analysis_enabled ? "normal" : "warning"
    );
  } catch (error) {
    console.error(error);
    state.engineeringTechnologies = [];
    state.strongMappings = [];
    state.frontierTechnologies = state.sharedFrontierTechnologies;
    updateProfileUi();
    refreshRealGraphFromState();
    setTaskMessage(`${profile.name}加载失败：${error.message}`, "warning");
  } finally {
    state.isProfileLoading = false;
    renderProfileSwitchers();
    updateTaskStatus();
  }
}

async function primeKnowledgeCounts() {
  try {
    await ensureProfileRegistry();
    await ensureControlledTerminology(state.activeProfileId);
    restoreProfileResults(state.activeProfileId);
    refreshRealGraphFromState();
  } catch (error) {
    console.error(error);
    dom.domainLibraryCount.textContent = "加载失败";
    dom.frontierLibraryCount.textContent = "加载失败";
    dom.activeProfileStatus.textContent = "知识视角数据加载失败。";
    dom.activeProfileStatus.classList.add("is-planned");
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

function graphPolar(centerX, centerY, radius, angleDegrees) {
  return graphPolarWithGeometry(
    centerX,
    centerY,
    radius,
    angleDegrees,
    getGraphXScale(),
    Number(visualSettings.graphTilt || 0)
  );
}

function graphPointToLogicalPolar(point, centerX = GRAPH_CENTER.x, centerY = GRAPH_CENTER.y) {
  return graphPointToLogicalPolarWithGeometry(
    point,
    centerX,
    centerY,
    getGraphXScale(),
    Number(visualSettings.graphTilt || 0)
  );
}

function describeGraphAnnularSector(centerX, centerY, innerRadius, outerRadius, startAngle, endAngle) {
  const outerStart = graphPolar(centerX, centerY, outerRadius, startAngle);
  const outerEnd = graphPolar(centerX, centerY, outerRadius, endAngle);
  const innerEnd = graphPolar(centerX, centerY, innerRadius, endAngle);
  const innerStart = graphPolar(centerX, centerY, innerRadius, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerRadius * getGraphXScale()} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerRadius * getGraphXScale()} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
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
