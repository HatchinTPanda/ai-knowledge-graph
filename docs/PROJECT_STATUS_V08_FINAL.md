# AI知识图谱 V0.8 最终状态说明

> 版本定位：多 Profile 技术生态图谱与沉浸式交互展示版本
>
> 冻结日期：2026-08-13
>
> 开发分支：`feature/ui-enhancement-v08`
>
> 前置架构基线：`0099d44` / `v0.8-multi-profile-baseline`
>
> 本文是 V0.8 完成后继续开发前必须优先阅读的状态入口。

## 1. 版本定位

V0.8 是“多 Profile 技术生态图谱与沉浸式交互展示版本”。本版本在不重写 V0.7 三层图谱业务机制的前提下，完成了：

- default、industry、academic 三套相互独立的知识视角；
- 受控的 P-Q-R 分析与确定性映射流程；
- 三套 Q 受控库及各自固定 Q-R 映射；
- 三个 Profile 共用的统一 R 节点体系；
- 面向展厅的银河式三层知识图谱与沉浸式交互。

## 2. 核心业务流程

V0.8 的三条 Profile 线路均复用同一业务流程：

```text
任务书
↓
AI识别核心产品 P
↓
AI仅从当前 Profile 的 Q 受控库选择 Q
↓
后端根据当前 Profile 的固定 Q-R 映射解析 R
↓
从共享 R 节点定义取得 R 的完整数据
↓
生成 P-Q-R 图谱
```

必须保持以下约束：

- AI 只识别 P 并从当前 Profile 的受控术语库选择 Q；
- AI 不选择 R，不存在 R 的第二次 AI 分析；
- Q-R 是预先建立并经人工确认的固定关系；
- 后端按映射中的 `frontier_id` 进行本地确定性解析；
- 不存在独立 R API，也不得将共享 R 误解为第四条分析线路；
- 前端展示完整 Q/R 技术全景，并激活当前任务链路。

## 3. 多 Profile 架构

| Profile ID | 正式名称 | Q 库来源 | Q 数量 | 固定 Q-R 映射 | 当前状态 |
| --- | --- | --- | ---: | ---: | --- |
| `default` | 工程实践视角 | V0.7 V1.2 现有两份导则形成的受控库 | 30 | 91 | active，可分析 |
| `industry` | 行业技术视角 | 《建筑业10项新技术（2017版）》及人工整理工作簿 | 30 | 62 | active，可分析 |
| `academic` | 学术研究视角 | 《2026国家自然科学基金申请代码》中筛选的相关学科 | 32 | 73 | active，可分析 |

补充说明：

- `default` 保留内部 ID，不改为 `practice`；数据版本为 `V1.2`。
- `industry` 数据版本为 `V0.8-IQR1.3`；62 条映射包含 51 条强关联和 11 条高分中关联，运行时统一作为固定映射，不区分等级。
- `academic` 数据版本为 `2026-NSFC-V1`；二级学科代码直接作为运行时 `engineering_id`，Academic Q 不设置数智化、工业化、绿碳化分类。
- 三个 Profile 均由 `profile_registry.json` 注册，均为 `selectable: true`、`analysis_enabled: true`。

## 4. 数据架构

```text
共享：
└─ data/terminology/shared/r_nodes_v1.json
   └─ 37 项统一 R 共性前沿技术节点

每个 Profile：
├─ 独立 Q 受控库
├─ 独立 Q-R 固定映射
└─ Profile 元数据与版本
```

对应文件：

- `data/terminology/profiles/default_v1_2.json`
- `data/terminology/profiles/industry_2017_v1.json`
- `data/terminology/profiles/academic_v1.json`
- `data/terminology/profile_registry.json`
- `data/terminology/shared/r_nodes_v1.json`

运行时由 Profile Repository 将“当前 Profile 的 Q + 当前 Profile 的固定 Q-R + 共享 R”组合成与 V0.7 `ai_read_view_v1_2.json` 等价的术语视图。Profile 切换不会复制或改变 R 体系。原 `ai_read_view_v1_2.json` 继续作为 V0.7 冻结基线与迁移回归对照。

## 5. 当前 UI 完成状态

V0.8 已完成以下展示与交互能力：

- 紫金尘埃/深蓝星云视觉基线及银河 Core；
- default、industry、academic Profile 切换及对应技术全景；
- Academic Q 冷白四角科技星，default/industry Q 使用三化颜色；
- P/Q/R 节点视觉分层、节点辉光、hover 微交互和点击焦点；
- 当前任务链路激活、主次关系线和非关联内容弱化；
- 节点点击后链路解读自动联动、抽屉互斥和 Galaxy 舞台让位；
- 左上图例筛选、全景恢复以及分类浏览时关系线降噪；
- P 核心产品单轨道确定性排布；
- default/industry Q 三分区径向展开轨道及 Visual Tuner 调参；
- 背景动态星点闪烁；
- 识别态相关节点轻量呼吸；
- P/Q/R 统一银河轨道运动及交互暂停/空白恢复；
- 外层球壳与 P 轨迹之间的轨道星尘，随节点同步运动；
- Visual Tuner 参数实时应用、localStorage 保存、恢复默认和参数复制。

UI 动效只改变展示坐标和视觉状态，不写回 Profile 数据、Q-R 映射或任务分析结果。

## 6. 当前视觉设计原则

- 以银河作为统一空间隐喻，表达技术生态的层次、方向和关联。
- P、Q、R 分别代表核心产品、专业领域技术和共性前沿技术，三层语义不可混淆。
- 节点和真实关系始终优先于背景、星点、辉光等装饰元素。
- 动效服务于展厅展示和操作反馈，不应持续干扰文字阅读。
- 视觉降噪不得反向裁剪、合并或改写真实业务关系。
- `primaryParent`、secondary edge 显隐和轨道布局均属于展示策略，不是数据关系变更。
- Profile 视觉差异不得破坏统一 R 体系和统一 P-Q-R 流程。

## 7. 冻结边界

V0.8 完成后，以下内容作为基线继续保留：

- P-Q-R 业务流程；
- AI 仅从当前 Profile 选择 Q 的受控逻辑；
- R 的固定映射确定性解析机制；
- 多 Profile 注册、加载、缓存和 API 参数机制；
- 三套正式 Q 库、固定 Q-R 映射及共享 R；
- V0.8 当前银河图谱布局、交互和视觉参数。

后续开发应从 V0.8 标签继续，不应回退到 V0.7 或重新设计上述机制。

## 8. 后续可探索方向（非版本规划）

- 根据展厅实机和显示分辨率继续做 UI 细节精修；
- 按权威来源扩展更多 Profile 或更新既有 Profile 数据版本；
- 探索更适合大屏、触控屏和讲解员操作的展厅交互；
- 在保持来源可追溯和人工审核的前提下扩展 Q/R 数据体系；
- 完善性能、部署、安全、监控与长期维护机制。

以上仅作为后续讨论参考，不代表下一版本开发计划。

## 9. 验证与运行提示

- V0.8 冻结前现有测试套件结果：`45 passed`。
- UI 开发期间未使用真实 DeepSeek API 进行自动测试。
- 本地后端变更后必须重启 Python 服务，避免旧进程继续使用历史状态。
- Visual Tuner 使用 localStorage；代码默认参数更新后，如浏览器已有缓存，应点击“恢复默认”加载新基线。
- 开始后续开发时按 `docs/NEXT_VERSION_START_GUIDE.md` 恢复上下文。
