"use strict";

(() => {
  const $ = (id) => document.getElementById(id);

  const els = {
    loginView: $("login-view"),
    appView: $("app-view"),
    loginForm: $("login-form"),
    password: $("password"),
    loginError: $("login-error"),
    logout: $("logout-button"),
    siteLink: $("site-link"),
    add: $("add-button"),
    total: $("total-count"),
    unique: $("unique-count"),
    latest: $("latest-date"),
    syncState: $("sync-state"),
    search: $("search-input"),
    listStatus: $("list-status"),
    recordList: $("record-list"),
    empty: $("empty-state"),
    dialog: $("record-dialog"),
    form: $("record-form"),
    dialogTitle: $("dialog-title"),
    closeDialog: $("close-dialog"),
    cancelDialog: $("cancel-dialog"),
    saveButton: $("save-button"),
    formError: $("form-error"),
    toast: $("toast"),
    exportAdif: $("export-adif"),
    selectBar: $("select-bar"),
    selectCount: $("select-count"),
    selectAll: $("select-all"),
    selectClear: $("select-clear"),
    selectExport: $("select-export"),
    selectCancel: $("select-cancel"),
    batch: $("batch-button"),
    batchDialog: $("batch-dialog"),
    batchForm: $("batch-form"),
    batchText: $("batch-text"),
    batchParse: $("batch-parse"),
    batchCount: $("batch-count"),
    batchPreview: $("batch-preview"),
    batchError: $("batch-error"),
    batchSave: $("batch-save"),
    batchCancel: $("batch-cancel"),
    closeBatch: $("close-batch"),
    batchMyRig: $("batch-my-rig"),
    batchMyAnt: $("batch-my-ant"),
    batchMyPwr: $("batch-my-pwr"),
  };

  const state = {
    csrfToken: "",
    records: [],
    query: "",
    editingId: null,
    selecting: false,
    selected: new Set(),
    siteUrl: "/",
    githubSync: null,
  };

  let toastTimer = 0;

  async function api(path, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = {
      Accept: "application/json",
      ...(options.headers || {}),
    };
    if (options.body) headers["Content-Type"] = "application/json";
    if (state.csrfToken && method !== "GET" && method !== "HEAD") {
      headers["X-CSRF-Token"] = state.csrfToken;
    }

    const response = await fetch(path, {
      ...options,
      method,
      headers,
      credentials: "same-origin",
      cache: "no-store",
    });

    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      if (response.status === 401 && path !== "api/login") {
        showLogin("登录已过期，请重新登录。");
      }
      throw new Error((data && data.error) || `请求失败（${response.status}）`);
    }
    return data;
  }

  function setSiteUrl(url) {
    state.siteUrl = url || "/";
    els.siteLink.href = state.siteUrl;
  }

  function showLogin(message = "") {
    state.csrfToken = "";
    state.records = [];
    state.query = "";
    state.editingId = null;
    state.githubSync = null;
    closeDialog();
    els.loginView.hidden = false;
    els.appView.hidden = true;
    els.logout.hidden = true;
    els.syncState.hidden = true;
    els.password.value = "";
    setLoginError(message);
    window.setTimeout(() => els.password.focus(), 30);
  }

  function showApp() {
    els.loginView.hidden = true;
    els.appView.hidden = false;
    els.logout.hidden = false;
    renderGithubSync();
  }

  function setLoginError(message) {
    els.loginError.textContent = message || "";
    els.loginError.hidden = !message;
  }

  function setFormError(message) {
    els.formError.textContent = message || "";
    els.formError.hidden = !message;
  }

  function setBatchError(message) {
    els.batchError.textContent = message || "";
    els.batchError.hidden = !message;
  }

  function toast(message, duration = 3200) {
    els.toast.textContent = message;
    els.toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, duration);
  }

  function renderGithubSync() {
    const info = state.githubSync;
    els.syncState.hidden = false;
    els.syncState.classList.toggle("is-warning", !info || !info.enabled);
    if (info && info.enabled) {
      els.syncState.textContent = `GitHub 自动同步已开启 · ${info.repo}@${info.branch}`;
    } else {
      els.syncState.textContent = "GitHub 自动同步未配置；保存只会写入本机数据文件。";
    }
  }

  function syncMessage(base, sync) {
    if (!sync || sync.status === "disabled") return base;
    if (sync.status === "ok") return `${base}，已同步 GitHub`;
    if (sync.status === "blocked") return `${base}；GitHub 未同步：${sync.message}`;
    return `${base}；GitHub 同步失败：${sync.message || "请检查服务器配置"}`;
  }

  function syncDuration(sync) {
    return sync && (sync.status === "blocked" || sync.status === "error") ? 7000 : 3200;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function localDateParts() {
    const now = new Date();
    return {
      date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
      time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    };
  }

  function formatRst(record) {
    if (record.rst_sent || record.rst_rcvd) {
      return `${record.rst_sent || "—"} / ${record.rst_rcvd || "—"}`;
    }
    if (record.report != null && record.report !== "") {
      return String(record.report);
    }
    return "—";
  }

  function formatDate(record) {
    const raw = String(record.date || "");
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      return {
        year: raw.slice(0, 4),
        short: raw.slice(5).replace("-", "."),
      };
    }
    return { year: "—", short: "—" };
  }

  function recordCard(record) {
    const date = formatDate(record);
    const callsign = escapeHtml(record.callsign || "未填写呼号");
    const freq = record.freq_rx ? `${escapeHtml(record.freq_rx)} MHz` : "频率未记录";
    const mode = record.mode ? escapeHtml(record.mode) : "—";
    const rst = escapeHtml(formatRst(record));
    const meta = [record.qth, record.cq_zone && `CQ ${record.cq_zone}`, record.rig, record.remarks]
      .filter((value) => value != null && String(value).trim() !== "")
      .map((value) => escapeHtml(value))
      .join(" · ");

    const selectable = state.selecting;
    const picked = selectable && state.selected.has(Number(record.id));

    return `
      <article class="record-card${selectable ? " is-selectable" : ""}${picked ? " is-picked" : ""}"
               data-id="${Number(record.id)}">
        ${selectable
          ? `<label class="record-select"><input type="checkbox" data-select="${Number(record.id)}"${picked ? " checked" : ""}></label>`
          : ""}
        <div class="record-date">
          <strong>${escapeHtml(date.short)}</strong>
          <span>${escapeHtml(date.year)} · ${escapeHtml(record.time || "—")}</span>
        </div>
        <div class="record-main">
          <h3>${callsign}</h3>
          <p>${freq} · ${mode} · RST ${rst}</p>
          <p class="record-meta">${meta || "—"}</p>
        </div>
        <div class="record-actions">
          <button class="btn btn-small btn-quiet" type="button" data-action="edit" data-id="${Number(record.id)}">编辑</button>
          <button class="btn btn-small btn-quiet" type="button" data-action="export" data-id="${Number(record.id)}">ADIF</button>
          <button class="btn btn-small btn-quiet danger" type="button" data-action="delete" data-id="${Number(record.id)}">删除</button>
        </div>
      </article>
    `;
  }

  function filteredRecords() {
    const query = state.query.trim().toLowerCase();
    if (!query) return state.records;
    return state.records.filter((record) =>
      [
        record.callsign,
        record.qth,
        record.date,
        record.time,
        record.grid,
        record.cq_zone,
        record.rig,
        record.remarks,
        record.my_rig,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }

  function renderRecords() {
    const query = state.query.trim().toLowerCase();
    const filtered = filteredRecords();

    els.exportAdif.textContent = state.selecting
      ? `导出所选 (${state.selected.size})`
      : filtered.length === state.records.length
        ? "导出 ADIF"
        : `导出筛选 (${filtered.length})`;
    els.exportAdif.classList.toggle("btn-primary", state.selecting);
    els.exportAdif.classList.toggle("btn-quiet", !state.selecting);

    els.selectBar.hidden = !state.selecting;
    els.selectCount.textContent = `已选 ${state.selected.size} 条`;
    els.selectExport.disabled = state.selected.size === 0;
    els.selectExport.textContent = state.selected.size
      ? `导出所选 (${state.selected.size})`
      : "导出所选";

    els.recordList.innerHTML = filtered.map(recordCard).join("");
    els.empty.hidden = filtered.length !== 0;
    els.recordList.hidden = filtered.length === 0;
    els.listStatus.textContent = query
      ? `${filtered.length} / ${state.records.length} 条匹配`
      : `共 ${state.records.length} 条记录`;
  }

  function updateStats(data) {
    els.total.textContent = String(data.total ?? state.records.length);
    els.unique.textContent = String(data.unique ?? "—");
    els.latest.textContent = data.latest || "—";
  }

  async function loadRecords() {
    els.listStatus.textContent = "正在加载…";
    try {
      const data = await api("api/records");
      state.records = data.records || [];
      updateStats(data);
      renderRecords();
    } catch (error) {
      if (els.appView.hidden) return;
      toast(error.message);
      els.listStatus.textContent = "加载失败";
    }
  }

  function setFormValue(name, value) {
    const field = els.form.elements.namedItem(name);
    if (field) field.value = value == null ? "" : String(value);
  }

  function resetFormForAdd() {
    els.form.reset();
    const now = localDateParts();
    setFormValue("date", now.date);
    setFormValue("time", now.time);
    setFormValue("freq_rx", "430.610");
    setFormValue("freq_tx", "439.610");
    setFormValue("mode", "FM");
    setFormValue("rst_sent", "59");
    setFormValue("rst_rcvd", "59");
    let lastRig = "UV-K6";
    try {
      lastRig = window.localStorage.getItem("ba4uhi-last-rig") || lastRig;
    } catch {
      // localStorage may be unavailable in privacy mode.
    }
    setFormValue("my_rig", lastRig);
    setFormValue("my_ant", "原装");
    setFormValue("my_pwr", "L");
    setFormError("");
    state.editingId = null;
    els.dialogTitle.textContent = "新增记录";
    els.saveButton.textContent = "保存记录";
  }

  function openAddDialog() {
    resetFormForAdd();
    if (typeof els.dialog.showModal === "function") {
      els.dialog.showModal();
    } else {
      els.dialog.setAttribute("open", "");
    }
    window.setTimeout(() => els.form.elements.namedItem("callsign").focus(), 40);
  }

  function fillForm(record) {
    els.form.reset();
    for (const name of [
      "date",
      "time",
      "callsign",
      "freq_rx",
      "freq_tx",
      "mode",
      "rst_sent",
      "rst_rcvd",
      "qth",
      "grid",
      "rig",
      "ant",
      "pwr",
      "name",
      "my_rig",
      "my_ant",
      "my_pwr",
      "remarks",
    ]) {
      setFormValue(name, record[name]);
    }
    setFormError("");
    state.editingId = Number(record.id);
    els.dialogTitle.textContent = "编辑记录";
    els.saveButton.textContent = "保存修改";
  }

  function openEditDialog(record) {
    fillForm(record);
    if (typeof els.dialog.showModal === "function") {
      els.dialog.showModal();
    } else {
      els.dialog.setAttribute("open", "");
    }
    window.setTimeout(() => els.form.elements.namedItem("callsign").focus(), 40);
  }

  function closeDialog() {
    if (els.dialog.open) {
      els.dialog.close();
    } else {
      els.dialog.removeAttribute("open");
    }
    state.editingId = null;
    setFormError("");
  }

  function formValues() {
    const values = Object.fromEntries(new FormData(els.form).entries());
    return values;
  }

  async function saveRecord(event) {
    event.preventDefault();
    if (!els.form.reportValidity()) return;

    const values = formValues();
    const isEdit = state.editingId !== null;
    const path = isEdit ? `api/records/${state.editingId}` : "api/records";

    els.saveButton.disabled = true;
    els.saveButton.textContent = "保存中…";
    setFormError("");

    try {
      const data = await api(path, {
        method: isEdit ? "PUT" : "POST",
        body: JSON.stringify(values),
      });
      state.records = data.records || [];
      updateStats(data);
      renderRecords();
      closeDialog();
      toast(
        syncMessage(isEdit ? "记录已更新" : "记录已添加", data.sync),
        syncDuration(data.sync)
      );
      if (values.my_rig) {
        try {
          window.localStorage.setItem("ba4uhi-last-rig", values.my_rig);
        } catch {
          // Ignore storage failures.
        }
      }
    } catch (error) {
      setFormError(error.message);
    } finally {
      els.saveButton.disabled = false;
      els.saveButton.textContent = isEdit ? "保存修改" : "保存记录";
    }
  }

  const BATCH_FIELDS = [
    "date", "time", "callsign", "freq_rx", "freq_tx", "mode",
    "rst_sent", "rst_rcvd", "qth", "grid",
    "rig", "ant", "pwr", "name",
    "my_rig", "my_ant", "my_pwr",
    "remarks", "cq_zone",
  ];
  const BATCH_PREVIEW_FIELDS = ["date", "time", "callsign", "freq_rx", "mode", "qth"];
  const BATCH_LIMIT = 200;

  function splitBatchLine(line) {
    const parts = line.includes("\t") ? line.split("\t") : line.split(",");
    return parts.map((value) => value.trim().replace(/^"|"$/g, ""));
  }

  function parseBatchText(text) {
    const rows = [];
    let headerSkipped = false;
    String(text || "").split(/\r?\n/).forEach((raw, index) => {
      if (!raw.trim()) return;
      const cells = splitBatchLine(raw);
      if (!headerSkipped && /^(date|日期)$/i.test(cells[0] || "")) {
        headerSkipped = true;
        return;
      }
      headerSkipped = true;
      const row = { _line: index + 1, _problems: [] };
      BATCH_FIELDS.forEach((field, i) => {
        row[field] = cells[i] || "";
      });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) row._problems.push("日期需 YYYY-MM-DD");
      if (!/^\d{2}:\d{2}$/.test(row.time)) row._problems.push("时间需 HH:MM");
      if (!row.callsign) row._problems.push("缺呼号");
      rows.push(row);
    });
    return { rows, bad: rows.filter((row) => row._problems.length) };
  }

  function renderBatchPreview(result) {
    els.batchPreview.hidden = false;
    els.batchPreview.replaceChildren();

    if (!result.rows.length) {
      els.batchCount.textContent = "没有解析到数据";
      els.batchSave.disabled = true;
      els.batchSave.textContent = "提交 0 条";
      return;
    }

    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    ["行", ...BATCH_PREVIEW_FIELDS].forEach((label) => {
      const th = document.createElement("th");
      th.textContent = label;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    result.rows.forEach((row) => {
      const tr = document.createElement("tr");
      if (row._problems.length) tr.className = "is-bad";
      const values = [String(row._line), ...BATCH_PREVIEW_FIELDS.map((f) => row[f])];
      values.forEach((value, i) => {
        const td = document.createElement("td");
        td.textContent = i === 0 && row._problems.length ? `${value} ✕` : value;
        if (i === 0 && row._problems.length) td.title = row._problems.join("；");
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    els.batchPreview.appendChild(table);

    const total = result.rows.length;
    els.batchCount.textContent = result.bad.length
      ? `共 ${total} 行，${result.bad.length} 行有问题`
      : `共 ${total} 行，可提交`;
    els.batchSave.disabled = result.bad.length > 0;
    els.batchSave.textContent = `提交 ${total} 条`;
  }

  function openBatchDialog() {
    els.batchText.value = "";
    els.batchMyRig.value = "";
    els.batchMyAnt.value = "";
    els.batchMyPwr.value = "";
    els.batchPreview.hidden = true;
    els.batchPreview.replaceChildren();
    els.batchCount.textContent = "";
    els.batchSave.disabled = true;
    els.batchSave.textContent = "提交 0 条";
    setBatchError("");
    els.batchDialog.showModal();
    els.batchText.focus();
  }

  function closeBatchDialog() {
    els.batchDialog.close();
  }

  async function submitBatch(event) {
    event.preventDefault();
    const result = parseBatchText(els.batchText.value);
    if (!result.rows.length) {
      setBatchError("粘贴区没有数据");
      return;
    }
    if (result.bad.length) {
      setBatchError(`有 ${result.bad.length} 行格式不正确，先修正再提交`);
      return;
    }
    if (result.rows.length > BATCH_LIMIT) {
      setBatchError(`单次最多 ${BATCH_LIMIT} 条`);
      return;
    }

    els.batchSave.disabled = true;
    els.batchSave.textContent = "提交中…";
    setBatchError("");

    try {
      const defaults = {
        my_rig: els.batchMyRig.value.trim(),
        my_ant: els.batchMyAnt.value.trim(),
        my_pwr: els.batchMyPwr.value.trim(),
      };
      const records = result.rows.map((row) => {
        const item = {};
        BATCH_FIELDS.forEach((field) => {
          item[field] = row[field];
        });
        Object.keys(defaults).forEach((field) => {
          if (!item[field] && defaults[field]) item[field] = defaults[field];
        });
        return item;
      });
      const data = await api("api/records/batch", {
        method: "POST",
        body: JSON.stringify({ records }),
      });
      state.records = data.records || [];
      updateStats(data);
      renderRecords();
      closeBatchDialog();
      toast(syncMessage(`已新增 ${data.added || records.length} 条记录`, data.sync),
        syncDuration(data.sync));
    } catch (error) {
      setBatchError(error.message);
    } finally {
      els.batchSave.disabled = false;
      els.batchSave.textContent = `提交 ${result.rows.length} 条`;
    }
  }

  async function deleteRecord(record) {
    const label = `${record.callsign || "未填写呼号"} · ${record.date || "未填写日期"}`;
    const confirmed = window.confirm(`确定删除这条记录吗？\n\n${label}\n\n保存时会自动备份 data.js。`);
    if (!confirmed) return;

    try {
      const data = await api(`api/records/${record.id}`, { method: "DELETE" });
      state.records = data.records || [];
      updateStats(data);
      renderRecords();
      toast(syncMessage("记录已删除", data.sync), syncDuration(data.sync));
    } catch (error) {
      toast(error.message);
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    setLoginError("");

    const password = els.password.value;
    if (!password) {
      setLoginError("请输入管理密码。");
      return;
    }

    const button = els.loginForm.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = "登录中…";

    try {
      const data = await api("api/login", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      state.csrfToken = data.csrfToken;
      state.githubSync = data.githubSync || null;
      setSiteUrl(data.siteUrl);
      els.password.value = "";
      showApp();
      await loadRecords();
    } catch (error) {
      setLoginError(error.message);
    } finally {
      button.disabled = false;
      button.textContent = "进入后台";
    }
  }

  async function logout() {
    try {
      await api("api/logout", { method: "POST" });
    } catch {
      // The local session is cleared even if the server session already expired.
    }
    showLogin("已退出登录。");
  }

  async function boot() {
    try {
      const session = await api("api/session");
      setSiteUrl(session.siteUrl);
      if (!session.authenticated) {
        showLogin();
        return;
      }
      state.csrfToken = session.csrfToken;
      state.githubSync = session.githubSync || null;
      showApp();
      await loadRecords();
    } catch (error) {
      showLogin("无法连接后台服务，请检查部署配置。");
    }
  }

  els.loginForm.addEventListener("submit", handleLogin);
  els.logout.addEventListener("click", logout);
  els.add.addEventListener("click", openAddDialog);
  function exportUrl(ids) {
    const params = new URLSearchParams();
    if (ids && ids.length) params.set("ids", ids.join(","));
    params.set("t", String(Date.now()));
    return `api/records/export?${params.toString()}`;
  }

  function setSelecting(on) {
    state.selecting = on;
    if (!on) state.selected.clear();
    renderRecords();
  }

  function exportSelected() {
    if (!state.selected.size) {
      toast("先勾选要导出的记录");
      return;
    }
    const ids = Array.from(state.selected);
    toast(`导出 ${ids.length} 条`);
    window.location.href = exportUrl(ids);
  }

  els.exportAdif.addEventListener("click", () => {
    if (state.selecting) {
      exportSelected();
      return;
    }
    if (!state.records.length) {
      toast("当前没有可导出的记录");
      return;
    }
    setSelecting(true);
    toast("勾选记录后点「导出所选」");
  });

  els.selectExport.addEventListener("click", exportSelected);
  els.selectCancel.addEventListener("click", () => setSelecting(false));
  els.selectClear.addEventListener("click", () => {
    state.selected.clear();
    renderRecords();
  });
  els.selectAll.addEventListener("click", () => {
    filteredRecords().forEach((record) => state.selected.add(Number(record.id)));
    renderRecords();
  });

  els.recordList.addEventListener("change", (event) => {
    const box = event.target.closest("input[data-select]");
    if (!box) return;
    const id = Number(box.dataset.select);
    if (box.checked) state.selected.add(id);
    else state.selected.delete(id);
    renderRecords();
  });
  els.batch.addEventListener("click", openBatchDialog);
  els.batchParse.addEventListener("click", () => {
    setBatchError("");
    renderBatchPreview(parseBatchText(els.batchText.value));
  });
  els.batchForm.addEventListener("submit", submitBatch);
  els.closeBatch.addEventListener("click", closeBatchDialog);
  els.batchCancel.addEventListener("click", closeBatchDialog);
  els.batchDialog.addEventListener("click", (event) => {
    if (event.target === els.batchDialog) closeBatchDialog();
  });
  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    renderRecords();
  });
  els.form.addEventListener("submit", saveRecord);
  els.closeDialog.addEventListener("click", closeDialog);
  els.cancelDialog.addEventListener("click", closeDialog);
  els.dialog.addEventListener("click", (event) => {
    if (event.target === els.dialog) closeDialog();
  });
  els.recordList.addEventListener("click", (event) => {
    if (state.selecting) {
      if (event.target.closest("input[data-select]")) return;
      if (event.target.closest("[data-action]")) return;
      const card = event.target.closest(".record-card");
      if (!card) return;
      const id = Number(card.dataset.id);
      if (state.selected.has(id)) state.selected.delete(id);
      else state.selected.add(id);
      renderRecords();
      return;
    }
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const id = Number(button.dataset.id);
    const record = state.records.find((item) => Number(item.id) === id);
    if (!record) return;
    if (button.dataset.action === "export") {
      window.location.href = exportUrl([id]);
      return;
    }
    if (button.dataset.action === "edit") openEditDialog(record);
    if (button.dataset.action === "delete") deleteRecord(record);
  });

  boot();
})();
