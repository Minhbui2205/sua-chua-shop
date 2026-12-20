/* =========================================================
   Yuna – App quản lý (đơn hàng, sản phẩm, doanh thu)
   Dữ liệu lấy từ Google Sheets qua Google Apps Script.
   ========================================================= */

const API_URL = (window.YUNA_CONFIG && window.YUNA_CONFIG.API_URL) || "";
const KEY_STORE = "yuna_admin_key";
const REFRESH_MS = 30000;

const CAT_NAMES = { classic: "Truyền thống", fruit: "Trái cây", greek: "Hy Lạp", drink: "Sữa chua uống", combo: "Combo" };
const STATUS_CLASS = { "Mới": "st-moi", "Đã xác nhận": "st-xacnhan", "Đang giao": "st-danggiao", "Hoàn thành": "st-hoanthanh", "Đã huỷ": "st-huy" };
const NEXT_STATUS = { "Mới": "Đã xác nhận", "Đã xác nhận": "Đang giao", "Đang giao": "Hoàn thành" };

const state = {
  key: localStorage.getItem(KEY_STORE) || "",
  orders: [],
  statuses: Object.keys(STATUS_CLASS),
  products: [],
  tab: "dashboard",
  statusFilter: "Mới",
  search: "",
  knownCodes: null, // để phát hiện đơn mới
  lastSync: null,
};

// ---------- Tiện ích ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const money = (n) => (Number(n) || 0).toLocaleString("vi-VN") + "đ";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtTime = (d) => new Date(d).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };
const pill = (s) => `<span class="pill ${STATUS_CLASS[s] || ""}">${esc(s)}</span>`;
const isValid = (o) => o.status !== "Đã huỷ";

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2600);
}

async function api(action, data = {}) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, key: state.key, ...data }),
  });
  const out = await res.json();
  if (!out.ok) {
    if (out.error === "Sai mật khẩu") logout(true);
    throw new Error(out.error || "Lỗi máy chủ");
  }
  return out;
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.18].forEach((t) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.15);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.16);
    });
  } catch (e) {}
}

// ---------- Đăng nhập ----------
async function login(e) {
  e.preventDefault();
  const err = $("#loginErr");
  if (!API_URL) { err.textContent = "Trang chưa có link máy chủ. Nếu đang dùng bản trên Netlify, hãy tải lại thư mục sua-chua-shop lên Netlify. Nếu mở trên máy, bấm Ctrl+F5."; return; }
  const btn = e.target.querySelector("button");
  btn.disabled = true; btn.textContent = "Đang kiểm tra...";
  state.key = $("#password").value;
  try {
    await api("login");
    localStorage.setItem(KEY_STORE, state.key);
    err.textContent = "";
    startApp();
  } catch (ex) {
    err.textContent = ex.message === "Sai mật khẩu" ? "❌ Sai mật khẩu" : "❌ " + ex.message;
  } finally {
    btn.disabled = false; btn.textContent = "Đăng nhập";
  }
}

function logout(expired) {
  localStorage.removeItem(KEY_STORE);
  state.key = "";
  clearInterval(state.timer);
  $("#appView").hidden = true;
  $("#loginView").hidden = false;
  if (expired === true) $("#loginErr").textContent = "Mật khẩu đã thay đổi, vui lòng đăng nhập lại";
}

async function startApp() {
  $("#loginView").hidden = true;
  $("#appView").hidden = false;
  await Promise.all([loadOrders(), loadProducts()]);
  clearInterval(state.timer);
  state.timer = setInterval(() => { if (!document.hidden) loadOrders(true); }, REFRESH_MS);
}

// ---------- Tải dữ liệu ----------
async function loadOrders(silent) {
  try {
    const { orders, statuses } = await api("listOrders");
    const codes = new Set(orders.map((o) => o.code));
    if (state.knownCodes) {
      const fresh = orders.filter((o) => !state.knownCodes.has(o.code));
      if (fresh.length) notifyNew(fresh);
    }
    state.knownCodes = codes;
    state.orders = orders;
    state.statuses = statuses || state.statuses;
    state.lastSync = new Date();
    renderAll();
  } catch (ex) {
    if (!silent) toast("❌ Không tải được đơn: " + ex.message);
  }
}

async function loadProducts() {
  try {
    const { products } = await api("allProducts");
    state.products = products;
    renderProducts();
  } catch (ex) {
    toast("❌ Không tải được sản phẩm: " + ex.message);
  }
}

