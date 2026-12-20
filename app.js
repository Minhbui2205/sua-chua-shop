/* =========================================================
   Yuna – logic cửa hàng (giỏ hàng, mã giảm giá, đặt hàng)
   Dữ liệu giỏ hàng và đơn hàng lưu trong localStorage.
   ========================================================= */

// ---------- Dữ liệu sản phẩm ----------
const CATEGORIES = [
  { id: "all", name: "Tất cả" },
  { id: "classic", name: "Truyền thống" },
  { id: "fruit", name: "Trái cây" },
  { id: "greek", name: "Hy Lạp" },
  { id: "drink", name: "Sữa chua uống" },
  { id: "combo", name: "Combo" },
];

let PRODUCTS = [
  { id: 1, name: "Sữa chua truyền thống", cat: "classic", price: 9000, emoji: "🥛", bg: "#fff3e6", tag: "Bán chạy", size: "Hũ 100g", desc: "Công thức gia truyền, dẻo mịn, chua ngọt hài hoà. Vị quen thuộc ai cũng mê." },
  { id: 2, name: "Sữa chua ít đường", cat: "classic", price: 10000, emoji: "🍶", bg: "#eef6ff", size: "Hũ 100g", desc: "Giảm 50% đường, phù hợp người ăn kiêng và trẻ nhỏ." },
  { id: 3, name: "Sữa chua nếp cẩm", cat: "classic", price: 15000, emoji: "🍇", bg: "#f2e8ff", tag: "Đặc sản", size: "Hũ 150g", desc: "Nếp cẩm dẻo thơm nấu kỹ, kết hợp sữa chua mát lạnh." },
  { id: 4, name: "Sữa chua dâu tây", cat: "fruit", price: 18000, oldPrice: 22000, emoji: "🍓", bg: "#ffe4ec", tag: "-18%", size: "Hũ 150g", desc: "Dâu tây Đà Lạt tươi, sốt dâu nấu thủ công không phẩm màu." },
  { id: 5, name: "Sữa chua việt quất", cat: "fruit", price: 20000, emoji: "🫐", bg: "#e8ebff", size: "Hũ 150g", desc: "Việt quất giàu chất chống oxy hoá, vị chua thanh dễ chịu." },
  { id: 6, name: "Sữa chua xoài", cat: "fruit", price: 18000, emoji: "🥭", bg: "#fff4d6", size: "Hũ 150g", desc: "Xoài cát Hoà Lộc chín ngọt, thơm lừng mùa hè." },
  { id: 7, name: "Sữa chua chanh dây", cat: "fruit", price: 17000, emoji: "🍋", bg: "#fdf7d2", tag: "Mới", size: "Hũ 150g", desc: "Chanh dây chua thơm, giải nhiệt cực đã." },
  { id: 8, name: "Hy Lạp nguyên chất", cat: "greek", price: 35000, emoji: "🥣", bg: "#eef7f2", tag: "Healthy", size: "Hũ 200g", desc: "Lọc kỹ, đặc sánh, giàu protein gấp 2 lần. Không đường." },
  { id: 9, name: "Hy Lạp mật ong hạt", cat: "greek", price: 42000, emoji: "🍯", bg: "#fff1db", size: "Hũ 200g", desc: "Mật ong rừng nguyên chất, hạnh nhân và óc chó rang." },
  { id: 10, name: "Hy Lạp granola", cat: "greek", price: 45000, emoji: "🥜", bg: "#f6ecdf", size: "Hộp 250g", desc: "Granola yến mạch giòn rụm, bữa sáng đủ chất trong 1 hộp." },
  { id: 11, name: "Sữa chua uống vị dâu", cat: "drink", price: 22000, emoji: "🧃", bg: "#ffe4ec", size: "Chai 300ml", desc: "Mát lạnh, tiện mang theo, men sống hỗ trợ tiêu hoá." },
  { id: 12, name: "Sữa chua uống nguyên vị", cat: "drink", price: 20000, emoji: "🥤", bg: "#eef6ff", size: "Chai 300ml", desc: "Vị nguyên bản thanh nhẹ, uống mỗi sáng khoẻ cả ngày." },
  { id: 13, name: "Combo gia đình 10 hũ", cat: "combo", price: 80000, oldPrice: 90000, emoji: "📦", bg: "#e6f7f1", tag: "Tiết kiệm", size: "10 hũ truyền thống", desc: "10 hũ truyền thống cho cả nhà, tiết kiệm 10.000đ." },
  { id: 14, name: "Combo trái cây 6 vị", cat: "combo", price: 99000, oldPrice: 111000, emoji: "🎁", bg: "#ffeef3", tag: "Quà tặng", size: "6 hũ trái cây", desc: "Mỗi vị một hũ: dâu, việt quất, xoài, chanh dây, nếp cẩm, ít đường." },
];

