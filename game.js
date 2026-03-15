/**
 * Simple Cookie Clicker — core game mechanics
 *
 * Sections:
 *  1. State
 *  2. Buildings (auto-clickers)
 *  3. Upgrades
 *  4. Score helpers
 *  5. Click handling
 *  6. Tick loop (auto-clickers)
 *  7. UI rendering
 *  8. Bootstrap
 */

// ─── 1. State ───────────────────────────────────────────────────────────────

const state = {
  cookies: 0,          // current cookie count
  totalCookies: 0,     // all-time cookies earned (used for unlock thresholds)
  cookiesPerClick: 1,  // base cookies earned per manual click
  clickMultiplier: 1,  // multiplier applied on top of cookiesPerClick
};

// ─── 2. Buildings (auto-clickers) ───────────────────────────────────────────

/**
 * Each building has:
 *   id          – unique string key
 *   name        – display name
 *   emoji       – icon shown on the card
 *   baseCps     – cookies per second produced by ONE of this building
 *   baseCost    – cost of the very first one
 *   costScale   – each subsequent purchase costs  baseCost * costScale^owned
 *   desc        – flavour text
 *   owned       – how many the player owns (mutable)
 */
const BUILDINGS = [
  {
    id: 'cursor',
    name: 'Cursor',
    emoji: '👆',
    baseCps: 0.1,
    baseCost: 15,
    costScale: 1.15,
    desc: 'Autoclicks the cookie for you.',
    owned: 0,
  },
  {
    id: 'grandma',
    name: 'Grandma',
    emoji: '👵',
    baseCps: 0.5,
    baseCost: 100,
    costScale: 1.15,
    desc: 'A kindly old lady who bakes cookies.',
    owned: 0,
  },
  {
    id: 'farm',
    name: 'Cookie Farm',
    emoji: '🌾',
    baseCps: 4,
    baseCost: 1100,
    costScale: 1.15,
    desc: 'Grows cookie plants in a large field.',
    owned: 0,
  },
  {
    id: 'mine',
    name: 'Cookie Mine',
    emoji: '⛏️',
    baseCps: 10,
    baseCost: 12000,
    costScale: 1.15,
    desc: 'Mines deep for cookie ore.',
    owned: 0,
  },
  {
    id: 'factory',
    name: 'Factory',
    emoji: '🏭',
    baseCps: 40,
    baseCost: 130000,
    costScale: 1.15,
    desc: 'Mass-produces cookies on assembly lines.',
    owned: 0,
  },
  {
    id: 'bank',
    name: 'Cookie Bank',
    emoji: '🏦',
    baseCps: 100,
    baseCost: 1400000,
    costScale: 1.15,
    desc: 'Generates cookies through compound interest.',
    owned: 0,
  },
];

// ─── 3. Upgrades ────────────────────────────────────────────────────────────

/**
 * Each upgrade has:
 *   id          – unique string key
 *   name        – display name
 *   desc        – what it does
 *   cost        – one-time cookie cost
 *   unlockAt    – totalCookies needed before this appears
 *   purchased   – boolean (mutable)
 *   apply()     – called once when purchased; mutates state / buildings
 */