function notifyNew(list) {
  beep();
  const msg = list.length === 1 ? `🛒 Đơn mới ${list[0].code} – ${money(list[0].total)}` : `🛒 Có ${list.length} đơn mới`;
  toast(msg);
  if ("Notification" in window && Notification.permission === "granted") {
    try { new Notification("Yuna – Đơn mới", { body: msg.replace("🛒 ", ""), icon: "icon.svg" }); } catch (e) {}
  }
}

// ---------- Hiển thị ----------
function renderAll() {
  const newCount = state.orders.filter((o) => o.status === "Mới").length;
  const badge = $("#newBadge");
  badge.hidden = !newCount;
  badge.textContent = newCount;
  document.title = (newCount ? `(${newCount}) ` : "") + "Yuna – Quản lý";
  $("#syncInfo").textContent = state.lastSync ? "Cập nhật " + state.lastSync.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : "";
  renderDashboard();
  renderOrders();
}

function renderDashboard() {
  const now = new Date();
  const today = dayKey(now);
  const valid = state.orders.filter(isValid);
  const todayOrders = valid.filter((o) => dayKey(o.createdAt) === today);
  const monthOrders = valid.filter((o) => { const d = new Date(o.createdAt); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
  const pending = state.orders.filter((o) => ["Mới", "Đã xác nhận", "Đang giao"].includes(o.status));
  const sum = (arr) => arr.reduce((s, o) => s + o.total, 0);

  $("#stats").innerHTML = `
    <div class="stat stat--hot"><span>Doanh thu hôm nay</span><strong>${money(sum(todayOrders))}</strong><small>${todayOrders.length} đơn</small></div>
    <div class="stat"><span>Doanh thu tháng ${now.getMonth() + 1}</span><strong>${money(sum(monthOrders))}</strong><small>${monthOrders.length} đơn</small></div>
    <div class="stat stat--hot"><span>Đơn mới chờ xác nhận</span><strong>${state.orders.filter((o) => o.status === "Mới").length}</strong><small>${pending.length} đơn đang xử lý</small></div>
    <div class="stat"><span>Giá trị đơn trung bình</span><strong>${money(valid.length ? Math.round(sum(valid) / valid.length) : 0)}</strong><small>${valid.length} đơn (không tính huỷ)</small></div>`;

  // Doanh thu 7 ngày
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const k = dayKey(d);
    days.push({ label: i === 0 ? "Hôm nay" : `${d.getDate()}/${d.getMonth() + 1}`, total: sum(valid.filter((o) => dayKey(o.createdAt) === k)) });
  }
  const max = Math.max(1, ...days.map((d) => d.total));
  $("#revenueChart").innerHTML = days.map((d) => `
    <div class="bar">
      <span class="bar__val">${d.total ? Math.round(d.total / 1000) + "k" : ""}</span>
      <div class="bar__fill" style="height:${(d.total / max) * 100}%"></div>
      <span class="bar__label">${d.label}</span>
    </div>`).join("");

  // Bán chạy 30 ngày
  const since = Date.now() - 30 * 864e5;
  const count = {};
  valid.filter((o) => new Date(o.createdAt).getTime() >= since).forEach((o) =>
    o.items.forEach((i) => { count[i.name] = (count[i.name] || 0) + i.qty; }));
  const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 5);
  $("#topProducts").innerHTML = top.length
    ? top.map(([n, q]) => `<li><span>${esc(n)}</span><b>${q} sp</b></li>`).join("")
    : `<p class="empty">Chưa có dữ liệu</p>`;

  $("#pendingOrders").innerHTML = pending.length
    ? pending.slice(0, 8).map(orderCard).join("")
    : `<p class="empty">🎉 Không có đơn nào cần xử lý</p>`;
}

function orderCard(o) {
  return `
    <div class="order ${o.status === "Mới" ? "order--new" : ""}" data-order="${esc(o.code)}">
      <div>
        <div class="order__code">${esc(o.code)} ${pill(o.status)}</div>
        <div class="order__meta">🕒 ${fmtTime(o.createdAt)} · 👤 ${esc(o.name)} · 📞 ${esc(o.phone)}</div>
      </div>
      <div class="order__right">
        <div class="order__total">${money(o.total)}</div>
        <div class="order__meta">${esc(o.payment)}</div>
      </div>
      <div class="order__items">🧾 ${o.items.map((i) => `${esc(i.name)} × ${i.qty}`).join(", ")}</div>
    </div>`;
}