const COUPONS = {
  YUNA10: { type: "percent", value: 10, min: 0, label: "Giảm 10%" },
  YUNA50K: { type: "fixed", value: 50000, min: 300000, label: "Giảm 50.000đ" },
  FREESHIP: { type: "ship", value: 0, min: 100000, label: "Miễn phí giao hàng" },
};

const SHIPPING_FEE = 20000;
const FREE_SHIP_FROM = 200000;

// ---------- Tiện ích ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const money = (n) => n.toLocaleString("vi-VN") + "đ";
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- Kết nối Google Sheets ----------
const API_URL = (window.YUNA_CONFIG && window.YUNA_CONFIG.API_URL) || "";

async function api(action, data = {}) {
  // text/plain để trình duyệt không gửi yêu cầu CORS preflight (Apps Script không hỗ trợ)
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, ...data }),
  });
  const out = await res.json();
  if (!out.ok) throw new Error(out.error || "Lỗi máy chủ");
  return out;
}

async function loadProducts() {
  if (!API_URL) return;
  try {
    const { products } = await api("products");
    if (!products.length) return;
    PRODUCTS = products;
    store.set("yuna_products", products);
    cart = cart.filter((i) => findProduct(i.id));
    renderProducts();
    saveCart();
  } catch (err) {
    console.warn("Không tải được sản phẩm từ Google Sheets:", err);
  }
}

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2200);
}

// ---------- Trạng thái ----------
let cart = store.get("may_cart", []);          // [{id, qty}]
let coupon = store.get("may_coupon", null);    // "YUNA10"
let filter = { cat: "all", q: "", sort: "default" };

const findProduct = (id) => PRODUCTS.find((p) => p.id === id);
// Ảnh sản phẩm (nếu có), không thì hiện emoji
const pic = (p) => (p.image ? `<img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" loading="lazy" />` : p.emoji);

function saveCart() {
  store.set("may_cart", cart);
  store.set("may_coupon", coupon);
  renderCart();
}

// ---------- Hiển thị sản phẩm ----------
function renderFilters() {
  $("#filters").innerHTML = CATEGORIES.map(
    (c) => `<button class="chip ${c.id === filter.cat ? "active" : ""}" data-cat="${c.id}">${c.name}</button>`
  ).join("");
}

function renderProducts() {
  const q = filter.q.trim().toLowerCase();
  let list = PRODUCTS.filter(
    (p) => (filter.cat === "all" || p.cat === filter.cat) && (!q || p.name.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q))
  );
  if (filter.sort === "price-asc") list.sort((a, b) => a.price - b.price);
  if (filter.sort === "price-desc") list.sort((a, b) => b.price - a.price);
  if (filter.sort === "name") list.sort((a, b) => a.name.localeCompare(b.name, "vi"));

  $("#emptyProducts").hidden = list.length > 0;
  $("#productGrid").innerHTML = list
    .map(
      (p) => `
    <article class="card">
      <div class="card__img" style="background:${p.bg}" data-detail="${p.id}">
        ${p.tag ? `<span class="card__tag">${p.tag}</span>` : ""}${pic(p)}
      </div>
      <div class="card__body">
        <h3 data-detail="${p.id}">${p.name}</h3>
        <p>${p.size} · ${p.desc}</p>
        <div class="card__foot">
          <span class="price">${money(p.price)}${p.oldPrice ? `<del>${money(p.oldPrice)}</del>` : ""}</span>
          <button class="add-btn" data-add="${p.id}" aria-label="Thêm ${p.name} vào giỏ">+</button>
        </div>
      </div>
    </article>`
    )
    .join("");
}

