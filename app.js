// ======= Config & Storage Keys =======
const LS_KEYS = {
  users: "hr_users_v1",
  halls: "hr_halls_v1",
  reservations: "hr_reservations_v1",
  session: "hr_session_v1"
};

const DEFAULT_ADMIN = {
  email: "admin@demo.com",
  password: "admin123",
  name: "مدير النظام",
  role: "admin"
};

// ======= Helpers =======
const $ = (sel) => document.querySelector(sel);
const escapeHtml = (str) =>
  String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[m]));

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getSession() {
  return loadJson(LS_KEYS.session, null);
}
function setSession(sessionObj) {
  if (!sessionObj) localStorage.removeItem(LS_KEYS.session);
  else saveJson(LS_KEYS.session, sessionObj);
}

function uid() {
  return Math.random().toString(16).slice(2) + "-" + Date.now().toString(16);
}

// ======= Init Demo Data =======
function ensureSeedData() {
  const halls = loadJson(LS_KEYS.halls, []);
  const users = loadJson(LS_KEYS.users, []);
  const reservations = loadJson(LS_KEYS.reservations, []);

  if (!users.length) {
    users.push({
      id: uid(),
      name: DEFAULT_ADMIN.name,
      email: DEFAULT_ADMIN.email,
      password: DEFAULT_ADMIN.password,
      role: "admin"
    });
  }

  if (!halls.length) {
    halls.push(
      { id: uid(), name: "قاعة الأمل", location: "الرياض", capacity: 120, price: 1500, image: "" },
      { id: uid(), name: "قاعة النخبة", location: "جدة", capacity: 200, price: 2500, image: "" },
      { id: uid(), name: "قاعة السلام", location: "الدمام", capacity: 160, price: 1800, image: "" }
    );
  }

  saveJson(LS_KEYS.halls, halls);
  saveJson(LS_KEYS.users, users);
  saveJson(LS_KEYS.reservations, reservations);
}

function requireLogin() {
  const s = getSession();
  if (!s?.user_id) {
    window.location.href = "login.html";
    return null;
  }
  return s;
}

function requireAdmin() {
  const s = requireLogin();
  if (!s) return null;
  if (s.role !== "admin") {
    alert("غير مصرح: تحتاج صلاحية مدير.");
    window.location.href = "index.html";
    return null;
  }
  return s;
}

// ======= Core API =======
function getUsers() {
  return loadJson(LS_KEYS.users, []);
}
function setUsers(users) {
  saveJson(LS_KEYS.users, users);
}

function getHalls() {
  return loadJson(LS_KEYS.halls, []);
}
function setHalls(halls) {
  saveJson(LS_KEYS.halls, halls);
}

function getReservations() {
  return loadJson(LS_KEYS.reservations, []);
}
function setReservations(reservations) {
  saveJson(LS_KEYS.reservations, reservations);
}

function getHallById(id) {
  return getHalls().find(h => h.id === id) || null;
}
function getUserById(id) {
  return getUsers().find(u => u.id === id) || null;
}

function statusLabel(status) {
  if (status === "pending") return `<span style="color:#f39c12;font-weight:bold;">قيد الانتظار</span>`;
  if (status === "approved") return `<span style="color:#27ae60;font-weight:bold;">مقبول</span>`;
  if (status === "rejected") return `<span style="color:#e74c3c;font-weight:bold;">مرفوض</span>`;
  return `<span>${escapeHtml(status || "")}</span>`;
}

// ======= Routing-like utils (URL params) =======
function getParam(name) {
  const url = new URL(window.location.href);
  return url.searchParams.get(name);
}

