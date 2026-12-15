const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Загрузка твоих файлов из корня репозитория
const assets = { bg: new Image(), rapper: new Image(), mic: new Image() };
assets.bg.src = "bg-studio.webp";
assets.rapper.src = "rapper.png";
assets.mic.src = "mic.png";

let state = JSON.parse(localStorage.getItem("rapStarFullV2")) || {
  money: 0,
  gold: 10,
  fans: 0,
  energy: 30,
  micLevel: 1,
  clickPower: 1,
  chapter: 1,
  stage: 1,
  upgrades: [
    { id: 0, cat: "crib", name: "Улучшить МИКРОФОН", desc: "+$2 к клику", cost: 15, val: 2, level: 1 },
    { id: 1, cat: "crib", name: "Звукоизоляция студии", desc: "+$5/сек", cost: 50, val: 5, level: 0 },
    { id: 2, cat: "crib", name: "Спорткар у входа", desc: "+$25/сек и +50 фанатов", cost: 300, val: 25, level: 0 },
    { id: 3, cat: "music", name: "Записать уличный микстейп", desc: "+$12/сек роялти", cost: 120, val: 12, level: 0 },
    { id: 4, cat: "music", name: "Клип на YouTube", desc: "+$80/сек роялти", cost: 800, val: 80, level: 0 },
    { id: 5, cat: "style", name: "Золотая цепь с кулоном", desc: "+10 к клику", cost: 200, val: 10, level: 0 },
    { id: 6, cat: "style", name: "Кроссовки Jordan & Худи", desc: "+35 к клику", cost: 900, val: 35, level: 0 },
    { id: 7, cat: "girls", name: "Познакомиться с моделью", desc: "+100/сек хайпа", cost: 1500, val: 100, level: 0 }
  ]
};

let particles = [];
let tapPop = 0;
let animTime = 0;
let activeTab = null;

function resize() {
  canvas.width = window.innerWidth * window.devicePixelRatio;
  canvas.height = window.innerHeight * window.devicePixelRatio;
}
window.addEventListener("resize", resize);
resize();

// Тап по экрану (сцена)
canvas.addEventListener("pointerdown", (e) => {
  const mult = state.energy >= 100 ? 2 : 1;
  const gain = state.clickPower * mult;
  state.money += gain;
  state.fans += Math.ceil(gain * 0.3);
  state.energy = Math.min(100, state.energy + 3);
  tapPop = 1; // Импульс прыжка персонажа

  const dpr = window.devicePixelRatio;
  particles.push({
    x: e.clientX * dpr,
    y: e.clientY * dpr,
    text: `+$${formatNum(gain)}`,
    emoji: Math.random() > 0.5 ? "💵" : "🎵",
    alpha: 1
  });
  updateUI();
});