const UPGRADES = [
  // ── Click power upgrades ──────────────────────────────────────
  {
    id: 'reinforced_finger',
    name: 'Reinforced Index Finger',
    desc: 'Double your cookies per click.',
    cost: 100,
    unlockAt: 0,
    purchased: false,
    apply() { state.clickMultiplier *= 2; },
  },
  {
    id: 'carpal_cream',
    name: 'Carpal Tunnel Prevention Cream',
    desc: 'Double your cookies per click again.',
    cost: 500,
    unlockAt: 200,
    purchased: false,
    apply() { state.clickMultiplier *= 2; },
  },
  {
    id: 'ambidextrous',
    name: 'Ambidextrous',
    desc: 'Double your cookies per click yet again.',
    cost: 10000,
    unlockAt: 1000,
    purchased: false,
    apply() { state.clickMultiplier *= 2; },
  },
  {
    id: 'mouse_wheel',
    name: 'Mouse Wheel',
    desc: '+5 base cookies per click.',
    cost: 50000,
    unlockAt: 5000,
    purchased: false,
    apply() { state.cookiesPerClick += 5; },
  },
  // ── Building multiplier upgrades ──────────────────────────────
  {
    id: 'grandma_secret',
    name: "Grandma's Secret Formula",
    desc: 'Grandmas produce twice as many cookies.',
    cost: 1000,
    unlockAt: 0,
    purchased: false,
    apply() {
      const b = BUILDINGS.find(b => b.id === 'grandma');
      b.baseCps *= 2;
    },
  },
  {
    id: 'cursor_upgrade',
    name: 'Reinforced Claw',
    desc: 'Cursors produce twice as many cookies.',
    cost: 500,
    unlockAt: 100,
    purchased: false,
    apply() {
      const b = BUILDINGS.find(b => b.id === 'cursor');
      b.baseCps *= 2;
    },
  },
  {
    id: 'better_fertiliser',
    name: 'Better Fertiliser',
    desc: 'Cookie Farms produce twice as many cookies.',
    cost: 10000,
    unlockAt: 2000,
    purchased: false,
    apply() {
      const b = BUILDINGS.find(b => b.id === 'farm');
      b.baseCps *= 2;
    },
  },
  {
    id: 'diamond_pickaxe',
    name: 'Diamond Pickaxe',
    desc: 'Cookie Mines produce twice as many cookies.',
    cost: 120000,
    unlockAt: 15000,
    purchased: false,
    apply() {
      const b = BUILDINGS.find(b => b.id === 'mine');
      b.baseCps *= 2;
    },
  },
  {
    id: 'automation',
    name: 'Full Automation',
    desc: 'Factories produce twice as many cookies.',
    cost: 1300000,
    unlockAt: 150000,
    purchased: false,
    apply() {
      const b = BUILDINGS.find(b => b.id === 'factory');
      b.baseCps *= 2;
    },
  },
  // ── Global multiplier ─────────────────────────────────────────
  {
    id: 'synergy',
    name: 'Cookie Synergy',
    desc: 'All buildings produce 50% more cookies.',
    cost: 500000,
    unlockAt: 50000,
    purchased: false,
    apply() {
      BUILDINGS.forEach(b => { b.baseCps *= 1.5; });
    },
  },
];

// ─── 4. Score helpers ────────────────────────────────────────────────────────

/** Cookies produced per second from all owned buildings. */
function calcCPS() {
  return BUILDINGS.reduce((sum, b) => sum + b.baseCps * b.owned, 0);
}

/** Effective cookies earned per click. */
function calcCPC() {
  return state.cookiesPerClick * state.clickMultiplier;
}

/** Next purchase cost for a building. */
function buildingCost(building) {
  return Math.ceil(building.baseCost * Math.pow(building.costScale, building.owned));
}

/** Human-readable number (e.g. 1.23 million). */
function formatNum(n) {
  if (n < 1000) return Math.floor(n).toLocaleString();
  if (n < 1e6)  return (n / 1e3).toFixed(1) + 'K';
  if (n < 1e9)  return (n / 1e6).toFixed(2) + 'M';
  if (n < 1e12) return (n / 1e9).toFixed(2) + 'B';
  return (n / 1e12).toFixed(2) + 'T';
}

// ─── 5. Click handling ───────────────────────────────────────────────────────

const cookieBtn = document.getElementById('cookie-btn');
const particlesEl = document.getElementById('particles');

function onCookieClick(event) {
  const earned = calcCPC();
  state.cookies += earned;
  state.totalCookies += earned;

  spawnParticle(event, `+${formatNum(earned)}`);
  renderAll();
}

function spawnParticle(event, text) {
  const rect = cookieBtn.getBoundingClientRect();
  const containerRect = particlesEl.getBoundingClientRect();

  // Random spread around click point
  const x = (event.clientX - containerRect.left) + (Math.random() * 30 - 15);
  const y = (event.clientY - containerRect.top)  + (Math.random() * 20 - 10);

  const el = document.createElement('span');
  el.className = 'particle';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top  = `${y}px`;
  particlesEl.appendChild(el);

  // Remove after animation ends (800 ms)
  el.addEventListener('animationend', () => el.remove());
}

cookieBtn.addEventListener('click', onCookieClick);

// ─── 6. Tick loop (auto-clickers) ───────────────────────────────────────────

const TICK_MS = 100; // update every 100 ms for smooth CPS
let lastTick = performance.now();

