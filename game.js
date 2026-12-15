const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Загрузка картинок из папки assets
const assets = { bg: new Image(), rapper: new Image(), mic: new Image() };
assets.bg.src = "assets/bg-studio.webp";
assets.rapper.src = "assets/rapper.webp";
assets.mic.src = "assets/mic.webp";

let state = JSON.parse(localStorage.getItem("rapStarPro")) || {
  money: 0, fans: 0, clickPower: 1,
  upgrades: [
    { id: 0, name: "Золотой микрофон", desc: "+$2 за клик", cost: 20, type: "click", val: 2, count: 0 },
    { id: 1, name: "Трэп-битмейкер", desc: "+$5/сек", cost: 60, type: "auto", val: 5, count: 0 },
    { id: 2, name: "Звукорежиссёр", desc: "+$25/сек", cost: 250, type: "auto", val: 25, count: 0 },
    { id: 3, name: "Свой лейбл", desc: "+$150/сек", cost: 1200, type: "auto", val: 150, count: 0 }
  ]
};

let particles = [];
let beatScale = 1;
let currentTab = "upgrades";

function resizeCanvas() {
  canvas.width = canvas.clientWidth * window.devicePixelRatio;
  canvas.height = canvas.clientHeight * window.devicePixelRatio;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// Клик по сцене
canvas.addEventListener("pointerdown", (e) => {
  state.money += state.clickPower;
  state.fans += Math.ceil(state.clickPower * 0.4);
  beatScale = 1.15; // Пульсация персонажа при клике

  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * window.devicePixelRatio;
  const y = (e.clientY - rect.top) * window.devicePixelRatio;
  particles.push({ x, y, text: `+$${state.clickPower}`, alpha: 1 });
  updateUI();
});

// Анимация Canvas (60 FPS)
function loop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Фон
  if (assets.bg.complete && assets.bg.naturalWidth > 0) {
    ctx.drawImage(assets.bg, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = "#161224";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Плавное возвращение масштаба бита
  beatScale += (1 - beatScale) * 0.15;

  // Персонаж по центру
  if (assets.rapper.complete && assets.rapper.naturalWidth > 0) {
    const size = Math.min(canvas.width, canvas.height) * 0.65 * beatScale;
    ctx.drawImage(assets.rapper, (canvas.width - size) / 2, canvas.height - size * 0.95, size, size);
  }

  // Вылетающие цифры
  particles.forEach((p, i) => {
    p.y -= 3;
    p.alpha -= 0.025;
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = "#22c55e";
    ctx.font = `900 ${24 * window.devicePixelRatio}px sans-serif`;
    ctx.fillText(p.text, p.x - 20, p.y);
    ctx.globalAlpha = 1;
    if (p.alpha <= 0) particles.splice(i, 1);
  });

  requestAnimationFrame(loop);
}
loop();

function getCPS() {
  return state.upgrades.reduce((s, u) => u.type === "auto" ? s + u.val * u.count : s, 0);
}

window.buy = function(id) {
  const u = state.upgrades.find(x => x.id === id);
  if (state.money >= u.cost) {
    state.money -= u.cost;
    u.count++;
    if (u.type === "click") state.clickPower += u.val;
    u.cost = Math.ceil(u.cost * 1.45);
    renderList();
    updateUI();
  }
};

function renderList() {
  const container = document.getElementById("listContainer");
  container.innerHTML = state.upgrades.map(u => `
    <div class="card">
      <div>
        <h4>${u.name} (${u.count})</h4>
        <p>${u.desc}</p>
      </div>
      <button class="buy-btn" ${state.money < u.cost ? "disabled" : ""} onclick="buy(${u.id})">$${u.cost}</button>
    </div>
  `).join("");
}

function updateUI() {
  document.getElementById("money").textContent = `$${Math.floor(state.money)}`;
  document.getElementById("cps").textContent = `$${getCPS()}/сек`;
  document.getElementById("fans").textContent = `${Math.floor(state.fans)} фанатов`;
  renderList();
}

setInterval(() => {
  const cps = getCPS();
  if (cps > 0) {
    state.money += cps / 10;
    state.fans += (cps / 10) * 0.2;
    updateUI();
  }
}, 100);

setInterval(() => localStorage.setItem("rapStarPro", JSON.stringify(state)), 3000);
updateUI();