function renderOrders() {
  const counts = { "Tất cả": state.orders.length };
  state.statuses.forEach((s) => (counts[s] = state.orders.filter((o) => o.status === s).length));
  $("#statusFilter").innerHTML = ["Tất cả", ...state.statuses].map((s) =>
    `<button class="chip ${state.statusFilter === s ? "active" : ""}" data-status="${esc(s)}">${esc(s)}<i>${counts[s]}</i></button>`).join("");

  const q = state.search.trim().toLowerCase();
  const list = state.orders.filter((o) =>
    (state.statusFilter === "Tất cả" || o.status === state.statusFilter) &&
    (!q || [o.code, o.name, o.phone, o.address].some((v) => String(v).toLowerCase().includes(q))));
  $("#orderList").innerHTML = list.length ? list.map(orderCard).join("") : `<p class="empty">Không có đơn hàng</p>`;
}

function openOrder(code) {
  const o = state.orders.find((x) => x.code === code);
  if (!o) return;
  const next = NEXT_STATUS[o.status];
  const mapUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(o.address);
  $("#orderDetail").innerHTML = `
    <div class="detail">
      <h3>${esc(o.code)} ${pill(o.status)}</h3>
      <p class="muted">Đặt lúc ${new Date(o.createdAt).toLocaleString("vi-VN")}</p>

      <section>
        <h4>Khách hàng</h4>
        <div class="kv">
          <span>Họ tên</span><b>${esc(o.name)}</b>
          <span>Điện thoại</span><b>${esc(o.phone)}</b>
          <span>Địa chỉ</span><span style="color:inherit">${esc(o.address)}</span>
          <span>Giờ nhận</span><span style="color:inherit">${esc(o.time)}</span>
          <span>Thanh toán</span><span style="color:inherit">${esc(o.payment)}</span>
          ${o.note ? `<span>Ghi chú</span><b>${esc(o.note)}</b>` : ""}
        </div>
        <div class="quick">
          <a class="btn btn--ghost" href="tel:${esc(o.phone)}">📞 Gọi</a>
          <a class="btn btn--ghost" href="https://zalo.me/${esc(o.phone)}" target="_blank" rel="noopener">💬 Zalo</a>
          <a class="btn btn--ghost" href="${mapUrl}" target="_blank" rel="noopener">🗺️ Bản đồ</a>
          <button class="btn btn--ghost" id="copyOrder">📋 Sao chép</button>
        </div>
      </section>

      <section>
        <h4>Sản phẩm</h4>
        <table class="items">
          <tbody>${o.items.map((i) => `<tr><td>${esc(i.name)} × ${i.qty}</td><td>${money(i.price * i.qty)}</td></tr>`).join("")}</tbody>
          <tfoot>
            <tr><td>Tạm tính</td><td>${money(o.subtotal)}</td></tr>
            ${o.discount ? `<tr><td>Giảm giá (${esc(o.coupon)})</td><td>−${money(o.discount)}</td></tr>` : ""}
            <tr><td>Phí giao</td><td>${o.shipping ? money(o.shipping) : "Miễn phí"}</td></tr>
            <tr class="grand"><td>Tổng thu</td><td>${money(o.total)}</td></tr>
          </tfoot>
        </table>
      </section>

      <section>
        <h4>Trạng thái</h4>
        ${next ? `<button class="btn btn--primary btn--block" data-set-status="${esc(next)}" style="margin-bottom:10px">✔ Chuyển sang "${esc(next)}"</button>` : ""}
        <div class="status-btns">
          ${state.statuses.map((s) => `<button class="${s === o.status ? "current" : ""}" data-set-status="${esc(s)}">${esc(s)}</button>`).join("")}
        </div>
      </section>

      <section>
        <h4>Ghi chú nội bộ (khách không thấy)</h4>
        <textarea class="note-area" id="adminNote" rows="2" placeholder="VD: đã gọi, khách hẹn 5h chiều...">${esc(o.adminNote)}</textarea>
        <button class="btn btn--ghost" id="saveNote">💾 Lưu ghi chú</button>
      </section>
    </div>`;

  const box = $("#orderDetail");
  $$("[data-set-status]", box).forEach((b) => b.addEventListener("click", () => updateOrder(o, { status: b.dataset.setStatus })));
  $("#saveNote", box).addEventListener("click", () => updateOrder(o, { adminNote: $("#adminNote").value }, true));
  $("#copyOrder", box).addEventListener("click", () => {
    const text = `Đơn ${o.code}\n${o.name} - ${o.phone}\n${o.address}\nGiờ nhận: ${o.time}\n` +
      o.items.map((i) => `- ${i.name} x${i.qty}`).join("\n") + `\nTổng thu: ${money(o.total)} (${o.payment})` + (o.note ? `\nGhi chú: ${o.note}` : "");
    navigator.clipboard.writeText(text).then(() => toast("📋 Đã sao chép thông tin đơn"), () => toast("Không sao chép được"));
  });
  $("#orderModal").hidden = false;
}