// АНИМАЦИОННЫЙ ЦИКЛ (60 FPS)
function renderLoop() {
  animTime += 0.08;
  tapPop *= 0.85;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 1. Фон на весь экран
  if (assets.bg.complete && assets.bg.naturalWidth > 0) {
    const scale = Math.max(canvas.width / assets.bg.width, canvas.height / assets.bg.height);
    const w = assets.bg.width * scale;
    const h = assets.bg.height * scale;
    ctx.drawImage(assets.bg, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  }

  // 2. Живая анимация рэпера (качает в такт биту + подпрыгивает при тапе)
  if (assets.rapper.complete && assets.rapper.naturalWidth > 0) {
    const baseSize = Math.min(canvas.width, canvas.height) * 0.72;
    const bounceY = Math.sin(animTime * 1.5) * 8 - (tapPop * 22);
    const tilt = Math.sin(animTime * 0.75) * 0.035; // Лёгкий наклон корпуса
    const squashX = 1 + tapPop * 0.06;
    const squashY = 1 - tapPop * 0.05;

    const cx = canvas.width * 0.48;
    const cy = canvas.height * 0.88 + bounceY;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.scale(squashX, squashY);
    ctx.drawImage(assets.rapper, -baseSize / 2, -baseSize, baseSize, baseSize);
    ctx.restore();
  }

  // 3. Микрофон перед рэпером (вибрирует при клике)
  if (assets.mic.complete && assets.mic.naturalWidth > 0) {
    const micSize = Math.min(canvas.width, canvas.height) * 0.24 * (1 + tapPop * 0.15);
    const micX = canvas.width * 0.62;
    const micY = canvas.height * 0.62 + Math.sin(animTime * 1.5) * 4;
    ctx.drawImage(assets.mic, micX, micY, micSize, micSize);
  }

  // 4. Вылетающие деньги и ноты
  const dpr = window.devicePixelRatio;
  particles.forEach((p, i) => {
    p.y -= 3.5 * dpr;
    p.alpha -= 0.022;
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.font = `900 ${22 * dpr}px sans-serif`;
    ctx.fillStyle = "#4ade80";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 4 * dpr;
    ctx.strokeText(`${p.emoji} ${p.text}`, p.x - 30 * dpr, p.y);
    ctx.fillText(`${p.emoji} ${p.text}`, p.x - 30 * dpr, p.y);
    ctx.globalAlpha = 1;
    if (p.alpha <= 0) particles.splice(i, 1);
  });

  requestAnimationFrame(renderLoop);
}
renderLoop();

// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
function formatNum(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(1) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return Math.floor(n);
}

function getCPS() {
  const mult = state.energy >= 100 ? 2 : 1;
  return state.upgrades.reduce((s, u) => u.cat !== "style" && u.id !== 0 ? s + u.val * u.level : s, 0) * mult;
}

window.buyItem = function(id) {
  const u = state.upgrades.find(x => x.id === id);
  if (state.money >= u.cost) {
    state.money -= u.cost;
    u.level++;
    if (u.id === 0) {
      state.micLevel++;
      state.clickPower += u.val;
    } else if (u.cat === "style") {
      state.clickPower += u.val;
    }
    u.cost = Math.ceil(u.cost * 1.45);
    renderDrawer(activeTab);
    updateUI();
  }
};

// УПРАВЛЕНИЕ ВКЛАДКАМИ МЕНЮ
const tabTitles = {
  crib: "🏠 Студия и Недвижимость",
  music: "📻 Музыка и Клипы",
  style: "👕 Гардероб и Флекс",
  battle: "👄 Рэп-Баттлы на районе",
  girls: "👩 Окружение и Свидания"
};

function renderDrawer(tab) {
  const body = document.getElementById("drawerBody");
  if (tab === "battle") {
    body.innerHTML = `
      <div class="item-card">
        <div>
          <h4>🥊 Баттл с местным MC</h4>
          <p>Шанс победы 65% • Награда: +$${formatNum(Math.max(100, state.money * 0.3))} и +50 фанатов</p>
        </div>
        <button class="action-btn" onclick="startBattle()">БАТТЛ!</button>
      </div>
    `;
    return;
  }

  const items = state.upgrades.filter(u => u.cat === tab);
  body.innerHTML = items.map(u => `
    <div class="item-card">
      <div>
        <h4>${u.name} <span style="color:#facc15">(Ур. ${u.level})</span></h4>
        <p>${u.desc}</p>
      </div>
      <button class="action-btn" ${state.money < u.cost ? "disabled" : ""} onclick="buyItem(${u.id})">
        $${formatNum(u.cost)}
      </button>
    </div>
  `).join("");
}

window.startBattle = function() {
  if (Math.random() < 0.65) {
    const win = Math.floor(Math.max(100, state.money * 0.3));
    state.money += win;
    state.fans += 50;
    alert(`🔥 Ты разнёс соперника! Награда: +$${formatNum(win)}`);
  } else {
    alert("💀 Соперник оказался сильнее, прокачай стиль и микрофон!");
  }
  updateUI();
};

document.querySelectorAll(".nav-item").forEach(btn => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    const drawer = document.getElementById("drawer");
    if (activeTab === tab && drawer.classList.contains("open")) {
      drawer.classList.remove("open");
      btn.classList.remove("active");
      activeTab = null;
    } else {
      document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      activeTab = tab;
      document.getElementById("drawerTitle").textContent = tabTitles[tab];
      renderDrawer(tab);
      drawer.classList.add("open");
    }
  });
});

document.getElementById("closeDrawer").addEventListener("click", () => {
  document.getElementById("drawer").classList.remove("open");
  document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
  activeTab = null;
});

