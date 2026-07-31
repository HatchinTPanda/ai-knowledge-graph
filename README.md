# 土木工程 AI 知识图谱

一个面向研究院科研管理与展厅展示场景的轻量化、单机部署 AI 应用。

系统支持批量上传科研项目任务书，通过本地 Python 服务解析 Word 内容，调用 DeepSeek 提炼核心产品，并从受控术语库中匹配关键领域技术与共性前沿技术，最终生成可追溯原文证据的双视图技术生态图。

## 当前版本

- 产品功能版本：V0.6
- 受控术语库版本：V0.3
- 当前分支：`feature/real-analysis-graph-v06`
- 版本标签：`v0.6-real-analysis-graph`

## 业务流程

```text
多份Word任务书
→ Python本地解析与内容筛选
→ DeepSeek逐份分析
→ Pydantic结构校验
→ 受控术语精确校验与评分筛选
→ 浏览器汇总真实分析结果
→ 关键领域技术／共性前沿技术双视图
→ 节点来源与原文证据追溯
```

## 主要功能

### 多Word文件处理

- 支持一次选择多份`.docx`任务书；
- 最多保留50份文件；
- 不允许添加同名文件；
- 单个文件失败不会中断其他文件；
- 上传文件不永久保存到项目目录。

### Word内容解析

当前使用`python-docx`读取普通段落，识别：

- 项目名称；
- 研究目的及国内外水平；
- 拟达到的考核指标及技术经济效益；
- 技术路线或技术路线图。

当前版本不读取Word表格、图片、文本框、页眉页脚、旧版`.doc`和PDF。

### DeepSeek AI分析

每份任务书独立调用一次DeepSeek API，识别：

- 1个最核心产品，证据不足时返回`null`；
- 关键领域技术候选；
- 共性前沿技术候选；
- 对应任务书原文证据。

AI只读取Python筛选后的`analysis_text`，不直接接收Word文件。

### 受控术语匹配

当前受控术语库包含：

- 192条关键领域技术；
- 37条共性前沿技术；
- 不建立两类技术之间的固定映射。

模型只返回运行期内部术语ID，正式技术名称和sector由Python从本地术语库补齐，避免AI自行创造或改写正式词条。

### 双视图技术生态图

系统提供两个独立视图：

```text
视图一：核心产品 → 关键领域技术
视图二：核心产品 → 共性前沿技术
```

关键领域技术分为：

- 人工智能；
- 物联网；
- 工业互联网；
- 元宇宙；
- 区块链；
- 绿色技术。

共性前沿技术分为：

- 工业化；
- 绿碳化；
- 数智化。

点击图谱节点可以查看核心产品、来源任务书、关联技术及原文证据。

## 技术架构

| 层级 | 技术 | 主要职责 |
|---|---|---|
| 前端 | HTML、CSS、原生JavaScript | 文件管理、任务状态、AI调度、SVG图谱和节点详情 |
| 本地后端 | Python 3.11、Flask、flask-cors | Word解析和AI分析接口 |
| Word解析 | python-docx | 提取普通段落及目标章节 |
| AI分析 | DeepSeek OpenAI兼容API | 核心产品和技术候选识别 |
| 数据校验 | Pydantic、本地Python规则 | 结构、证据、术语和评分校验 |
| 受控术语 | JSON | 提供192＋37条正式技术词条 |
| 图谱展示 | SVG | 生成两个产品—技术径向视图 |

## 项目结构

```text
ai-knowledge-graph/
├── index.html
├── style.css
├── app.js
├── data.json
├── .gitignore
├── requirements.txt
├── requirements-dev.txt
├── 项目架构与文件说明.md
│
├── backend/
│   ├── app.py
│   ├── docx_parser.py
│   ├── ai_analyzer.py
│   ├── ai_models.py
│   └── terminology_validator.py
│
├── data/
│   └── terminology/
│       └── ai_read_view_v0_3.json
│
├── docs/
│   ├── V0.5A_WORD_PARSING_IMPLEMENTATION.md
│   ├── V0.5B_DEEPSEEK_AI_ANALYSIS_IMPLEMENTATION.md
│   └── V0.6_REAL_ANALYSIS_GRAPH_IMPLEMENTATION.md
│
└── tests/
    ├── backend/
    │   └── test_ai_analysis.py
    └── terminology/
        └── test_ai_read_view.py
```

## 安装要求

建议使用：

- Windows 10或Windows 11；
- Python 3.11；
- VS Code；
- VS Code Live Server扩展；
- DeepSeek API Key；
- 可访问DeepSeek API的网络。

Git仅用于下载和更新项目，也可以直接下载ZIP包。

## 下载项目

