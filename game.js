const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const assets = { bg: new Image(), rapper: new Image(), mic: new Image() };
assets.bg.src = "bg-studio.webp";
assets.rapper.src = "rapper.png";
assets.mic.src = "mic.png";

// --- ЗВУК И ХИП-ХОП БИТ (АДАПТИРОВАНО ПОД IPHONE / SAFARI) ---
let audioCtx = null;
let musicOn = true;
let beatInterval = null;
let step = 0;

function unlockAndStartAudio() {
  if (!musicOn) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    // Проигрываем тихий импульс для разблокировки звука в iOS
    const silentOsc = audioCtx.createOscillator();
    const silentGain = audioCtx.createGain();
    silentGain.gain.value = 0.001;
    silentOsc.connect(silentGain);
    silentGain.connect(audioCtx.destination);
    silentOsc.start();
    silentOsc.stop(audioCtx.currentTime + 0.01);

    if (!beatInterval) {
      beatInterval = setInterval(playBeatStep, 140);
    }
  } catch (err) {
    console.log("Audio error:", err);
  }
}

function playBeatStep() {
  if (!musicOn || !audioCtx || audioCtx.state !== "running") return;
  const t = audioCtx.currentTime;

  // 808 Бас и Кик
  if ([0, 3, 6, 10].includes(step % 16)) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.2);
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  // Снэр
  if ([4, 12].includes(step % 16)) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(85, t + 0.12);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  // Хай-хэт
  if (step % 2 === 0 || step % 16 === 15) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(6000, t);
    gain.gain.setValueAtTime(0.03, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.035);
  }

  // Мелодия
  const melody = [261.6, 0, 311.1, 0, 392.0, 0, 311.1, 0, 293.7, 0, 349.2, 0, 392.0, 0, 466.2, 0];
  const note = melody[step % 16];
  if (note > 0) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(note, t);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  step++;
}

// --- СОСТОЯНИЕ ИГРЫ ---
const defaultState = {
  money: 0,
  gold: 10,
  fans: 0,
  energy: 25,
  micLevel: 1,
  clickPower: 1,
  chapter: 1,
  stage: 1,
  upgrades: [
    { id: 0, cat: "crib", name: "🎤 Студийный микрофон", desc: "+$2 к доходу за клик", cost: 15, val: 2, level: 1 },
    { id: 1, cat: "crib", name: "🎛️ Звуковая карта и пульт", desc: "+$6/сек пассивно", cost: 50, val: 6, level: 0 },
    { id: 2, cat: "crib", name: "🛋️ VIP-диван в студии", desc: "+$25/сек пассивно", cost: 220, val: 25, level: 0 },
    { id: 3, cat: "crib", name: "🏎️ Красный кабриолет", desc: "+$110/сек и +фанаты", cost: 950, val: 110, level: 0 },

    { id: 4, cat: "music", name: "💿 Записать уличный сингл", desc: "+$14/сек роялти", cost: 100, val: 14, level: 0 },
    { id: 5, cat: "music", name: "🎬 Снять клип на районе", desc: "+$65/сек роялти", cost: 480, val: 65, level: 0 },
    { id: 6, cat: "music", name: "🔥 Фит с известным рэпером", desc: "+$300/сек роялти", cost: 2100, val: 300, level: 0 },
    { id: 7, cat: "music", name: "🏆 Платиновый альбом", desc: "+$1.4K/сек роялти", cost: 9000, val: 1400, level: 0 },

    { id: 8, cat: "style", name: "👟 Кроссовки Nike Air", desc: "+$5 за каждый клик", cost: 80, val: 5, level: 0 },
    { id: 9, cat: "style", name: "🧥 Оранжевое худи и наушники", desc: "+$18 за каждый клик", cost: 350, val: 18, level: 0 },
    { id: 10, cat: "style", name: "⛓️ Золотая цепь с кулоном", desc: "+$75 за каждый клик", cost: 1500, val: 75, level: 0 },
    { id: 11, cat: "style", name: "💎 Бриллиантовые грилзы", desc: "+$320 за каждый клик", cost: 6500, val: 320, level: 0 },

    { id: 12, cat: "girls", name: "💃 Подруга из клуба", desc: "+$20/сек хайпа", cost: 180, val: 20, level: 0 },
    { id: 13, cat: "girls", name: "📸 Инста-модель в клипе", desc: "+$120/сек хайпа", cost: 1100, val: 120, level: 0 },
    { id: 14, cat: "girls", name: "👑 Поп-звезда на обложке", desc: "+$600/сек хайпа", cost: 5200, val: 600, level: 0 }
  ]
};

let state = JSON.parse(localStorage.getItem("rapStarCleanV4")) || JSON.parse(JSON.stringify(defaultState));

let floatingTexts = [];
let flyingBills = [];
let tapPop = 0;
let animTime = 0;
let currentDrawerMode = null;