function openDetail(id) {
  const p = findProduct(id);
  let qty = 1;
  const box = $("#productDetail");
  box.innerHTML = `
    <div class="detail">
      <div class="detail__img" style="background:${p.bg}">${pic(p)}</div>
      <h3>${p.name}</h3>
      <div class="detail__meta">
        <span>📦 ${p.size}</span>
        <span>❄️ Bảo quản 2–6°C</span>
        <span>📅 HSD 7 ngày</span>
      </div>
      <p>${p.desc}</p>
      <p class="price">${money(p.price)}${p.oldPrice ? `<del>${money(p.oldPrice)}</del>` : ""}</p>
      <div class="detail__buy">
        <div class="qty"><button data-q="-1">−</button><span id="detailQty">1</span><button data-q="1">+</button></div>
        <button class="btn btn--primary" id="detailAdd">Thêm vào giỏ</button>
      </div>
    </div>`;
  box.querySelectorAll("[data-q]").forEach((b) =>
    b.addEventListener("click", () => {
      qty = Math.max(1, Math.min(99, qty + Number(b.dataset.q)));
      $("#detailQty").textContent = qty;
    })
  );
  $("#detailAdd").addEventListener("click", () => {
    addToCart(p.id, qty);
    closeAll();
  });
  openModal("#productModal");
}

// ---------- Giỏ hàng ----------
function addToCart(id, qty = 1) {
  const item = cart.find((i) => i.id === id);
  if (item) item.qty = Math.min(99, item.qty + qty);
  else cart.push({ id, qty });
  saveCart();
  const c = $("#cartCount");
  c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump");
  toast(`✅ Đã thêm ${findProduct(id).name}`);
}

function changeQty(id, delta) {
  const item = cart.find((i) => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) cart = cart.filter((i) => i.id !== id);
  if (item.qty > 99) item.qty = 99;
  saveCart();
}

function removeItem(id) {
  cart = cart.filter((i) => i.id !== id);
  saveCart();
}

function calcTotals() {
  const subtotal = cart.reduce((s, i) => s + findProduct(i.id).price * i.qty, 0);
  let shipping = subtotal === 0 || subtotal >= FREE_SHIP_FROM ? 0 : SHIPPING_FEE;
  let discount = 0;
  const c = coupon && COUPONS[coupon];
  if (c && subtotal >= c.min) {
    if (c.type === "percent") discount = Math.round((subtotal * c.value) / 100);
    if (c.type === "fixed") discount = Math.min(c.value, subtotal);
    if (c.type === "ship") shipping = 0;
  }
  return { subtotal, shipping, discount, total: Math.max(0, subtotal - discount + shipping), couponValid: !!(c && subtotal >= c.min) };
}

function totalsHtml(t) {
  return `
    <div><span>Tạm tính</span><span>${money(t.subtotal)}</span></div>
    ${t.discount ? `<div><span>Giảm giá (${coupon})</span><span>−${money(t.discount)}</span></div>` : ""}
    <div><span>Phí giao hàng</span><span>${t.shipping ? money(t.shipping) : "Miễn phí"}</span></div>
    <div class="grand"><span>Tổng cộng</span><span>${money(t.total)}</span></div>`;
}