async function updateOrder(o, changes, keepOpen) {
  const btns = $$("#orderDetail button");
  btns.forEach((b) => (b.disabled = true));
  try {
    await api("updateOrder", { code: o.code, ...changes });
    Object.assign(o, changes);
    toast(changes.status ? `✅ ${o.code}: ${changes.status}` : "💾 Đã lưu ghi chú");
    renderAll();
    if (keepOpen) btns.forEach((b) => (b.disabled = false));
    else openOrder(o.code);
  } catch (ex) {
    toast("❌ " + ex.message);
    btns.forEach((b) => (b.disabled = false));
  }
}

// ---------- Sản phẩm ----------
function renderProducts() {
  $("#productList").innerHTML = state.products.length ? state.products.map((p) => `
    <div class="pitem ${p.active ? "" : "pitem--off"}" data-product="${p.id}">
      <div class="pitem__img" style="background:${esc(p.bg)}">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy" />` : esc(p.emoji)}</div>
      <div>
        <h4>${esc(p.name)}</h4>
        <small>${esc(CAT_NAMES[p.cat] || p.cat)} · ${esc(p.size)}</small><br />
        <b>${money(p.price)}</b> ${p.oldPrice ? `<small><s>${money(p.oldPrice)}</s></small>` : ""}
      </div>
      <label class="switch" title="Đang bán" data-stop>
        <input type="checkbox" data-toggle="${p.id}" ${p.active ? "checked" : ""} /><span></span>
      </label>
    </div>`).join("") : `<p class="empty">Chưa có sản phẩm</p>`;
}

function openProductForm(p) {
  const f = $("#productForm");
  f.reset();
  $("#productFormTitle").textContent = p ? "Sửa sản phẩm" : "Thêm sản phẩm";
  const v = p || { cat: "classic", bg: "#fff3e6", emoji: "🥛", active: true };
  ["id", "name", "cat", "price", "oldPrice", "emoji", "tag", "size", "desc", "image"].forEach((k) => (f.elements[k].value = v[k] ?? ""));
  f.elements.bg.value = /^#[0-9a-f]{6}$/i.test(v.bg) ? v.bg : "#fff3e6";
  f.elements.active.checked = v.active !== false;
  $("#imgStatus").textContent = "Ảnh vuông đẹp nhất. Không có ảnh thì hiện biểu tượng.";
  renderImagePreview();
  $("#productModal").hidden = false;
}

function renderImagePreview() {
  const f = $("#productForm");
  const url = f.elements.image.value.trim();
  const box = $("#imgPreview");
  box.style.background = f.elements.bg.value;
  box.innerHTML = /^https:\/\//.test(url) ? `<img src="${esc(url)}" alt="" />` : esc(f.elements.emoji.value || "🥛");
  const img = box.querySelector("img");
  if (img) img.onerror = () => { $("#imgStatus").textContent = "⚠️ Không hiện được ảnh từ link này"; };
}

// Thu nhỏ ảnh trên máy trước khi gửi (tối đa 800px, JPEG) cho nhanh và nhẹ
function resizeImage(file, max = 800) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; // nền trắng cho ảnh PNG trong suốt
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("Không đọc được file ảnh"));
    img.src = URL.createObjectURL(file);
  });
}

async function uploadImage(e) {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  if (!/^image\//.test(file.type)) return toast("❌ Vui lòng chọn file ảnh");
  const f = $("#productForm");
  const submit = f.querySelector("button[type=submit]");
  const status = $("#imgStatus");
  submit.disabled = true;
  status.textContent = "⏳ Đang tải ảnh lên...";
  try {
    const dataUrl = await resizeImage(file);
    $("#imgPreview").innerHTML = `<img src="${dataUrl}" alt="" />`;
    const { url } = await api("uploadImage", { dataUrl, productId: f.elements.id.value });
    f.elements.image.value = url;
    status.textContent = "✅ Đã tải ảnh. Bấm \"Lưu sản phẩm\" để áp dụng.";
  } catch (ex) {
    status.textContent = "❌ " + ex.message;
    renderImagePreview();
  } finally {
    submit.disabled = false;
  }
}

async function saveProduct(product, silent) {
  const { product: saved } = await api("saveProduct", { product });
  const i = state.products.findIndex((x) => x.id === saved.id);
  if (i >= 0) state.products[i] = saved; else state.products.push(saved);
  renderProducts();
  if (!silent) toast("✅ Đã lưu " + saved.name);
  return saved;
}

async function submitProduct(e) {
  e.preventDefault();
  const f = e.target;
  const data = Object.fromEntries(new FormData(f));
  data.active = f.elements.active.checked;
  data.id = Number(data.id) || null;
  const btn = f.querySelector("button[type=submit]");
  btn.disabled = true; btn.textContent = "Đang lưu...";
  try {
    await saveProduct(data);
    $("#productModal").hidden = true;
  } catch (ex) {
    toast("❌ " + ex.message);
  } finally {
    btn.disabled = false; btn.textContent = "Lưu sản phẩm";
  }
}

// ---------- Sự kiện ----------
function switchTab(tab) {
  state.tab = tab;
  $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tab));
  $$(".view").forEach((v) => (v.hidden = v.id !== "view-" + tab));
  window.scrollTo(0, 0);
}

function bind() {
  $("#loginForm").addEventListener("submit", login);
  $("#logoutBtn").addEventListener("click", () => confirm("Đăng xuất khỏi app quản lý?") && logout());
  $("#refreshBtn").addEventListener("click", async () => { await Promise.all([loadOrders(), loadProducts()]); toast("🔄 Đã cập nhật"); });
  $("#notifyBtn").addEventListener("click", async () => {
    if (!("Notification" in window)) return toast("Trình duyệt không hỗ trợ thông báo");
    const p = await Notification.requestPermission();
    toast(p === "granted" ? "🔔 Đã bật thông báo đơn mới" : "Thông báo bị chặn trong cài đặt trình duyệt");
  });

  $("#tabs").addEventListener("click", (e) => { const t = e.target.closest("[data-tab]"); if (t) switchTab(t.dataset.tab); });

  $("#statusFilter").addEventListener("click", (e) => {
    const c = e.target.closest("[data-status]");
    if (!c) return;
    state.statusFilter = c.dataset.status;
    renderOrders();
  });
  $("#orderSearch").addEventListener("input", (e) => { state.search = e.target.value; renderOrders(); });

  document.addEventListener("click", (e) => {
    const card = e.target.closest("[data-order]");
    if (card) return openOrder(card.dataset.order);
    if (e.target.closest("[data-close]") || e.target.classList.contains("modal")) $$(".modal").forEach((m) => (m.hidden = true));
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") $$(".modal").forEach((m) => (m.hidden = true)); });

  $("#productList").addEventListener("click", (e) => {
    if (e.target.closest("[data-stop]")) return;
    const item = e.target.closest("[data-product]");
    if (item) openProductForm(state.products.find((p) => p.id === Number(item.dataset.product)));
  });
  $("#productList").addEventListener("change", async (e) => {
    const t = e.target.closest("[data-toggle]");
    if (!t) return;
    const p = state.products.find((x) => x.id === Number(t.dataset.toggle));
    t.disabled = true;
    try {
      await saveProduct({ ...p, active: t.checked }, true);
      toast(t.checked ? `✅ Đang bán: ${p.name}` : `🙈 Đã ẩn: ${p.name}`);
    } catch (ex) {
      t.checked = !t.checked;
      toast("❌ " + ex.message);
    } finally {
      t.disabled = false;
    }
  });
  $("#addProductBtn").addEventListener("click", () => openProductForm(null));
  $("#productForm").addEventListener("submit", submitProduct);
  $("#imgFile").addEventListener("change", uploadImage);
  $("#imgClear").addEventListener("click", () => { $("#productForm").elements.image.value = ""; renderImagePreview(); });
  ["image", "emoji", "bg"].forEach((n) => $("#productForm").elements[n].addEventListener("input", renderImagePreview));

  document.addEventListener("visibilitychange", () => { if (!document.hidden && state.key && !$("#appView").hidden) loadOrders(true); });
}

// ---------- Khởi động ----------
bind();
if (state.key && API_URL) startApp();
