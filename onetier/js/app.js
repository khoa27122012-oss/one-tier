import {
  GAME_MODES,
  TIERS,
  CONFIG,
  getRankings,
  getPlayers,
  getPlayer,
  getTierClass,
  getTierRowClass,
  adminListAll,
  adminUpsertPlayer,
  adminDeletePlayer
} from "./data.js";
import {
  login as authLogin,
  register as authRegister,
  getSession,
  clearSession,
  isElevated
} from "./auth.js";

const main = document.getElementById("main");
const globalSearch = document.getElementById("globalSearch");
const menuToggle = document.getElementById("menuToggle");
const mobileNav = document.getElementById("mobileNav");
const discordBtn = document.getElementById("discordBtn");

let currentMode = "vanilla";
let currentTier = null; // null = all tiers
let rankingQuery = "";
let playersQuery = "";

function emptyState(title, desc) {
  return `
    <div class="empty">
      <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
      </svg>
      <div class="empty-title">${title}</div>
      <div class="empty-desc">${desc}</div>
    </div>
  `;
}

function modeStrip(activeId, clickable = true) {
  return `
    <div class="mode-strip" role="tablist" aria-label="Game modes">
      ${GAME_MODES.map(m => `
        <button class="mode-chip ${m.id === activeId ? "active" : ""}"
                data-mode="${m.id}" role="tab" aria-selected="${m.id === activeId}"
                ${clickable ? "" : "disabled"} title="${m.description}">
          <img src="${m.image}" alt="" width="26" height="26" />
          <span>${m.displayName}</span>
        </button>
      `).join("")}
    </div>
  `;
}

function bindModeChips(onSelect) {
  main.querySelectorAll(".mode-chip").forEach(btn => {
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      onSelect(btn.dataset.mode);
    });
  });
}

function setNav(page) {
  document.querySelectorAll(".nav-link").forEach(a => {
    a.classList.toggle("active", a.dataset.page === page);
  });
}


function observeReveals() {
  const nodes = main.querySelectorAll(".reveal, .reveal-left, .reveal-right, .reveal-scale, .section");
  if (!nodes.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add("is-visible");
        io.unobserve(e.target);
      }
    });
  }, { root: null, rootMargin: "0px 0px -5% 0px", threshold: 0.12 });
  nodes.forEach(n => io.observe(n));
}

function setupDiscord() {
  const url = CONFIG.DISCORD_INVITE_URL || "https://discord.gg/VVtEXeQ3P";
  [discordBtn, document.getElementById("ctaDiscord")].forEach(el => {
    if (!el) return;
    el.href = url;
    el.target = "_blank";
    el.rel = "noopener noreferrer";
  });
}