function renderCart() {
  const count = cart.reduce((s, i) => s + i.qty, 0);
  $("#cartCount").textContent = count;

  if (!cart.length) {
    $("#cartItems").innerHTML = `<div class="cart-empty"><span>🛒</span>Giỏ hàng đang trống<br /><br /><a href="#products" class="btn btn--primary" data-close>Mua sắm ngay</a></div>`;
    $("#cartFoot").hidden = true;
    return;
  }
  $("#cartFoot").hidden = false;

  $("#cartItems").innerHTML = cart
    .map((i) => {
      const p = findProduct(i.id);
      return `
      <div class="cart-item">
        <div class="cart-item__img" style="background:${p.bg}">${pic(p)}</div>
        <div>
          <h4>${p.name}</h4>
          <small>${money(p.price)} · ${p.size}</small><br />
          <div class="qty"><button data-dec="${p.id}">−</button><span>${i.qty}</span><button data-inc="${p.id}">+</button></div>
        </div>
        <div style="text-align:right">
          <strong>${money(p.price * i.qty)}</strong><br />
          <button class="remove" data-remove="${p.id}" aria-label="Xoá">🗑️</button>
        </div>
      </div>`;
    })
    .join("");

  const t = calcTotals();
  const msg = $("#couponMsg");
  if (coupon) {
    const c = COUPONS[coupon];
    msg.className = "coupon-msg " + (t.couponValid ? "ok" : "err");
    msg.textContent = t.couponValid
      ? `🎉 Đã áp dụng ${coupon}: ${c.label}`
      : `Mã ${coupon} cần đơn tối thiểu ${money(c.min)}`;
    $("#couponInput").value = coupon;
  } else {
    msg.textContent = "";
  }

  const hint = t.subtotal < FREE_SHIP_FROM
    ? `<p class="ship-hint">🚚 Mua thêm ${money(FREE_SHIP_FROM - t.subtotal)} để được miễn phí giao hàng</p>`
    : `<p class="ship-hint">🎉 Bạn được miễn phí giao hàng!</p>`;
  $("#cartTotals").innerHTML = hint + totalsHtml(t);
}

function applyCoupon() {
  const code = $("#couponInput").value.trim().toUpperCase();
  if (!code) { coupon = null; saveCart(); return; }
  if (!COUPONS[code]) {
    const msg = $("#couponMsg");
    msg.className = "coupon-msg err";
    msg.textContent = "❌ Mã giảm giá không hợp lệ";
    return;
  }
  coupon = code;
  saveCart();
}

// ---------- Đặt hàng ----------
function openCheckout() {
  if (!cart.length) return;
  const t = calcTotals();
  $("#checkoutSummary").innerHTML = `
    <h4>Đơn hàng (${cart.reduce((s, i) => s + i.qty, 0)} sản phẩm)</h4>
    ${cart.map((i) => { const p = findProduct(i.id); return `<div class="summary__item"><span>${p.emoji} ${p.name} × ${i.qty}</span><span>${money(p.price * i.qty)}</span></div>`; }).join("")}
    <div class="totals" style="margin-top:12px">${totalsHtml(t)}</div>`;
  closeAll();
  openModal("#checkoutModal");
}

function validateForm(form, rules) {
  let ok = true;
  $$(".error-text", form).forEach((e) => e.remove());
  $$(".invalid", form).forEach((e) => e.classList.remove("invalid"));
  for (const [name, check] of Object.entries(rules)) {
    const input = form.elements[name];
    const err = check(input.value.trim());
    if (err) {
      ok = false;
      input.classList.add("invalid");
      input.insertAdjacentHTML("afterend", `<span class="error-text">${err}</span>`);
    }
  }
  return ok;
}

