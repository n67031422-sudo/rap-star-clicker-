(() => {
  'use strict';

  const SAVE_KEY = 'rapStarDOMV7';

  const ASSET_CANDIDATES = {
    bg: ['bg-street.png', 'bg_street.png', 'bg-street.jpg'],
    rapper: ['rapper-new.png', 'rapper_new.png', 'Rapper-new.png'],
    micOld: ['mic-old.png', 'Mic-old.png', 'mic_old.png', 'mic-old.jpg', 'mic-old.webp'],
    micNew: ['mic-new.png', 'Mic-new.png', 'mic_new.png'],
    houseOld: ['house-old.png', 'House-old.png', 'house_old.png'],
    houseNew: ['house-new.png', 'House-new.png', 'house_new.png'],
    carOld: ['car-old.png', 'Car-old.png', 'car_old.png', 'car-old.jpg', 'car-old.webp'],
    carNew: ['car-new.png', 'Car-new.png', 'car_new.png']
  };

  function createDefaultState() {
    return {
      cash: 0,
      fame: 0,
      energy: 100,
      hype: 25,
      totalClicks: 0,
      soundOn: true,
      upgrades: {
        mic: 1,
        house: 1,
        car: 1,
        battle: 1,
        party: 1
      },
      lastSave: Date.now()
    };
  }

  const UPGRADE_CONFIG = [
    {
      id: 'mic',
      tabLabel: 'Звук',
      tabIcon: '📻',
      title: 'Микрофон и студия',
      desc: 'Увеличивает доход за каждый тап и открывает золотой микрофон.',
      baseCost: 25,
      costMult: 1.55,
      tapBonus: 2,
      passiveBonus: 0,
      fameBonus: 1
    },
    {
      id: 'house',
      tabLabel: 'Дом',
      tabIcon: '🏠',
      title: 'Район и особняк',
      desc: 'Заменяет старую хижину на кирпичный коттедж и даёт пассивный доход.',
      baseCost: 80,
      costMult: 1.65,
      tapBonus: 1,
      passiveBonus: 5,
      fameBonus: 5
    },
    {
      id: 'car',
      tabLabel: 'Тачка',
      tabIcon: '🚘',
      title: 'Автопарк',
      desc: 'Меняет ржавую развалюху на чёрный Maybach и бустит хайп.',
      baseCost: 150,
      costMult: 1.7,
      tapBonus: 3,
      passiveBonus: 10,
      fameBonus: 10
    },
    {
      id: 'battle',
      tabLabel: 'Баттл',
      tabIcon: '👄',
      title: 'Уличные баттлы',
      desc: 'Усиливает криты и множитель хайпа при серии кликов.',
      baseCost: 120,
      costMult: 1.6,
      tapBonus: 4,
      passiveBonus: 4,
      fameBonus: 8
    },
    {
      id: 'party',
      tabLabel: 'Туса',
      tabIcon: '👱‍♀️',
      title: 'Тусовки и клипы',
      desc: 'Привлекает фанатов каждую секунду и ускоряет восстановление хайпа.',
      baseCost: 220,
      costMult: 1.75,
      tapBonus: 2,
      passiveBonus: 18,
      fameBonus: 15
    }
  ];

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      return {
        cash: Number(parsed.cash) || 0,
        fame: Number(parsed.fame) || 0,
        energy: typeof parsed.energy === 'number' ? parsed.energy : 100,
        hype: typeof parsed.hype === 'number' ? parsed.hype : 25,
        totalClicks: Number(parsed.totalClicks) || 0,
        soundOn: parsed.soundOn !== false,
        upgrades: {
          mic: (parsed.upgrades && Number(parsed.upgrades.mic)) || 1,
          house: (parsed.upgrades && Number(parsed.upgrades.house)) || 1,
          car: (parsed.upgrades && Number(parsed.upgrades.car)) || 1,
          battle: (parsed.upgrades && Number(parsed.upgrades.battle)) || 1,
          party: (parsed.upgrades && Number(parsed.upgrades.party)) || 1
        },
        lastSave: Number(parsed.lastSave) || Date.now()
      };
    } catch (e) {
      return createDefaultState();
    }
  }

  let state = loadState();

  function saveState() {
    try {
      state.lastSave = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore storage errors
    }
  }

  function formatMoney(num) {
    if (num < 1000) return '$' + Math.floor(num);
    const units = ['K', 'M', 'B', 'T'];
    let u = -1;
    let val = num;
    while (val >= 1000 && u < units.length - 1) {
      val /= 1000;
      u += 1;
    }
    return '$' + val.toFixed(val >= 100 ? 0 : val >= 10 ? 1 : 2) + units[u];
  }

  function formatNumber(num) {
    if (num < 1000) return String(Math.floor(num));
    const units = ['K', 'M', 'B', 'T'];
    let u = -1;
    let val = num;
    while (val >= 1000 && u < units.length - 1) {
      val /= 1000;
      u += 1;
    }
    return val.toFixed(val >= 100 ? 0 : 1) + units[u];
  }

  function getUpgradeCost(cfg) {
    const lvl = state.upgrades[cfg.id] || 1;
    return Math.floor(cfg.baseCost * Math.pow(cfg.costMult, lvl - 1));
  }

  function getTapPower() {
    let base = 1;
    for (let i = 0; i < UPGRADE_CONFIG.length; i += 1) {
      const cfg = UPGRADE_CONFIG[i];
      const lvl = state.upgrades[cfg.id] || 1;
      base += (lvl - 1) * cfg.tapBonus;
    }
    const hypeMult = 1 + (state.hype / 100) * 1.5;
    return Math.max(1, Math.round(base * hypeMult));
  }

  function getPassiveIncome() {
    let passive = 0;
    for (let i = 0; i < UPGRADE_CONFIG.length; i += 1) {
      const cfg = UPGRADE_CONFIG[i];
      const lvl = state.upgrades[cfg.id] || 1;
      passive += (lvl - 1) * cfg.passiveBonus;
    }
    return passive;
  }

  // --- IMAGE CUTOUT & FALLBACKS ---

  function cropCanvasToContent(srcCanvas, pad) {
    const w = srcCanvas.width;
    const h = srcCanvas.height;
    const ctx = srcCanvas.getContext('2d');
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (data[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }

    if (!found) return srcCanvas;

    const p = pad || 4;
    minX = Math.max(0, minX - p);
    minY = Math.max(0, minY - p);
    maxX = Math.min(w - 1, maxX + p);
    maxY = Math.min(h - 1, maxY + p);

    const cw = Math.max(1, maxX - minX + 1);
    const ch = Math.max(1, maxY - minY + 1);

    const out = document.createElement('canvas');
    out.width = cw;
    out.height = ch;
    out.getContext('2d').drawImage(srcCanvas, minX, minY, cw, ch, 0, 0, cw, ch);
    return out;
  }

  function hasExistingTransparency(data, w, h) {
    let transparentCount = 0;
    const step = 4;
    let sampled = 0;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        sampled += 1;
        if (data[(y * w + x) * 4 + 3] < 40) {
          transparentCount += 1;
        }
      }
    }
    return sampled > 0 && transparentCount / sampled > 0.12;
  }

  function processSpriteCutout(img, options) {
    const opts = options || {};
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);

    if (opts.clearWatermark) {
      const wmW = Math.floor(w * 0.24);
      const wmH = Math.floor(h * 0.12);
      ctx.clearRect(w - wmW, h - wmH, wmW, wmH);
    }

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    if (hasExistingTransparency(data, w, h) && !opts.forceCutout) {
      return cropCanvasToContent(canvas, 4);
    }

    const total = w * h;
    const visited = new Uint8Array(total);
    const bgMask = new Uint8Array(total);
    const queue = new Int32Array(total);
    let qHead = 0;
    let qTail = 0;

    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;
    const sampleStep = Math.max(1, Math.floor(Math.min(w, h) / 40));

    for (let x = 0; x < w; x += sampleStep) {
      const topIdx = x * 4;
      if (data[topIdx + 3] > 200) {
        sumR += data[topIdx];
        sumG += data[topIdx + 1];
        sumB += data[topIdx + 2];
        count += 1;
      }
    }
    const refR = count > 0 ? sumR / count : 245;
    const refG = count > 0 ? sumG / count : 245;
    const refB = count > 0 ? sumB / count : 245;

    const distThresh = opts.distThresh || 60;
    const lightThresh = opts.lightThresh || 215;

    function isBackgroundPixel(idx) {
      const p = idx * 4;
      if (data[p + 3] < 30) return true;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];

      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC - minC;
      const lum = (r + g + b) / 3;

      const dr = r - refR;
      const dg = g - refG;
      const db = b - refB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);

      if (dist < distThresh && sat < 45) return true;
      if (lum > lightThresh && sat < 34) return true;

      if (opts.removeSky && b > 155 && lum > 150 && b >= r - 5 && sat < 85) {
        return true;
      }
      return false;
    }

    function pushPixel(x, y) {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      const idx = y * w + x;
      if (visited[idx]) return;
      visited[idx] = 1;
      if (isBackgroundPixel(idx)) {
        bgMask[idx] = 1;
        queue[qTail] = idx;
        qTail += 1;
      }
    }

    for (let x = 0; x < w; x += 1) {
      pushPixel(x, 0);
      pushPixel(x, h - 1);
    }
    for (let y = 0; y < h; y += 1) {
      pushPixel(0, y);
      pushPixel(w - 1, y);
    }

    while (qHead < qTail) {
      const idx = queue[qHead];
      qHead += 1;
      const x = idx % w;
      const y = (idx - x) / w;

      if (x > 0) pushPixel(x - 1, y);
      if (x + 1 < w) pushPixel(x + 1, y);
      if (y > 0) pushPixel(x, y - 1);
      if (y + 1 < h) pushPixel(x, y + 1);
    }

    for (let i = 0; i < total; i += 1) {
      if (bgMask[i]) {
        data[i * 4 + 3] = 0;
      }
    }

    const nextAlpha = new Uint8ClampedArray(total);
    for (let i = 0; i < total; i += 1) {
      nextAlpha[i] = data[i * 4 + 3];
    }
    for (let y = 1; y < h - 1; y += 1) {
for (let x = 1; x < w - 1; x += 1) {
const idx = y * w + x;
const a = data[idx * 4 + 3];
if (a === 0) continue;
let zeroNeighbors = 0;
if (data[(idx - 1) * 4 + 3] === 0) zeroNeighbors += 1;
if (data[(idx + 1) * 4 + 3] === 0) zeroNeighbors += 1;
if (data[(idx - w) * 4 + 3] === 0) zeroNeighbors += 1;
if (data[(idx + w) * 4 + 3] === 0) zeroNeighbors += 1;
if (zeroNeighbors > 0) {
const p = idx * 4;
const lum = (data[p] + data[p + 1] + data[p + 2]) / 3;
const sat = Math.max(data[p], data[p + 1], data[p + 2]) - Math.min(data[p], data[p + 1], data[p + 2]);
if (lum > 190 && sat < 40) {
nextAlpha[idx] = 0;
} else {
nextAlpha[idx] = Math.floor(a * (1 - zeroNeighbors * 0.14));
}
}
}
}
for (let i = 0; i < total; i += 1) {
data[i * 4 + 3] = nextAlpha[i];
}
ctx.putImageData(imgData, 0, 0);
if (opts.blendEdges) {
const cropped = cropCanvasToContent(canvas, 2);
const cw = cropped.width;
const ch = cropped.height;
const cCtx = cropped.getContext('2d');
const cData = cCtx.getImageData(0, 0, cw, ch);
const cd = cData.data;
for (let y = 0; y < ch; y += 1) {
const ny = y / ch;
for (let x = 0; x < cw; x += 1) {
const nx = x / cw;
const p = (y * cw + x) * 4;
let alpha = cd[p + 3];
if (alpha === 0) continue;
if (ny > 0.78) {
const t = Math.min(1, (ny - 0.78) / 0.22);
alpha *= (1 - t * t * 0.92);
}
if (ny > 0.56) {
const edgeDist = Math.min(nx, 1 - nx);
if (edgeDist < 0.15) {
alpha *= (edgeDist / 0.15);
}
}
cd[p + 3] = Math.max(0, Math.min(255, Math.round(alpha)));
}
}
cCtx.putImageData(cData, 0, 0);
return cCtx.canvas;
}
return cropCanvasToContent(canvas, 4);
}
function processCarCutout(img) {
const base = processSpriteCutout(img, {
distThresh: 72,
lightThresh: 202,
blendEdges: false
});
const w = base.width;
const h = base.height;
const ctx = base.getContext('2d');
const imgData = ctx.getImageData(0, 0, w, h);
const data = imgData.data;
for (let y = Math.floor(h * 0.56); y < h; y += 1) {
for (let x = 0; x < w; x += 1) {
const p = (y * w + x) * 4;
const a = data[p + 3];
if (a === 0) continue;
const r = data[p];
const g = data[p + 1];
const b = data[p + 2];
const lum = (r + g + b) / 3;
const sat = Math.max(r, g, b) - Math.min(r, g, b);
if (lum > 175 && sat < 28) {
data[p + 3] = 0;
}
}
}
ctx.putImageData(imgData, 0, 0);
return cropCanvasToContent(base, 4);
}
function createFallbackOldMic() {
const c = document.createElement('canvas');
c.width = 120;
c.height = 260;
const g = c.getContext('2d');
// Tripod base
g.strokeStyle = '#2d3436';
g.lineWidth = 7;
g.lineCap = 'round';
g.beginPath();
g.moveTo(60, 225);
g.lineTo(22, 252);
g.moveTo(60, 225);
g.lineTo(98, 252);
g.moveTo(60, 225);
g.lineTo(60, 255);
g.stroke();
// Stand pole
g.fillStyle = '#3d4450';
g.fillRect(56, 65, 8, 162);
// Old black dynamic mic
g.fillStyle = '#1e2229';
g.beginPath();
g.roundRect(47, 34, 26, 40, 8);
g.fill();
g.fillStyle = '#636e72';
g.beginPath();
g.arc(60, 28, 17, 0, Math.PI * 2);
g.fill();
return c;
}
function createFallbackOldCar() {
const c = document.createElement('canvas');
c.width = 320;
c.height = 140;
const g = c.getContext('2d');
// Rusty body
g.fillStyle = '#7f5539';
g.beginPath();
g.roundRect(22, 62, 276, 46, 12);
g.fill();
g.fillStyle = '#9c6644';
g.beginPath();
g.roundRect(68, 30, 165, 38, 14);
g.fill();
// Windows
g.fillStyle = '#3d5a80';
g.fillRect(80, 38, 62, 22);
g.fillRect(152, 38, 68, 22);
// Rust patches
g.fillStyle = '#582f0e';
g.beginPath();
g.arc(125, 86, 14, 0, Math.PI * 2);
g.arc(235, 82, 11, 0, Math.PI * 2);
g.fill();
// Wheels
g.fillStyle = '#1a1d24';
g.beginPath();
g.arc(82, 110, 22, 0, Math.PI * 2);
g.arc(238, 110, 22, 0, Math.PI * 2);
g.fill();
g.fillStyle = '#95a5a6';
g.beginPath();
g.arc(82, 110, 10, 0, Math.PI * 2);
g.arc(238, 110, 10, 0, Math.PI * 2);
g.fill();
return c;
}
const assets = {};
const missingAssets = new Array();
let assetsReady = false;
function loadImageWithCandidates(candidates) {
return new Promise((resolve) => {
let idx = 0;
function tryNext() {
if (idx >= candidates.length) {
resolve(null);
return;
}
const img = new Image();
img.crossOrigin = 'anonymous';
const url = candidates[idx] + '?v=11';
idx += 1;
img.onload = () => resolve(img);
img.onerror = () => tryNext();
img.src = url;
}
tryNext();
});
}
function loadAllAssets() {
const keys = Object.keys(ASSET_CANDIDATES);
const promises = keys.map((key) =>
loadImageWithCandidates(ASSET_CANDIDATES[key]).then((img) => {
if (!img) {
missingAssets.push(ASSET_CANDIDATES[key][0]);
if (key === 'micOld') assets[key] = createFallbackOldMic();
if (key === 'carOld') assets[key] = createFallbackOldCar();
return;
}
if (key === 'bg') {
assets[key] = img;
} else if (key === 'rapper') {
assets[key] = processSpriteCutout(img, {
clearWatermark: true,
forceCutout: true,
distThresh: 65,
lightThresh: 215
});
} else if (key === 'houseOld' || key === 'houseNew') {
assets[key] = processSpriteCutout(img, {
removeSky: true,
distThresh: 66,
lightThresh: 206,
blendEdges: true
});
} else if (key === 'carOld' || key === 'carNew') {
assets[key] = processCarCutout(img);
} else {
assets[key] = processSpriteCutout(img, {
distThresh: 55,
lightThresh: 222
});
}
})
);
return Promise.all(promises).then(() => {
assetsReady = true;
});
}
// --- WEB AUDIO SYNTHESIZER ---
let audioCtx = null;
let beatStep = 0;
let beatTimer = 0;
function ensureAudio() {
if (!state.soundOn) return;
if (!audioCtx) {
const AC = window.AudioContext || window.webkitAudioContext;
if (AC) audioCtx = new AC();
}
if (audioCtx && audioCtx.state === 'suspended') {
audioCtx.resume();
}
}
function playDrumStep(step) {
if (!state.soundOn || !audioCtx || audioCtx.state !== 'running') return;
const now = audioCtx.currentTime;
if (step === 0 || step === 3 || step === 6) {
const osc = audioCtx.createOscillator();
const gain = audioCtx.createGain();
osc.type = 'sine';
osc.frequency.setValueAtTime(135, now);
osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
gain.gain.setValueAtTime(0.22, now);
gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
osc.connect(gain);
gain.connect(audioCtx.destination);
osc.start(now);
osc.stop(now + 0.17);
}
if (step === 2 || step === 6) {
const osc = audioCtx.createOscillator();
const gain = audioCtx.createGain();
osc.type = 'triangle';
osc.frequency.setValueAtTime(220, now);
osc.frequency.exponentialRampToValueAtTime(90, now + 0.09);
gain.gain.setValueAtTime(0.11, now);
gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
osc.connect(gain);
gain.connect(audioCtx.destination);
osc.start(now);
osc.stop(now + 0.11);
}
const hatOsc = audioCtx.createOscillator();
const hatGain = audioCtx.createGain();
hatOsc.type = 'square';
hatOsc.frequency.setValueAtTime(step % 2 === 0 ? 6400 : 8200, now);
hatGain.gain.setValueAtTime(0.018, now);
hatGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.035);
hatOsc.connect(hatGain);
hatGain.connect(audioCtx.destination);
hatOsc.start(now);
hatOsc.stop(now + 0.04);
}
function playUpgradeSound() {
if (!state.soundOn || !audioCtx || audioCtx.state !== 'running') return;
const now = audioCtx.currentTime;
const notes = new Array(523.25, 659.25, 783.99, 1046.5);
for (let i = 0; i < notes.length; i += 1) {
const osc = audioCtx.createOscillator();
const gain = audioCtx.createGain();
osc.type = 'triangle';
const t = now + i * 0.06;
osc.frequency.setValueAtTime(notes[i], t);
gain.gain.setValueAtTime(0.14, t);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
osc.connect(gain);
gain.connect(audioCtx.destination);
osc.start(t);
osc.stop(t + 0.19);
}
}
// --- DOM UI ---
function injectStyles() {
const style = document.createElement('style');
style.textContent = [
'* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; user-select: none; }',
'html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #14161c; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #fff; }',
'#game-root { position: relative; width: 100%; height: 100%; overflow: hidden; }',
'#scene-canvas { display: block; width: 100%; height: 100%; touch-action: manipulation; }',
'.hud-top { position: absolute; top: 10px; left: 10px; right: 10px; display: flex; justify-content: space-between; align-items: flex-start; pointer-events: none; z-index: 10; gap: 8px; }',
'.quest-card { background: rgba(20, 22, 28, 0.84); border: 1px solid rgba(255, 200, 60, 0.45); border-radius: 14px; padding: 9px 12px; max-width: 62%; backdrop-filter: blur(8px); box-shadow: 0 6px 18px rgba(0,0,0,0.35); }',
'.quest-title { font-size: 12px; font-weight: 800; color: #ffcf4d; margin-bottom: 2px; }',
'.quest-sub { font-size: 11px; color: #e8ecf4; line-height: 1.25; }',
'.hud-right { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; pointer-events: auto; }',
'.pill-badge { background: rgba(20, 22, 28, 0.84); border: 1px solid rgba(255,255,255,0.16); border-radius: 999px; padding: 6px 11px; font-size: 12px; font-weight: 700; display: flex; align-items: center; gap: 5px; backdrop-filter: blur(8px); cursor: pointer; color: #fff; }',
'.pill-badge.danger { border-color: rgba(255, 100, 100, 0.45); color: #ffb4b4; font-size: 11px; padding: 4px 10px; }',
'.stats-row { position: absolute; top: 76px; left: 10px; display: flex; flex-wrap: wrap; gap: 6px; pointer-events: none; z-index: 10; }',
'.stat-chip { background: rgba(18, 20, 26, 0.78); border: 1px solid rgba(255,255,255,0.12); border-radius: 10px; padding: 5px 9px; font-size: 12px; font-weight: 700; backdrop-filter: blur(6px); }',
'.hype-wrap { position: absolute; left: 14px; right: 14px; bottom: 84px; height: 22px; background: rgba(18, 20, 26, 0.85); border-radius: 999px; border: 1px solid rgba(255,255,255,0.2); overflow: hidden; z-index: 10; pointer-events: none; box-shadow: 0 4px 12px rgba(0,0,0,0.4); }',
'.hype-fill { height: 100%; width: 25%; background: linear-gradient(90deg, #19c37d 0%, #f5b727 55%, #ff4d4d 100%); transition: width 0.15s ease-out; }',
'.hype-label { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; letter-spacing: 0.4px; text-shadow: 0 1px 3px rgba(0,0,0,0.9); }',
'.bottom-bar { position: absolute; left: 8px; right: 8px; bottom: 10px; height: 64px; background: rgba(20, 22, 28, 0.92); border: 1px solid rgba(255,255,255,0.14); border-radius: 18px; display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; padding: 5px; z-index: 15; backdrop-filter: blur(10px); }',
'.nav-btn { background: transparent; border: none; border-radius: 12px; color: #d6dbe6; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; cursor: pointer; padding: 2px; transition: background 0.15s, transform 0.1s; }',
'.nav-btn.active { background: rgba(255, 207, 77, 0.18); color: #ffcf4d; }',
'.nav-btn:active { transform: scale(0.94); }',
'.nav-icon { font-size: 19px; line-height: 1; }',
'.nav-text { font-size: 11px; font-weight: 700; }',
'.drawer { position: absolute; left: 10px; right: 10px; bottom: 82px; max-height: 52%; background: rgba(18, 20, 27, 0.96); border: 1px solid rgba(255, 207, 77, 0.35); border-radius: 18px; padding: 12px; z-index: 20; display: none; flex-direction: column; gap: 10px; box-shadow: 0 14px 34px rgba(0,0,0,0.65); backdrop-filter: blur(12px); }',
'.drawer.open { display: flex; }',
'.drawer-head { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px; }',
'.drawer-title { font-size: 15px; font-weight: 800; color: #ffcf4d; }',
'.close-btn { background: rgba(255,255,255,0.12); border: none; color: #fff; border-radius: 999px; width: 28px; height: 28px; font-size: 14px; font-weight: 700; cursor: pointer; }',
'.upgrade-card { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }',
'.upg-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; }',
'.upg-name { font-size: 15px; font-weight: 800; }',
'.upg-lvl { font-size: 12px; font-weight: 700; color: #ffcf4d; background: rgba(255,207,77,0.15); padding: 2px 8px; border-radius: 999px; }',
'.upg-desc { font-size: 12px; color: #c4cbd8; line-height: 1.35; }',
'.upg-stats { font-size: 12px; font-weight: 700; color: #6ee7b7; }',
'.buy-btn { background: linear-gradient(135deg, #ffcf4d, #f59e0b); color: #16181f; border: none; border-radius: 12px; padding: 11px 14px; font-size: 14px; font-weight: 800; cursor: pointer; width: 100%; transition: opacity 0.15s, transform 0.1s; }',
'.buy-btn:disabled { opacity: 0.42; cursor: not-allowed; }',
'.buy-btn:not(:disabled):active { transform: scale(0.98); }'
].join('\n');
document.head.appendChild(style);
}
injectStyles();
const root = document.getElementById('game-root') || document.body;
while (root.firstChild) {
root.removeChild(root.firstChild);
}
const container = document.createElement('div');
container.id = 'game-root';
root.appendChild(container);
const canvas = document.createElement('canvas');
canvas.id = 'scene-canvas';
container.appendChild(canvas);
const ctx = canvas.getContext('2d');
// Top HUD
const hudTop = document.createElement('div');
hudTop.className = 'hud-top';
container.appendChild(hudTop);
const questCard = document.createElement('div');
questCard.className = 'quest-card';
hudTop.appendChild(questCard);
const questTitle = document.createElement('div');
questTitle.className = 'quest-title';
questCard.appendChild(questTitle);
const questSub = document.createElement('div');
questSub.className = 'quest-sub';
questCard.appendChild(questSub);
const hudRight = document.createElement('div');
hudRight.className = 'hud-right';
hudTop.appendChild(hudRight);
const fameBadge = document.createElement('div');
fameBadge.className = 'pill-badge';
hudRight.appendChild(fameBadge);
const beatBtn = document.createElement('button');
beatBtn.className = 'pill-badge';
beatBtn.type = 'button';
hudRight.appendChild(beatBtn);
const resetBtn = document.createElement('button');
resetBtn.className = 'pill-badge danger';
resetBtn.type = 'button';
resetBtn.textContent = '🔄 Сброс (Ур. 1)';
hudRight.appendChild(resetBtn);
// Stats Row
const statsRow = document.createElement('div');
statsRow.className = 'stats-row';
container.appendChild(statsRow);
const cashChip = document.createElement('div');
cashChip.className = 'stat-chip';
statsRow.appendChild(cashChip);
const incomeChip = document.createElement('div');
incomeChip.className = 'stat-chip';
statsRow.appendChild(incomeChip);
const tapChip = document.createElement('div');
tapChip.className = 'stat-chip';
statsRow.appendChild(tapChip);
// Hype Bar
const hypeWrap = document.createElement('div');
hypeWrap.className = 'hype-wrap';
container.appendChild(hypeWrap);
const hypeFill = document.createElement('div');
hypeFill.className = 'hype-fill';
hypeWrap.appendChild(hypeFill);
const hypeLabel = document.createElement('div');
hypeLabel.className = 'hype-label';
hypeWrap.appendChild(hypeLabel);
// Upgrade Drawer
const drawer = document.createElement('div');
drawer.className = 'drawer';
container.appendChild(drawer);
const drawerHead = document.createElement('div');
drawerHead.className = 'drawer-head';
drawer.appendChild(drawerHead);
const drawerTitle = document.createElement('div');
drawerTitle.className = 'drawer-title';
drawerHead.appendChild(drawerTitle);
const closeDrawerBtn = document.createElement('button');
closeDrawerBtn.className = 'close-btn';
closeDrawerBtn.type = 'button';
closeDrawerBtn.textContent = '✕';
drawerHead.appendChild(closeDrawerBtn);
const drawerBody = document.createElement('div');
drawer.appendChild(drawerBody);
// Bottom Navigation
const bottomBar = document.createElement('div');
bottomBar.className = 'bottom-bar';
container.appendChild(bottomBar);
let activeTabId = null;
const navButtons = {};
const TAB_ORDER = ['house', 'mic', 'car', 'battle', 'party'];
TAB_ORDER.forEach((tabId) => {
const cfg = UPGRADE_CONFIG.find((c) => c.id === tabId);
if (!cfg) return;
const btn = document.createElement('button');
btn.className = 'nav-btn';
btn.type = 'button';
const iconEl = document.createElement('div');
iconEl.className = 'nav-icon';
iconEl.textContent = cfg.tabIcon;
btn.appendChild(iconEl);
const textEl = document.createElement('div');
textEl.className = 'nav-text';
textEl.textContent = cfg.tabLabel;
btn.appendChild(textEl);
btn.addEventListener('click', () => {
ensureAudio();
if (activeTabId === cfg.id) {
activeTabId = null;
drawer.classList.remove('open');
} else {
activeTabId = cfg.id;
drawer.classList.add('open');
}
renderDrawer();
updateHUD();
});
navButtons[cfg.id] = btn;
bottomBar.appendChild(btn);
});
closeDrawerBtn.addEventListener('click', () => {
activeTabId = null;
drawer.classList.remove('open');
updateHUD();
});
beatBtn.addEventListener('click', () => {
state.soundOn = !state.soundOn;
if (state.soundOn) ensureAudio();
saveState();
updateHUD();
});
// --- MORPH ANIMATION STATE ---
const morphState = {
house: {
upgraded: state.upgrades.house >= 2,
progress: state.upgrades.house >= 2 ? 1 : 0,
animating: false,
flash: 0
},
car: {
upgraded: state.upgrades.car >= 2,
progress: state.upgrades.car >= 2 ? 1 : 0,
animating: false,
flash: 0
},
mic: {
upgraded: state.upgrades.mic >= 2,
progress: state.upgrades.mic >= 2 ? 1 : 0,
animating: false,
flash: 0
}
};
resetBtn.addEventListener('click', () => {
state = createDefaultState();
morphState.house.upgraded = false;
morphState.house.progress = 0;
morphState.house.animating = false;
morphState.house.flash = 0;
morphState.car.upgraded = false;
morphState.car.progress = 0;
morphState.car.animating = false;
morphState.car.flash = 0;
morphState.mic.upgraded = false;
morphState.mic.progress = 0;
morphState.mic.animating = false;
morphState.mic.flash = 0;
saveState();
renderDrawer();
updateHUD();
});
const particles = new Array();
const floatingTexts = new Array();
const shockwaves = new Array();
function spawnUpgradeCelebration(nx, ny, label) {
const w = window.innerWidth;
const h = window.innerHeight;
const cx = w * nx;
const cy = h * ny;
shockwaves.push({
x: cx,
y: cy,
radius: 10,
maxRadius: Math.min(w, h) * 0.34,
alpha: 1
});
for (let i = 0; i < 32; i += 1) {
const angle = (Math.PI * 2 * i) / 32 + (Math.random() - 0.5) * 0.2;
const speed = 90 + Math.random() * 210;
particles.push({
x: cx,
y: cy,
vx: Math.cos(angle) * speed,
vy: Math.sin(angle) * speed - 60,
size: 4 + Math.random() * 5,
color: i % 2 === 0 ? '#ffcf4d' : '#ffffff',
life: 0.85 + Math.random() * 0.4,
maxLife: 1.25
});
}
floatingTexts.push({
x: cx,
y: cy - 20,
vy: -55,
text: label,
color: '#ffcf4d',
scale: 1.2,
life: 1.4,
maxLife: 1.4
});
}
function triggerUpgrade(cfg) {
const cost = getUpgradeCost(cfg);
if (state.cash < cost) return;
ensureAudio();
state.cash -= cost;
state.upgrades[cfg.id] = (state.upgrades[cfg.id] || 1) + 1;
state.fame += cfg.fameBonus;
state.hype = Math.min(100, state.hype + 12);
playUpgradeSound();
const newLvl = state.upgrades[cfg.id];
if (cfg.id === 'house' && newLvl >= 2 && !morphState.house.upgraded) {
morphState.house.upgraded = true;
morphState.house.animating = true;
morphState.house.flash = 1;
spawnUpgradeCelebration(0.28, 0.56, 'НОВЫЙ ОСОБНЯК!');
} else if (cfg.id === 'car' && newLvl >= 2 && !morphState.car.upgraded) {
morphState.car.upgraded = true;
morphState.car.animating = true;
morphState.car.flash = 1;
spawnUpgradeCelebration(0.76, 0.67, 'MAYBACH КУПЛЕН!');
} else if (cfg.id === 'mic' && newLvl >= 2 && !morphState.mic.upgraded) {
morphState.mic.upgraded = true;
morphState.mic.animating = true;
morphState.mic.flash = 1;
spawnUpgradeCelebration(0.62, 0.74, 'ЗОЛОТОЙ МИКРОФОН!');
} else {
spawnUpgradeCelebration(0.48, 0.65, cfg.tabLabel.toUpperCase() + ' УР. ' + newLvl + '!');
}
saveState();
renderDrawer();
updateHUD();
}
function renderDrawer() {
while (drawerBody.firstChild) {
drawerBody.removeChild(drawerBody.firstChild);
}
if (!activeTabId) return;
const cfg = UPGRADE_CONFIG.find((c) => c.id === activeTabId);
if (!cfg) return;
drawerTitle.textContent = cfg.tabIcon + ' ' + cfg.title;
const lvl = state.upgrades[cfg.id] || 1;
const cost = getUpgradeCost(cfg);
const card = document.createElement('div');
card.className = 'upgrade-card';
const row = document.createElement('div');
row.className = 'upg-row';
const nameEl = document.createElement('div');
nameEl.className = 'upg-name';
nameEl.textContent = cfg.tabLabel;
row.appendChild(nameEl);
const lvlEl = document.createElement('div');
lvlEl.className = 'upg-lvl';
lvlEl.textContent = 'Уровень ' + lvl;
row.appendChild(lvlEl);
card.appendChild(row);
const descEl = document.createElement('div');
descEl.className = 'upg-desc';
descEl.textContent = cfg.desc;
card.appendChild(descEl);
const statsEl = document.createElement('div');
statsEl.className = 'upg-stats';
const parts = new Array();
if (cfg.tapBonus > 0) parts.push('+' + formatMoney(cfg.tapBonus) + ' за тап');
if (cfg.passiveBonus > 0) parts.push('+' + formatMoney(cfg.passiveBonus) + '/сек');
parts.push('+' + cfg.fameBonus + ' фанатов');
statsEl.textContent = 'Бонус: ' + parts.join(' • ');
card.appendChild(statsEl);
const buyBtn = document.createElement('button');
buyBtn.className = 'buy-btn';
buyBtn.type = 'button';
buyBtn.disabled = state.cash < cost;
buyBtn.textContent = 'Улучшить за ' + formatMoney(cost);
buyBtn.addEventListener('click', () => triggerUpgrade(cfg));
card.appendChild(buyBtn);
drawerBody.appendChild(card);
}
function updateHUD() {
const upgradedCount =
(state.upgrades.mic >= 2 ? 1 : 0) +
(state.upgrades.house >= 2 ? 1 : 0) +
(state.upgrades.car >= 2 ? 1 : 0);
if (upgradedCount < 3) {
questTitle.textContent = 'Глава 1: Из грязи в князи';
questSub.textContent = 'Обнови Микрофон, Дом и Тачку (' + upgradedCount + '/3)';
} else {
questTitle.textContent = 'Глава 2: Король улиц';
questSub.textContent = 'Прокачивай студию и собирай миллионы фанатов!';
}
fameBadge.textContent = '👥 ' + formatNumber(state.fame);
beatBtn.textContent = state.soundOn ? '🎧 Бит: ВКЛ' : '🔇 Бит: ВЫКЛ';
cashChip.textContent = '💵 ' + formatMoney(state.cash);
incomeChip.textContent = '📈 ' + formatMoney(getPassiveIncome()) + '/сек';
tapChip.textContent = '🎤 ' + formatMoney(getTapPower()) + '/тап';
const hypePct = Math.max(0, Math.min(100, Math.round(state.hype)));
hypeFill.style.width = hypePct + '%';
hypeLabel.textContent = '⚡ ХАЙП ' + hypePct + '%';
TAB_ORDER.forEach((id) => {
const btn = navButtons[id];
if (!btn) return;
if (activeTabId === id) {
btn.classList.add('active');
} else {
btn.classList.remove('active');
}
});
if (activeTabId) {
const buyBtn = drawerBody.querySelector('.buy-btn');
const cfg = UPGRADE_CONFIG.find((c) => c.id === activeTabId);
if (buyBtn && cfg) {
buyBtn.disabled = state.cash < getUpgradeCost(cfg);
}
}
}
// --- CANVAS INTERACTION & RENDERING ---
let rapperBounce = 0;
let beatPulse = 0;
function handleSceneTap(clientX, clientY) {
ensureAudio();
const rect = canvas.getBoundingClientRect();
const x = clientX - rect.left;
const y = clientY - rect.top;
const gain = getTapPower();
state.cash += gain;
state.fame += 1;
state.totalClicks += 1;
state.hype = Math.min(100, state.hype + 2.5);
rapperBounce = 1;
floatingTexts.push({
x: x + (Math.random() - 0.5) * 24,
y: y - 10,
vy: -75,
text: '+' + formatMoney(gain),
color: state.hype >= 75 ? '#ffcf4d' : '#6ee7b7',
scale: state.hype >= 75 ? 1.15 : 1,
life: 0.95,
maxLife: 0.95
});
for (let i = 0; i < 6; i += 1) {
const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
const spd = 50 + Math.random() * 90;
particles.push({
x,
y,
vx: Math.cos(ang) * spd,
vy: Math.sin(ang) * spd,
size: 3 + Math.random() * 3,
color: '#ffcf4d',
life: 0.55,
maxLife: 0.55
});
}
updateHUD();
}
canvas.addEventListener('pointerdown', (e) => {
e.preventDefault();
handleSceneTap(e.clientX, e.clientY);
});
function resizeCanvas() {
const dpr = Math.min(window.devicePixelRatio || 1, 2);
const w = window.innerWidth;
const h = window.innerHeight;
canvas.width = Math.floor(w * dpr);
canvas.height = Math.floor(h * dpr);
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
function drawCoverBackground(img, w, h) {
if (!img || !img.width || !img.height) {
const grad = ctx.createLinearGradient(0, 0, 0, h);
grad.addColorStop(0, '#4b6584');
grad.addColorStop(1, '#2d3436');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, w, h);
return;
}
const iw = img.width;
const ih = img.height;
const scale = Math.max(w / iw, h / ih);
const dw = iw * scale;
const dh = ih * scale;
const dx = (w - dw) * 0.5;
const dy = (h - dh) * 0.65;
ctx.drawImage(img, dx, dy, dw, dh);
}
function drawGroundShadow(cx, cy, rx, ry, alpha) {
ctx.save();
const grad = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx);
grad.addColorStop(0, 'rgba(0, 0, 0, ' + alpha + ')');
grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
ctx.fillStyle = grad;
ctx.beginPath();
ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
ctx.fill();
ctx.restore();
}
function drawMorphingProp(oldSprite, newSprite, morph, oldBox, newBox, shadowCfg) {
if (!oldSprite && !newSprite) return;
const t = morph.progress;
const activeBox = t >= 0.5 ? newBox : oldBox;
if (shadowCfg) {
drawGroundShadow(
activeBox.cx,
activeBox.bottomY - shadowCfg.offsetY,
shadowCfg.rx,
shadowCfg.ry,
shadowCfg.alpha
);
}
function drawSingle(sprite, box, alpha, scaleMult) {
if (!sprite || alpha <= 0.01) return;
const ratio = Math.min(box.maxW / sprite.width, box.maxH / sprite.height);
const dw = sprite.width * ratio * scaleMult;
const dh = sprite.height * ratio * scaleMult;
const dx = box.cx - dw * 0.5;
const dy = box.bottomY - dh;
ctx.save();
ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
ctx.drawImage(sprite, dx, dy, dw, dh);
ctx.restore();
}
if (t <= 0) {
drawSingle(oldSprite, oldBox, 1, 1);
} else if (t >= 1) {
const pop = 1 + Math.sin(morph.flash * Math.PI) * 0.08;
drawSingle(newSprite, newBox, 1, pop);
} else {
const oldScale = 1 - t * 0.15;
const newScale = 0.82 + t * 0.18 + Math.sin(t * Math.PI) * 0.08;
drawSingle(oldSprite, oldBox, 1 - t, oldScale);
drawSingle(newSprite, newBox, t, newScale);
}
if (morph.flash > 0.01) {
ctx.save();
const r = Math.max(activeBox.maxW, activeBox.maxH) * 0.65;
const g = ctx.createRadialGradient(
activeBox.cx,
activeBox.bottomY - activeBox.maxH * 0.45,
5,
activeBox.cx,
activeBox.bottomY - activeBox.maxH * 0.45,
r
);
g.addColorStop(0, 'rgba(255, 220, 95, ' + (morph.flash * 0.55) + ')');
g.addColorStop(1, 'rgba(255, 220, 95, 0)');
ctx.fillStyle = g;
ctx.beginPath();
ctx.arc(activeBox.cx, activeBox.bottomY - activeBox.maxH * 0.45, r, 0, Math.PI * 2);
ctx.fill();
ctx.restore();
}
}
function renderScene(timeSec) {
const w = window.innerWidth;
const h = window.innerHeight;
ctx.clearRect(0, 0, w, h);
// 1. Background street
drawCoverBackground(assets.bg, w, h);
if (state.hype >= 75) {
const pulse = 0.12 + Math.sin(timeSec * 6) * 0.05;
const aura = ctx.createRadialGradient(w * 0.48, h * 0.65, 20, w * 0.48, h * 0.65, w * 0.6);
aura.addColorStop(0, 'rgba(255, 207, 77, ' + pulse + ')');
aura.addColorStop(1, 'rgba(255, 207, 77, 0)');
ctx.fillStyle = aura;
ctx.fillRect(0, 0, w, h);
}
if (!assetsReady) {
ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
ctx.fillRect(0, 0, w, h);
ctx.fillStyle = '#ffcf4d';
ctx.font = 'bold 18px sans-serif';
ctx.textAlign = 'center';
ctx.fillText('Загрузка улицы...', w * 0.5, h * 0.5);
return;
}
// 2. House on the left lot
drawMorphingProp(
assets.houseOld,
assets.houseNew,
morphState.house,
{
cx: w * 0.25,
bottomY: h * 0.59,
maxW: w * 0.48,
maxH: h * 0.26
},
{
cx: w * 0.30,
bottomY: h * 0.645,
maxW: w * 0.65,
maxH: h * 0.37
},
{
offsetY: 6,
rx: w * 0.22,
ry: 14,
alpha: 0.32
}
);
// 3. Car on the right road
const carOldBox = {
cx: w * 0.76,
bottomY: h * 0.705,
maxW: w * 0.44,
maxH: h * 0.18
};
const carNewBox = {
cx: w * 0.76,
bottomY: h * 0.705,
maxW: w * 0.45,
maxH: h * 0.18
};
drawMorphingProp(
assets.carOld,
assets.carNew,
morphState.car,
carOldBox,
carNewBox,
{
offsetY: 6,
rx: w * 0.17,
ry: 11,
alpha: 0.42
}
);
// 4. Rapper on the foreground pavement
if (assets.rapper) {
const idleBob = Math.sin(timeSec * 4.2) * 3.5 + beatPulse * 4;
const tapScaleX = 1 + rapperBounce * 0.05;
const tapScaleY = 1 - rapperBounce * 0.045;
const maxRapperH = h * 0.46;
const maxRapperW = w * 0.48;
const ratio = Math.min(maxRapperW / assets.rapper.width, maxRapperH / assets.rapper.height);
const dw = assets.rapper.width * ratio * tapScaleX;
const dh = assets.rapper.height * ratio * tapScaleY;
const cx = w * 0.44;
const bottomY = h * 0.845;
drawGroundShadow(cx, bottomY - 4, dw * 0.34, 12, 0.45);
ctx.save();
ctx.drawImage(assets.rapper, cx - dw * 0.5, bottomY - dh + idleBob, dw, dh);
ctx.restore();
}
// 5. Microphone stand right in front of the rapper
const micOldBox = {
cx: w * 0.61,
bottomY: h * 0.845,
maxW: w * 0.22,
maxH: h * 0.31
};
const micNewBox = {
cx: w * 0.62,
bottomY: h * 0.845,
maxW: w * 0.20,
maxH: h * 0.29
};
drawMorphingProp(
assets.micOld,
assets.micNew,
morphState.mic,
micOldBox,
micNewBox,
{
offsetY: 3,
rx: w * 0.055,
ry: 7,
alpha: 0.38
}
);
// 6. Shockwaves
for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
const sw = shockwaves[i];
ctx.save();
ctx.strokeStyle = 'rgba(255, 207, 77, ' + sw.alpha + ')';
ctx.lineWidth = 3;
ctx.beginPath();
ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
ctx.stroke();
ctx.restore();
}
// 7. Particles
for (let i = 0; i < particles.length; i += 1) {
const p = particles[i];
ctx.save();
ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
ctx.fillStyle = p.color;
ctx.beginPath();
ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
ctx.fill();
ctx.restore();
}
// 8. Floating Text
for (let i = 0; i < floatingTexts.length; i += 1) {
const ft = floatingTexts[i];
ctx.save();
ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
ctx.font = '800 ' + Math.round(18 * ft.scale) + 'px sans-serif';
ctx.textAlign = 'center';
ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
ctx.lineWidth = 4;
ctx.strokeText(ft.text, ft.x, ft.y);
ctx.fillStyle = ft.color;
ctx.fillText(ft.text, ft.x, ft.y);
ctx.restore();
}
}
// --- MAIN LOOP ---
let lastFrame = performance.now();
let passiveAccum = 0;
let saveAccum = 0;
function loop(now) {
const dt = Math.min(0.1, (now - lastFrame) / 1000);
lastFrame = now;
beatTimer += dt;
const stepInterval = 60 / 92 / 2;
if (beatTimer >= stepInterval) {
beatTimer -= stepInterval;
playDrumStep(beatStep);
if (beatStep === 0 || beatStep === 3 || beatStep === 6) {
beatPulse = 1;
}
beatStep = (beatStep + 1) % 8;
}
beatPulse = Math.max(0, beatPulse - dt * 5.5);
rapperBounce = Math.max(0, rapperBounce - dt * 7);
const propKeys = ['house', 'car', 'mic'];
for (let i = 0; i < propKeys.length; i += 1) {
const m = morphState[propKeys[i]];
if (m.animating) {
m.progress = Math.min(1, m.progress + dt * 1.6);
if (m.progress >= 1) {
m.animating = false;
}
}
if (m.flash > 0) {
m.flash = Math.max(0, m.flash - dt * 1.4);
}
}
const hypeDecay = Math.max(1.5, 4.5 - (state.upgrades.party - 1) * 0.25);
state.hype = Math.max(0, state.hype - hypeDecay * dt);
passiveAccum += dt;
if (passiveAccum >= 0.25) {
const passive = getPassiveIncome();
if (passive > 0) {
state.cash += passive * passiveAccum;
state.fame += (state.upgrades.party - 1) * 0.5 * passiveAccum;
}
passiveAccum = 0;
updateHUD();
}
for (let i = particles.length - 1; i >= 0; i -= 1) {
const p = particles[i];
p.x += p.vx * dt;
p.y += p.vy * dt;
p.vy += 260 * dt;
p.life -= dt;
if (p.life <= 0) {
particles.splice(i, 1);
}
}
for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
const sw = shockwaves[i];
sw.radius += (sw.maxRadius - sw.radius) * 6 * dt;
sw.alpha -= dt * 1.4;
if (sw.alpha <= 0) {
shockwaves.splice(i, 1);
}
}
for (let i = floatingTexts.length - 1; i >= 0; i -= 1) {
const ft = floatingTexts[i];
ft.y += ft.vy * dt;
ft.life -= dt;
if (ft.life <= 0) {
floatingTexts.splice(i, 1);
}
}
saveAccum += dt;
if (saveAccum >= 5) {
saveAccum = 0;
saveState();
}
renderScene(now / 1000);
requestAnimationFrame(loop);
}
updateHUD();
loadAllAssets().then(() => {
updateHUD();
});
requestAnimationFrame(loop);
})();