function renderHome() {
  setNav(null);
  main.innerHTML = `
    <section class="hero reveal is-visible">
      <div class="hero-badge">Minecraft PvP · Tier List</div>
      <h1>Xếp hạng PvP<br><span>chuyên nghiệp</span></h1>
      <p class="hero-sub">ONETIER là hệ thống xếp hạng kỹ năng chiến đấu Minecraft. Test công bằng, tier minh bạch, cạnh tranh thật.</p>
      <div class="hero-actions">
        <a href="#/rankings" class="btn-primary">Xem bảng xếp hạng</a>
        <a href="#/players" class="btn-ghost">Danh sách người chơi</a>
      </div>
    </section>

    <section class="section reveal">
      <div class="section-head">
        <div>
          <h2 class="section-title">Game Modes</h2>
          <p class="section-desc">8 chế độ xếp hạng hiện tại</p>
        </div>
      </div>
      ${modeStrip(null, false)}
    </section>

    <section class="section reveal-left">
      <div class="section-head">
        <div>
          <h2 class="section-title">Bảng xếp hạng</h2>
          <p class="section-desc">Dữ liệu sẽ hiển thị khi hệ thống ONETIER được kết nối</p>
        </div>
        <a href="#/rankings" class="section-link">Xem đầy đủ →</a>
      </div>
      <div class="rank-panel">
        ${emptyState("Chưa có dữ liệu xếp hạng", "Hệ thống đang chờ dữ liệu từ ONETIER. Khi có người chơi được test, bảng xếp hạng sẽ xuất hiện tại đây.")}
      </div>
    </section>

    <section class="section reveal">
      <div class="section-head">
        <div>
          <h2 class="section-title">Quy trình Test</h2>
          <p class="section-desc">Cách tham gia và nhận tier trên ONETIER</p>
        </div>
      </div>
      <div class="steps">
        <div class="step"><div class="step-num">01</div><div class="step-title">Tham gia Discord</div><div class="step-desc">Vào server ONETIER để bắt đầu.</div></div>
        <div class="step"><div class="step-num">02</div><div class="step-title">Xác minh tài khoản</div><div class="step-desc">Liên kết Minecraft (Premium hoặc Cracked).</div></div>
        <div class="step"><div class="step-num">03</div><div class="step-title">Chọn Mode</div><div class="step-desc">Vanilla, UHC, Mace, Pot, NetherPot, Sword, Axe, SMP.</div></div>
        <div class="step"><div class="step-num">04</div><div class="step-title">Tham gia Queue</div><div class="step-desc">Đăng ký test với tester chính thức.</div></div>
        <div class="step"><div class="step-num">05</div><div class="step-title">Hoàn thành Test</div><div class="step-desc">Thi đấu theo quy định của mode.</div></div>
        <div class="step"><div class="step-num">06</div><div class="step-title">Nhận Tier</div><div class="step-desc">Kết quả cập nhật lên bảng xếp hạng.</div></div>
      </div>
    </section>

    <section class="section reveal-right">
      <div class="section-head"><div><h2 class="section-title">Câu hỏi thường gặp</h2></div></div>
      <div class="faq-list" id="faqList">
        <div class="faq-item"><button class="faq-q">ONETIER là gì?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button><div class="faq-a">ONETIER là nền tảng xếp hạng Minecraft PvP. Người chơi tham gia test với tester, nhận tier theo từng mode và được xếp hạng công khai.</div></div>
        <div class="faq-item"><button class="faq-q">Tier hoạt động như thế nào?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button><div class="faq-a">Mỗi mode có hệ thống tier riêng từ LT5 đến HT1. Điểm và tier được gán dựa trên kết quả test. Tổng điểm từ các mode quyết định vị trí tổng thể.</div></div>
        <div class="faq-item"><button class="faq-q">Làm sao để được Test?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button><div class="faq-a">Tham gia Discord ONETIER, xác minh tài khoản Minecraft, chọn mode và đăng ký queue. Tester sẽ sắp xếp buổi test.</div></div>
        <div class="faq-item"><button class="faq-q">ONETIER hỗ trợ những Mode nào?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button><div class="faq-a">Vanilla, UHC, Mace, Pot, NetherPot, Sword, Axe và SMP. Không có mode Crystal riêng.</div></div>
        <div class="faq-item"><button class="faq-q">Premium và Cracked có được xếp chung không?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button><div class="faq-a">Có. ONETIER dùng một hệ thống xếp hạng thống nhất cho cả Premium và Cracked. Không tách bảng riêng.</div></div>
        <div class="faq-item"><button class="faq-q">Làm sao để xem Profile?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button><div class="faq-a">Vào trang Người chơi, tìm username hoặc click trực tiếp từ bảng xếp hạng. Profile hiển thị skin, điểm tổng và kết quả từng mode.</div></div>
      </div>
    </section>

    <div class="cta-box reveal-scale">
      <h2>Tham gia cộng đồng ONETIER</h2>
      <p>Theo dõi test, nhận thông báo tier và kết nối với người chơi khác qua Discord.</p>
      <a href="#" id="ctaDiscord" class="btn-primary">Mở Discord</a>
    </div>
  `;

  main.querySelectorAll(".faq-q").forEach(btn => {
    btn.addEventListener("click", () => {
      const item = btn.closest(".faq-item");
      const open = item.classList.contains("open");
      main.querySelectorAll(".faq-item").forEach(i => i.classList.remove("open"));
      if (!open) item.classList.add("open");
    });
  });
  setupDiscord();
  observeReveals();
}