async function submitOrder(e) {
  e.preventDefault();
  const form = e.target;
  const ok = validateForm(form, {
    name: (v) => (v.length < 2 ? "Vui lòng nhập họ tên" : ""),
    phone: (v) => (!/^(0|\+84)\d{9}$/.test(v.replace(/[\s.]/g, "")) ? "Số điện thoại không hợp lệ" : ""),
    address: (v) => (v.length < 5 ? "Vui lòng nhập địa chỉ đầy đủ" : ""),
  });
  if (!ok) return;

  const data = Object.fromEntries(new FormData(form));
  const t = calcTotals();
  let order = {
    code: "YUNA" + Date.now().toString().slice(-6),
    date: new Date().toLocaleString("vi-VN"),
    customer: { name: data.name, phone: data.phone, address: data.address },
    time: data.time,
    payment: data.payment,
    note: data.note,
    items: cart.map((i) => ({ ...i, name: findProduct(i.id).name, price: findProduct(i.id).price })),
    coupon: t.couponValid ? coupon : null,
    ...t,
    status: "Mới",
  };

  // Gửi đơn về Google Sheets; máy chủ tính lại tiền và cấp mã đơn
  if (API_URL) {
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    btn.textContent = "Đang gửi đơn...";
    try {
      const { order: saved } = await api("order", {
        order: { ...data, items: cart.map((i) => ({ id: i.id, qty: i.qty })), coupon },
      });
      order = { ...order, ...saved, date: new Date(saved.createdAt).toLocaleString("vi-VN") };
    } catch (err) {
      toast("❌ " + (err.message || "Không gửi được đơn, vui lòng thử lại"));
      return;
    } finally {
      btn.disabled = false;
      btn.textContent = "Xác nhận đặt hàng";
    }
  }

  const orders = store.get("may_orders", []);
  orders.unshift(order);
  store.set("may_orders", orders);

  cart = [];
  coupon = null;
  saveCart();
  form.reset();
  closeAll();
  showSuccess(order);
}

function showSuccess(o) {
  const bank = o.payment === "Chuyển khoản"
    ? `<div class="bank"><strong>Thông tin chuyển khoản</strong><br />Ngân hàng: Vietcombank<br />Số TK: 0123 456 789<br />Chủ TK: CONG TY YUNA<br />Nội dung: <strong>${o.code}</strong><br />Số tiền: <strong>${money(o.total)}</strong></div>`
    : "";
  $("#infoContent").innerHTML = `
    <div class="success">
      <div class="success__icon">🎉</div>
      <h3>Đặt hàng thành công!</h3>
      <p>Cảm ơn ${escapeHtml(o.customer.name)}. Mã đơn hàng của bạn:</p>
      <div class="order-code">${o.code}</div>
      <p>Tổng thanh toán: <strong>${money(o.total)}</strong> · ${o.payment}</p>
      <p>Chúng tôi sẽ gọi xác nhận qua số <strong>${escapeHtml(o.customer.phone)}</strong> trong ít phút.</p>
      ${bank}
      <button class="btn btn--primary" data-close>Tiếp tục mua sắm</button>
    </div>`;
  openModal("#infoModal");
}

async function showOrders() {
  const orders = store.get("may_orders", []);
  // Cập nhật trạng thái mới nhất từ cửa hàng
  if (API_URL && orders.length) {
    $("#infoContent").innerHTML = `<h3>Đơn hàng của tôi</h3><p class="empty">Đang tải trạng thái...</p>`;
    openModal("#infoModal");
    try {
      const { statuses } = await api("track", { orders: orders.slice(0, 30).map((o) => ({ code: o.code, phone: o.customer.phone })) });
      orders.forEach((o) => { if (statuses[o.code]) o.status = statuses[o.code]; });
      store.set("may_orders", orders);
    } catch (err) { /* hiện trạng thái đã lưu */ }
  }
  $("#infoContent").innerHTML = `
    <h3>Đơn hàng của tôi</h3>
    ${orders.length ? orders.map((o) => `
      <div class="order-card">
        <div class="order-card__head"><span>${o.code}</span><span class="status">${o.status}</span></div>
        <small>🕒 ${o.date} · ${o.payment}</small>
        <small>📍 ${escapeHtml(o.customer.address)}</small>
        <small>🧾 ${o.items.map((i) => `${i.name} × ${i.qty}`).join(", ")}</small>
        <strong>${money(o.total)}</strong>
      </div>`).join("") : `<p class="empty">Bạn chưa có đơn hàng nào.</p>`}`;
  openModal("#infoModal");
}