```powershell
git clone https://github.com/HatchinTPanda/ai-knowledge-graph.git
cd ai-knowledge-graph
git switch feature/real-analysis-graph-v06
```

## 创建Python环境

在项目根目录打开PowerShell：

```powershell
py -3.11 --version
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

如需运行测试：

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
```

`.venv`只需在首次下载项目或环境损坏时重新创建。

## 配置DeepSeek API Key

在启动后端的PowerShell窗口中执行：

```powershell
$env:DEEPSEEK_API_KEY = Read-Host "请输入DeepSeek API Key"
```

检查是否已经配置：

```powershell
if ($env:DEEPSEEK_API_KEY) {
    "API Key已配置"
} else {
    "API Key未配置"
}
```

不要将API Key写入：

- Python代码；
- JavaScript；
- JSON；
- `.env`并提交Git；
- 截图；
- 导出结果。

## 启动后端

继续在同一个PowerShell窗口执行：

```powershell
.\.venv\Scripts\python.exe backend\app.py
```

后端默认运行于：

```text
http://127.0.0.1:5000
```

健康检查：

- Word解析：<http://127.0.0.1:5000/api/health>
- AI服务：<http://127.0.0.1:5000/api/ai/health>

AI健康检查只验证Key、模型和术语库状态，不会调用DeepSeek，也不会产生Token费用。

运行期间不要关闭该PowerShell窗口。需要停止后端时按`Ctrl+C`。

## 启动前端

1. 使用VS Code打开项目目录；
2. 在`index.html`上点击右键；
3. 选择“Open with Live Server”；
4. 确认地址为：

```text
http://127.0.0.1:5500/index.html
```

或：

```text
http://localhost:5500/index.html
```

不要直接双击`index.html`形成`file://`地址。

## 页面操作

```text
添加Word
→ 开始解析
→ 查看状态及字段详情
→ 启动深度解读
→ 查看AI结果和性能
→ 浏览两个图谱视图
→ 点击节点查看来源与证据
```

已经完成AI分析的文件不会在下一批次中重复分析。多份任务书以并发数2逐份调用API，避免单次上下文过长。

页面刷新后，浏览器当前会话中的文件、解析结果和AI结果会被清空。

## 数据校验

AI结果需要依次经过：

1. Pydantic结构校验；
2. 受控术语ID精确校验；
3. 原文证据逐字定位；
4. Python统一评分；
5. 入图数量和阈值筛选。

入图规则：

- 关键领域技术达到7分，最多3项；
- 共性前沿技术至少8分，并满足`direct`和`exact`，最多2项；
- 6分候选保留为边界候选但不进入图谱；
- 结构、证据或术语不合格的候选不进入图谱。

前端图谱只使用Python最终校验通过的技术。

## 受控术语来源

关键领域技术主要依据国家知识产权局发布的：

- [《关键数字技术专利分类体系（2023）》](https://www.cnipa.gov.cn/art/2023/9/25/art_75_187769.html)
- [《绿色技术专利分类体系》](https://www.cnipa.gov.cn/art/2023/8/30/art_75_187105.html)

共性前沿技术主要依据中国工程院：

- [《全球工程前沿2025》](https://www.engineering.org.cn/fronts/CN/2025/9/1)

当前192＋37条术语是结合研究院业务进行筛选整理后的受控集合，不等同于官方文件全文。

官方文件用于提供规范术语和权威来源；项目任务书中的原文证据用于判断具体项目是否可以关联该术语。

## 为什么不使用三级图谱

关键领域技术回答：

> 实现核心产品具体采用了什么技术？

共性前沿技术回答：

> 核心产品整体体现了什么前沿方向？

两类技术抽象层级不同，也不存在稳定的一一对应关系。强行构建：

```text
核心产品
→ 关键领域技术
→ 共性前沿技术
```

会产生错误的传递关系、无证据连线和复杂视觉交叉。

因此系统以核心产品为共同起点，分别构建两个独立视图，使每条关系都能直接追溯到任务书证据。

## 当前限制

V0.6暂不支持：

- Word表格解析；
- PDF解析；
- OCR；
- 旧版`.doc`；
- 多用户权限；
- 数据库存储；
- 云端文件库；
- 在线协同审核；
- 人工修改AI关系；
- 正式生产服务器部署。

当前版本定位为研究院内部科研管理与展厅展示使用的单机演示工具。

## 安全说明

以下内容不会上传GitHub：

- `.venv/`本地Python环境；
- `DEEPSEEK_API_KEY`；
- `outputs/`导出结果；
- 真实科研任务书；
- 浏览器当前会话数据；
- Python及pytest缓存。

请勿使用`git add .`提交未经检查的真实科研文件或密钥。