// Быстрые боковые кнопки
document.getElementById("btnMicQuick").addEventListener("click", () => buyItem(0));
document.getElementById("btnStats").addEventListener("click", () => {
  document.querySelector('[data-tab="music"]').click();
});
document.getElementById("questBox").addEventListener("click", () => {
  const target = state.chapter * 10;
  if (state.micLevel >= target) {
    state.chapter++;
    state.gold += 5;
    alert(`🎉 Глава пройдена! Награда: +5 золотых слитков!`);
    updateUI();
  } else {
    buyItem(0);
  }
});

function updateUI() {
  document.getElementById("money").textContent = formatNum(state.money);
  document.getElementById("gold").textContent = state.gold;
  document.getElementById("cps").textContent = formatNum(getCPS()) + "/S";
  document.getElementById("fans").textContent = formatNum(state.fans);
  document.getElementById("energyFill").style.width = state.energy + "%";

  // Обновление квеста Главы
  const target = state.chapter * 10;
  const pct = Math.min(100, (state.micLevel / target) * 100);
  document.getElementById("chapterTitle").textContent = `Глава ${state.chapter}-${state.stage}`;
  document.getElementById("questDesc").textContent = state.micLevel >= target
    ? "Нажми, чтобы забрать +5 🟨!"
    : `Улучшите МИКРОФОН до ур. ${target}`;
  document.getElementById("questProgressText").textContent = `${Math.min(state.micLevel, target)}/${target}`;
  document.getElementById("questFill").style.width = pct + "%";

  if (activeTab) renderDrawer(activeTab);
}

// Пассивный доход и спад энергии
setInterval(() => {
  const cps = getCPS();
  if (cps > 0) {
    state.money += cps / 10;
    state.fans += (cps / 10) * 0.15;
  }
  if (state.energy > 0) state.energy = Math.max(0, state.energy - 0.8);
  updateUI();
}, 100);