// ======= Screens =======
function renderIndex() {
  const root = document.getElementById("halls-root");
  if (!root) return;

  ensureSeedData();
  const s = getSession();
  // لا تفرض تسجيل دخول على الجميع، لكن إذا يريد احجز يوديك login
  const halls = getHalls();

  root.innerHTML = halls.map(h => `
    <div class="hall-box">
      <h3>${escapeHtml(h.name)}</h3>
      <p>الموقع: ${escapeHtml(h.location)}</p>
      <p>السعة: ${escapeHtml(h.capacity)} شخص</p>
      <p>السعر: ${escapeHtml(h.price)} ريال</p>
      <a href="reserve.html?hall_id=${encodeURIComponent(h.id)}" class="reserve-btn">احجز الآن</a>
    </div>
  `).join("");
}

function renderReserve() {
  const root = document.getElementById("reserve-root");
  if (!root) return;

  ensureSeedData();
  const s = requireLogin();
  if (!s) return;

  const hall_id = getParam("hall_id");
  const hall = getHallById(hall_id);

  if (!hall) {
    root.innerHTML = `<p style="color:red;">رقم القاعة غير موجود</p>`;
    return;
  }

  root.innerHTML = `
    <h2>حجز القاعة: ${escapeHtml(hall.name)}</h2>

    <div class="hall-info">
      <p>الموقع: ${escapeHtml(hall.location)}</p>
      <p>السعة: ${escapeHtml(hall.capacity)} شخص</p>
      <p>السعر: ${escapeHtml(hall.price)} ريال</p>
    </div>

    <form id="reserve-form">
      <label>اختر التاريخ:</label>
      <input type="date" name="date" required />
      <button type="submit">تأكيد الحجز</button>
    </form>

    <div id="reserve-msg" style="margin-top:12px;color:#2c3e50;font-weight:bold;"></div>
  `;

  const form = document.getElementById("reserve-form");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const date = new Date(form.elements.date.value);

    if (isNaN(date.getTime())) {
      $("#reserve-msg").textContent = "أدخل تاريخ صحيح.";
      return;
    }

    const reservations = getReservations();
    reservations.push({
      id: uid(),
      user_id: s.user_id,
      hall_id: hall.id,
      date: form.elements.date.value,
      status: "pending",
      created_at: new Date().toISOString().slice(0, 19).replace("T", " ")
    });
    setReservations(reservations);

    alert("تم إرسال طلب الحجز بنجاح");
    window.location.href = "my_reservations.html";
  });
}

function renderMyReservations() {
  const root = document.getElementById("my-res-root");
  if (!root) return;

  ensureSeedData();
  const s = requireLogin();
  if (!s) return;

  const reservations = getReservations()
    .filter(r => r.user_id === s.user_id)
    .sort((a,b) => (b.date || "").localeCompare(a.date || ""));

  if (!reservations.length) {
    root.innerHTML = `<p style="text-align:center;">لا توجد حجوزات بعد.</p>`;
    return;
  }

  root.innerHTML = reservations.map(r => {
    const hall = getHallById(r.hall_id);
    return `
      <div class="reservation-box">
        <h3>القاعة: ${escapeHtml(hall?.name || "غير معروف")}</h3>
        <p>التاريخ: ${escapeHtml(r.date)}</p>
        <p class="status">الحالة: ${statusLabel(r.status)}</p>
      </div>
    `;
  }).join("");
}

function renderAdminDashboard() {
  const root = document.getElementById("admin-dashboard-root");
  if (!root) return;

  ensureSeedData();
  const s = requireAdmin();
  if (!s) return;

  const halls_count = getHalls().length;
  const reservations_count = getReservations().length;

  root.innerHTML = `
    <div class="container">
      <h2>مرحبًا مدير النظام</h2>

      <div class="stats-box">
        <div class="stat">عدد القاعات: ${halls_count}</div>
        <div class="stat">عدد الحجوزات: ${reservations_count}</div>
      </div>

      <h3>إدارة النظام</h3>
      <ul>
        <li><a href="manage_halls.html">إدارة القاعات</a></li>
        <li><a href="manage_reservations.html">إدارة الحجوزات</a></li>
        <li><a href="logout.html">تسجيل الخروج</a></li>
      </ul>
    </div>
  `;
}

