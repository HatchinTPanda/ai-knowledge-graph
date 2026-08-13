# AI知识图谱快速启动指南

本文用于未来重新打开项目或开启新开发对话时，快速恢复 V0.8 基线上下文。不要在未阅读项目状态和架构约束的情况下重新推断 P-Q-R 或多 Profile 机制。

## 第一优先阅读

### 1. `docs/PROJECT_STATUS_V08_FINAL.md`

作用：了解 V0.8 的版本定位、已完成功能、冻结边界、三条 Profile 状态和当前 UI 能力。这是继续开发前的首要入口。

### 2. `docs/V0.8_MULTI_PROFILE_DATA_ARCHITECTURE.md`

作用：了解 Profile 注册、Q/R/映射 JSON 契约、ID 规则、运行时组合、API 参数和数据迁移机制。

### 3. `项目架构与文件说明.md`

作用：了解整个代码库的目录、主要文件职责、本地运行方式和长期开发原则。

## 第二优先阅读

根据任务类型选择性阅读，不需要无差别重新检索所有文件。

### UI 开发

阅读：

- `index.html`
- `style.css`
- `app.js`

重点定位：

- Visual Tuner 默认参数、localStorage、实时应用与重置；
- SVG 三层图谱渲染、P/Q/R 节点图层和关系线图层；
- Profile 感知的节点视觉；
- hover、click、图例筛选、抽屉联动、pan/zoom/drag；
- 背景动态星点、节点呼吸、银河轨道运动和轨道星尘；
- 当前 `git status`、`git diff`，避免覆盖尚未提交的人工调参。

UI 修改不得通过改变 Q/R 数据、映射关系或节点业务分类来实现视觉效果。

### 数据开发

阅读：

- `data/terminology/profile_registry.json`
- `data/terminology/profiles/default_v1_2.json`
- `data/terminology/profiles/industry_2017_v1.json`
- `data/terminology/profiles/academic_v1.json`
- `data/terminology/shared/r_nodes_v1.json`
- `backend/terminology_repository.py`
- `backend/terminology_validator.py`
- `docs/V0.8_MULTI_PROFILE_DATA_ARCHITECTURE.md`

重点检查：

- 权威技术名称和来源是否保持原词；
- Profile 内 Q ID 与映射 ID 是否稳定唯一；
- 所有映射引用的 Q/R ID 是否存在；
- 新 Profile 是否独立维护 Q 和 Q-R、只引用共享 R；
- metadata 计数、版本和注册表状态是否同步更新；
- 数据修改是否配套必要的确定性测试和人工审核。

### 后端或 API 开发

补充阅读：

- `backend/app.py`
- `backend/ai_analyzer.py`
- `backend/ai_models.py`
- `tests/backend/`
- `tests/terminology/`

必须保持 `profile_id` 未传时兼容 default，未知 Profile 明确报错，不得静默回退。

## 不需要重新分析的内容

以下内容已经在 V0.8 冻结：

- P-Q-R 业务流程；
- AI 识别 P、仅从当前 Profile 受控 Q 库选择 Q 的逻辑；
- R 由固定 Q-R 映射和共享 R 定义进行确定性解析的机制；
- 不存在 R 二次 AI 分析或独立 R API；
- default、industry、academic 多 Profile 架构；
- 每个 Profile 独立 Q/Q-R、三个 Profile 共享统一 R 的数据结构。

未来开发应基于当前 V0.8 标签继续，不应回退或重新设计以上内容。

## 开始新任务前的最小检查

```powershell
git status --short --branch
git log -1 --oneline --decorate
git diff --check
```

如需运行测试：

```powershell
.\.venv\Scripts\python.exe -m pytest -q --basetemp=.pytest-tmp
```

不要调用真实 DeepSeek API 做常规 UI 或数据回归测试。涉及展厅视觉质量、触控体验和大屏效果时，由用户进行人工验收。