function resize() {
  canvas.width = window.innerWidth * window.devicePixelRatio;
  canvas.height = window.innerHeight * window.devicePixelRatio;
}
window.addEventListener("resize", resize);
resize();

// --- КЛИК ПО ЭКРАНУ ---
canvas.addEventListener("pointerdown", (e) => {
  unlockAndStartAudio();

  const mult = state.energy >= 100 ? 2 : 1;
  const gain = state.clickPower * mult;
  state.money += gain;
  state.fans += Math.ceil(gain * 0.25);
  state.energy = Math.min(100, state.energy + 3);
  tapPop = 1;

  const dpr = window.devicePixelRatio;
  const cx = e.clientX * dpr;
  const cy = e.clientY * dpr;

  floatingTexts.push({
    x: cx,
    y: cy - 15 * dpr,
    text: "+$" + formatNum(gain),
    alpha: 1
  });

  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI * 2 * i) / 6 + (Math.random() * 0.5 - 0.25);
    const speed = (4 + Math.random() * 6) * dpr;
    flyingBills.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 4 * dpr,
      rot: Math.random() * Math.PI,
      vRot: (Math.random() - 0.5) * 0.25,
      size: (24 + Math.random() * 10) * dpr,
      alpha: 1
    });
  }

  updateTopHUD();
  if (currentDrawerMode) refreshDrawerButtons();
});

