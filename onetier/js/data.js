/**
 * ONETIER Data Layer
 * Đọc dữ liệu từ data/HT1.json … data/LT5.json
 * Skin: img/skins/{username}.png (nếu không có → mc-heads.net)
 */

export const GAME_MODES = [
  { id: "vanilla", name: "vanilla", displayName: "Vanilla", image: "img/vanilla.svg", description: "Classic Minecraft PvP" },
  { id: "uhc", name: "uhc", displayName: "UHC", image: "img/uhc.svg", description: "Ultra Hardcore" },
  { id: "mace", name: "mace", displayName: "Mace", image: "img/mace.svg", description: "Mace combat" },
  { id: "pot", name: "pot", displayName: "Pot", image: "img/pot.svg", description: "Potion PvP" },
  { id: "netherpot", name: "netherpot", displayName: "NetherPot", image: "img/netherpot.svg", description: "Nether potion combat" },
  { id: "sword", name: "sword", displayName: "Sword", image: "img/sword.svg", description: "Sword-only duels" },
  { id: "axe", name: "axe", displayName: "Axe", image: "img/axe.svg", description: "Axe combat" },
  { id: "smp", name: "smp", displayName: "SMP", image: "img/smp.svg", description: "Survival Multiplayer" }
];

export const TIERS = ["HT1", "LT1", "HT2", "LT2", "HT3", "LT3", "HT4", "LT4", "HT5", "LT5"];

export const CONFIG = {
  DISCORD_INVITE_URL: "https://discord.gg/VVtEXeQ3P",
  API_BASE: null
};

/* ---------- Admin-editable store (localStorage) ---------- */
const ADMIN_DATA_KEY = "ot_admin_players_v1";

export function getAdminStore() {
  try {
    const raw = localStorage.getItem(ADMIN_DATA_KEY);
    const obj = raw ? JSON.parse(raw) : null;
    if (!obj || typeof obj !== "object") {
      const empty = {};
      TIERS.forEach((t) => (empty[t] = []));
      return empty;
    }
    TIERS.forEach((t) => {
      if (!Array.isArray(obj[t])) obj[t] = [];
    });
    return obj;
  } catch {
    const empty = {};
    TIERS.forEach((t) => (empty[t] = []));
    return empty;
  }
}

function saveAdminStore(store) {
  localStorage.setItem(ADMIN_DATA_KEY, JSON.stringify(store));
  _cache = null; // bust ranking cache
}

function normalizePlayer(p, tier) {
  const username = String(p.username || "").trim();
  if (!username) return null;
  return {
    username,
    points: Number(p.points) || 0,
    modes: Array.isArray(p.modes)
      ? p.modes.map((m) => String(m).toLowerCase())
      : ["vanilla"],
    tier: tier || p.tier || "LT5",
    skin: skinUrl(username),
    skinFallback: skinFallback(username)
  };
}

/** Merge file JSON + admin localStorage (admin wins on same username+tier) */
function mergeTierData(fileByTier) {
  const admin = getAdminStore();
  const out = {};
  for (const tier of TIERS) {
    const map = new Map();
    for (const p of fileByTier[tier] || []) {
      const n = normalizePlayer(p, tier);
      if (n) map.set(n.username.toLowerCase(), n);
    }
    for (const p of admin[tier] || []) {
      const n = normalizePlayer(p, tier);
      if (n) map.set(n.username.toLowerCase(), n);
    }
    // support admin deletions marker
    const deleted = (admin._deleted || []).map((x) => x.toLowerCase());
    out[tier] = Array.from(map.values()).filter(
      (p) => !deleted.includes(p.username.toLowerCase())
    );
  }
  return out;
}

export function adminListAll() {
  const store = getAdminStore();
  const list = [];
  for (const tier of TIERS) {
    for (const p of store[tier] || []) {
      const n = normalizePlayer(p, tier);
      if (n) list.push(n);
    }
  }
  list.sort((a, b) => a.username.localeCompare(b.username));
  return list;
}

export function adminUpsertPlayer({ username, points, tier, modes }) {
  const u = String(username || "").trim();
  const t = String(tier || "LT5").toUpperCase();
  if (!u) return { ok: false, error: "Thiếu username." };
  if (!TIERS.includes(t)) return { ok: false, error: "Tier không hợp lệ." };
  const store = getAdminStore();
  // remove same username from all tiers first (one primary tier entry)
  for (const tr of TIERS) {
    store[tr] = (store[tr] || []).filter(
      (p) => String(p.username || "").toLowerCase() !== u.toLowerCase()
    );
  }
  // clear from deleted list if re-adding
  store._deleted = (store._deleted || []).filter((x) => x.toLowerCase() !== u.toLowerCase());
  store[t].push({
    username: u,
    points: Number(points) || 0,
    modes: Array.isArray(modes) && modes.length ? modes : ["vanilla"]
  });
  saveAdminStore(store);
  return { ok: true };
}

export function adminDeletePlayer(username) {
  const u = String(username || "").trim().toLowerCase();
  if (!u) return { ok: false, error: "Thiếu username." };
  const store = getAdminStore();
  for (const tr of TIERS) {
    store[tr] = (store[tr] || []).filter(
      (p) => String(p.username || "").toLowerCase() !== u
    );
  }
  if (!store._deleted) store._deleted = [];
  if (!store._deleted.map((x) => x.toLowerCase()).includes(u)) {
    store._deleted.push(String(username).trim());
  }
  saveAdminStore(store);
  return { ok: true };
}


function skinUrl(username) {
  if (!username) return "";
  // Ưu tiên file local; browser sẽ fallback onerror sang mc-heads
  return `img/skins/${username}.png`;
}

