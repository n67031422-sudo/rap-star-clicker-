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
    chapterStep: 1,
    chapterGoal: 10,
    items: {
      mic: { id: 'mic', tab: 'music', name: 'СТУДИЙНЫЙ МИКРОФОН', icon: '🎙️', level: 0, baseCost: 30, tapBonus: 3, incomeBonus: 2, isUpgradeStage: true },
      speakers: { id: 'speakers', tab: 'music', name: 'МОНИТОРЫ', icon: '🔊', level: 0, baseCost: 90, tapBonus: 4, incomeBonus: 5 },
      house: { id: 'house', tab: 'crib', name: 'КИРПИЧНЫЙ КОТТЕДЖ', icon: '🏡', level: 0, baseCost: 150, tapBonus: 6, incomeBonus: 12, isUpgradeStage: true },
      sofa: { id: 'sofa', tab: 'crib', name: 'ОХРАНА И ЗАБОР', icon: '🛡️', level: 0, baseCost: 400, tapBonus: 10, incomeBonus: 25 },
      car: { id: 'car', tab: 'style', name: 'ЧЁРНЫЙ MAYBACH', icon: '🚘', level: 0, baseCost: 250, tapBonus: 8, incomeBonus: 18, isUpgradeStage: true },
      chain: { id: 'chain', tab: 'style', name: 'ЗОЛОТАЯ ЦЕПЬ', icon: '⛓️', level: 0, baseCost: 120, tapBonus: 5, incomeBonus: 4 },
      freestyle: { id: 'freestyle', tab: 'battle', name: 'УЛИЧНЫЙ БАТТЛ', icon: '🔥', level: 0, baseCost: 200, tapBonus: 8, incomeBonus: 10 },
      hypeCrew: { id: 'hypeCrew', tab: 'girls', name: 'ГРУППА ПОДДЕРЖКИ', icon: '💃', level: 0, baseCost: 500, tapBonus: 15, incomeBonus: 30 }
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
      tap += it.level * it.tapBonus;
      inc += it.level * it.incomeBonus;
    }
    st.tapPower = tap;
    st.passiveIncome = inc;
    const upgradedCount = (st.items.mic.level > 0 ? 1 : 0) + (st.items.house.level > 0 ? 1 : 0) + (st.items.car.level > 0 ? 1 : 0);
    st.chapterStep = upgradedCount;
    st.chapterGoal = 3;
  }

  function getItemCost(item) {
    return Math.floor(item.baseCost * Math.pow(1.42, item.level));
  }

  function formatNum(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
    return Math.floor(n).toString();
  }

  // --- АВТО-УДАЛЕНИЕ БЕЛОГО ФОНА У КАРТИНОК ---
  function loadCutoutImage(src, tolerance) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const holder = { canvas: null, ready: false, raw: img };

    img.onload = () => {
      try {
        const off = document.createElement('canvas');
        off.width = img.naturalWidth;
        off.height = img.naturalHeight;
        const octx = off.getContext('2d');
        octx.drawImage(img, 0, 0);
        const imgData = octx.getImageData(0, 0, off.width, off.height);
        const d = imgData.data;

        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          // Если пиксель близкий к белому/светло-серому фону — делаем прозрачным
          if (r > tolerance && g > tolerance && b > tolerance) {
            const minCh = Math.min(r, g, b);
            const alpha = Math.max(0, 255 - (minCh - tolerance) * 14);
            d[i + 3] = Math.min(d[i + 3], alpha);
          }
        }
        octx.putImageData(imgData, 0, 0);
        holder.canvas = off;
        holder.ready = true;
      } catch (e) {
        holder.canvas = img;
        holder.ready = true;
      }
    };
    img.src = src;
    return holder;
  }

  // Загрузка всех 8 ассетов
  const bgImg = new Image();
  bgImg.src = 'bg-street.png';

  const sprites = {
    rapper: loadCutoutImage('rapper-new.png', 238),
    micOld: loadCutoutImage('mic-old.png', 235),
    micNew: loadCutoutImage('mic-new.png', 235),
    houseOld: loadCutoutImage('house-old.png', 238),
    houseNew: new Image(), // новый дом уже с фоном, будем вписывать мягко
    carOld: new Image(),   // старая машина с фоном, впишем мягко
    carNew: loadCutoutImage('car-new.png', 236)
  };
  sprites.houseNew.src = 'house-new.png';
  sprites.carOld.src = 'car-old.png';

  // --- АНИМАЦИЯ ПЕРЕХОДА ОБЪЕКТОВ (СТАРОЕ -> НОВОЕ) ---
  const MorphFX = {
    objects: {
      house: { progress: state.items.house.level > 0 ? 1 : 0, anim: 0, active: false },
      car: { progress: state.items.car.level > 0 ? 1 : 0, anim: 0, active: false },
      mic: { progress: state.items.mic.level > 0 ? 1 : 0, anim: 0, active: false }
    },
    particles: [],

    triggerUpgrade(key, screenX, screenY) {
      const obj = this.objects[key];
      if (!obj) return;
      obj.active = true;
      obj.anim = 0.01;
      this.spawnExplosion(screenX, screenY);
    },

    spawnExplosion(x, y) {
      for (let i = 0; i < 36; i++) {
        const angle = (Math.PI * 2 * i) / 36 + Math.random() * 0.2;
        const speed = 2.5 + Math.random() * 7.5;
        this.particles.push({
          x: x,
          y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2,
          size: 4 + Math.random() * 6,
          color: i % 2 === 0 ? '#FFD700' : '#FFFFFF',
          life: 1.0
        });
      }
    },

    update() {
      for (const k in this.objects) {
        const o = this.objects[k];
        if (o.active) {
          o.anim += 0.032;
          if (o.anim >= 1) {
            o.anim = 0;
            o.active = false;
            o.progress = 1;
          }
        } else {
          o.progress = state.items[k] && state.items[k].level > 0 ? 1 : 0;
        }
      }
    },

    renderParticles(ctx) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.18;
        p.life -= 0.025;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.shadowColor = '#FFD700';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  };

  // --- АУДИО (WEB AUDIO API ХИП-ХОП БИТ) ---
  const BeatAudio = {
    ctx: null,
    isPlaying: false,
    muted: false,
    step: 0,
    pulse: 0,

    start() {
      if (this.isPlaying) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.isPlaying = true;
      setInterval(() => this.tick(), 145);
    },

    tick() {
      if (this.muted || !this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const s = this.step % 16;
      if (s === 0 || s === 3 || s === 6 || s === 10 || s === 12) {
        this.playKick();
        this.pulse = 1.0;
      }
      if (s === 4 || s === 12) {
        this.playSnare();
        this.pulse = Math.max(this.pulse, 0.75);
      }
      if (s % 2 === 0 || s === 15) this.playHat();
      if (s === 0 || s === 6 || s === 10) this.playBass(s === 10 ? 65.41 : 55.0);
      this.step++;
    },

    playKick() {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
      gain.gain.setValueAtTime(0.32, now);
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
      gain.gain.setValueAtTime(0.16, now);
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
      gain.gain.setValueAtTime(0.02, now);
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
      gain.gain.setValueAtTime(0.16, now);
gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
osc.connect(gain);
gain.connect(this.ctx.destination);
osc.start(now);
osc.stop(now + 0.28);
}
};
// --- ЭФФЕКТЫ НА СЦЕНЕ ---
const SceneFX = {
eqBars: new Array(24).fill(6),
camFlashes: [],
bills: [],
init() {
setInterval(() => {
if (Math.random() < 0.35) this.triggerCameraFlash();
}, 3000);
},
triggerCameraFlash() {
this.camFlashes.push({
x: Math.random() * window.innerWidth,
y: window.innerHeight * (0.15 + Math.random() * 0.4),
alpha: 0.85,
radius: 40 + Math.random() * 65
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
fontSize: isCrit ? '25px' : '18px',
textShadow: isCrit ? '0 0 14px #FF4500, 2px 2px 0 #000' : '1px 2px 0 #000',
pointerEvents: 'none',
zIndex: '60',
transition: 'transform 0.55s cubic-bezier(0.18, 0.89, 0.32, 1.28), opacity 0.55s ease-out'
});
document.body.appendChild(el);
requestAnimationFrame(() => {
const shiftX = (Math.random() - 0.5) * 40;
el.style.transform = 'translate(calc(-50% + ' + shiftX + 'px), -100px) scale(' + (isCrit ? '1.25' : '1.05') + ')';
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
render(ctx, w, h, beatPulse, isFullHype) {
if (isFullHype) {
const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.8);
grad.addColorStop(0, 'rgba(255, 215, 0, 0)');
grad.addColorStop(1, 'rgba(255, 200, 0, ' + (0.25 + beatPulse * 0.2) + ')');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, w, h);
}
// Полупрозрачный эквалайзер в небе на горизонте
const barCount = this.eqBars.length;
const barWidth = (w * 0.7) / barCount;
const startX = w * 0.15;
const baseY = h * 0.36;
for (let i = 0; i < barCount; i++) {
const arch = Math.sin((i / barCount) * Math.PI);
const target = 5 + beatPulse * 48 * arch + Math.random() * 8;
this.eqBars[i] += (target - this.eqBars[i]) * 0.28;
ctx.fillStyle = isFullHype ? 'rgba(255, 215, 0, 0.45)' : 'rgba(255, 255, 255, 0.28)';
ctx.fillRect(startX + i * barWidth + 2, baseY - this.eqBars[i], Math.max(2, barWidth - 4), this.eqBars[i]);
}
// Вспышки камер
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
// --- ИНИЦИАЛИЗАЦИЯ CANVAS И ИНТЕРФЕЙСА ---
document.body.innerHTML = '';
Object.assign(document.body.style, {
margin: '0',
padding: '0',
overflow: 'hidden',
backgroundColor: '#1a1a1a',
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
background: 'rgba(15, 15, 22, 0.86)',
border: '1px solid rgba(255,255,255,0.18)',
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
return el('span', null, initialText, pill);
}
uiRefs.money = createResPill('💵', '$0');
uiRefs.gold = createResPill('🟨', '10');
uiRefs.income = createResPill('📈', '$0/сек');
uiRefs.fans = createResPill('👥', '0');
// Кнопка звука
const muteBtn = el('button', {
position: 'fixed',
top: '54px',
right: '10px',
background: 'rgba(15, 15, 22, 0.88)',
border: '1px solid rgba(255,255,255,0.25)',
borderRadius: '12px',
padding: '7px 10px',
color: '#fff',
fontSize: '12px',
fontWeight: '700',
zIndex: '20'
}, '🔊 Бит', document.body);
muteBtn.addEventListener('click', (e) => {
e.stopPropagation();
BeatAudio.start();
BeatAudio.muted = !BeatAudio.muted;
muteBtn.textContent = BeatAudio.muted ? '🔇 Тихо' : '🔊 Бит';
});
// Плашка прогресса района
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
maxWidth: '220px'
}, null, document.body);
uiRefs.questTitle = el('div', { fontWeight: '800', color: '#FFD700', marginBottom: '2px' }, 'Глава 1: Из грязи в князи', questBox);
uiRefs.questDesc = el('div', { fontSize: '11px', opacity: '0.9' }, 'Обнови Микрофон, Дом и Тачку (0/3)', questBox);
// Шкала хайпа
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
// Меню магазина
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
const titles = { crib: '🏠 Недвижимость', music: '📻 Аппаратура', style: '👕 Тачки и Стиль', battle: '👄 Баттлы', girls: '👩 Тусовка' };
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
const badge = item.isUpgradeStage && item.level === 0 ? ' [НОВОЕ]' : '';
el('div', { fontWeight: '800', fontSize: '13px' }, item.name + ' (Ур. ' + item.level + ')' + badge, info);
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
const wasZero = item.level === 0;
state.money -= currentCost;
item.level += 1;
state.fans += item.level * 6;
recalcStats(state);
saveState();
// Плавный визуальный переход со старого объекта на новый при первой покупке
if (wasZero && item.isUpgradeStage) {
const w = canvas.width;
const h = canvas.height;
if (item.id === 'house') MorphFX.triggerUpgrade('house', w * 0.25, h * 0.48);
if (item.id === 'car') MorphFX.triggerUpgrade('car', w * 0.72, h * 0.62);
if (item.id === 'mic') MorphFX.triggerUpgrade('mic', w * 0.64, h * 0.63);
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
{ id: 'crib', icon: '🏠', label: 'Дом' },
{ id: 'music', icon: '📻', label: 'Звук' },
{ id: 'style', icon: '🚘', label: 'Тачка' },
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
uiRefs.questDesc.textContent = state.chapterStep >= 3
? '✅ Район прокачан! Стань легендой!'
: 'Обнови Микрофон, Дом и Тачку (' + state.chapterStep + '/3)';
}
// --- ОБРАБОТКА ТАПА ---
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
if (isCrit) SceneFX.triggerCameraFlash();
updateHUD();
if (activeTab) renderShopItems(activeTab);
}
canvas.addEventListener('pointerdown', (e) => {
handleTap(e.clientX, e.clientY);
});
setInterval(() => {
if (state.passiveIncome > 0) state.money += state.passiveIncome / 4;
state.energy = Math.max(0, state.energy - 1.2);
updateHUD();
}, 250);
setInterval(() => saveState(), 5000);
// --- ФУНКЦИЯ ОТРИСОВКИ ПЕРЕХОДА ОБЪЕКТОВ ---
function drawMorphingObject(objKey, drawOldFn, drawNewFn, centerX, centerY) {
const m = MorphFX.objects[objKey];
if (!m.active) {
if (m.progress >= 1) drawNewFn(1, 1);
else drawOldFn(1, 1);
return;
}
const t = m.anim;
// Первая половина (0..0.5): старый объект сжимается, вспыхивает белым и растворяется
if (t < 0.5) {
const p = t / 0.5;
const alpha = 1 - p;
const scale = 1 - p * 0.25;
drawOldFn(alpha, scale);
}
// Вторая половина (0.5..1.0): новый объект выпрыгивает с эффектом пружины
if (t >= 0.4) {
const p = Math.min(1, (t - 0.4) / 0.6);
// Эффект пружины (overshoot)
const springScale = 1 + Math.sin(p * Math.PI) * 0.18 - (1 - p) * 0.35;
drawNewFn(p, springScale);
}
// Золотое сияние перехода в центре объекта
const glowAlpha = Math.sin(t * Math.PI) * 0.85;
const rad = 70 + Math.sin(t * Math.PI) * 80;
const grad = ctx.createRadialGradient(centerX, centerY, 5, centerX, centerY, rad);
grad.addColorStop(0, 'rgba(255, 240, 150, ' + glowAlpha + ')');
grad.addColorStop(1, 'rgba(255, 215, 0, 0)');
ctx.fillStyle = grad;
ctx.beginPath();
ctx.arc(centerX, centerY, rad, 0, Math.PI * 2);
ctx.fill();
}
// --- ГЛАВНЫЙ ЦИКЛ ОТРИСОВКИ ---
SceneFX.init();
updateHUD();
function gameLoop() {
const w = canvas.width;
const h = canvas.height;
BeatAudio.pulse *= 0.88;
rapperJump *= 0.84;
MorphFX.update();
ctx.clearRect(0, 0, w, h);
// 1. Новый фон (пустырь и улица)
if (bgImg.complete && bgImg.naturalWidth > 0) {
const scale = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
const bw = bgImg.naturalWidth * scale;
const bh = bgImg.naturalHeight * scale;
ctx.drawImage(bgImg, (w - bw) / 2, (h - bh) / 2, bw, bh);
} else {
ctx.fillStyle = '#3a352f';
ctx.fillRect(0, 0, w, h);
}
// 2. Эквалайзер, свечение хайпа и вспышки
const isFullHype = state.energy >= 90;
SceneFX.render(ctx, w, h, BeatAudio.pulse, isFullHype);
// 3. ДОМ (Слева на участке)
const houseX = w * 0.24;
const houseY = h * 0.49;
drawMorphingObject(
'house',
// Старый дом (с вырезанным белым фоном)
(alpha, scale) => {
if (!sprites.houseOld.ready) return;
ctx.save();
ctx.globalAlpha = alpha;
const hw = Math.min(w * 0.46, 220) * scale;
const hh = hw * (sprites.houseOld.canvas.height / sprites.houseOld.canvas.width);
ctx.drawImage(sprites.houseOld.canvas, houseX - hw * 0.45, houseY - hh * 0.55, hw, hh);
ctx.restore();
},
// Новый кирпичный дом (мягко вписан в участок)
(alpha, scale) => {
if (!sprites.houseNew.complete || sprites.houseNew.naturalWidth === 0) return;
ctx.save();
ctx.globalAlpha = alpha;
const hw = Math.min(w * 0.52, 250) * scale;
const hh = hw * (sprites.houseNew.naturalHeight / sprites.houseNew.naturalWidth);
ctx.beginPath();
ctx.roundRect(houseX - hw * 0.45, houseY - hh * 0.55, hw, hh, 16);
ctx.clip();
ctx.drawImage(sprites.houseNew, houseX - hw * 0.45, houseY - hh * 0.55, hw, hh);
ctx.restore();
},
houseX,
houseY
);
// 4. МАШИНА (Справа на парковке)
const carX = w * 0.72;
const carY = h * 0.62;
drawMorphingObject(
'car',
// Старая ржавая машина
(alpha, scale) => {
if (!sprites.carOld.complete || sprites.carOld.naturalWidth === 0) return;
ctx.save();
ctx.globalAlpha = alpha;
const cw = Math.min(w * 0.46, 215) * scale;
const ch = cw * (sprites.carOld.naturalHeight / sprites.carOld.naturalWidth);
ctx.beginPath();
ctx.roundRect(carX - cw * 0.5, carY - ch * 0.45, cw, ch, 14);
ctx.clip();
ctx.drawImage(sprites.carOld, carX - cw * 0.5, carY - ch * 0.45, cw, ch);
ctx.restore();
},
// Новый Майбах (с вырезанным белым фоном)
(alpha, scale) => {
if (!sprites.carNew.ready) return;
ctx.save();
ctx.globalAlpha = alpha;
const cw = Math.min(w * 0.52, 245) * scale;
const ch = cw * (sprites.carNew.canvas.height / sprites.carNew.canvas.width);
ctx.drawImage(sprites.carNew.canvas, carX - cw * 0.5, carY - ch * 0.45, cw, ch);
ctx.restore();
},
carX,
carY
);
// 5. ПЕРСОНАЖ (В центре, качает под бит и прыгает при тапе)
const bounceY = Math.sin(Date.now() * 0.008) * 4 - BeatAudio.pulse * 10 - rapperJump * 26;
const tilt = Math.sin(Date.now() * 0.006) * 0.03 + (rapperJump > 0.1 ? Math.sin(rapperJump * 10) * 0.05 : 0);
const scaleX = 1 + BeatAudio.pulse * 0.035;
const scaleY = 1 - BeatAudio.pulse * 0.02 + rapperJump * 0.06;
const rapX = w * 0.45;
const rapY = h * 0.65;
if (sprites.rapper.ready) {
ctx.save();
ctx.translate(rapX, rapY + bounceY);
ctx.rotate(tilt);
const rw = Math.min(w * 0.52, 235) * scaleX;
const rh = rw * (sprites.rapper.canvas.height / sprites.rapper.canvas.width) * scaleY;
ctx.drawImage(sprites.rapper.canvas, -rw * 0.5, -rh * 0.5, rw, rh);
ctx.restore();
}
// 6. МИКРОФОН (Рядом с рэпером)
const micX = w * 0.63;
const micY = h * 0.65 + bounceY * 0.45;
drawMorphingObject(
'mic',
// Старый обмотанный микрофон
(alpha, scale) => {
if (!sprites.micOld.ready) return;
ctx.save();
ctx.globalAlpha = alpha;
const mw = Math.min(w * 0.25, 110) * scale;
const mh = mw * (sprites.micOld.canvas.height / sprites.micOld.canvas.width);
ctx.drawImage(sprites.micOld.canvas, micX - mw * 0.5, micY - mh * 0.45, mw, mh);
ctx.restore();
},
// Новый золотой микрофон с поп-фильтром
(alpha, scale) => {
if (!sprites.micNew.ready) return;
ctx.save();
ctx.globalAlpha = alpha;
const mw = Math.min(w * 0.28, 125) * scale;
const mh = mw * (sprites.micNew.canvas.height / sprites.micNew.canvas.width);
ctx.drawImage(sprites.micNew.canvas, micX - mw * 0.5, micY - mh * 0.45, mw, mh);
ctx.restore();
},
micX,
micY
);
// 7. Частицы переходов и разлетающиеся купюры
MorphFX.renderParticles(ctx);
SceneFX.renderBills(ctx);
requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);
})();
