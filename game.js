(function () {
  'use strict';

  const SAVE_KEY = 'rapStarDOMV5';

  // --- СОСТОЯНИЕ ИГРЫ ---
  const defaultState = {
    money: 0,
    gold: 10,
    fans: 0,
    energy: 40,
    maxEnergy: 100,
    tapPower: 1,
    passiveIncome: 0,
    critChance: 0.15,
    critMult: 5,
    locationIndex: 0,
    chapterStep: 1,
    chapterGoal: 10,
    items: {
      mic: { id: 'mic', tab: 'music', name: 'МИКРОФОН', icon: '🎤', level: 1, baseCost: 15, tapBonus: 1, incomeBonus: 0, visual: null },
      speakers: { id: 'speakers', tab: 'music', name: 'СТУДИЙНЫЕ МОНИТОРЫ', icon: '🔊', level: 0, baseCost: 60, tapBonus: 2, incomeBonus: 3, visual: { emoji: '🔊', x: 16, y: 55 } },
      beatmaker: { id: 'beatmaker', tab: 'music', name: 'БИТМЕЙКЕР', icon: '🎹', level: 0, baseCost: 250, tapBonus: 0, incomeBonus: 15, visual: { emoji: '🎹', x: 80, y: 56 } },
      sofa: { id: 'sofa', tab: 'crib', name: 'КОЖАНЫЙ ДИВАН', icon: '🛋️', level: 0, baseCost: 120, tapBonus: 3, incomeBonus: 5, visual: { emoji: '🛋️', x: 18, y: 66 } },
      platinum: { id: 'platinum', tab: 'crib', name: 'ПЛАТИНОВЫЙ ДИСК', icon: '💿', level: 0, baseCost: 600, tapBonus: 10, incomeBonus: 35, visual: { emoji: '💿', x: 78, y: 26 } },
      chain: { id: 'chain', tab: 'style', name: 'ЗОЛОТАЯ ЦЕПЬ', icon: '⛓️', level: 0, baseCost: 90, tapBonus: 4, incomeBonus: 2, visual: { emoji: '⛓️', x: 50, y: 47 } },
      glasses: { id: 'glasses', tab: 'style', name: 'ТЁМНЫЕ ОЧКИ', icon: '🕶️', level: 0, baseCost: 300, tapBonus: 12, incomeBonus: 8, visual: { emoji: '🕶️', x: 50, y: 36 } },
      freestyle: { id: 'freestyle', tab: 'battle', name: 'УЛИЧНЫЙ БАТТЛ', icon: '🔥', level: 0, baseCost: 200, tapBonus: 8, incomeBonus: 10, visual: null },
      hypeCrew: { id: 'hypeCrew', tab: 'girls', name: 'ГРУППА ПОДДЕРЖКИ', icon: '💃', level: 0, baseCost: 500, tapBonus: 15, incomeBonus: 30, visual: { emoji: '💃', x: 24, y: 60 } }
    }
  };

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(defaultState));
      const parsed = JSON.parse(raw);
      const merged = JSON.parse(JSON.stringify(defaultState));
      Object.assign(merged, parsed);
      if (parsed.items) {
        for (const k in merged.items) {
          if (parsed.items[k]) merged.items[k].level = parsed.items[k].level || 0;
        }
      }
      recalcStats(merged);
      return merged;
    } catch (e) {
      return JSON.parse(JSON.stringify(defaultState));
    }
  }

  function saveState() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function recalcStats(st) {
    let tap = 1;
    let inc = 0;
    for (const key in st.items) {
      const it = st.items[key];
      if (key === 'mic') {
        tap += Math.max(0, it.level - 1) * it.tapBonus;
      } else {
        tap += it.level * it.tapBonus;
        inc += it.level * it.incomeBonus;
      }
    }
    st.tapPower = tap;
    st.passiveIncome = inc;
    st.chapterStep = Math.min(st.chapterGoal, st.items.mic.level);
  }

  function getItemCost(item) {
    return Math.floor(item.baseCost * Math.pow(1.38, item.level));
  }

  function formatNum(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
    return Math.floor(n).toString();
  }

  // --- АУДИО (WEB AUDIO API ХИП-ХОП БИТ) ---
  const BeatAudio = {
    ctx: null,
    isPlaying: false,
    muted: false,
    step: 0,
    pulse: 0,
    timer: null,

    start() {
      if (this.isPlaying) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.isPlaying = true;
      this.timer = setInterval(() => this.tick(), 145);
    },

    tick() {
      if (this.muted || !this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const s = this.step % 16;

      // Kick
      if (s === 0 || s === 3 || s === 6 || s === 10 || s === 12) {
        this.playKick();
        this.pulse = 1.0;
      }
      // Snare / Clap
      if (s === 4 || s === 12) {
        this.playSnare();
        this.pulse = Math.max(this.pulse, 0.75);
      }
      // Hi-hat
      if (s % 2 === 0 || s === 15) {
        this.playHat();
      }
      // Bassline
      if (s === 0 || s === 6 || s === 10) {
        this.playBass(s === 10 ? 65.41 : 55.0);
      }
      this.step++;
    },

    playKick() {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    },

    playSnare() {
      const now = this.ctx.currentTime;
      const bufSize = this.ctx.sampleRate * 0.11;
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 900;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
    },

    playHat() {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(8500, now);
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.035);
    },

    playBass(freq) {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  };

  // --- ВИЗУАЛЬНЫЕ ЭФФЕКТЫ СЦЕНЫ ---
  const SceneFX = {
    eqBars: new Array(26).fill(8),
    camFlashes: [],
    bills: [],
    decorLayer: null,
    locations: [
      { name: 'Гараж-студия', tint: 'rgba(0, 0, 0, 0.05)', accent: '#00ffaa' },
      { name: 'Подпольный клуб', tint: 'rgba(138, 43, 226, 0.24)', accent: '#d966ff' },
      { name: 'Ночной пентхаус', tint: 'rgba(0, 170, 255, 0.20)', accent: '#33ccff' },
      { name: 'Стадион (Тур)', tint: 'rgba(255, 195, 0, 0.22)', accent: '#ffd700' }
    ],

    init() {
      if (!this.decorLayer) {
        this.decorLayer = document.createElement('div');
        Object.assign(this.decorLayer.style, {
          position: 'fixed',
          inset: '0',
          pointerEvents: 'none',
          zIndex: '2'
        });
        document.body.appendChild(this.decorLayer);
      }

      // Восстановить купленные вещи на сцене
      for (const k in state.items) {
        const it = state.items[k];
        if (it.level > 0 && it.visual) {
          this.addPurchasedItemVisual(it.id, it.visual.emoji, it.visual.x, it.visual.y);
        }
      }

      setInterval(() => {
        if (Math.random() < 0.45) this.triggerCameraFlash();
      }, 2600);
    },

    triggerCameraFlash() {
      this.camFlashes.push({
        x: Math.random() * window.innerWidth,
        y: window.innerHeight * (0.18 + Math.random() * 0.45),
        alpha: 0.92,
        radius: 45 + Math.random() * 70
      });
    },

    spawnFloatingText(x, y, text, isCrit) {
      const el = document.createElement('div');
      el.textContent = text;
      Object.assign(el.style, {
        position: 'fixed',
        left: x + 'px',
        top: y + 'px',
        transform: 'translate(-50%, -50%) scale(' + (isCrit ? '0.65' : '0.9') + ')',
        color: isCrit ? '#FFD700' : '#7CFC00',
        fontWeight: '900',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: isCrit ? '26px' : '19px',
        textShadow: isCrit ? '0 0 14px #FF4500, 2px 2px 0 #000' : '1px 2px 0 #000',
        pointerEvents: 'none',
        zIndex: '60',
        transition: 'transform 0.55s cubic-bezier(0.18, 0.89, 0.32, 1.28), opacity 0.55s ease-out'
      });
      document.body.appendChild(el);

      requestAnimationFrame(() => {
        const shiftX = (Math.random() - 0.5) * 40;
        el.style.transform = 'translate(calc(-50% + ' + shiftX + 'px), -105px) scale(' + (isCrit ? '1.3' : '1.05') + ')';
        el.style.opacity = '0';
      });
      setTimeout(() => el.remove(), 580);
    },

    spawnBills(x, y, count) {
      for (let i = 0; i < count; i++) {
        this.bills.push({
          x: x,
          y: y,
          vx: (Math.random() - 0.5) * 9,
          vy: -4 - Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.25,
          life: 1.0
        });
      }
    },

    addPurchasedItemVisual(itemId, emoji, leftPercent, topPercent) {
      if (!this.decorLayer) return;
      if (document.getElementById('fx-item-' + itemId)) return;

      const item = document.createElement('div');
      item.id = 'fx-item-' + itemId;
      item.textContent = emoji;
      Object.assign(item.style, {
        position: 'absolute',
left: leftPercent + '%',
top: topPercent + '%',
transform: 'translate(-50%, -50%) scale(0)',
fontSize: '36px',
filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.65))',
transition: 'transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)'
});
this.decorLayer.appendChild(item);
requestAnimationFrame(() => {
item.style.transform = 'translate(-50%, -50%) scale(1)';
});
},
cycleLocation() {
state.locationIndex = (state.locationIndex + 1) % this.locations.length;
saveState();
this.triggerCameraFlash();
return this.locations[state.locationIndex].name;
},
renderOnCanvas(ctx, w, h, beatPulse, isFullHype) {
const loc = this.locations[state.locationIndex] || this.locations[0];
// 1. Атмосферный фильтр локации
ctx.fillStyle = loc.tint;
ctx.fillRect(0, 0, w, h);
// 2. Золотое свечение по краям при полном хайпе (>= 90% энергии)
if (isFullHype) {
const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.78);
grad.addColorStop(0, 'rgba(255, 215, 0, 0)');
grad.addColorStop(1, 'rgba(255, 200, 0, ' + (0.28 + beatPulse * 0.22) + ')');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, w, h);
}
// 3. Эквалайзер под бит за спиной рэпера
const barCount = this.eqBars.length;
const barWidth = (w * 0.76) / barCount;
const startX = w * 0.12;
const baseY = h * 0.57;
for (let i = 0; i < barCount; i++) {
const arch = Math.sin((i / barCount) * Math.PI);
const target = 8 + beatPulse * 72 * arch + Math.random() * 12;
this.eqBars[i] += (target - this.eqBars[i]) * 0.3;
ctx.fillStyle = isFullHype ? 'rgba(255, 215, 0, 0.6)' : loc.accent + '77';
ctx.fillRect(startX + i * barWidth + 2, baseY - this.eqBars[i], Math.max(2, barWidth - 4), this.eqBars[i]);
}
// 4. Вспышки камер папарацци
for (let i = this.camFlashes.length - 1; i >= 0; i--) {
const f = this.camFlashes[i];
const fg = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, f.radius);
fg.addColorStop(0, 'rgba(255, 255, 255, ' + f.alpha + ')');
fg.addColorStop(1, 'rgba(255, 255, 255, 0)');
ctx.fillStyle = fg;
ctx.beginPath();
ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
ctx.fill();
f.alpha -= 0.065;
if (f.alpha <= 0) this.camFlashes.splice(i, 1);
}
},
renderBills(ctx) {
ctx.font = '24px system-ui, sans-serif';
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
for (let i = this.bills.length - 1; i >= 0; i--) {
const b = this.bills[i];
b.x += b.vx;
b.y += b.vy;
b.vy += 0.35;
b.rot += b.vRot;
b.life -= 0.024;
if (b.life <= 0) {
this.bills.splice(i, 1);
continue;
}
ctx.save();
ctx.globalAlpha = Math.max(0, b.life);
ctx.translate(b.x, b.y);
ctx.rotate(b.rot);
ctx.fillText('💵', 0, 0);
ctx.restore();
}
}
};
// --- ЗАГРУЗКА КАРТИНОК И CANVAS ---
const images = { bg: new Image(), rapper: new Image(), mic: new Image() };
images.bg.src = 'bg-studio.webp';
images.rapper.src = 'rapper.png';
images.mic.src = 'mic.png';
document.body.innerHTML = '';
Object.assign(document.body.style, {
margin: '0',
padding: '0',
overflow: 'hidden',
backgroundColor: '#111',
userSelect: 'none',
webkitUserSelect: 'none',
touchAction: 'manipulation',
fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif'
});
const canvas = document.createElement('canvas');
Object.assign(canvas.style, {
position: 'fixed',
inset: '0',
width: '100%',
height: '100%',
zIndex: '1'
});
document.body.appendChild(canvas);
const ctx = canvas.getContext('2d');
function resizeCanvas() {
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
// --- ПОСТРОЕНИЕ ИНТЕРФЕЙСА (ТОЛЬКО createElement) ---
const uiRefs = {};
function el(tag, styles, text, parent) {
const node = document.createElement(tag);
if (styles) Object.assign(node.style, styles);
if (text !== undefined && text !== null) node.textContent = text;
if (parent) parent.appendChild(node);
return node;
}
// Верхняя панель ресурсов
const topHud = el('div', {
position: 'fixed',
top: '10px',
left: '10px',
right: '10px',
display: 'flex',
justifyContent: 'space-between',
alignItems: 'center',
gap: '6px',
zIndex: '20',
pointerEvents: 'none'
}, null, document.body);
function createResPill(emoji, initialText) {
const pill = el('div', {
background: 'rgba(15, 15, 22, 0.85)',
border: '1px solid rgba(255,255,255,0.16)',
borderRadius: '14px',
padding: '5px 9px',
color: '#fff',
fontSize: '12px',
fontWeight: '800',
display: 'flex',
alignItems: 'center',
gap: '4px',
boxShadow: '0 4px 10px rgba(0,0,0,0.4)'
}, null, topHud);
el('span', null, emoji, pill);
const val = el('span', null, initialText, pill);
return val;
}
uiRefs.money = createResPill('💵', '$0');
uiRefs.gold = createResPill('🟨', '10');
uiRefs.income = createResPill('📈', '$0/сек');
uiRefs.fans = createResPill('👥', '0');
// Кнопка звука и смены локации
const sideBtns = el('div', {
position: 'fixed',
top: '54px',
right: '10px',
display: 'flex',
flexDirection: 'column',
gap: '8px',
zIndex: '20'
}, null, document.body);
const locBtn = el('button', {
background: 'rgba(15, 15, 22, 0.88)',
border: '1px solid rgba(255,255,255,0.25)',
borderRadius: '12px',
padding: '7px 10px',
color: '#fff',
fontSize: '12px',
fontWeight: '700'
}, '🗺 Локация', sideBtns);
locBtn.addEventListener('click', (e) => {
e.stopPropagation();
const newLoc = SceneFX.cycleLocation();
SceneFX.spawnFloatingText(window.innerWidth / 2, window.innerHeight * 0.25, newLoc, true);
});
const muteBtn = el('button', {
background: 'rgba(15, 15, 22, 0.88)',
border: '1px solid rgba(255,255,255,0.25)',
borderRadius: '12px',
padding: '7px 10px',
color: '#fff',
fontSize: '12px',
fontWeight: '700'
}, '🔊 Бит', sideBtns);
muteBtn.addEventListener('click', (e) => {
e.stopPropagation();
BeatAudio.start();
BeatAudio.muted = !BeatAudio.muted;
muteBtn.textContent = BeatAudio.muted ? '🔇 Тихо' : '🔊 Бит';
});
// Плашка Главы 1-1
const questBox = el('div', {
position: 'fixed',
top: '54px',
left: '10px',
background: 'rgba(15, 15, 22, 0.88)',
border: '1px solid rgba(255, 215, 0, 0.35)',
borderRadius: '14px',
padding: '8px 12px',
color: '#fff',
fontSize: '12px',
zIndex: '20',
pointerEvents: 'none',
maxWidth: '210px'
}, null, document.body);
uiRefs.questTitle = el('div', { fontWeight: '800', color: '#FFD700', marginBottom: '2px' }, 'Глава 1-1 (1/10)', questBox);
uiRefs.questDesc = el('div', { fontSize: '11px', opacity: '0.9' }, 'Улучшите МИКРОФОН до ур. 10', questBox);
// Шкала энергии / хайпа
const energyWrap = el('div', {
position: 'fixed',
bottom: '82px',
left: '16px',
right: '16px',
height: '18px',
background: 'rgba(0,0,0,0.75)',
border: '1px solid rgba(255,255,255,0.2)',
borderRadius: '10px',
overflow: 'hidden',
zIndex: '20',
pointerEvents: 'none'
}, null, document.body);
uiRefs.energyFill = el('div', {
height: '100%',
width: '40%',
background: 'linear-gradient(90deg, #00e676, #ffd700)',
transition: 'width 0.12s ease-out'
}, null, energyWrap);
uiRefs.energyLabel = el('div', {
position: 'absolute',
inset: '0',
display: 'flex',
alignItems: 'center',
justifyContent: 'center',
fontSize: '11px',
fontWeight: '800',
color: '#fff',
textShadow: '1px 1px 0 #000'
}, '⚡ ХАЙП 40%', energyWrap);
// Выдвижное меню магазина
const shopDrawer = el('div', {
position: 'fixed',
left: '10px',
right: '10px',
bottom: '76px',
maxHeight: '46vh',
background: 'rgba(18, 18, 26, 0.96)',
border: '1px solid rgba(255,255,255,0.18)',
borderRadius: '18px',
padding: '12px',
display: 'none',
flexDirection: 'column',
gap: '8px',
zIndex: '30',
boxShadow: '0 -8px 25px rgba(0,0,0,0.7)'
}, null, document.body);
const shopHeader = el('div', {
display: 'flex',
justifyContent: 'space-between',
alignItems: 'center',
color: '#fff',
fontWeight: '800',
fontSize: '15px'
}, null, shopDrawer);
uiRefs.shopTitle = el('span', null, 'Меню', shopHeader);
const closeShopBtn = el('button', {
background: 'rgba(255,255,255,0.12)',
border: 'none',
borderRadius: '8px',
color: '#fff',
padding: '4px 10px',
fontWeight: '800',
fontSize: '14px'
}, '✖', shopHeader);
const shopList = el('div', {
display: 'flex',
flexDirection: 'column',
gap: '8px',
overflowY: 'auto'
}, null, shopDrawer);
let activeTab = null;
closeShopBtn.addEventListener('click', (e) => {
e.stopPropagation();
activeTab = null;
shopDrawer.style.display = 'none';
});
function renderShopItems(tabId) {
shopList.innerHTML = '';
const titles = { crib: '🏠 Студия и Дом', music: '📻 Музыка и Звук', style: '👕 Стиль и Имидж', battle: '👄 Баттлы', girls: '👩 Тусовка' };
uiRefs.shopTitle.textContent = titles[tabId] || 'Меню';
for (const key in state.items) {
const item = state.items[key];
if (item.tab !== tabId) continue;
const cost = getItemCost(item);
const card = el('div', {
display: 'flex',
justifyContent: 'space-between',
alignItems: 'center',
background: 'rgba(255,255,255,0.06)',
borderRadius: '12px',
padding: '10px'
}, null, shopList);
const left = el('div', { display: 'flex', alignItems: 'center', gap: '10px', color: '#fff' }, null, card);
el('div', { fontSize: '26px' }, item.icon, left);
const info = el('div', null, null, left);
el('div', { fontWeight: '800', fontSize: '13px' }, item.name + ' (Ур. ' + item.level + ')', info);
el('div', { fontSize: '11px', color: '#aaa' }, '+$' + item.tapBonus + '/тап | +$' + item.incomeBonus + '/сек', info);
const buyBtn = el('button', {
background: state.money >= cost ? '#00c853' : '#333',
color: state.money >= cost ? '#fff' : '#888',
border: 'none',
borderRadius: '10px',
padding: '8px 12px',
fontWeight: '800',
fontSize: '12px'
}, '$' + formatNum(cost), card);
buyBtn.addEventListener('click', (e) => {
e.stopPropagation();
const currentCost = getItemCost(item);
if (state.money < currentCost) return;
state.money -= currentCost;
item.level += 1;
state.fans += item.level * 5;
recalcStats(state);
saveState();
if (item.visual) {
SceneFX.addPurchasedItemVisual(item.id, item.visual.emoji, item.visual.x, item.visual.y);
}
SceneFX.triggerCameraFlash();
renderShopItems(tabId);
updateHUD();
});
}
}
// Нижняя панель из 5 вкладок
const bottomBar = el('div', {
position: 'fixed',
bottom: '10px',
left: '10px',
right: '10px',
height: '58px',
background: 'rgba(15, 15, 22, 0.94)',
border: '1px solid rgba(255,255,255,0.16)',
borderRadius: '16px',
display: 'flex',
justifyContent: 'space-around',
alignItems: 'center',
zIndex: '25'
}, null, document.body);
const tabs = [
{ id: 'crib', icon: '🏠', label: 'Хата' },
{ id: 'music', icon: '📻', label: 'Звук' },
{ id: 'style', icon: '👕', label: 'Стиль' },
{ id: 'battle', icon: '👄', label: 'Баттл' },
{ id: 'girls', icon: '👩', label: 'Туса' }
];
tabs.forEach((t) => {
const btn = el('button', {
background: 'transparent',
border: 'none',
color: '#fff',
display: 'flex',
flexDirection: 'column',
alignItems: 'center',
gap: '2px',
fontSize: '11px',
fontWeight: '700'
}, null, bottomBar);
el('span', { fontSize: '20px' }, t.icon, btn);
el('span', null, t.label, btn);
btn.addEventListener('click', (e) => {
e.stopPropagation();
BeatAudio.start();
if (activeTab === t.id) {
activeTab = null;
shopDrawer.style.display = 'none';
} else {
activeTab = t.id;
renderShopItems(t.id);
shopDrawer.style.display = 'flex';
}
});
});
function updateHUD() {
uiRefs.money.textContent = '$' + formatNum(state.money);
uiRefs.gold.textContent = formatNum(state.gold);
uiRefs.income.textContent = '$' + formatNum(state.passiveIncome) + '/сек';
uiRefs.fans.textContent = formatNum(state.fans);
const pct = Math.min(100, Math.floor((state.energy / state.maxEnergy) * 100));
uiRefs.energyFill.style.width = pct + '%';
uiRefs.energyLabel.textContent = (pct >= 90 ? '🔥 ПОЛНЫЙ ХАЙП ' : '⚡ ХАЙП ') + pct + '%';
uiRefs.questTitle.textContent = 'Глава 1-1 (' + state.chapterStep + '/' + state.chapterGoal + ')';
if (state.chapterStep >= state.chapterGoal) {
uiRefs.questDesc.textContent = '✅ Цель выполнена! Качайся дальше!';
}
}
// --- ОБРАБОТКА ТАПА ПО СЦЕНЕ ---
let rapperJump = 0;
function handleTap(clientX, clientY) {
BeatAudio.start();
rapperJump = 1.0;
state.energy = Math.min(state.maxEnergy, state.energy + 4);
const isFullHype = state.energy >= 90;
const isCrit = Math.random() < state.critChance;
let gain = state.tapPower * (isFullHype ? 2 : 1);
if (isCrit) gain *= state.critMult;
state.money += gain;
state.fans += isCrit ? 3 : 1;
SceneFX.spawnBills(clientX, clientY, isCrit ? 6 : 2);
SceneFX.spawnFloatingText(clientX, clientY - 15, (isCrit ? 'CRIT! +$' : '+$') + formatNum(gain), isCrit);
if (isCrit) {
SceneFX.triggerCameraFlash();
}
updateHUD();
if (activeTab) renderShopItems(activeTab);
}
canvas.addEventListener('pointerdown', (e) => {
handleTap(e.clientX, e.clientY);
});
// --- ПАССИВНЫЙ ДОХОД И АВТОСОХРАНЕНИЕ ---
setInterval(() => {
if (state.passiveIncome > 0) {
state.money += state.passiveIncome / 4;
}
state.energy = Math.max(0, state.energy - 1.2);
updateHUD();
}, 250);
setInterval(() => {
saveState();
}, 5000);
// --- ГЛАВНЫЙ ЦИКЛ ОТРИСОВКИ CANVAS ---
SceneFX.init();
updateHUD();
function gameLoop() {
const w = canvas.width;
const h = canvas.height;
BeatAudio.pulse *= 0.88;
rapperJump *= 0.84;
ctx.clearRect(0, 0, w, h);
// 1. Фон студии
if (images.bg.complete && images.bg.naturalWidth > 0) {
const scale = Math.max(w / images.bg.naturalWidth, h / images.bg.naturalHeight);
const bw = images.bg.naturalWidth * scale;
const bh = images.bg.naturalHeight * scale;
ctx.drawImage(images.bg, (w - bw) / 2, (h - bh) / 2, bw, bh);
} else {
ctx.fillStyle = '#1c1829';
ctx.fillRect(0, 0, w, h);
}
// 2. Визуальные эффекты (локация, свечение хайпа, эквалайзер, вспышки)
const isFullHype = state.energy >= 90;
SceneFX.renderOnCanvas(ctx, w, h, BeatAudio.pulse, isFullHype);
// 3. Рэпер (качает под бит + подпрыгивает при тапе)
const bounceY = Math.sin(Date.now() * 0.008) * 4 - BeatAudio.pulse * 10 - rapperJump * 24;
const scaleX = 1 + BeatAudio.pulse * 0.03;
const scaleY = 1 - BeatAudio.pulse * 0.02 + rapperJump * 0.05;
if (images.rapper.complete && images.rapper.naturalWidth > 0) {
const rw = Math.min(w * 0.56, 250) * scaleX;
const rh = rw * (images.rapper.naturalHeight / images.rapper.naturalWidth) * scaleY;
ctx.drawImage(images.rapper, w * 0.5 - rw * 0.5, h * 0.62 - rh * 0.5 + bounceY, rw, rh);
}
// 4. Микрофон рядом
if (images.mic.complete && images.mic.naturalWidth > 0) {
const mw = Math.min(w * 0.22, 95);
const mh = mw * (images.mic.naturalHeight / images.mic.naturalWidth);
ctx.drawImage(images.mic, w * 0.68 - mw * 0.5, h * 0.64 - mh * 0.5 + bounceY * 0.5, mw, mh);
}
// 5. Вылетающие купюры
SceneFX.renderBills(ctx);
requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);
})();
