(() => {
  if (window.__chatgptDateCleanerLoaded) return;
  window.__chatgptDateCleanerLoaded = true;

  const API_ROOT = "/backend-api";
  // ChatGPT 当前网页端单页使用 28；传入较大的 limit 会返回空 items。
  const PAGE_SIZE = 28;
  let matches = [];
  let selectedIds = new Set();
  let busy = false;
  let lastResponseShape = "";

  const pad = (n) => String(n).padStart(2, "0");
  const localDate = (value) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const conversationDate = (value) => {
    if (value === null || value === undefined || value === "") return "";
    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
      // ChatGPT 曾使用 Unix 秒时间戳，现在部分接口会返回毫秒时间戳。
      return localDate(numeric < 10_000_000_000 ? numeric * 1000 : numeric);
    }
    // 兼容 ISO 8601 等日期字符串。
    return localDate(value);
  };
  const today = localDate(Date.now());

  const root = document.createElement("div");
  root.id = "cgpt-date-cleaner";
  root.innerHTML = `
    <button class="cdc-launcher" title="按日期清理会话">清理会话</button>
    <section class="cdc-panel" hidden>
      <header>
        <strong>按日期清理会话</strong>
        <button class="cdc-close" aria-label="关闭">×</button>
      </header>
      <p class="cdc-note">按“创建日期”筛选。删除前会先预览。</p>
      <label class="cdc-label">选择日期
        <input class="cdc-date" type="date" value="${today}">
      </label>
      <div class="cdc-actions">
        <button class="cdc-preview cdc-primary">扫描并预览</button>
        <button class="cdc-delete" disabled>删除列表中的会话</button>
      </div>
      <div class="cdc-status" role="status">尚未扫描</div>
      <ol class="cdc-list"></ol>
      <footer>仅处理当前登录账号；请保持本页面打开。</footer>
    </section>
  `;
  document.documentElement.appendChild(root);

  const $ = (selector) => root.querySelector(selector);
  const panel = $(".cdc-panel");
  const dateInput = $(".cdc-date");
  const previewButton = $(".cdc-preview");
  const deleteButton = $(".cdc-delete");
  const status = $(".cdc-status");
  const list = $(".cdc-list");

  $(".cdc-launcher").addEventListener("click", () => {
    panel.hidden = !panel.hidden;
  });
  $(".cdc-close").addEventListener("click", () => {
    panel.hidden = true;
  });
  dateInput.addEventListener("change", () => {
    matches = [];
    selectedIds.clear();
    renderMatches();
    setStatus("日期已改变，请重新扫描。");
  });

  function setStatus(text, kind = "") {
    status.textContent = text;
    status.dataset.kind = kind;
  }

  function setBusy(value) {
    busy = value;
    previewButton.disabled = value;
    dateInput.disabled = value;
    updateDeleteButton();
  }

  function updateDeleteButton() {
    const selectedCount = matches.filter((item) => selectedIds.has(item.id)).length;
    deleteButton.textContent = selectedCount
      ? `删除已勾选的 ${selectedCount} 条`
      : "请先勾选要删除的会话";
    deleteButton.disabled = busy || selectedCount === 0;
  }

  function renderMatches() {
    list.replaceChildren();
    for (const conversation of matches) {
      const item = document.createElement("li");
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = selectedIds.has(conversation.id);
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) selectedIds.add(conversation.id);
        else selectedIds.delete(conversation.id);
        updateDeleteButton();
      });
      const title = document.createElement("span");
      title.textContent = conversation.title || "无标题会话";
      label.append(checkbox, title);
      item.appendChild(label);
      list.appendChild(item);
    }
    updateDeleteButton();
  }

  async function api(path, options = {}) {
    const id = crypto.randomUUID();
    const result = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        window.removeEventListener("message", receive);
        reject(new Error("页面请求超时"));
      }, 20_000);
      function receive(event) {
        const message = event.data;
        if (
          event.source !== window ||
          message?.source !== "cgpt-date-cleaner-page" ||
          message?.type !== "response" ||
          message?.id !== id
        ) return;
        clearTimeout(timer);
        window.removeEventListener("message", receive);
        resolve(message);
      }
      window.addEventListener("message", receive);
      window.postMessage({
        source: "cgpt-date-cleaner",
        type: "request",
        id,
        url: `${API_ROOT}${path}`,
        method: options.method || "GET",
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {})
        },
        body: options.body
      }, location.origin);
    });
    if (!result.ok) {
      throw new Error(`请求失败（HTTP ${result.status}）${result.text ? `：${result.text.slice(0, 160)}` : ""}`);
    }
    if (result.status === 204 || !result.text) return null;
    return JSON.parse(result.text);
  }

  async function loadAllConversations() {
    const all = [];
    let offset = 0;
    const observed = (() => {
      try {
        return JSON.parse(document.documentElement.dataset.cgptObservedConversationApis || "[]");
      } catch {
        return [];
      }
    })();
    const observedListUrl = [...observed].reverse().find((path) =>
      /\/backend-api\/conversations(?:\?|$)/.test(path)
    );
    while (true) {
      let requestPath;
      if (observedListUrl) {
        const url = new URL(observedListUrl, location.origin);
        url.searchParams.set("offset", String(offset));
        url.searchParams.set("limit", String(PAGE_SIZE));
        requestPath = `${url.pathname.replace(/^\/backend-api/, "")}${url.search}`;
      } else {
        requestPath = `/conversations?offset=${offset}&limit=${PAGE_SIZE}&order=updated&is_archived=false`;
      }
      const data = await api(requestPath);
      const container = data?.data && typeof data.data === "object" ? data.data : data;
      const items = Array.isArray(container?.items)
        ? container.items
        : Array.isArray(container?.conversations)
          ? container.conversations
          : [];
      lastResponseShape = [
        `顶层字段=${data && typeof data === "object" ? Object.keys(data).join(",") || "无" : typeof data}`,
        `列表字段=${Array.isArray(container?.items) ? "items" : Array.isArray(container?.conversations) ? "conversations" : "未识别"}`,
        `total=${container?.total ?? data?.total ?? "未知"}`,
        `limit=${container?.limit ?? data?.limit ?? "未知"}`,
        `页面接口=${observedListUrl ? "已捕获" : "未捕获"}`
      ].join("；");
      all.push(...items);
      const total = Number(container?.total ?? data?.total ?? 0);
      if (items.length < PAGE_SIZE || (total > 0 && all.length >= total)) break;
      offset += items.length;
    }
    return all;
  }

  previewButton.addEventListener("click", async () => {
    if (busy || !dateInput.value) return;
    setBusy(true);
    matches = [];
    selectedIds.clear();
    renderMatches();
    setStatus("正在读取会话列表…");
    try {
      const all = await loadAllConversations();
      matches = all.filter((item) => conversationDate(item.create_time) === dateInput.value);
      selectedIds = new Set(matches.map((item) => item.id));
      renderMatches();
      setStatus(
        matches.length
          ? `共扫描 ${all.length} 条，找到 ${matches.length} 条创建于 ${dateInput.value} 的会话。请核对标题。`
          : `共扫描 ${all.length} 条，没有找到创建于 ${dateInput.value} 的会话。${all.length === 0 ? `（${lastResponseShape}）` : ""}`,
        matches.length ? "warning" : "ok"
      );
    } catch (error) {
      setStatus(`扫描失败：${error.message}。可刷新 ChatGPT 页面后重试。`, "error");
    } finally {
      setBusy(false);
    }
  });

  deleteButton.addEventListener("click", async () => {
    const targets = matches.filter((item) => selectedIds.has(item.id));
    if (busy || targets.length === 0) return;
    const selectedDate = dateInput.value;
    const answer = window.prompt(
      `将删除已勾选的 ${targets.length} 条会话（${selectedDate}）。\n未勾选的会话会保留。\n此操作无法在扩展中撤销。\n\n请输入“删除”继续：`
    );
    if (answer !== "删除") {
      setStatus("已取消，没有删除任何会话。");
      return;
    }

    setBusy(true);
    let deleted = 0;
    const failed = [];
    for (const conversation of targets) {
      setStatus(`正在删除 ${deleted + failed.length + 1}/${targets.length}：${conversation.title || "无标题会话"}`);
      try {
        await api(`/conversation/${encodeURIComponent(conversation.id)}`, {
          method: "PATCH",
          body: JSON.stringify({ is_visible: false })
        });
        deleted += 1;
        selectedIds.delete(conversation.id);
        matches = matches.filter((item) => item.id !== conversation.id);
        renderMatches();
      } catch (error) {
        failed.push(`${conversation.title || conversation.id}：${error.message}`);
      }
    }
    setBusy(false);
    renderMatches();
    if (failed.length) {
      setStatus(`已删除 ${deleted} 条，${failed.length} 条失败。刷新页面后可重试。`, "error");
      console.warn("[按日期清理会话] 删除失败：", failed);
    } else {
      setStatus(`完成：已删除 ${deleted} 条会话。刷新页面可更新左侧列表。`, "ok");
    }
  });
})();