async function renderRankings() {
  setNav("rankings");
  const list = await getRankings(currentMode, currentTier);
  const filtered = rankingQuery.trim()
    ? list.filter(e => e.username.toLowerCase().includes(rankingQuery.trim().toLowerCase()))
    : list;
  const mode = GAME_MODES.find(m => m.id === currentMode);

  const tierButtons = TIERS.map(tier => {
    const active = currentTier === tier ? "is-active" : "";
    return `<button type="button" class="tier-btn ${getTierClass(tier)} ${active}" data-tier="${tier}">${tier}</button>`;
  }).join("");

  main.innerHTML = `
    <div class="page-head reveal is-visible">
      <h1>Bảng xếp hạng</h1>
      <p>Xếp hạng theo từng game mode · ONETIER</p>
    </div>
    ${modeStrip(currentMode)}

    <div class="tier-legend" aria-label="Lọc theo tier">
      <span class="tier-legend-label">Tier</span>
      <button type="button" class="tier-btn tier-all ${currentTier === null ? "is-active" : ""}" data-tier="">Tất cả</button>
      ${tierButtons}
    </div>

    <div class="rank-panel" style="margin-top:4px">
      <div class="rank-toolbar">
        <div class="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input type="search" id="rankingSearch" placeholder="Tìm người chơi trong bảng xếp hạng..." value="${rankingQuery.replace(/"/g,'&quot;')}" autocomplete="off" />
        </div>
        <div class="rank-meta">${mode?.displayName || ""}${currentTier ? " · " + currentTier : ""} · ${filtered.length} người chơi</div>
      </div>
      ${filtered.length === 0
        ? emptyState(
            rankingQuery ? "Không tìm thấy người chơi" : (currentTier ? "Chưa có người chơi ở " + currentTier : "Chưa có dữ liệu xếp hạng"),
            rankingQuery
              ? "Thử tìm với từ khóa khác hoặc xóa bộ lọc."
              : "Điền username vào file data/" + (currentTier || "HT1") + ".json và đặt skin vào img/skins/ rồi F5."
          )
        : filtered.map(e => {
            const honor = getTierRowClass(e.tier);
            const top = e.rank <= 3 ? "r" + e.rank : "";
            const skinSrc = e.skin || e.skinFallback || "";
            const fb = e.skinFallback || "";
            return `
            <div class="rank-row ${top} ${honor}" data-username="${e.username}">
              <div class="rank-num">#${e.rank}</div>
              <img class="skin" src="${skinSrc}" alt="" width="32" height="32" loading="lazy"
                   data-fallback="${fb}"
                   onerror="if(this.dataset.fallback && this.src!==this.dataset.fallback){this.src=this.dataset.fallback;}else{this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2232%22 height=%2232%22%3E%3Crect fill=%22%23101017%22 width=%2232%22 height=%2232%22/%3E%3C/svg%3E';}" />
              <div class="uname">${e.username}</div>
              <div class="pts">${e.points}<small>pts</small></div>
              <div class="${getTierClass(e.tier)}">${e.tier || "—"}</div>
            </div>`;
          }).join("")
      }
    </div>
  `;

  bindModeChips(mode => {
    currentMode = mode;
    rankingQuery = "";
    history.replaceState(null, "", "#/rankings?mode=" + mode + (currentTier ? "&tier=" + currentTier : ""));
    renderRankings();
  });

  main.querySelectorAll(".tier-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const t = btn.dataset.tier;
      currentTier = t ? t : null;
      rankingQuery = "";
      const q = "#/rankings?mode=" + currentMode + (currentTier ? "&tier=" + currentTier : "");
      history.replaceState(null, "", q);
      renderRankings();
    });
  });

  const searchEl = document.getElementById("rankingSearch");
  if (searchEl) {
    searchEl.addEventListener("input", e => {
      rankingQuery = e.target.value;
      renderRankings();
    });
  }

  main.querySelectorAll(".rank-row[data-username]").forEach(row => {
    row.addEventListener("click", () => {
      location.hash = "#/player/" + encodeURIComponent(row.dataset.username);
    });
  });
}

