/**
 * Client-side auth (static site).
 * Admin credentials are NEVER stored as plaintext — only SHA-256 digests.
 * Note: pure frontend auth can always be bypassed by a determined user;
 * use a real backend for production-grade security.
 */

const SALT = "onetier-static-v1";

/** Precomputed digests — do not reverse-engineer in production without server auth */
const _A = "a66c889afa0238a7638c0a9958ef4dacd554f86cba6279982f921650c03c5d6b";
const _C = "cf05ad8b8b873ea90528ecae88f952b393cda25264a52217d0923786d9cf69d8";

const SESSION_KEY = "ot_sess_v1";
const USERS_KEY = "ot_users_v1";

async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function digestUser(username) {
  return sha256(`${SALT}|user|${String(username).trim().toLowerCase()}`);
}

async function digestCred(username, password) {
  return sha256(
    `${SALT}|${String(username).trim().toLowerCase()}|${password}`
  );
}

function readUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function writeUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !s.u || !s.r) return null;
    return s;
  } catch {
    return null;
  }
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

function setSession(username, role) {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ u: username, r: role, t: Date.now() })
  );
}

export async function login(username, password) {
  const u = String(username || "").trim();
  const p = String(password || "");
  if (!u || !p) return { ok: false, error: "Nhập đầy đủ tên và mật khẩu." };

  const uh = await digestUser(u);
  const ch = await digestCred(u, p);

  // Elevated role check (constant-time-ish compare of digests)
  if (uh === _A && ch === _C) {
    setSession(u, "elevated");
    return { ok: true, role: "elevated", username: u };
  }

  const users = readUsers();
  const found = users.find((x) => x.u.toLowerCase() === u.toLowerCase());
  if (!found) return { ok: false, error: "Sai tên đăng nhập hoặc mật khẩu." };

  const ph = await sha256(`${SALT}|pw|${u.toLowerCase()}|${p}`);
  if (ph !== found.p) return { ok: false, error: "Sai tên đăng nhập hoặc mật khẩu." };

  setSession(found.u, "user");
  return { ok: true, role: "user", username: found.u };
}

export async function register(username, password, password2) {
  const u = String(username || "").trim();
  const p = String(password || "");
  const p2 = String(password2 || "");

  if (!u || u.length < 3) return { ok: false, error: "Tên đăng nhập tối thiểu 3 ký tự." };
  if (!/^[a-zA-Z0-9_]+$/.test(u)) return { ok: false, error: "Tên chỉ gồm chữ, số, gạch dưới." };
  if (p.length < 6) return { ok: false, error: "Mật khẩu tối thiểu 6 ký tự." };
  if (p !== p2) return { ok: false, error: "Mật khẩu nhập lại không khớp." };

  const uh = await digestUser(u);
  if (uh === _A) return { ok: false, error: "Tên đăng nhập không khả dụng." };

  const users = readUsers();
  if (users.some((x) => x.u.toLowerCase() === u.toLowerCase())) {
    return { ok: false, error: "Tên đăng nhập đã tồn tại." };
  }

  const ph = await sha256(`${SALT}|pw|${u.toLowerCase()}|${p}`);
  users.push({ u, p: ph, c: Date.now() });
  writeUsers(users);
  setSession(u, "user");
  return { ok: true, role: "user", username: u };
}

export function isElevated() {
  const s = getSession();
  return !!(s && s.r === "elevated");
}