// ---------- Modal / drawer ----------
function openModal(sel) {
  $(sel).hidden = false;
  document.body.style.overflow = "hidden";
}
function openCart() {
  $("#cartDrawer").classList.add("open");
  $("#overlay").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeAll() {
  $$(".modal").forEach((m) => (m.hidden = true));
  $("#cartDrawer").classList.remove("open");
  $("#overlay").hidden = true;
  document.body.style.overflow = "";
}

// ---------- Sự kiện ----------
function bindEvents() {
  $("#filters").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat]");
    if (!b) return;
    filter.cat = b.dataset.cat;
    renderFilters();
    renderProducts();
  });
  $("#search").addEventListener("input", (e) => { filter.q = e.target.value; renderProducts(); });
  $("#sort").addEventListener("change", (e) => { filter.sort = e.target.value; renderProducts(); });

  $("#productGrid").addEventListener("click", (e) => {
    const add = e.target.closest("[data-add]");
    if (add) return addToCart(Number(add.dataset.add));
    const d = e.target.closest("[data-detail]");
    if (d) openDetail(Number(d.dataset.detail));
  });

  $("#cartItems").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.inc) changeQty(Number(t.dataset.inc), 1);
    if (t.dataset.dec) changeQty(Number(t.dataset.dec), -1);
    if (t.dataset.remove) removeItem(Number(t.dataset.remove));
  });

  $("#openCart").addEventListener("click", openCart);
  $("#overlay").addEventListener("click", closeAll);
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) closeAll();
    if (e.target.classList.contains("modal")) closeAll();
  });
  document.addEventListener("keydown", (e) => e.key === "Escape" && closeAll());

  $("#applyCoupon").addEventListener("click", applyCoupon);
  $("#couponInput").addEventListener("keydown", (e) => e.key === "Enter" && applyCoupon());
  $("#checkoutBtn").addEventListener("click", openCheckout);
  $("#checkoutForm").addEventListener("submit", submitOrder);
  $("#openOrders").addEventListener("click", (e) => { e.preventDefault(); $("#nav").classList.remove("open"); showOrders(); });

  $("#menuBtn").addEventListener("click", () => $("#nav").classList.toggle("open"));
  $$("#nav a").forEach((a) => a.addEventListener("click", () => $("#nav").classList.remove("open")));

  $("#contactForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const ok = validateForm(e.target, {
      name: (v) => (v.length < 2 ? "Vui lòng nhập họ tên" : ""),
      contact: (v) => (v.length < 6 ? "Vui lòng nhập email hoặc số điện thoại" : ""),
      message: (v) => (v.length < 5 ? "Nội dung quá ngắn" : ""),
    });
    if (!ok) return;
    e.target.reset();
    toast("📨 Cảm ơn bạn! Chúng tôi sẽ phản hồi sớm.");
  });

  $("#newsletter").addEventListener("submit", (e) => {
    e.preventDefault();
    e.target.reset();
    toast("💌 Đăng ký nhận ưu đãi thành công!");
  });
}

// ---------- Khởi động ----------
// Bỏ sản phẩm không còn tồn tại khỏi giỏ đã lưu
if (API_URL) {
  const cached = store.get("yuna_products", null);
  if (cached && cached.length) PRODUCTS = cached; // hiện ngay danh sách lần trước, rồi tải mới
}
cart = cart.filter((i) => findProduct(i.id));
$("#year").textContent = new Date().getFullYear();
renderFilters();
renderProducts();
renderCart();
bindEvents();
loadProducts();