async function renderPlayers() {
  setNav("players");
  const list = await getPlayers(playersQuery);

  main.innerHTML = `
    <div class="page-head reveal is-visible">
      <h1>Người chơi</h1>
      <p>Danh sách tất cả người chơi đã được xếp hạng trên ONETIER</p>
    </div>
    <div class="rank-toolbar" style="margin-bottom:16px;padding:0;border:none">
      <div class="search-box" style="flex:1;max-width:340px">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        <input type="search" id="playersSearch" placeholder="Tìm người chơi..." value="${playersQuery.replace(/"/g,'&quot;')}" autocomplete="off" style="width:100%" />
      </div>
      <div class="rank-meta">${list.length} người chơi</div>
    </div>
    ${list.length === 0
      ? '<div class="rank-panel">' + emptyState(
          playersQuery ? "Không tìm thấy người chơi" : "Chưa có dữ liệu người chơi",
          playersQuery
            ? "Thử tìm với username khác."
            : "Điền username vào data/HT1.json … LT5.json và đặt skin vào img/skins/ rồi F5."
        ) + '</div>'
      : '<div class="player-grid">' + list.map(p => `
            <div class="player-card" data-username="${p.username}">
              <img class="skin" src="${p.skin || p.skinFallback || ''}" alt="" width="40" height="40" loading="lazy"
                   data-fallback="${p.skinFallback || ''}"
                   onerror="if(this.dataset.fallback && this.src!==this.dataset.fallback){this.src=this.dataset.fallback;}else{this.onerror=null;this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2240%22%3E%3Crect fill=%22%23101017%22 width=%2240%22 height=%2240%22/%3E%3C/svg%3E';}" />
              <div class="pc-info">
                <div class="pc-name">${p.username}</div>
                <div class="pc-meta">
                  <span>#${p.overallRank ?? "—"}</span>
                  <span>${p.overallPoints ?? 0} pts</span>
                  <span>${p.rankedModes ?? 0} modes</span>
                </div>
              </div>
            </div>
          `).join("") + '</div>'
    }
  `;

  const searchEl = document.getElementById("playersSearch");
  if (searchEl) {
    searchEl.addEventListener("input", e => {
      playersQuery = e.target.value;
      renderPlayers();
    });
  }

  main.querySelectorAll(".player-card[data-username]").forEach(card => {
    card.addEventListener("click", () => {
      location.hash = "#/player/" + encodeURIComponent(card.dataset.username);
    });
  });
}

async function renderProfile(username) {
  setNav(null);
  const player = await getPlayer(username);

  if (!player) {
    main.innerHTML = `
      <div class="page-head">
        <h1>Không tìm thấy</h1>
        <p>Người chơi "${username}" chưa có dữ liệu trên ONETIER.</p>
      </div>
      <a href="#/players" class="btn-ghost">← Quay lại danh sách</a>
    `;
    return;
  }

  const modeResults = GAME_MODES.map(m => {
    const r = player.modes && player.modes[m.id];
    if (!r) {
      return `
        <div class="mode-res">
          <img src="${m.image}" alt="" width="24" height="24" />
          <div>
            <div class="mr-name">${m.displayName}</div>
            <div class="mr-row"><span style="font-size:12px;color:var(--text-3)">Chưa có kết quả</span></div>
          </div>
        </div>
      `;
    }
    return `
      <div class="mode-res">
        <img src="${m.image}" alt="" width="24" height="24" />
        <div>
          <div class="mr-name">${m.displayName}</div>
          <div class="mr-row">
            <span class="${getTierClass(r.tier)}">${r.tier}</span>
            <span class="mr-pts">${r.points} pts</span>
            <span style="font-size:12px;color:var(--text-3)">#${r.rank}</span>
          </div>
        </div>
      </div>
    `;
  }).join("");

  main.innerHTML = `
    <div class="profile-top">
      <img class="profile-skin" src="${player.skin || player.skinFallback || ''}" alt="${player.username}"
           data-fallback="${player.skinFallback || ''}"
           onerror="if(this.dataset.fallback && this.src!==this.dataset.fallback){this.src=this.dataset.fallback;}else{this.onerror=null;this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2296%22 height=%2296%22%3E%3Crect fill=%22%23101017%22 width=%2296%22 height=%2296%22/%3E%3C/svg%3E';}" />
      <div>
        <h1>${player.username}</h1>
        <div class="profile-stats">
          <div class="ps-item">
            <span class="ps-label">Overall Rank</span>
            <span class="ps-value">#${player.overallRank ?? "—"}</span>
          </div>
          <div class="ps-item">
            <span class="ps-label">Overall Points</span>
            <span class="ps-value">${player.overallPoints ?? 0}</span>
          </div>
        </div>
      </div>
    </div>
    <h2 class="section-title" style="margin-bottom:14px">Kết quả theo Mode</h2>
    <div class="mode-results">${modeResults}</div>
  `;
}



