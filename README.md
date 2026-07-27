# AI 知识图谱网站

这是一个面向土木工程科研项目文件的 AI 知识图谱网页原型。

## 当前功能

- 输入项目名称和项目文本；
- 上传 TXT、Markdown、CSV、JSON 等文本类文件；
- 按照核心产品、关键技术、共性科学前沿技术进行分类；
- 生成环状知识图谱；
- 点击节点查看详细说明；
- 展示结构化 JSON 数据。

## 当前版本说明

当前版本为前端演示版。

“AI 提取”功能暂时通过 JavaScript 关键词规则模拟，尚未接入真实大模型 API。

Word 和 PDF 文件目前只能获取文件名，尚不能读取正文。

## 项目结构

```text
ai-knowledge-graph/
├── index.html
├── style.css
├── app.js
├── data.json
└── README.md