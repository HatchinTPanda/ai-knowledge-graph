# 工程科技 AI 知识图谱项目状态（V0.7 Final）

> 状态：V0.7 展厅演示版本已完成前端人工验收并进入冻结收尾阶段
>
> 更新日期：2026-08-09
>
> 里程碑标签：`v0.7-three-layer-knowledge-galaxy`

## 1. V0.7 版本定位

本项目是面向研究院展厅展示的“工程科技 AI 知识图谱”Demo。V0.7 将项目任务书中的产品任务、建筑/土木工程专业能力和共性工程前沿技术组织为一套可交互的三层知识星系：

```text
核心产品
  ↓ AI 识别的产品—工程技术关系
工程专业技术 P
  ↓ 术语库预先建立的固定真实映射
共性前沿技术 Q
```

P、Q 均保留真实分类：数智化、工业化、绿碳化。分类决定节点所属分区，任何前端布局或降噪逻辑均不得改变真实分类和映射。

## 2. 当前数据逻辑

- 核心产品来自上传项目任务书的本地 Word 解析和 DeepSeek AI 分析。
- AI 在受控工程专业技术词表中选择 P；不会自由生成未收录的 P。
- Q 不由 AI 直接自由生成，而是由实际关联 P 通过 V1.2 固定映射表解析得到。
- 当前运行时术语视图为 `data/terminology/ai_read_view_v1_2.json`：30 个 P、37 个 Q，使用 91 条人工确认的强关联 P-Q 映射。
- Q 的 `authority_score` 用于节点大小等视觉表达，不代表 AI 对当前项目的临时评分。
- 同一个 Q 可以真实关联多个 P，所有映射均保留。
- `primaryParent` 只用于 Q 的初始布局和全景默认连线。它不写回术语数据，也不删除其他父关系。
- 非 primary 的 P-Q 关系作为 `secondary edges` 保存，默认隐藏；当用户聚焦相关 P 或 Q 时按需显示。
- 右上角数量统计基于本次已经完成分析并进入图谱的唯一产品、唯一 P、唯一 Q，而不是整个术语库总量；无产品时均显示 0。

## 3. V0.7 已完成功能

- 最多 50 份 `.docx` 任务书上传，单批总大小上限 200 MB。
- 本地 Flask 服务提取任务书普通段落，并识别项目名称、研究目的、考核指标、技术路线四类内容。
- DeepSeek 服务健康状态检查、任务队列和受控 AI 分析。
- 核心产品识别、产品到 P 的动态关联，以及 P 到 Q 的固定映射解析。
- 核心产品 → P → Q 三层 SVG 知识星系展示。
- P/Q 真实映射、primary/secondary 关系降噪和本次实际关联数量统计。
- 左侧任务控制抽屉、解析状态对话框、AI 分析状态和右侧链路解读抽屉。
- 链路解读默认关闭；点击节点只更新上下文，只有用户主动点击“链路解读”按钮才打开。
- SVG 缩放、平移、节点拖动、悬停和点击高亮。
- 点击产品时展示完整两跳链路；点击 P/Q 时展示其真实相关关系。
- Visual Tuner：背景、Galaxy、轨道、分类标题、节点与标签等参数可调，支持复制参数和恢复 V0.7 默认值。

## 4. V0.7 视觉设计体系

V0.7 的定稿方向为“技术宇宙 / Core Galaxy”：

- 外层宇宙背景与中央旋涡 Core Galaxy 形成统一空间层次。
- 数智化、工业化、绿碳化采用青、紫、绿三类柔性色场。
- 图谱使用由 `graphTilt` 和 `graphAspectRatio` 定义的倾斜椭圆坐标系。
- 产品、P、Q 分别位于由内向外的椭圆轨道层；中央保留 Core 空区。
- 产品采用“关联 P 的圆周方向 soft anchor + product orbital band + 稳定避让”，不会挤入核心或反向影响 P/Q 布局。
- P/Q 使用确定性分类 slot 与少量径向错层；D3 force 只负责局部碰撞和小范围回锚，不决定主要位置。
- P-Q 的 `primaryParent` 兼顾同分类、本次产品关联、关系强度、跨区距离、轻量负载均衡和稳定 ID tie-break。
- 关系线使用中心感知的 quadratic Bézier 单向旋流路径；`clockwise` / `counterclockwise` 统一控制全部边的曲率手性。
- 产品-P 为较亮冰白虚线、曲率较小；P-Q 为较弱白色实线、曲率较大。
- 边分为三个视觉层级：背景知识关系 < 当前任务链 < hover/click 焦点链。
- 顶部图例复用产品实心核心、P 空心环、Q 实心彩色节点的实际视觉语言。
- 三分类标题锚点按图谱中心、外半径、倾角和长宽比计算，并可在 Visual Tuner 中分别调整角度和半径。

## 5. V0.7 Final Visual Baseline

以下 JSON 是 V0.7 正式默认视觉参数。页面首次进入和点击 Visual Tuner 的“重置”后均应回到该基线：