function renderAdmin() {
  if (!isElevated()) {
    main.innerHTML = `
      <div class="page-head">
        <h1>Không có quyền</h1>
        <p>Cần đăng nhập tài khoản quản trị.</p>
      </div>
      <a href="#/auth" class="btn-primary">Đăng nhập</a>
    `;
    return;
  }
  setNav(null);
  const players = adminListAll();
  const modeChecks = GAME_MODES.map(m => `
    <label class="admin-check">
      <input type="checkbox" name="modes" value="${m.id}" ${m.id === "vanilla" ? "checked" : ""} />
      ${m.displayName}
    </label>
  `).join("");

  main.innerHTML = `
    <div class="page-head reveal is-visible">
      <h1>Quản trị ONETIER</h1>
      <p>Thêm · sửa · xóa người chơi (lưu trên trình duyệt này)</p>
    </div>

    <div class="admin-grid">
      <section class="admin-panel reveal is-visible">
        <h2 class="section-title" id="adminFormTitle">Thêm người chơi</h2>
        <form id="adminForm" class="admin-form">
          <input type="hidden" name="editing" value="" />
          <label class="auth-label">Username Minecraft
            <input class="auth-input" name="username" required maxlength="24" pattern="[A-Za-z0-9_]+" placeholder="Steve" />
          </label>
          <label class="auth-label">Points
            <input class="auth-input" name="points" type="number" min="0" max="9999" value="0" required />
          </label>
          <label class="auth-label">Tier
            <select class="auth-input" name="tier" required>
              ${TIERS.map(tr => `<option value="${tr}">${tr}</option>`).join("")}
            </select>
          </label>
          <div class="auth-label">Modes
            <div class="admin-modes">${modeChecks}</div>
          </div>
          <p class="auth-error" id="adminError" hidden></p>
          <div class="admin-form-actions">
            <button type="submit" class="btn-primary" id="adminSubmit">Lưu người chơi</button>
            <button type="button" class="btn-ghost" id="adminReset" hidden>Hủy sửa</button>
          </div>
        </form>
      </section>

      <section class="admin-panel reveal is-visible">
        <h2 class="section-title">Danh sách (${players.length})</h2>
        <div class="admin-list" id="adminList">
          ${players.length === 0
            ? `<div class="empty-state" style="padding:24px">Chưa có người chơi. Thêm ở form bên trái.</div>`
            : players.map(p => `
              <div class="admin-row" data-username="${p.username}">
                <img class="skin" src="${p.skin}" data-fallback="${p.skinFallback}" width="32" height="32" alt=""
                     onerror="if(this.dataset.fallback&&this.src!==this.dataset.fallback){this.src=this.dataset.fallback;}" />
                <div class="admin-row-info">
                  <div class="uname">${p.username}</div>
                  <div class="pc-meta">
                    <span class="${getTierClass(p.tier)}">${p.tier}</span>
                    <span>${p.points} pts</span>
                    <span>${(p.modes||[]).join(", ")}</span>
                  </div>
                </div>
                <button type="button" class="admin-edit" data-edit="${p.username}" title="Sửa">Sửa</button>
                <button type="button" class="admin-del" data-del="${p.username}" title="Xóa" aria-label="Xóa">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>
                  </svg>
                </button>
              </div>
            `).join("")}
        </div>
      </section>
    </div>
  `;

  const form = document.getElementById("adminForm");
  const err = document.getElementById("adminError");
  const title = document.getElementById("adminFormTitle");
  const resetBtn = document.getElementById("adminReset");

  function fillForm(p) {
    form.username.value = p.username;
    form.username.readOnly = true;
    form.points.value = p.points;
    form.tier.value = p.tier;
    form.editing.value = p.username;
    form.querySelectorAll('input[name="modes"]').forEach(cb => {
      cb.checked = (p.modes || []).includes(cb.value);
    });
    title.textContent = "Sửa người chơi";
    resetBtn.hidden = false;
  }

  function clearForm() {
    form.reset();
    form.username.readOnly = false;
    form.editing.value = "";
    form.querySelectorAll('input[name="modes"]').forEach(cb => {
      cb.checked = cb.value === "vanilla";
    });
    title.textContent = "Thêm người chơi";
    resetBtn.hidden = true;
    err.hidden = true;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const modes = Array.from(form.querySelectorAll('input[name="modes"]:checked')).map(c => c.value);
    const res = adminUpsertPlayer({
      username: form.username.value,
      points: form.points.value,
      tier: form.tier.value,
      modes
    });
    if (!res.ok) {
      err.textContent = res.error;
      err.hidden = false;
      return;
    }
    renderAdmin();
  });

  resetBtn.addEventListener("click", clearForm);

  main.querySelectorAll("[data-edit]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const name = btn.dataset.edit;
      const p = players.find(x => x.username === name);
      if (p) fillForm(p);
    });
  });

  main.querySelectorAll("[data-del]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const name = btn.dataset.del;
      if (!confirm("Xóa " + name + " khỏi danh sách?")) return;
      adminDeletePlayer(name);
      renderAdmin();
    });
  });
}

