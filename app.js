
    const sampleText = `项目围绕建筑绿色低碳、智能建造和地下工程绿色施工开展研究，拟形成面向施工现场的渣土泥浆资源化处理成套装备、建筑能碳管理平台和智能巡检机器人等核心产品。项目重点突破盾构渣土固液分离与资源化利用技术、建筑能耗与碳排放监测核算技术、施工现场多源数据融合技术、工程装备智能控制技术和绿色建材性能调控技术。面向行业共性需求，项目关注多相流-颗粒迁移耦合机制、工程材料低碳化设计、建筑全过程碳足迹核算、数字孪生驱动的智能建造、AI知识图谱与工程大模型、施工废弃物循环利用等共性科学前沿技术。预期成果包括装备样机、软件平台、关键技术标准、示范工程和研究报告。`;
    
    let defaultData = null;
        async function loadDefaultData() {
  try {
    const response = await fetch("./data.json");

    if (!response.ok) {
      throw new Error(`读取 data.json 失败：${response.status}`);
    }

    defaultData = await response.json();
    loadSample();
        } catch (error) {
    console.error(error);
    document.getElementById("detailBox").textContent =
      "示例数据加载失败，请确认正在通过 Live Server 打开网页。";
         }
    }
    
    const colors = {
      "核心产品": getCss("--product"),
      "关键技术": getCss("--tech"),
      "共性科学前沿技术": getCss("--frontier")
    };

    function getCss(name) {
      return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    }

    function loadSample() {
        if (!defaultData) {
            document.getElementById("detailBox").textContent =
            "示例数据正在加载，请稍后再试。";
         return;
        }

        document.getElementById("projectName").value =
         defaultData.project_name;

        document.getElementById("projectText").value = sampleText;

        render(defaultData);
    }

    document.getElementById("fileInput").addEventListener("change", async (e) => {
      const file = e.target.files[0];

      if (!file) {
        return;
      }

      document.getElementById("uploadTitle").textContent = file.name;
      document.getElementById("projectName").value = file.name.replace(/\.[^.]+$/, "");

      const ext = file.name.split(".").pop().toLowerCase();
      const readable = ["txt", "md", "csv", "json"].includes(ext);

      if (readable) {
        const text = await file.text();
        document.getElementById("projectText").value = text.slice(0, 18000);
        document.getElementById("fileStatus").textContent = "已读取文本内容。点击“AI 提取并生成图谱”继续。";
      } else {
        document.getElementById("fileStatus").textContent = "已获取文件名。Word/PDF 正文解析需正式版后端支持，当前可将正文粘贴到文本框演示。";
      }
    });

    function extractAndRender() {
      const projectName = document.getElementById("projectName").value.trim() || "未命名项目";
      const text = document.getElementById("projectText").value.trim();

      if (!text) {
        loadSample();
        return;
      }

      const data = mockExtract(projectName, text);
      render(data);
    }

    function mockExtract(projectName, text) {
      const productPool = [
        "资源化处理成套装备",
        "建筑能碳管理平台",
        "智能巡检机器人",
        "绿色建材产品",
        "数字孪生管理平台",
        "施工机器人",
        "智能监测系统",
        "固废处理装备",
        "低碳建材制品"
      ];

      const techPool = [
        "固液分离技术",
        "资源化利用技术",
        "能耗监测技术",
        "碳排放核算技术",
        "多源数据融合技术",
        "智能控制技术",
        "BIM协同技术",
        "低碳材料制备技术",
        "质量安全智能识别技术",
        "盾构渣土处理技术"
      ];

      const frontierPool = [
        "多相流-颗粒迁移耦合机制",
        "建筑全过程碳足迹核算",
        "数字孪生驱动的智能建造",
        "AI知识图谱与工程大模型",
        "施工废弃物循环利用",
        "工程材料低碳化设计",
        "智能建造数据底座",
        "绿色低碳建造理论",
        "多场耦合模拟"
      ];

      function pick(pool, fallbackCount) {
        const hits = pool.filter(x =>
          text.includes(x) ||
          text.includes(x.replace("技术", "")) ||
          text.includes(x.replace("平台", ""))
        );

        const result = hits.length ? hits : pool.slice(0, fallbackCount);

        return result.slice(0, 5).map(name => ({
          name: name,
          desc: autoDesc(name)
        }));
      }

      return {
        project_name: projectName,
        categories: {
          "核心产品": pick(productPool, 3),
          "关键技术": pick(techPool, 4),
          "共性科学前沿技术": pick(frontierPool, 4)
        }
      };
    }

    function autoDesc(name) {
      const map = {
        "资源化处理成套装备": "面向施工废弃物、泥浆或渣土处理场景，实现减量化、稳定化和资源化。",
        "建筑能碳管理平台": "用于能耗采集、碳排核算、指标看板和低碳运行辅助决策。",
        "智能巡检机器人": "用于现场巡检、图像识别、风险预警和数据回传。",
        "数字孪生管理平台": "用于工程实体与虚拟模型映射，支撑进度、质量、安全和能碳协同管理。",
        "固液分离技术": "用于泥浆、渣土或工业固废中的固相与液相高效分离。",
        "资源化利用技术": "将工程废弃物转化为可再利用材料、制品或工程填料。",
        "能耗监测技术": "通过传感、计量和平台接入实现建筑运行能耗动态监测。",
        "碳排放核算技术": "基于活动数据、排放因子和边界条件开展碳排放量化分析。",
        "多源数据融合技术": "整合传感器、设备、BIM、进度、质量与安全数据，形成统一数据底座。",
        "智能控制技术": "基于模型、传感反馈和算法优化实现装备或施工过程的自动控制。",
        "多相流-颗粒迁移耦合机制": "研究流体、颗粒、孔隙结构和沉积堵塞之间的耦合演化规律。",
        "建筑全过程碳足迹核算": "覆盖材料生产、施工、运行、维护和拆除回收阶段的碳排放核算。",
        "数字孪生驱动的智能建造": "通过实时数据映射和仿真推演支撑工程施工优化与管理决策。",
        "AI知识图谱与工程大模型": "将工程文件、标准、项目成果和专家经验结构化，支撑智能检索与问答。",
        "施工废弃物循环利用": "面向渣土、泥浆、建筑垃圾等固废建立循环利用路径和技术体系。"
      };

      return map[name] || "根据项目文件自动提取的知识单元，正式版将给出来源句、可信度和关联项目。";
    }

    function render(data) {
      updateMetrics(data);
      updateLists(data);
      drawGraph(data);
      document.getElementById("jsonBox").textContent = JSON.stringify(data, null, 2);
    }

    function updateMetrics(data) {
      const p = data.categories["核心产品"].length;
      const t = data.categories["关键技术"].length;
      const f = data.categories["共性科学前沿技术"].length;

      document.getElementById("mProduct").textContent = p;
      document.getElementById("mTech").textContent = t;
      document.getElementById("mFrontier").textContent = f;

      document.getElementById("cProduct").textContent = p + " 项";
      document.getElementById("cTech").textContent = t + " 项";
      document.getElementById("cFrontier").textContent = f + " 项";
    }

    function updateLists(data) {
      const map = {
        "核心产品": "listProduct",
        "关键技术": "listTech",
        "共性科学前沿技术": "listFrontier"
      };

      for (const [cat, id] of Object.entries(map)) {
        const ul = document.getElementById(id);
        ul.innerHTML = "";

        data.categories[cat].forEach(item => {
          const li = document.createElement("li");
          li.textContent = item.name;
          li.title = item.desc;
          ul.appendChild(li);
        });
      }
    }

    function drawGraph(data) {
      const svg = document.getElementById("kgSvg");
      svg.innerHTML = "";

      const width = 760;
      const height = 620;
      const cx = width / 2;
      const cy = height / 2 + 18;
      const catR = 120;
      const itemR = 235;

      const categories = Object.keys(data.categories);
      const categoryAngles = [-90, 30, 150];

      const defs = el("defs");
      defs.innerHTML = `
        <filter id="softShadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#0f172a" flood-opacity="0.14"/>
        </filter>
      `;
      svg.appendChild(defs);

      const bg1 = el("circle", {
        cx: cx,
        cy: cy,
        r: itemR + 52,
        fill: "none",
        stroke: "#e2e8f0",
        "stroke-dasharray": "8 8"
      });

      const bg2 = el("circle", {
        cx: cx,
        cy: cy,
        r: catR + 28,
        fill: "none",
        stroke: "#e2e8f0",
        "stroke-dasharray": "4 7"
      });

      svg.append(bg1, bg2);

      const center = makeCircleNode(
        cx,
        cy,
        66,
        "#111827",
        data.project_name,
        "项目中心",
        "center"
      );

      svg.appendChild(center.group);
      center.group.querySelector("circle").setAttribute("filter", "url(#softShadow)");

      categories.forEach((cat, i) => {
        const angle = categoryAngles[i];
        const catPos = polar(cx, cy, catR, angle);
        const catItems = data.categories[cat];

        svg.appendChild(line(cx, cy, catPos.x, catPos.y));

        const catNode = makeCircleNode(
          catPos.x,
          catPos.y,
          48,
          colors[cat],
          cat,
          catItems.length + " 项",
          cat
        );

        svg.appendChild(catNode.group);

        const startAngle = angle - 35;
        const step = catItems.length === 1 ? 0 : 70 / (catItems.length - 1);

        catItems.forEach((item, j) => {
          const itemAngle = startAngle + step * j;
          const pos = polar(cx, cy, itemR, itemAngle);

          svg.appendChild(line(catPos.x, catPos.y, pos.x, pos.y));

          const itemNode = makeCircleNode(
            pos.x,
            pos.y,
            36,
            colors[cat],
            item.name,
            cat,
            item.desc,
            true
          );

          svg.appendChild(itemNode.group);
        });
      });
    }

    function makeCircleNode(x, y, r, fill, label, sub, desc, small = false) {
      const group = el("g", {
        class: "node"
      });

      const circle = el("circle", {
        cx: x,
        cy: y,
        r: r,
        fill: fill,
        opacity: small ? "0.92" : "1"
      });

      const labelText = el("text", {
        x: x,
        y: y - (small ? 3 : 5),
        "text-anchor": "middle",
        class: label === "center" ? "center-label" : "node-label",
        fill: "#111827"
      });

      const lines = wrapLabel(label, small ? 9 : 8);

      lines.forEach((lineText, idx) => {
        const tspan = el("tspan", {
          x: x,
          dy: idx === 0 ? 0 : 14
        });

        tspan.textContent = lineText;
        labelText.appendChild(tspan);
      });

      const subText = el("text", {
        x: x,
        y: y + r - 12,
        "text-anchor": "middle",
        class: "node-sub",
        fill: small ? "#ffffff" : "#e5e7eb"
      });

      subText.textContent = small ? "" : sub;

      if (!small && label !== "center") {
        subText.setAttribute("fill", "#f8fafc");
      }

      group.append(circle, labelText, subText);

      group.addEventListener("click", () => {
        document.getElementById("detailBox").innerHTML =
          `<b>${escapeHtml(label)}</b><br>${escapeHtml(desc || sub || "暂无说明")}`;
      });

      return {
        group: group
      };
    }

    function wrapLabel(text, max) {
      if (text.length <= max) {
        return [text];
      }

      const lines = [];
      let s = text;

      while (s.length > max && lines.length < 2) {
        lines.push(s.slice(0, max));
        s = s.slice(max);
      }

      if (s.length) {
        lines.push(s.length > max ? s.slice(0, max - 1) + "…" : s);
      }

      return lines.slice(0, 3);
    }

    function polar(cx, cy, r, angleDeg) {
      const a = angleDeg * Math.PI / 180;

      return {
        x: cx + r * Math.cos(a),
        y: cy + r * Math.sin(a)
      };
    }

    function line(x1, y1, x2, y2) {
      return el("line", {
        x1: x1,
        y1: y1,
        x2: x2,
        y2: y2,
        class: "edge"
      });
    }

    function el(name, attrs = {}) {
      const node = document.createElementNS("http://www.w3.org/2000/svg", name);

      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, v);
      }

      return node;
    }

    function escapeHtml(str) {
      return String(str).replace(/[&<>"']/g, s => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      }[s]));
    }

    loadDefaultData();