```json
{
  "backgroundPreset": "cosmic-a",
  "backgroundBrightness": 0.88,
  "backgroundSaturation": 0.78,
  "backgroundOpacity": 0.78,
  "backgroundScale": 1.32,
  "backgroundOffsetX": 0,
  "backgroundOffsetY": 36,
  "backgroundBlur": 0,
  "galaxyOpacity": 0.56,
  "galaxyScale": 1.26,
  "graphTilt": 8,
  "graphAspectRatio": 1.86,
  "productRadiusCenter": 73,
  "productBandWidth": 14,
  "engineeringRadiusCenter": 201,
  "engineeringBandWidth": 76,
  "frontierRadiusCenter": 347,
  "frontierBandWidth": 84,
  "edgeCurvature": 1.5,
  "edgeDirection": "counterclockwise",
  "galaxyRotation": 12.5,
  "galaxyOffsetX": 0,
  "galaxyOffsetY": 0,
  "galaxyBrightness": 0.86,
  "galaxySaturation": 1.27,
  "galaxyContrast": 1.29,
  "sectorStrength": 0.88,
  "sectorFeather": 51,
  "sectorScale": 1.5,
  "sectorRotation": 0,
  "sectorRotationDigital": 0,
  "sectorRotationIndustrial": 0,
  "sectorRotationGreen": 0,
  "sectorLabelAngleDigital": -70,
  "sectorLabelRadiusDigital": 458,
  "sectorLabelAngleIndustrial": 72,
  "sectorLabelRadiusIndustrial": 470,
  "sectorLabelAngleGreen": -103,
  "sectorLabelRadiusGreen": 449,
  "shellOpacity": 0,
  "nodeScale": 1.7,
  "productScale": 1,
  "engineeringScale": 1,
  "frontierScale": 1,
  "nodeGlow": 2.17,
  "engineeringStrokeWidth": 1.62,
  "frontierStrokeWidth": 0.32,
  "labelSize": 14.5,
  "labelStrokeWidth": 2.15,
  "sectorLabelSize": 22,
  "sectorColors": {
    "digital": "#00e5ff",
    "industrial": "#9d72ff",
    "green": "#23efad"
  },
  "nodeColors": {
    "digital": "#00e5ff",
    "industrial": "#9d72ff",
    "green": "#23efad"
  },
  "nodeGlowColors": {
    "digital": "#00d9ff",
    "industrial": "#b37cff",
    "green": "#37f5bd"
  }
}
```

背景预设显示名称：A 为“紫金尘埃”，B 为“深蓝星云”。`cosmic-a` 仍是正式默认项。

## 6. V0.7 主要前端文件与素材

- `index.html`：页面结构、顶部状态区、任务与链路抽屉、图例和 Visual Tuner 控件。
- `style.css`：展厅大屏布局、宇宙背景、节点/边/标签、抽屉、状态和调参面板样式。
- `app.js`：上传与分析状态、三层图数据组装、确定性轨道布局、交互、高亮、SVG 绘制和视觉参数管理。
- `vendor/d3.v7.min.js`：本地 D3 v7 运行文件，当前用于 SVG zoom/drag、比例尺和局部碰撞模拟。
- `assets/images/graph-bg-cosmic-01.png`：背景预设 A“紫金尘埃”。
- `assets/images/graph-bg-cosmic-02.png`：背景预设 B“深蓝星云”。
- `assets/images/graph-galaxy-core-01.png`：中央 Core Galaxy 图像。

只有被页面实际引用的上述素材属于 V0.7 正式前端资源；本地未引用的候选、旧版或误路径素材不属于正式基线。

## 7. 当前已知限制

- 节点和标签密度较高时，外围区域仍可能出现局部文字拥挤。
- 极端多关系场景中仍可能出现少量边交叉；V0.7 优先保证数据真实、统一旋向和可读层级。
- Word 解析只读取普通段落，不处理表格、图片、文本框、页眉页脚和 OCR。
- Visual Tuner 是开发/演示调参工具；自定义上传背景使用临时对象 URL，刷新后不会自动恢复。
- 当前主要面向本地研究院展厅 Demo，不等同于完成生产级鉴权、数据库、监控、高可用和公网部署。
- DeepSeek 分析依赖本地配置的 `DEEPSEEK_API_KEY` 和可访问的外部服务。

## 8. 下一版本候选入口

以下均是未来版本候选，不属于 V0.7 未完成事项：

- 更完整的标签避让和超密集图谱可读性优化。
- 面向讲解节奏的入场、链路展开和自动巡游动画。
- 更丰富的产品详情、证据定位和链路解释交互。
- 数据库、用户权限、审计、缓存和正式部署体系。
- 不同展厅分辨率、超宽屏和触控设备的专项适配。
- 术语版本升级与映射数据治理工具。

## 9. 下一位开发者接手须知

1. 先阅读本文件和仓库根目录的 `项目架构与文件说明.md`。
2. 当前本地 `index.html`、`style.css`、`app.js` 和正式素材是 V0.7 人工验收基线，不得用旧 Git 内容覆盖。
3. 修改视觉布局时，不得反向修改 P/Q 真实分类或 P-Q 映射。
4. `primaryParent` 与隐藏 secondary edges 都是前端展示策略，不是数据裁剪。
5. 若需恢复 V0.7 视觉，使用第 5 节完整 JSON，并通过 Visual Tuner 的重置行为核对。