function renderAuth(mode) {
  setNav(null);
  const tab = mode === "register" ? "register" : "login";
  const session = getSession();

  if (session) {
    main.innerHTML = `
      <div class="page-head reveal is-visible">
        <h1>Tài khoản</h1>
        <p>Bạn đã đăng nhập</p>
      </div>
      <div class="auth-card reveal is-visible">
        <div class="auth-user">
          <div class="auth-user-name">${session.u}</div>
          <div class="auth-user-role">${session.r === "elevated" ? "Quản trị" : "Thành viên"}</div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px">
          ${session.r === "elevated" ? '<a href="#/admin" class="btn-primary">Trang quản trị</a>' : ""}
          <button type="button" class="btn-primary" id="btnLogout">Đăng xuất</button>
          <a href="#/rankings" class="btn-ghost">Về bảng xếp hạng</a>
        </div>
      </div>
    `;
    document.getElementById("btnLogout")?.addEventListener("click", () => {
      clearSession();
      updateAuthNav();
      location.hash = "#/auth";
    });
    return;
  }

  main.innerHTML = `
    <div class="page-head reveal is-visible">
      <h1>${tab === "register" ? "Đăng ký" : "Đăng nhập"}</h1>
      <p>${tab === "register" ? "Tạo tài khoản ONETIER mới" : "Đăng nhập để quản lý tài khoản"}</p>
    </div>
    <div class="auth-card reveal is-visible">
      <div class="auth-tabs">
        <button type="button" class="auth-tab ${tab === "login" ? "is-active" : ""}" data-tab="login">Đăng nhập</button>
        <button type="button" class="auth-tab ${tab === "register" ? "is-active" : ""}" data-tab="register">Đăng ký</button>
      </div>
      <form id="authForm" class="auth-form" autocomplete="on">
        <label class="auth-label">Tên đăng nhập
          <input class="auth-input" name="username" type="text" required minlength="3" maxlength="24" autocomplete="username" />
        </label>
        <label class="auth-label">Mật khẩu
          <input class="auth-input" name="password" type="password" required minlength="6" autocomplete="${tab === "login" ? "current-password" : "new-password"}" />
        </label>
        ${tab === "register" ? `
        <label class="auth-label">Nhập lại mật khẩu
          <input class="auth-input" name="password2" type="password" required minlength="6" autocomplete="new-password" />
        </label>` : ""}
        <p class="auth-error" id="authError" hidden></p>
        <button type="submit" class="btn-primary auth-submit">${tab === "register" ? "Tạo tài khoản" : "Đăng nhập"}</button>
      </form>
    </div>
  `;

  main.querySelectorAll(".auth-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      location.hash = btn.dataset.tab === "register" ? "#/auth/register" : "#/auth";
    });
  });

  const form = document.getElementById("authForm");
  const errEl = document.getElementById("authError");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const username = fd.get("username");
    const password = fd.get("password");
    const password2 = fd.get("password2");
    errEl.hidden = true;
    const btn = form.querySelector(".auth-submit");
    btn.disabled = true;
    try {
      const res = tab === "register"
        ? await authRegister(username, password, password2)
        : await authLogin(username, password);
      if (!res.ok) {
        errEl.textContent = res.error || "Thất bại.";
        errEl.hidden = false;
        btn.disabled = false;
        return;
      }
      updateAuthNav();
      location.hash = "#/";
    } catch (err) {
      errEl.textContent = "Lỗi hệ thống. Thử lại.";
      errEl.hidden = false;
      btn.disabled = false;
    }
  });
}