// --- ОТРИСОВКА СЦЕНЫ (60 FPS) ---
function renderLoop() {
  animTime += 0.085;
  tapPop *= 0.84;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (assets.bg.complete && assets.bg.naturalWidth > 0) {
    const scale = Math.max(canvas.width / assets.bg.width, canvas.height / assets.bg.height);
    const w = assets.bg.width * scale;
    const h = assets.bg.height * scale;
    ctx.drawImage(assets.bg, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  }

  if (assets.rapper.complete && assets.rapper.naturalWidth > 0) {
    const baseSize = Math.min(canvas.width, canvas.height) * 0.72;
    const bounceY = Math.sin(animTime * 1.5) * 8 - (tapPop * 24);
    const tilt = Math.sin(animTime * 0.75) * 0.04;
    const squashX = 1 + tapPop * 0.06;
    const squashY = 1 - tapPop * 0.05;

    ctx.save();
    ctx.translate(canvas.width * 0.48, canvas.height * 0.89 + bounceY);
    ctx.rotate(tilt);
    ctx.scale(squashX, squashY);
    ctx.drawImage(assets.rapper, -baseSize / 2, -baseSize, baseSize, baseSize);
    ctx.restore();
  }

  if (assets.mic.complete && assets.mic.naturalWidth > 0) {
    const micSize = Math.min(canvas.width, canvas.height) * 0.23 * (1 + tapPop * 0.16);
    const micX = canvas.width * 0.62;
    const micY = canvas.height * 0.62 + Math.sin(animTime * 1.5) * 4;
    ctx.drawImage(assets.mic, micX, micY, micSize, micSize);
  }

  const dpr = window.devicePixelRatio;
  flyingBills.forEach((b, i) => {
    b.x += b.vx;
    b.y += b.vy;
    b.vy += 0.35 * dpr;
    b.rot += b.vRot;
    b.alpha -= 0.022;

    ctx.save();
    ctx.globalAlpha = Math.max(0, b.alpha);
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    ctx.font = b.size + "px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("💵", 0, 0);
    ctx.restore();

    if (b.alpha <= 0) flyingBills.splice(i, 1);
  });

  floatingTexts.forEach((p, i) => {
    p.y -= 3 * dpr;
    p.alpha -= 0.025;
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.font = "900 " + (24 * dpr) + "px sans-serif";
    ctx.textAlign = "center";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 5 * dpr;
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = "#4ade80";
    ctx.fillText(p.text, p.x, p.y);
    ctx.restore();

    if (p.alpha <= 0) floatingTexts.splice(i, 1);
  });

  requestAnimationFrame(renderLoop);
}
renderLoop();

// --- ЭКОНОМИКА ---
function formatNum(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(1) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return Math.floor(n);
}

function getCPS() {
  const mult = state.energy >= 100 ? 2 : 1;
  return state.upgrades.reduce((s, u) => (u.cat !== "style" && u.id !== 0) ? s + u.val * u.level : s, 0) * mult;
}

window.buyItem = function(id) {
  unlockAndStartAudio();
  const u = state.upgrades.find(x => x.id === id);
  if (!u || state.money < u.cost) return;

  state.money -= u.cost;
  u.level++;

  if (u.id === 0) {
    state.micLevel++;
    state.clickPower += u.val;
  } else if (u.cat === "style") {
    state.clickPower += u.val;
  }

  u.cost = Math.ceil(u.cost * 1.45);
  updateTopHUD();
  if (currentDrawerMode) openDrawer(currentDrawerMode, true);
};
window.startBattle = function() {
unlockAndStartAudio();
const win = Math.floor(Math.max(150, state.money * 0.35));
if (Math.random() < 0.65) {
state.money += win;
state.fans += 60;
state.energy = 100;
alert("🔥 ПОБЕДА В БАТТЛЕ!\nНаграда: +$" + formatNum(win) + ", +60 фанатов и MAX Хайп!");
} else {
alert("💀 Соперник перечитал тебя! Прокачай стиль и микрофон во вкладках 👕 и 🏠.");
}
updateTopHUD();
};
window.claimQuest = function() {
unlockAndStartAudio();
const target = state.chapter * 10;
if (state.micLevel >= target) {
state.chapter++;
state.gold += 5;
updateTopHUD();
openDrawer("tasks", true);
}
};
window.toggleMusic = function() {
musicOn = !musicOn;
if (musicOn) {
unlockAndStartAudio();
}
openDrawer("settings", true);
};
window.resetSave = function() {
localStorage.removeItem("rapStarCleanV4");
state = JSON.parse(JSON.stringify(defaultState));
updateTopHUD();
openDrawer("settings", true);
};
// --- МЕНЮ И ВКЛАДКИ ---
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
unlockAndStartAudio();
if (!keepOpen && currentDrawerMode === mode && drawer.classList.contains("open")) {
closeDrawer();
return;
}
currentDrawerMode = mode;
drawerTitle.textContent = titlesMap[mode] || "Меню";
document.querySelectorAll(".nav-item").forEach(btn => {
btn.classList.toggle("active", btn.dataset.tab === mode);
});
if (mode === "battle") {
const reward = formatNum(Math.max(150, state.money * 0.35));
drawerBody.innerHTML =
'' +
'🥊 Баттл 1 на 1 на районеШанс победы 65% • Награда: +$' + reward + ' и +60 фанатов' +
'БАТТЛ!' +
'';
} else if (mode === "tasks") {
const target = state.chapter * 10;
const done = state.micLevel >= target;
drawerBody.innerHTML =
'' +
'Глава ' + state.chapter + '-' + state.stage + ': Прокачка звука' +
'Улучшите МИКРОФОН до ур. ' + target + ' (' + state.micLevel + '/' + target + ')' +
'<button class="action-btn" ' + (!done ? 'disabled' : '') + ' onclick="claimQuest()">' +
(done ? 'Забрать +5 🟨' : 'В процессе') +
'';
} else if (mode === "map") {
drawerBody.innerHTML =
'' +
'📍 Подвальная студия (Текущая)Твоя стартовая точка. Доход: x1' +
'Открыто' +
'' +
'🏙️ Студия в центре ДетройтаТребуется: 5,000 фанатов' +
'Скоро';
} else if (mode === "settings") {
drawerBody.innerHTML =
'' +
'🎵 Фоновый хип-хоп битВключить или выключить музыку в игре' +
'' + (musicOn ? 'ВКЛ 🔊' : 'ВЫКЛ 🔇') + '' +
'' +
'🗑️ Сбросить прогрессНачать карьеру рэпера с нуля' +
'Сброс';
} else {
const items = state.upgrades.filter(u => u.cat === mode);
drawerBody.innerHTML = items.map(u =>
'' +
'' + u.name + ' (Ур. ' + u.level + ')' +
'' + u.desc + '' +
'<button class="action-btn" ' + (state.money < u.cost ? 'disabled' : '') + ' onclick="buyItem(' + u.id + ')">' +
'$' + formatNum(u.cost) +
''
).join("");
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
// --- ПРИВЯЗКА ВСЕХ КНОПОК ---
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
document.getElementById("btnMicQuick").addEventListener("click", () => openDrawer("crib"));
document.getElementById("btnStats").addEventListener("click", () => openDrawer("music"));
// --- ОБНОВЛЕНИЕ ВЕРХНЕГО HUD ---
function updateTopHUD() {
document.getElementById("money").textContent = "$" + formatNum(state.money);
document.getElementById("gold").textContent = state.gold;
document.getElementById("cps").textContent = "$" + formatNum(getCPS()) + "/сек";
document.getElementById("fans").textContent = formatNum(state.fans) + " фанатов";
document.getElementById("energyFill").style.width = state.energy + "%";
const target = state.chapter * 10;
const pct = Math.min(100, (state.micLevel / target) * 100);
document.getElementById("chapterTitle").textContent = "Глава " + state.chapter + "-" + state.stage;
document.getElementById("questDesc").textContent = state.micLevel >= target
? "Готово! Нажми, чтобы забрать +5 🟨!"
: "Улучшите МИКРОФОН до ур. " + target;
document.getElementById("questProgressText").textContent = Math.min(state.micLevel, target) + "/" + target;
document.getElementById("questFill").style.width = pct + "%";
}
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
setInterval(() => localStorage.setItem("rapStarCleanV4", JSON.stringify(state)), 3000);
updateTopHUD();