function renderManageHalls() {
  const root = document.getElementById("manage-halls-root");
  if (!root) return;

  ensureSeedData();
  requireAdmin();

  const halls = getHalls();

  root.innerHTML = `
    <h2>إدارة القاعات</h2>

    <h3>إضافة قاعة جديدة</h3>
    <form id="add-hall-form" class="hall-form">
      <label>اسم القاعة:</label>
      <input type="text" name="name" required />

      <label>الموقع:</label>
      <input type="text" name="location" required />

      <label>السعة:</label>
      <input type="number" name="capacity" required />

      <label>السعر:</label>
      <input type="number" name="price" required />

      <button type="submit">إضافة</button>
    </form>

    <hr>

    <h3>جميع القاعات</h3>
    <div id="halls-list"></div>
  `;

  const list = root.querySelector("#halls-list");
  list.innerHTML = halls.map(h => `
    <div class="hall-box">
      <h3>${escapeHtml(h.name)}</h3>
      <p>الموقع: ${escapeHtml(h.location)}</p>
      <p>السعة: ${escapeHtml(h.capacity)} شخص</p>
      <p>السعر: ${escapeHtml(h.price)} ريال</p>

      <a href="edit_hall.html?id=${encodeURIComponent(h.id)}" class="action-link">تعديل</a> |
      <a href="#" class="action-link danger" data-delete-id="${escapeHtml(h.id)}">حذف</a>
    </div>
  `).join("");

  root.querySelector("#add-hall-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.target;
    const hallsNow = getHalls();

    hallsNow.push({
      id: uid(),
      name: form.elements.name.value,
      location: form.elements.location.value,
      capacity: Number(form.elements.capacity.value),
      price: Number(form.elements.price.value),
      image: ""
    });

    setHalls(hallsNow);
    alert("تمت إضافة القاعة بنجاح");
    renderManageHalls();
  });

  list.querySelectorAll("[data-delete-id]").forEach(a => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      if (!confirm("هل أنت متأكد من الحذف؟")) return;
      const id = a.getAttribute("data-delete-id");
      const updated = getHalls().filter(h => h.id !== id);
      setHalls(updated);

      // حذف الحجوزات المرتبطة (اختياري لكن منطقي)
      const updatedRes = getReservations().filter(r => r.hall_id !== id);
      setReservations(updatedRes);

      renderManageHalls();
    });
  });
}

function renderEditHall() {
  const root = document.getElementById("edit-hall-root");
  if (!root) return;

  ensureSeedData();
  requireAdmin();

  const id = getParam("id");
  const hall = getHalls().find(h => h.id === id);

  if (!hall) {
    root.innerHTML = `<p style="color:red;">رقم القاعة غير موجود</p>`;
    return;
  }

  root.innerHTML = `
    <h2>تعديل بيانات القاعة</h2>

    <form id="edit-hall-form" class="hall-form">
      <label>اسم القاعة:</label>
      <input type="text" name="name" value="${escapeHtml(hall.name)}" required />

      <label>الموقع:</label>
      <input type="text" name="location" value="${escapeHtml(hall.location)}" required />

      <label>السعة:</label>
      <input type="number" name="capacity" value="${escapeHtml(hall.capacity)}" required />

      <label>السعر:</label>
      <input type="number" name="price" value="${escapeHtml(hall.price)}" required />

      <button type="submit">تحديث</button>
    </form>
  `;

  root.querySelector("#edit-hall-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.target;

    const halls = getHalls();
    const idx = halls.findIndex(h => h.id === id);
    if (idx === -1) return;

    halls[idx] = {
      ...halls[idx],
      name: form.elements.name.value,
      location: form.elements.location.value,
      capacity: Number(form.elements.capacity.value),
      price: Number(form.elements.price.value)
    };

    setHalls(halls);
    alert("تم تحديث بيانات القاعة بنجاح");
    window.location.href = "manage_halls.html";
  });
}

