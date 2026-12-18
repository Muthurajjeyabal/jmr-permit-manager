const KEY = "jmrPermit_v3";
let currentFilter = "all", editingId = null, calDate = new Date();

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); }
function daysLeft(e) {
  if (!e) return null;
  const t = new Date(); t.setHours(0,0,0,0);
  const d = new Date(e); d.setHours(0,0,0,0);
  return Math.ceil((d - t) / 86400000);
}
function effectiveStatus(p) {
  if (p.status === "Closed" || p.status === "Suspended") return p.status;
  const d = daysLeft(p.expiryDate);
  return (d !== null && d < 0) ? "Expired" : (p.status || "Active");
}
function toggleMenu() { document.getElementById("sidebar").classList.toggle("open"); }
function showSection(n) {
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  document.getElementById("section-" + n).classList.add("active");
  document.querySelectorAll(".menu-item").forEach(b => b.classList.remove("active"));
  event.target.classList.add("active");
  if (window.innerWidth <= 800) document.getElementById("sidebar").classList.remove("open");
  if (n === "calendar") renderCalendar();
}
function toggleTheme() {
  document.body.classList.toggle("dark");
  const isDark = document.body.classList.contains("dark");
  localStorage.setItem("jmrTheme", isDark ? "dark" : "light");
  document.querySelectorAll('[onclick="toggleTheme()"]').forEach(btn => {
    btn.textContent = isDark ? "☀️" : "🌙";
  });
}
function setFilter(f, btn) {
  currentFilter = f;
  document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  renderTable();
}
function renderDashboard() {
  const d = load();
  let a = 0, e = 0, x = 0, c = 0, s = 0;
  d.forEach(p => {
    const st = effectiveStatus(p);
    if (st === "Closed") c++;
    else if (st === "Suspended") s++;
    else if (st === "Expired") x++;
    else { a++; const dl = daysLeft(p.expiryDate); if (dl !== null && dl >= 0 && dl <= 3) e++; }
  });
  document.getElementById("dashboard").innerHTML =
    `<div class="dash-card"><div class="num">${d.length}</div><div>Total</div></div>` +
    `<div class="dash-card"><div class="num">${a}</div><div>Active</div></div>` +
    `<div class="dash-card"><div class="num">${e}</div><div>Expiring</div></div>` +
    `<div class="dash-card"><div class="num">${x}</div><div>Expired</div></div>` +
    `<div class="dash-card"><div class="num">${c}</div><div>Closed</div></div>` +
    `<div class="dash-card"><div class="num">${s}</div><div>Suspended</div></div>`;
}
function renderTable() {
  let d = load();
  const q = (document.getElementById("search").value || "").toLowerCase();
  if (q) d = d.filter(p => [p.permitNo, p.workpackNo, p.platform, p.permitType, p.description, p.shift].some(v => (v||"").toLowerCase().includes(q)));
  if (currentFilter !== "all") {
    d = d.filter(p => {
      const s = effectiveStatus(p);
      if (currentFilter === "expiring") {
        const dl = daysLeft(p.expiryDate);
        return s === "Active" && dl !== null && dl >= 0 && dl <= 3;
      }
      return s === currentFilter;
    });
  }
  const tb = document.getElementById("permitTable");
  const em = document.getElementById("emptyMsg");
  if (!d.length) { tb.innerHTML = ""; em.style.display = "block"; return; }
  em.style.display = "none";
  tb.innerHTML = d.map(p =>
    `<tr><td><b>${p.permitNo || ""}</b></td><td>${p.workpackNo || "-"}</td><td>${p.platform || "-"}</td><td>${p.permitType || "-"}</td><td>${p.issueDate || "-"}</td><td>${p.expiryDate || "-"}</td><td>${(p.description || "").slice(0,40)}${(p.description||"").length>40?"...":""}</td>` +
    `<td><span class="badge badge-${effectiveStatus(p)}">${effectiveStatus(p)}</span></td>` +
    `<td><button class="btn btn-secondary" onclick="editPermit('${p.id}')">Edit</button> <button class="btn btn-danger" onclick="deletePermit('${p.id}')">Del</button></td></tr>`
  ).join("");
}
function renderAll() { renderDashboard(); renderTable(); }
function resetForm() {
  document.getElementById("permitForm").reset();
  document.getElementById("editId").value = "";
  editingId = null;
  document.getElementById("issueDate").valueAsDate = new Date();
}
document.getElementById("permitForm").onsubmit = function(e) {
  e.preventDefault();
  const d = load();
  const no = document.getElementById("permitNo").value.trim();
  const id = document.getElementById("editId").value || Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const now = new Date().toISOString();
  const p = {
    id, permitNo: no,
    workpackNo: document.getElementById("workpackNo").value.trim(),
    platform: document.getElementById("platform").value.trim(),
    permitType: document.getElementById("permitType").value,
    shift: document.getElementById("shift").value,
    issueDate: document.getElementById("issueDate").value,
    expiryDate: document.getElementById("expiryDate").value,
    status: document.getElementById("status").value,
    description: document.getElementById("description").value.trim(),
    created: now, updated: now
  };
  const i = d.findIndex(x => x.id === id);
  if (i >= 0) d[i] = p; else d.push(p);
  save(d); resetForm(); renderAll(); showSection("dashboard");
};
function editPermit(id) {
  const p = load().find(x => x.id === id);
  if (!p) return;
  editingId = id;
  document.getElementById("editId").value = id;
  ["permitNo","workpackNo","platform","permitType","shift","issueDate","expiryDate","status","description"].forEach(f => {
    const el = document.getElementById(f);
    if (el) el.value = p[f] || "";
  });
  showSection("add");
}
function deletePermit(id) {
  if (!confirm("Delete?")) return;
  save(load().filter(p => p.id !== id));
  renderAll();
}
function exportJSON() {
  const b = new Blob([JSON.stringify(load(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b);
  a.download = "jmr-backup.json";
  a.click();
}
function exportExcel() {
  if (typeof XLSX === "undefined") { alert("Excel library not loaded"); return; }
  const d = load();
  if (!d.length) { alert("No data"); return; }
  const exportData = d.map(p => ({
    "Permit No": p.permitNo || "",
    "Workpack": p.workpackNo || "",
    "Platform": p.platform || "",
    "Type": p.permitType || "",
    "Shift": p.shift || "",
    "Issue Date": p.issueDate || "",
    "Expiry Date": p.expiryDate || "",
    "Status": p.status || "",
    "Description": p.description || "",
    "Created": p.created || "",
    "Updated": p.updated || ""
  }));
  const ws = XLSX.utils.json_to_sheet(exportData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Permits");
  XLSX.writeFile(wb, "jmr-permits.xlsx");
}
function importFile(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = function(e) {
    try {
      if (f.name.endsWith(".json")) {
        const j = JSON.parse(e.target.result);
        if (Array.isArray(j) && confirm("Import " + j.length + "?")) save(j);
      } else if (typeof XLSX !== "undefined") {
        const wb = XLSX.read(e.target.result, { type: "binary" });
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
        const ps = rows.map(row => ({
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          permitNo: row["Permit No"] || row.permitNo || row["permitNo"] || "",
          workpackNo: row["Workpack"] || row.workpackNo || row["Workpack No"] || "",
          platform: row.Platform || row.platform || "",
          permitType: row.Type || row.permitType || row["Permit Type"] || "General",
          shift: row.Shift || row.shift || "",
          issueDate: row["Issue Date"] || row.issueDate || "",
          expiryDate: row["Expiry Date"] || row.expiryDate || row.Expiry || "",
          status: row.Status || row.status || "Active",
          description: row.Description || row.description || "",
          created: row.Created || row.created || new Date().toISOString(),
          updated: row.Updated || row.updated || new Date().toISOString()
        }));
        if (confirm("Import " + ps.length + "?")) save(ps);
      }
      renderAll();
    } catch (err) { alert("Import failed"); }
  };
  if (f.name.endsWith(".json")) r.readAsText(f); else r.readAsBinaryString(f);
  ev.target.value = "";
}
function clearAll() { if (confirm("Delete all?")) { save([]); renderAll(); } }
function changeMonth(delta) { calDate.setMonth(calDate.getMonth() + delta); renderCalendar(); }
function renderCalendar() {
  const y = calDate.getFullYear(), m = calDate.getMonth();
  document.getElementById("calMonth").textContent = calDate.toLocaleString("default", { month: "long", year: "numeric" });
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const data = load();
  const map = {};
  data.forEach(p => {
    if (!p.expiryDate) return;
    const dt = new Date(p.expiryDate);
    if (dt.getFullYear() === y && dt.getMonth() === m) {
      const day = dt.getDate();
      map[day] = (map[day] || 0) + 1;
    }
  });
  let h = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => `<div style="font-weight:600">${d}</div>`).join("");
  for (let i = 0; i < first; i++) h += "<div></div>";
  for (let d = 1; d <= days; d++) {
    const c = map[d];
    h += `<div style="padding:6px;${c ? "background:#fef3c7;border-radius:4px" : ""}">${d}${c ? "<br><small>" + c + "</small>" : ""}</div>`;
  }
  document.getElementById("calendar").innerHTML = h;
}

// Init
if (localStorage.getItem("jmrTheme") === "dark") document.body.classList.add("dark");
document.getElementById("issueDate").valueAsDate = new Date();
renderAll();

// Request notification permission (especially useful on iPhone PWA)
if ("Notification" in window && Notification.permission === "default") {
  setTimeout(() => Notification.requestPermission(), 1500);
}