function tick(now) {
  const delta = (now - lastTick) / 1000; // seconds elapsed
  lastTick = now;

  const cps = calcCPS();
  if (cps > 0) {
    const gained = cps * delta;
    state.cookies += gained;
    state.totalCookies += gained;
  }

  renderStats();           // update counters every tick
  renderUpgrades();        // re-check unlock conditions
  renderBuildings();       // re-evaluate affordability

  requestAnimationFrame(tick);
}

// ─── 7. UI rendering ─────────────────────────────────────────────────────────

const cookieCountEl = document.getElementById('cookie-count');
const cpsDisplayEl  = document.getElementById('cps-display');
const cpcDisplayEl  = document.getElementById('cpc-display');
const upgradesListEl = document.getElementById('upgrades-list');
const buildingsListEl = document.getElementById('buildings-list');

function renderStats() {
  cookieCountEl.textContent = `${formatNum(state.cookies)} cookie${state.cookies !== 1 ? 's' : ''}`;
  cpsDisplayEl.textContent  = `per second: ${formatNum(calcCPS())}`;
  cpcDisplayEl.textContent  = `per click: ${formatNum(calcCPC())}`;
}

// Track DOM nodes keyed by id so we only mutate what changed
const upgradeBtns   = new Map(); // id → <button>
const buildingBtns  = new Map(); // id → <button>

function renderUpgrades() {
  UPGRADES.forEach(upgrade => {
    const visible = !upgrade.purchased && state.totalCookies >= upgrade.unlockAt;

    if (!visible) {
      // Remove from DOM if it was there
      if (upgradeBtns.has(upgrade.id)) {
        upgradeBtns.get(upgrade.id).closest('li').remove();
        upgradeBtns.delete(upgrade.id);
      }
      return;
    }

    if (!upgradeBtns.has(upgrade.id)) {
      // Create card
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.className = 'card-btn';
      btn.innerHTML = `
        <span class="card-name">${upgrade.name}</span>
        <span class="card-desc">${upgrade.desc}</span>
        <span class="card-cost">🍪 ${formatNum(upgrade.cost)}</span>
      `;
      btn.addEventListener('click', () => purchaseUpgrade(upgrade));
      li.appendChild(btn);
      upgradesListEl.appendChild(li);
      upgradeBtns.set(upgrade.id, btn);
    }

    // Update affordability
    const btn = upgradeBtns.get(upgrade.id);
    btn.disabled = state.cookies < upgrade.cost;
  });
}

function renderBuildings() {
  BUILDINGS.forEach(building => {
    if (!buildingBtns.has(building.id)) {
      // Create card
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.className = 'card-btn';
      btn.addEventListener('click', () => purchaseBuilding(building));
      li.appendChild(btn);
      buildingsListEl.appendChild(btn); // append btn directly (no li wrapper needed)
      buildingBtns.set(building.id, btn);
    }

    const btn = buildingBtns.get(building.id);
    const cost = buildingCost(building);
    const cps  = building.baseCps;

    btn.innerHTML = `
      <div class="building-header">
        <span class="card-name">${building.emoji} ${building.name}</span>
        <span class="building-count">${building.owned}</span>
      </div>
      <span class="card-desc">${building.desc} (${cps} CPS each)</span>
      <span class="card-cost">🍪 ${formatNum(cost)}</span>
    `;
    btn.disabled = state.cookies < cost;
  });
}

function renderAll() {
  renderStats();
  renderUpgrades();
  renderBuildings();
}

// ─── Purchase actions ─────────────────────────────────────────────────────────

function purchaseUpgrade(upgrade) {
  if (upgrade.purchased || state.cookies < upgrade.cost) return;

  state.cookies -= upgrade.cost;
  upgrade.purchased = true;
  upgrade.apply();

  // Swap card to "purchased" style then remove after brief delay
  const btn = upgradeBtns.get(upgrade.id);
  if (btn) {
    btn.classList.add('purchased');
    btn.disabled = true;
    setTimeout(() => {
      btn.closest('li')?.remove();
      upgradeBtns.delete(upgrade.id);
    }, 400);
  }

  renderAll();
}

function purchaseBuilding(building) {
  const cost = buildingCost(building);
  if (state.cookies < cost) return;

  state.cookies -= cost;
  building.owned += 1;

  renderAll();
}

// ─── 8. Bootstrap ────────────────────────────────────────────────────────────

renderAll();
requestAnimationFrame(tick);