setInterval(() => localStorage.setItem("rapStarFullV2", JSON.stringify(state)), 3000);
updateUI();
if (Math.random() < 0.65) {
state.money += win;
state.fans += 60;
state.energy = 100;
alert(🔥 ПОБЕДА В БАТТЛЕ!\nТы зачитал огненный фристайл: +$${formatNum(win)}, +60 фанатов и MAX Хайп!);
} else {
alert("💀 Соперник перечитал тебя! Прокачай стиль и микрофон во вкладках 👕 и 🏠.");
}
updateTopHUD();
};
window.toggleMusic = function() {
initAudio();
musicOn = !musicOn;
openDrawer("settings", true);
};
window.resetSave = function() {
localStorage.removeItem("rapStarFullV3");
state = JSON.parse(JSON.stringify(defaultState));
updateTopHUD();
openDrawer("settings", true);
};
// --- ОТКРЫТИЕ И ОБНОВЛЕНИЕ МЕНЮ ---
const drawer = document.getElementById("drawer");
const drawerTitle = document.getElementById("drawerTitle");
const drawerBody = document.getElementById("drawerBody");
const titlesMap = {
crib: "🏠 Студия и Недвижимость",
music: "📻 Треки, Клипы и Альбомы",
style: "👕 Гардероб и Флекс",
battle: "👄 Уличные Рэп-Баттлы",
girls: "👩 Окружение и Свидания",
tasks: "📋 Задания Главы",
map: "🗺️ Локации города",
settings: "⚙️ Настройки игры"
};
function openDrawer(mode, keepOpen = false) {
initAudio();
if (!keepOpen && currentDrawerMode === mode && drawer.classList.contains("open")) {
closeDrawer();
return;
}
currentDrawerMode = mode;
drawerTitle.textContent = titlesMap[mode] || "Меню";
// Подсветка активной нижней кнопки
document.querySelectorAll(".nav-item").forEach(btn => {
btn.classList.toggle("active", btn.dataset.tab === mode);
});
if (mode === "battle") {
drawerBody.innerHTML = `


🥊 Баттл 1 на 1 на районе
Шанс победы 65% • Награда: +$${formatNum(Math.max(150, state.money * 0.35))} и +60 фанатов
БАТТЛ!

; } else if (mode === "tasks") { const target = state.chapter * 10; const done = state.micLevel >= target; drawerBody.innerHTML = 


Глава ${state.chapter}-${state.stage}: Прокачка звука
Улучшите МИКРОФОН до ур. \({target} (Сейчас: \){state.micLevel}/${target})
<button class="action-btn" ${!done ? "disabled" : ""} onclick="claimQuest()">
${done ? "Забрать +5 🟨" : "В процессе"}


; } else if (mode === "map") { drawerBody.innerHTML = 

📍 Подвальная студия (Текущая)Твоя стартовая точка. Доход: x1
Открыто


🏙️ Студия в центре ДетройтаТребуется: 5,000 фанатов
Скоро

; } else if (mode === "settings") { drawerBody.innerHTML = 

🎵 Фоновый хип-хоп битВключить или выключить музыку в игре
${musicOn ? "ВКЛ 🔊" : "ВЫКЛ 🔇"}


🗑️ Сбросить прогрессНачать карьеру рэпера с самого начала
Сброс

; } else { // Вкладки с покупками (crib, music, style, girls) const items = state.upgrades.filter(u => u.cat === mode); drawerBody.innerHTML = items.map(u => 


${u.name} (Ур. ${u.level})
${u.desc}
<button class="action-btn" ${state.money < u.cost ? "disabled" : ""} onclick="buyItem(${u.id})">
$${formatNum(u.cost)}


`).join("");
}
drawer.classList.add("open");
}
function closeDrawer() {
drawer.classList.remove("open");
document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
currentDrawerMode = null;
}
function refreshDrawerButtons() {
if (!currentDrawerMode) return;
const cards = drawerBody.querySelectorAll("[data-upgrade-id]");
cards.forEach(card => {
const id = Number(card.dataset.upgradeId);
const u = state.upgrades.find(x => x.id === id);
const btn = card.querySelector("button");
if (u && btn) btn.disabled = state.money < u.cost;
});
}
window.claimQuest = function() {
const target = state.chapter * 10;
if (state.micLevel >= target) {
state.chapter++;
state.gold += 5;
updateTopHUD();
openDrawer("tasks", true);
}
};
// Привязка всех кнопок интерфейса
document.querySelectorAll(".nav-item").forEach(btn => {
btn.addEventListener("click", (e) => {
e.stopPropagation();
openDrawer(btn.dataset.tab);
});
});
document.getElementById("closeDrawer").addEventListener("click", (e) => {
e.stopPropagation();
closeDrawer();
});
document.getElementById("btnTasks").addEventListener("click", () => openDrawer("tasks"));
document.getElementById("questBox").addEventListener("click", () => openDrawer("tasks"));
document.getElementById("btnMap").addEventListener("click", () => openDrawer("map"));
document.getElementById("btnSettings").addEventListener("click", () => openDrawer("settings"));
document.getElementById("btnMicQuick").addEventListener("click", () => buyItem(0));
document.getElementById("btnStats").addEventListener("click", () => openDrawer("music"));
// --- ОБНОВЛЕНИЕ ВЕРХНЕГО ИНТЕРФЕЙСА ---
function updateTopHUD() {
document.getElementById("money").textContent = "$" + formatNum(state.money);
document.getElementById("gold").textContent = state.gold;
document.getElementById("cps").textContent = "$" + formatNum(getCPS()) + "/сек";
document.getElementById("fans").textContent = formatNum(state.fans) + " фанатов";
document.getElementById("energyFill").style.width = state.energy + "%";
const target = state.chapter * 10;
const pct = Math.min(100, (state.micLevel / target) * 100);
document.getElementById("chapterTitle").textContent = Глава ${state.chapter}-${state.stage};
document.getElementById("questDesc").textContent = state.micLevel >= target
? "Готово! Нажми, чтобы забрать +5 🟨!"
: Улучшите МИКРОФОН до ур. ${target};
document.getElementById("questProgressText").textContent = ${Math.min(state.micLevel, target)}/${target};
document.getElementById("questFill").style.width = pct + "%";
}
// --- ПАССИВНЫЙ ДОХОД И СОХРАНЕНИЕ ---
setInterval(() => {
const cps = getCPS();
if (cps > 0) {
state.money += cps / 10;
state.fans += (cps / 10) * 0.15;
}
if (state.energy > 0) state.energy = Math.max(0, state.energy - 0.8);
updateTopHUD();
if (currentDrawerMode) refreshDrawerButtons();
}, 100);
setInterval(() => localStorage.setItem("rapStarFullV3", JSON.stringify(state)), 3000);
updateTopHUD();