function skinFallback(username) {
  return `https://mc-heads.net/avatar/${encodeURIComponent(username)}/64`;
}

let _cache = null;
let _cacheTime = 0;

/** Load all tier JSON files once (cache 3s for easy refresh while editing) */
export async function loadAllTier() {
  const now = Date.now();
  if (_cache && now - _cacheTime < 2000) return _cache;

  const byTier = {};
  await Promise.all(
    TIERS.map(async (tier) => {
      try {
        const res = await fetch(`data/${tier}.json?t=${now}`, { cache: "no-store" });
        if (!res.ok) {
          byTier[tier] = [];
          return;
        }
        const arr = await res.json();
        byTier[tier] = Array.isArray(arr)
          ? arr
              .filter((p) => p && p.username && String(p.username).trim())
              .map((p) => ({
                username: String(p.username).trim(),
                points: Number(p.points) || 0,
                modes: Array.isArray(p.modes) ? p.modes.map((m) => String(m).toLowerCase()) : ["vanilla"],
                tier,
                skin: skinUrl(String(p.username).trim()),
                skinFallback: skinFallback(String(p.username).trim())
              }))
          : [];
      } catch {
        byTier[tier] = [];
      }
    })
  );

  _cache = mergeTierData(byTier);
  _cacheTime = now;
  return _cache;
}

export async function getGameModes() {
  return GAME_MODES;
}

/**
 * Rankings for a mode, optionally filtered by tier.
 * Sorted by points desc.
 */
export async function getRankings(modeId, tierFilter = null) {
  const byTier = await loadAllTier();
  let list = [];

  const tiersToUse = tierFilter ? [tierFilter] : TIERS;

  for (const tier of tiersToUse) {
    const players = byTier[tier] || [];
    for (const p of players) {
      if (p.modes.includes(modeId) || p.modes.includes("*") || p.modes.length === 0) {
        list.push({
          username: p.username,
          points: p.points,
          tier: p.tier,
          skin: p.skin,
          skinFallback: p.skinFallback
        });
      }
    }
  }

  list.sort((a, b) => b.points - a.points || a.username.localeCompare(b.username));
  list = list.map((e, i) => ({ ...e, rank: i + 1 }));
  return list;
}

export async function getPlayers(query = "") {
  const byTier = await loadAllTier();
  const map = new Map();

  for (const tier of TIERS) {
    for (const p of byTier[tier] || []) {
      const key = p.username.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          username: p.username,
          skin: p.skin,
          skinFallback: p.skinFallback,
          overallPoints: 0,
          rankedModes: new Set(),
          highestTier: p.tier,
          tiers: {}
        });
      }
      const row = map.get(key);
      row.overallPoints += p.points;
      p.modes.forEach((m) => row.rankedModes.add(m));
      row.tiers[p.tier] = (row.tiers[p.tier] || 0) + p.points;
      // highest: first in TIERS order wins
      if (TIERS.indexOf(p.tier) < TIERS.indexOf(row.highestTier)) {
        row.highestTier = p.tier;
      }
    }
  }

  let list = Array.from(map.values()).map((p) => ({
    username: p.username,
    skin: p.skin,
    skinFallback: p.skinFallback,
    overallPoints: p.overallPoints,
    rankedModes: p.rankedModes.size,
    highestTier: p.highestTier
  }));

  list.sort((a, b) => b.overallPoints - a.overallPoints || a.username.localeCompare(b.username));
  list = list.map((p, i) => ({ ...p, overallRank: i + 1 }));

  if (query && query.trim()) {
    const q = query.trim().toLowerCase();
    list = list.filter((p) => p.username.toLowerCase().includes(q));
  }
  return list;
}

export async function getPlayer(username) {
  const byTier = await loadAllTier();
  const uname = username.trim();
  const modes = {};
  let overallPoints = 0;
  let skin = skinUrl(uname);
  let skinFallback = skinFallbackFn(uname);
  let found = false;

  for (const tier of TIERS) {
    for (const p of byTier[tier] || []) {
      if (p.username.toLowerCase() !== uname.toLowerCase()) continue;
      found = true;
      skin = p.skin;
      skinFallback = p.skinFallback;
      for (const m of p.modes) {
        modes[m] = { tier, points: p.points, rank: null };
      }
      overallPoints += p.points;
    }
  }

  if (!found) return null;

  // compute rank per mode
  for (const modeId of Object.keys(modes)) {
    const rankings = await getRankings(modeId);
    const entry = rankings.find((r) => r.username.toLowerCase() === uname.toLowerCase());
    if (entry) modes[modeId].rank = entry.rank;
  }

  const players = await getPlayers();
  const self = players.find((p) => p.username.toLowerCase() === uname.toLowerCase());

  return {
    username: self?.username || uname,
    skin,
    skinFallback,
    overallRank: self?.overallRank ?? null,
    overallPoints,
    modes
  };
}

function skinFallbackFn(username) {
  return `https://mc-heads.net/avatar/${encodeURIComponent(username)}/64`;
}

export function getTierClass(tier) {
  if (!tier) return "tier-badge";
  return "tier-badge tier-" + String(tier).toLowerCase();
}

/** CSS class for row honor color by tier */
export function getTierRowClass(tier) {
  if (!tier) return "";
  const t = String(tier).toUpperCase();
  if (t === "HT1" || t === "LT1") return "tier-row-gold";
  if (t === "HT2" || t === "LT2") return "tier-row-silver";
  if (t === "HT3" || t === "LT3") return "tier-row-copper";
  if (t === "HT4" || t === "LT4") return "tier-row-slate";
  if (t === "HT5" || t === "LT5") return "tier-row-violet";
  return "";
}