function updateAuthNav() {
  const el = document.getElementById("authNavBtn");
  if (!el) return;
  const s = getSession();
  if (s) {
    el.textContent = s.r === "elevated" ? "Admin" : s.u;
    el.href = s.r === "elevated" ? "#/admin" : "#/auth";
    el.title = s.r === "elevated" ? "Quản trị" : "Tài khoản";
  } else {
    el.textContent = "Đăng nhập";
    el.href = "#/auth";
    el.title = "Đăng nhập";
  }
}

function router() {
  const hash = location.hash.slice(1) || "/";
  const [path, query] = hash.split("?");
  const parts = path.split("/").filter(Boolean);

  if (parts[0] === "player" && parts[1]) {
    renderProfile(decodeURIComponent(parts[1]));
  } else if (parts[0] === "admin") {
    renderAdmin();
  } else if (parts[0] === "auth") {
    renderAuth(parts[1] === "register" ? "register" : "login");
  } else if (parts[0] === "players") {
    playersQuery = "";
    renderPlayers();
  } else if (parts[0] === "rankings") {
    if (query) {
      const params = new URLSearchParams(query);
      const m = params.get("mode");
      if (m && GAME_MODES.some(g => g.id === m)) currentMode = m;
      const tr = params.get("tier");
      if (tr && TIERS.includes(tr.toUpperCase())) currentTier = tr.toUpperCase();
      else if (params.has("tier") && !tr) currentTier = null;
    }
    rankingQuery = "";
    renderRankings();
  } else {
    renderHome();
  }

  if (mobileNav) mobileNav.hidden = true;
  if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
  window.scrollTo(0, 0);
}

if (globalSearch) {
  globalSearch.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      playersQuery = globalSearch.value;
      location.hash = "#/players";
      setTimeout(() => {
        const el = document.getElementById("playersSearch");
        if (el) { el.value = playersQuery; el.dispatchEvent(new Event("input")); }
      }, 40);
    }
  });
}

if (menuToggle) {
  menuToggle.addEventListener("click", () => {
    const open = mobileNav.hidden;
    mobileNav.hidden = !open;
    menuToggle.setAttribute("aria-expanded", String(open));
  });
}

window.addEventListener("hashchange", router);
window.addEventListener("DOMContentLoaded", () => {
  setupDiscord();
  updateAuthNav();
  router();
});

if (!location.hash) location.hash = "#/";