function renderManageReservations() {
  const root = document.getElementById("manage-reservations-root");
  if (!root) return;

  ensureSeedData();
  requireAdmin();

  const reservations = getReservations()
    .slice()
    .sort((a,b) => (b.date || "").localeCompare(a.date || ""));

  const approveId = getParam("approve");
  const rejectId = getParam("reject");

  if (approveId) {
    const updated = getReservations().map(r => r.id === approveId ? { ...r, status: "approved" } : r);
    setReservations(updated);
    alert("تمت الموافقة على الحجز");
    window.location.href = "manage_reservations.html";
    return;
  }
  if (rejectId) {
    const updated = getReservations().map(r => r.id === rejectId ? { ...r, status: "rejected" } : r);
    setReservations(updated);
    alert("تم رفض الحجز");
    window.location.href = "manage_reservations.html";
    return;
  }

  root.innerHTML = `
    <h2>إدارة الحجوزات</h2>
    <div id="reservations-list"></div>
  `;

  const list = root.querySelector("#reservations-list");
  if (!reservations.length) {
    list.innerHTML = `<p style="text-align:center;">لا توجد حجوزات.</p>`;
    return;
  }

  list.innerHTML = reservations.map(r => {
    const user = getUserById(r.user_id);
    const hall = getHallById(r.hall_id);

    const actions = r.status === "pending" ? `
      <div class="actions">
        <a href="manage_reservations.html?approve=${encodeURIComponent(r.id)}">موافقة</a>
        <a href="manage_reservations.html?reject=${encodeURIComponent(r.id)}">رفض</a>
      </div>
    ` : "";

    return `
      <div class="reservation-box">
        <h3>القاعة: ${escapeHtml(hall?.name || "غير معروف")}</h3>
        <p>المستخدم: ${escapeHtml(user?.name || "")}</p>
        <p>التاريخ: ${escapeHtml(r.date)}</p>
        <p class="status">الحالة: ${statusLabel(r.status)}</p>
        ${actions}
      </div>
    `;
  }).join("");
}

// ======= Auth Screens =======
function renderLogin() {
  const root = document.getElementById("login-root");
  if (!root) return;

  ensureSeedData();

  const form = root.querySelector("form");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;

    const users = getUsers();
    const user = users.find(u => u.email === email);

    const msg = root.querySelector(".msg");
    msg.textContent = "";

    if (!user) {
      msg.textContent = "البريد الإلكتروني غير موجود";
      return;
    }
    if (user.password !== password) {
      msg.textContent = "كلمة المرور غير صحيحة";
      return;
    }

    setSession({ user_id: user.id, role: user.role });
    if (user.role === "admin") window.location.href = "admin_dashboard.html";
    else window.location.href = "index.html";
  });
}

function renderRegister() {
  const root = document.getElementById("register-root");
  if (!root) return;

  ensureSeedData();

  const form = root.querySelector("form");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;

    const users = getUsers();
    const msg = root.querySelector(".msg");
    msg.textContent = "";

    if (users.some(u => u.email === email)) {
      msg.textContent = "البريد الإلكتروني مستخدم مسبقًا";
      return;
    }

    users.push({
      id: uid(),
      name,
      email,
      password,
      role: "user"
    });

    setUsers(users);
    alert("تم إنشاء الحساب بنجاح");
    window.location.href = "login.html";
  });
}

function doLogout() {
  const root = document.getElementById("logout-root");
  if (!root) return;
  setSession(null);
  alert("تم تسجيل الخروج");
  window.location.href = "login.html";
}

// ======= Page Loader =======
document.addEventListener("DOMContentLoaded", () => {
  ensureSeedData();

  // Detect page by existing root container ids
  renderIndex();
  renderReserve();
  renderMyReservations();
  renderAdminDashboard();
  renderManageHalls();
  renderEditHall();
  renderManageReservations();
  renderLogin();
  renderRegister();
  doLogout();
});