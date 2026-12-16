(function () {
  "use strict";

  var SAVE_KEY = "rapStarDOMV7";

  var ASSET_CANDIDATES = {
    bgStreet: new Array("bg-street.png", "bg-street.webp", "bg-street.jpg", "BG-STREET.png"),
    rapperStatic: new Array("rapper-new.png", "rapper-new.webp", "rapper.png", "RAPPER-NEW.png"),
    micOld: new Array("mic-old.png", "mic-old.webp", "MIC-OLD.png", "mic_old.png"),
    micNew: new Array("mic-new.png", "mic-new.webp", "MIC-NEW.png", "mic_new.png"),
    houseOld: new Array("house-old.png", "house-old.webp", "HOUSE-OLD.png", "house_old.png"),
    houseNew: new Array("house-new.png", "house-new.webp", "HOUSE-NEW.png", "house_new.png"),
    carOld: new Array("car-old.png", "car-old.webp", "CAR-OLD.png", "car_old.png"),
    carNew: new Array("car-new.png", "car-new.webp", "CAR-NEW.png", "car_new.png")
  };

  var VIDEO_CANDIDATES = new Array("rapper-anim.mp4", "rapper-anim.webm", "RAPPER-ANIM.mp4");

  var rawImages = {};
  var processedSprites = {};

  var rapperVideo = null;
  var rapperVideoReady = false;
  var videoWorkCanvas = document.createElement("canvas");
  var videoWorkCtx = videoWorkCanvas.getContext("2d", { willReadFrequently: true });

  var state = {
    money: 0,
    gold: 10,
    fans: 0,
    energy: 0,
    maxEnergy: 100,
    chapter: 1,
    stage: 1,
    activeTab: "music",
    menuOpen: true,
    soundOn: false,
    upgrades: {
      mic: 1,
      beat: 1,
      house: 1,
      car: 1,
      style: 1,
      girl: 0
    },
    morphs: {
      mic: { active: false, progress: 1 },
      house: { active: false, progress: 1 },
      car: { active: false, progress: 1 }
    }
  };

  function loadState() {
    try {
      var saved = localStorage.getItem(SAVE_KEY);
      if (saved) {
        var parsed = JSON.parse(saved);
        if (typeof parsed.money === "number") state.money = parsed.money;
        if (typeof parsed.gold === "number") state.gold = parsed.gold;
        if (typeof parsed.fans === "number") state.fans = parsed.fans;
        if (typeof parsed.energy === "number") state.energy = parsed.energy;
        if (typeof parsed.chapter === "number") state.chapter = parsed.chapter;
        if (typeof parsed.stage === "number") state.stage = parsed.stage;
        if (parsed.upgrades) {
          if (typeof parsed.upgrades.mic === "number") state.upgrades.mic = parsed.upgrades.mic;
          if (typeof parsed.upgrades.beat === "number") state.upgrades.beat = parsed.upgrades.beat;
          if (typeof parsed.upgrades.house === "number") state.upgrades.house = parsed.upgrades.house;
          if (typeof parsed.upgrades.car === "number") state.upgrades.car = parsed.upgrades.car;
          if (typeof parsed.upgrades.style === "number") state.upgrades.style = parsed.upgrades.style;
          if (typeof parsed.upgrades.girl === "number") state.upgrades.girl = parsed.upgrades.girl;
        }
      }
    } catch (e) {}
  }

  function saveState() {
    try {
      var payload = {
        money: state.money,
        gold: state.gold,
        fans: state.fans,
        energy: state.energy,
        chapter: state.chapter,
        stage: state.stage,
        upgrades: state.upgrades
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch (e) {}
  }

  function resetProgress() {
    state.money = 0;
    state.gold = 10;
    state.fans = 0;
    state.energy = 0;
    state.chapter = 1;
    state.stage = 1;
    state.upgrades.mic = 1;
    state.upgrades.beat = 1;
    state.upgrades.house = 1;
    state.upgrades.car = 1;
    state.upgrades.style = 1;
    state.upgrades.girl = 0;
    state.morphs.mic = { active: false, progress: 1 };
    state.morphs.house = { active: false, progress: 1 };
    state.morphs.car = { active: false, progress: 1 };
    saveState();
    renderShopItems();
    updateHUD();
  }

  function formatNumber(num) {
    if (num < 1000) return Math.floor(num).toString();
    var units = new Array("K", "M", "B", "T", "Qa");
    var unitIndex = -1;
    var val = num;
    while (val >= 1000 && unitIndex < units.length - 1) {
      val /= 1000;
      unitIndex++;
    }
    return val.toFixed(val < 10 ? 2 : 1) + units[unitIndex];
  }

  function getTapIncome() {
    var base = 1 + (state.upgrades.mic - 1) * 3;
    var styleMult = 1 + (state.upgrades.style - 1) * 0.25;
    var hypeMult = state.energy >= 95 ? 2 : 1;
    return Math.floor(base * styleMult * hypeMult);
  }

  function getPassiveIncome() {
    var beatInc = (state.upgrades.beat - 1) * 4;
    var houseInc = (state.upgrades.house - 1) * 8;
    var carInc = (state.upgrades.car - 1) * 12;
    var girlMult = 1 + state.upgrades.girl * 0.5;
    return Math.floor((beatInc + houseInc + carInc) * girlMult);
  }

  function getUpgradeCost(key) {
    var lvl = state.upgrades[key] || 1;
    var baseMap = {
      mic: 15,
      beat: 40,
      house: 120,
      car: 250,
      style: 80,
      girl: 500
    };
    var base = baseMap[key] || 20;
    var mult = key === "girl" ? 2.4 : 1.55;
    return Math.floor(base * Math.pow(mult, key === "girl" ? lvl : lvl - 1));
  }

  // Вырезка белого фона (flood-fill от краёв) и водяного знака
  function removeWhiteBackground(img, cropBottomRightWatermark, featherEdges) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    if (!w || !h) return null;

    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    var cx = c.getContext("2d");
    cx.drawImage(img, 0, 0, w, h);

    var imgData = cx.getImageData(0, 0, w, h);
    var data = imgData.data;

    if (cropBottomRightWatermark) {
      var wmX = Math.floor(w * 0.72);
      var wmY = Math.floor(h * 0.89);
      for (var y = wmY; y < h; y++) {
        for (var x = wmX; x < w; x++) {
          var idx = (y * w + x) * 4;
          data[idx] = 255;
          data[idx + 1] = 255;
          data[idx + 2] = 255;
          data[idx + 3] = 0;
        }
      }
    }

    var visited = new Uint8Array(w * h);
    var stack = new Int32Array(w * h);
    var top = 0;

    function isNearWhite(pos) {
      var i = pos * 4;
      if (data[i + 3] < 20) return true;
      var r = data[i];
      var g = data[i + 1];
      var b = data[i + 2];
      return r > 228 && g > 228 && b > 228 && Math.abs(r - g) < 18 && Math.abs(g - b) < 18;
    }

    for (var bx = 0; bx < w; bx++) {
      var pTop = bx;
      var pBot = (h - 1) * w + bx;
      if (!visited[pTop] && isNearWhite(pTop)) {
        visited[pTop] = 1;
        stack[top++] = pTop;
      }
      if (!visited[pBot] && isNearWhite(pBot)) {
        visited[pBot] = 1;
        stack[top++] = pBot;
      }
    }

    for (var by = 0; by < h; by++) {
      var pLeft = by * w;
      var pRight = by * w + (w - 1);
      if (!visited[pLeft] && isNearWhite(pLeft)) {
        visited[pLeft] = 1;
        stack[top++] = pLeft;
      }
      if (!visited[pRight] && isNearWhite(pRight)) {
        visited[pRight] = 1;
        stack[top++] = pRight;
      }
    }

    while (top > 0) {
      var curr = stack[--top];
      data[curr * 4 + 3] = 0;

      var cxPos = curr % w;
      var cyPos = (curr - cxPos) / w;

      if (cxPos > 0) {
        var nL = curr - 1;
        if (!visited[nL] && isNearWhite(nL)) {
          visited[nL] = 1;
          stack[top++] = nL;
        }
      }
      if (cxPos < w - 1) {
        var nR = curr + 1;
        if (!visited[nR] && isNearWhite(nR)) {
          visited[nR] = 1;
          stack[top++] = nR;
        }
      }
      if (cyPos > 0) {
        var nU = curr - w;
        if (!visited[nU] && isNearWhite(nU)) {
          visited[nU] = 1;
          stack[top++] = nU;
        }
      }
      if (cyPos < h - 1) {
        var nD = curr + w;
        if (!visited[nD] && isNearWhite(nD)) {
          visited[nD] = 1;
          stack[top++] = nD;
        }
      }
    }

    if (featherEdges) {
      for (var fy = 1; fy < h - 1; fy++) {
        for (var fx = 1; fx < w - 1; fx++) {
          var fPos = fy * w + fx;
          var fIdx = fPos * 4;
          if (data[fIdx + 3] > 0) {
            var transparentNeighbors = 0;
            if (data[(fPos - 1) * 4 + 3] === 0) transparentNeighbors++;
            if (data[(fPos + 1) * 4 + 3] === 0) transparentNeighbors++;
            if (data[(fPos - w) * 4 + 3] === 0) transparentNeighbors++;
            if (data[(fPos + w) * 4 + 3] === 0) transparentNeighbors++;
            if (transparentNeighbors > 0) {
              var lum = (data[fIdx] + data[fIdx + 1] + data[fIdx + 2]) / 3;
              if (lum > 195) {
                data[fIdx + 3] = Math.max(0, data[fIdx + 3] - transparentNeighbors * 55);
              }
            }
          }
        }
      }
    }

    cx.putImageData(imgData, 0, 0);
    return c;
  }

  // Обработка текущего кадра видео рэпера на лету
  function getProcessedVideoFrame() {
    if (!rapperVideo || !rapperVideoReady || rapperVideo.readyState < 2) return null;

    var vw = rapperVideo.videoWidth;
    var vh = rapperVideo.videoHeight;
    if (!vw || !vh) return null;

    var scale = Math.min(1, 360 / vh);
    var w = Math.floor(vw * scale);
    var h = Math.floor(vh * scale);

    if (videoWorkCanvas.width !== w || videoWorkCanvas.height !== h) {
      videoWorkCanvas.width = w;
      videoWorkCanvas.height = h;
    }

    videoWorkCtx.clearRect(0, 0, w, h);
    videoWorkCtx.drawImage(rapperVideo, 0, 0, w, h);

    try {
      var imgData = videoWorkCtx.getImageData(0, 0, w, h);
      var data = imgData.data;

      // Убираем водяной знак Qwen в правом нижнем углу
      var wmX = Math.floor(w * 0.72);
      var wmY = Math.floor(h * 0.88);
      for (var y = wmY; y < h; y++) {
        for (var x = wmX; x < w; x++) {
          var idx = (y * w + x) * 4;
          data[idx] = 255;
          data[idx + 1] = 255;
          data[idx + 2] = 255;
          data[idx + 3] = 0;
        }
      }

      // Быстрый flood-fill по белому студийному фону видео
      var visited = new Uint8Array(w * h);
      var stack = new Int32Array(w * h);
      var top = 0;
function isBg(pos) {
var i = pos * 4;
if (data[i + 3] < 20) return true;
var r = data[i];
var g = data[i + 1];
var b = data[i + 2];
return r > 224 && g > 224 && b > 224 && Math.abs(r - g) < 20 && Math.abs(g - b) < 20;
}
for (var bx = 0; bx < w; bx++) {
var pTop = bx;
var pBot = (h - 1) * w + bx;
if (!visited[pTop] && isBg(pTop)) {
visited[pTop] = 1;
stack[top++] = pTop;
}
if (!visited[pBot] && isBg(pBot)) {
visited[pBot] = 1;
stack[top++] = pBot;
}
}
for (var by = 0; by < h; by++) {
var pLeft = by * w;
var pRight = by * w + (w - 1);
if (!visited[pLeft] && isBg(pLeft)) {
visited[pLeft] = 1;
stack[top++] = pLeft;
}
if (!visited[pRight] && isBg(pRight)) {
visited[pRight] = 1;
stack[top++] = pRight;
}
}
while (top > 0) {
var curr = stack[--top];
data[curr * 4 + 3] = 0;
var cxPos = curr % w;
var cyPos = (curr - cxPos) / w;
if (cxPos > 0) {
var nL = curr - 1;
if (!visited[nL] && isBg(nL)) {
visited[nL] = 1;
stack[top++] = nL;
}
}
if (cxPos < w - 1) {
var nR = curr + 1;
if (!visited[nR] && isBg(nR)) {
visited[nR] = 1;
stack[top++] = nR;
}
}
if (cyPos > 0) {
var nU = curr - w;
if (!visited[nU] && isBg(nU)) {
visited[nU] = 1;
stack[top++] = nU;
}
}
if (cyPos < h - 1) {
var nD = curr + w;
if (!visited[nD] && isBg(nD)) {
visited[nD] = 1;
stack[top++] = nD;
}
}
}
videoWorkCtx.putImageData(imgData, 0, 0);
return videoWorkCanvas;
} catch (err) {
return null;
}
}
function loadAssetWithFallback(key, candidates, onReady) {
var idx = 0;
function tryNext() {
if (idx >= candidates.length) return;
var img = new Image();
img.crossOrigin = "anonymous";
img.onload = function () {
rawImages[key] = img;
if (onReady) onReady(img);
};
img.onerror = function () {
idx++;
tryNext();
};
img.src = candidates[idx];
}
tryNext();
}
function initRapperVideo() {
var vid = document.createElement("video");
vid.muted = true;
vid.loop = true;
vid.playsInline = true;
vid.setAttribute("playsinline", "true");
vid.setAttribute("muted", "true");
vid.preload = "auto";
vid.crossOrigin = "anonymous";
var idx = 0;
function tryVideoSource() {
if (idx >= VIDEO_CANDIDATES.length) return;
vid.src = VIDEO_CANDIDATES[idx];
vid.load();
}
vid.addEventListener("loadeddata", function () {
rapperVideo = vid;
rapperVideoReady = true;
var playPromise = vid.play();
if (playPromise && typeof playPromise.catch === "function") {
playPromise.catch(function () {});
}
});
vid.addEventListener("error", function () {
idx++;
tryVideoSource();
});
tryVideoSource();
}
function ensureVideoPlaying() {
if (rapperVideo && rapperVideoReady && rapperVideo.paused) {
var p = rapperVideo.play();
if (p && typeof p.catch === "function") {
p.catch(function () {});
}
}
}
function preloadAllAssets() {
initRapperVideo();
loadAssetWithFallback("bgStreet", ASSET_CANDIDATES.bgStreet);
loadAssetWithFallback("rapperStatic", ASSET_CANDIDATES.rapperStatic, function (img) {
processedSprites.rapperStatic = removeWhiteBackground(img, true, true);
});
loadAssetWithFallback("micOld", ASSET_CANDIDATES.micOld, function (img) {
processedSprites.micOld = removeWhiteBackground(img, false, true);
});
loadAssetWithFallback("micNew", ASSET_CANDIDATES.micNew, function (img) {
processedSprites.micNew = removeWhiteBackground(img, false, true);
});
loadAssetWithFallback("houseOld", ASSET_CANDIDATES.houseOld, function (img) {
processedSprites.houseOld = removeWhiteBackground(img, false, true);
});
loadAssetWithFallback("houseNew", ASSET_CANDIDATES.houseNew, function (img) {
processedSprites.houseNew = removeWhiteBackground(img, false, true);
});
loadAssetWithFallback("carOld", ASSET_CANDIDATES.carOld, function (img) {
processedSprites.carOld = removeWhiteBackground(img, false, true);
});
loadAssetWithFallback("carNew", ASSET_CANDIDATES.carNew, function (img) {
processedSprites.carNew = removeWhiteBackground(img, false, true);
});
}
// Запасная отрисовка старого микрофона (1-й уровень)
function drawFallbackMicOld(ctx, x, y, h) {
ctx.save();
ctx.translate(x, y);
var scale = h / 180;
ctx.scale(scale, scale);
ctx.fillStyle = "#1f242d";
ctx.beginPath();
ctx.ellipse(0, 0, 28, 7, 0, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = "#3a414e";
ctx.fillRect(-3, -135, 6, 135);
ctx.fillStyle = "#181c22";
ctx.fillRect(-7, -145, 14, 16);
ctx.save();
ctx.translate(0, -148);
ctx.rotate(-0.35);
ctx.fillStyle = "#2b303a";
ctx.fillRect(-5, -18, 10, 24);
ctx.fillStyle = "#7a8291";
ctx.beginPath();
ctx.arc(0, -24, 11, 0, Math.PI * 2);
ctx.fill();
ctx.strokeStyle = "#111";
ctx.lineWidth = 2;
ctx.beginPath();
ctx.moveTo(-11, -24);
ctx.lineTo(11, -24);
ctx.stroke();
ctx.restore();
ctx.restore();
}
// Запасная отрисовка старой машины (1-й уровень)
function drawFallbackCarOld(ctx, x, y, w, h) {
ctx.save();
ctx.translate(x, y);
ctx.fillStyle = "rgba(0,0,0,0.35)";
ctx.beginPath();
ctx.ellipse(0, 0, w * 0.46, h * 0.12, 0, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = "#6d5848";
ctx.beginPath();
ctx.roundRect(-w * 0.44, -h * 0.48, w * 0.88, h * 0.34, 10);
ctx.fill();
ctx.fillStyle = "#594638";
ctx.beginPath();
ctx.roundRect(-w * 0.26, -h * 0.78, w * 0.52, h * 0.34, 12);
ctx.fill();
ctx.fillStyle = "#8aa2b5";
ctx.fillRect(-w * 0.21, -h * 0.72, w * 0.18, h * 0.22);
ctx.fillRect(w * 0.03, -h * 0.72, w * 0.18, h * 0.22);
ctx.fillStyle = "#1c1e22";
ctx.beginPath();
ctx.arc(-w * 0.27, -h * 0.14, h * 0.16, 0, Math.PI * 2);
ctx.arc(w * 0.27, -h * 0.14, h * 0.16, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = "#8a8f98";
ctx.beginPath();
ctx.arc(-w * 0.27, -h * 0.14, h * 0.08, 0, Math.PI * 2);
ctx.arc(w * 0.27, -h * 0.14, h * 0.08, 0, Math.PI * 2);
ctx.fill();
ctx.restore();
}
// Встроенный хип-хоп бит на Web Audio API
var audioCtx = null;
var beatTimer = null;
var beatStep = 0;
var beatPulse = 0;
function initAudio() {
if (!audioCtx) {
var AudioContextClass = window.AudioContext || window.webkitAudioContext;
if (AudioContextClass) {
audioCtx = new AudioContextClass();
}
}
if (audioCtx && audioCtx.state === "suspended") {
audioCtx.resume();
}
if (!beatTimer && audioCtx) {
state.soundOn = true;
beatTimer = setInterval(playBeatStep, 165);
}
}
function playBeatStep() {
if (!audioCtx || !state.soundOn) return;
var now = audioCtx.currentTime;
var step = beatStep % 16;
// Kick
if (step === 0 || step === 3 || step === 7 || step === 10) {
var osc = audioCtx.createOscillator();
var gain = audioCtx.createGain();
osc.type = "sine";
osc.frequency.setValueAtTime(140, now);
osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
gain.gain.setValueAtTime(0.45, now);
gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
osc.connect(gain);
gain.connect(audioCtx.destination);
osc.start(now);
osc.stop(now + 0.19);
beatPulse = 1.0;
}
// Snare / Clap
if (step === 4 || step === 12) {
var bufferSize = audioCtx.sampleRate * 0.12;
var buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
var data = buffer.getChannelData(0);
for (var i = 0; i < bufferSize; i++) {
data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
}
var noise = audioCtx.createBufferSource();
noise.buffer = buffer;
var filter = audioCtx.createBiquadFilter();
filter.type = "highpass";
filter.frequency.value = 900;
var sGain = audioCtx.createGain();
sGain.gain.setValueAtTime(0.28, now);
sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
noise.connect(filter);
filter.connect(sGain);
sGain.connect(audioCtx.destination);
noise.start(now);
beatPulse = Math.max(beatPulse, 0.75);
}
// Hi-hat
if (step % 2 === 0 || (state.upgrades.beat >= 3 && step % 2 === 1)) {
var hSize = audioCtx.sampleRate * 0.04;
var hBuf = audioCtx.createBuffer(1, hSize, audioCtx.sampleRate);
var hData = hBuf.getChannelData(0);
for (var j = 0; j < hSize; j++) {
hData[j] = (Math.random() * 2 - 1) * Math.exp(-j / (hSize * 0.25));
}
var hat = audioCtx.createBufferSource();
hat.buffer = hBuf;
var hFilter = audioCtx.createBiquadFilter();
hFilter.type = "highpass";
hFilter.frequency.value = 6000;
var hGain = audioCtx.createGain();
hGain.gain.setValueAtTime(0.11, now);
hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
hat.connect(hFilter);
hFilter.connect(hGain);
hGain.connect(audioCtx.destination);
hat.start(now);
}
// Bassline после прокачки бита
if (state.upgrades.beat >= 2 && (step === 0 || step === 6 || step === 8 || step === 14)) {
var notes = new Array(55, 55, 65.41, 49);
var freq = notes[Math.floor(step / 4) % notes.length];
var bOsc = audioCtx.createOscillator();
var bGain = audioCtx.createGain();
bOsc.type = "triangle";
bOsc.frequency.setValueAtTime(freq, now);
bGain.gain.setValueAtTime(0.22, now);
bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
bOsc.connect(bGain);
bGain.connect(audioCtx.destination);
bOsc.start(now);
bOsc.stop(now + 0.25);
}
beatStep++;
}
// Построение DOM-интерфейса строго через document.createElement
document.body.style.margin = "0";
document.body.style.padding = "0";
document.body.style.overflow = "hidden";
document.body.style.backgroundColor = "#111";
document.body.style.fontFamily = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
document.body.style.userSelect = "none";
document.body.style.webkitUserSelect = "none";
var app = document.createElement("div");
app.style.position = "relative";
app.style.width = "100vw";
app.style.height = "100vh";
app.style.overflow = "hidden";
document.body.appendChild(app);
var canvas = document.createElement("canvas");
canvas.style.display = "block";
canvas.style.width = "100%";
canvas.style.height = "100%";
app.appendChild(canvas);
var ctx = canvas.getContext("2d");
// Верхний HUD
var topHud = document.createElement("div");
topHud.style.position = "absolute";
topHud.style.top = "10px";
topHud.style.left = "10px";
topHud.style.right = "10px";
topHud.style.display = "flex";
topHud.style.flexWrap = "wrap";
topHud.style.alignItems = "center";
topHud.style.justifyContent = "space-between";
topHud.style.gap = "6px";
topHud.style.pointerEvents = "none";
topHud.style.zIndex = "10";
app.appendChild(topHud);
function createStatPill(iconText, initialText, bgGradient) {
var pill = document.createElement("div");
pill.style.display = "flex";
pill.style.alignItems = "center";
pill.style.gap = "5px";
pill.style.padding = "5px 10px";
pill.style.borderRadius = "14px";
pill.style.background = bgGradient || "rgba(18, 22, 32, 0.85)";
pill.style.border = "1px solid rgba(255,255,255,0.18)";
pill.style.color = "#fff";
pill.style.fontWeight = "700";
pill.style.fontSize = "13px";
pill.style.boxShadow = "0 3px 8px rgba(0,0,0,0.35)";
var ic = document.createElement("span");
ic.textContent = iconText;
var val = document.createElement("span");
val.textContent = initialText;
pill.appendChild(ic);
pill.appendChild(val);
return { el: pill, valEl: val };
}
var statsGroup = document.createElement("div");
statsGroup.style.display = "flex";
statsGroup.style.flexWrap = "wrap";
statsGroup.style.gap = "6px";
statsGroup.style.pointerEvents = "auto";
topHud.appendChild(statsGroup);
var moneyPill = createStatPill("💵", "$0");
var goldPill = createStatPill("🟨", "10");
var incomePill = createStatPill("📈", "$0/сек");
var fansPill = createStatPill("👥", "0");
statsGroup.appendChild(moneyPill.el);
statsGroup.appendChild(goldPill.el);
statsGroup.appendChild(incomePill.el);
statsGroup.appendChild(fansPill.el);
// Правая верхняя кнопка сброса на 1-й уровень
var resetBtn = document.createElement("button");
resetBtn.textContent = "🔄 Сброс (Ур. 1)";
resetBtn.style.pointerEvents = "auto";
resetBtn.style.padding = "6px 10px";
resetBtn.style.borderRadius = "12px";
resetBtn.style.border = "1px solid rgba(255,100,100,0.45)";
resetBtn.style.background = "rgba(140, 28, 28, 0.88)";
resetBtn.style.color = "#fff";
resetBtn.style.fontWeight = "700";
resetBtn.style.fontSize = "12px";
resetBtn.style.cursor = "pointer";
resetBtn.style.boxShadow = "0 3px 8px rgba(0,0,0,0.4)";
resetBtn.addEventListener("click", function (e) {
e.stopPropagation();
resetProgress();
});
topHud.appendChild(resetBtn);
// Плашка главы и энергии
var subHud = document.createElement("div");
subHud.style.position = "absolute";
subHud.style.top = "54px";
subHud.style.left = "10px";
subHud.style.right = "10px";
subHud.style.display = "flex";
subHud.style.flexDirection = "column";
subHud.style.gap = "6px";
subHud.style.pointerEvents = "none";
subHud.style.zIndex = "10";
app.appendChild(subHud);
// Шкала хайпа / энергии
var energyRow = document.createElement("div");
energyRow.style.display = "flex";
energyRow.style.alignItems = "center";
energyRow.style.gap = "8px";
energyRow.style.background = "rgba(18, 22, 32, 0.8)";
energyRow.style.padding = "4px 10px";
energyRow.style.borderRadius = "12px";
energyRow.style.border = "1px solid rgba(255,255,255,0.15)";
energyRow.style.maxWidth = "260px";
var boltIcon = document.createElement("span");
boltIcon.textContent = "⚡";
boltIcon.style.fontSize = "14px";
energyRow.appendChild(boltIcon);
var energyBarBg = document.createElement("div");
energyBarBg.style.flex = "1";
energyBarBg.style.height = "10px";
energyBarBg.style.borderRadius = "6px";
energyBarBg.style.background = "rgba(255,255,255,0.15)";
energyBarBg.style.overflow = "hidden";
energyRow.appendChild(energyBarBg);
var energyBarFill = document.createElement("div");
energyBarFill.style.width = "0%";
energyBarFill.style.height = "100%";
energyBarFill.style.background = "linear-gradient(90deg, #ff9800, #ffeb3b)";
energyBarFill.style.transition = "width 0.1s linear";
energyBarBg.appendChild(energyBarFill);
subHud.appendChild(energyRow);
// Плашка квеста главы
var questCard = document.createElement("div");
questCard.style.display = "flex";
questCard.style.alignItems = "center";
questCard.style.justifyContent = "space-between";
questCard.style.background = "rgba(24, 30, 44, 0.88)";
questCard.style.border = "1px solid rgba(255, 200, 60, 0.35)";
questCard.style.borderRadius = "12px";
questCard.style.padding = "6px 10px";
questCard.style.maxWidth = "290px";
questCard.style.color = "#fff";
questCard.style.fontSize = "12px";
questCard.style.pointerEvents = "auto";
questCard.style.cursor = "pointer";
var questLeft = document.createElement("div");
var questChapterTitle = document.createElement("div");
questChapterTitle.style.fontWeight = "800";
questChapterTitle.style.color = "#ffd54f";
questChapterTitle.textContent = "Глава 1-1";
var questDesc = document.createElement("div");
questDesc.style.opacity = "0.92";
questDesc.textContent = "Улучшите МИКРОФОН до ур. 10";
questLeft.appendChild(questChapterTitle);
questLeft.appendChild(questDesc);
var questProgress = document.createElement("div");
questProgress.style.fontWeight = "800";
questProgress.style.background = "rgba(255,255,255,0.12)";
questProgress.style.padding = "4px 8px";
questProgress.style.borderRadius = "8px";
questProgress.textContent = "1/10";
questCard.appendChild(questLeft);
questCard.appendChild(questProgress);
subHud.appendChild(questCard);
questCard.addEventListener("click", function (e) {
e.stopPropagation();
if (state.upgrades.mic >= 10) {
state.gold += 15;
state.stage += 1;
saveState();
updateHUD();
}
});
// Нижнее меню магазина
var bottomPanel = document.createElement("div");
bottomPanel.style.position = "absolute";
bottomPanel.style.left = "0";
bottomPanel.style.right = "0";
bottomPanel.style.bottom = "0";
bottomPanel.style.background = "linear-gradient(180deg, rgba(18,22,33,0.94), rgba(10,12,18,0.98))";
bottomPanel.style.borderTop = "1px solid rgba(255,255,255,0.15)";
bottomPanel.style.borderTopLeftRadius = "18px";
bottomPanel.style.borderTopRightRadius = "18px";
bottomPanel.style.padding = "10px 12px 14px 12px";
bottomPanel.style.zIndex = "20";
bottomPanel.style.boxShadow = "0 -6px 20px rgba(0,0,0,0.5)";
app.appendChild(bottomPanel);
var menuHeader = document.createElement("div");
menuHeader.style.display = "flex";
menuHeader.style.alignItems = "center";
menuHeader.style.justifyContent = "space-between";
menuHeader.style.marginBottom = "8px";
bottomPanel.appendChild(menuHeader);
var menuTitle = document.createElement("div");
menuTitle.textContent = "Меню прокачки";
menuTitle.style.color = "#fff";
menuTitle.style.fontWeight = "800";
menuTitle.style.fontSize = "15px";
menuHeader.appendChild(menuTitle);
var toggleMenuBtn = document.createElement("button");
toggleMenuBtn.textContent = "✖";
toggleMenuBtn.style.background = "rgba(255,255,255,0.12)";
toggleMenuBtn.style.border = "none";
toggleMenuBtn.style.color = "#fff";
toggleMenuBtn.style.borderRadius = "8px";
toggleMenuBtn.style.width = "28px";
toggleMenuBtn.style.height = "28px";
toggleMenuBtn.style.fontWeight = "700";
toggleMenuBtn.style.cursor = "pointer";
menuHeader.appendChild(toggleMenuBtn);
var shopList = document.createElement("div");
shopList.style.display = "flex";
shopList.style.flexDirection = "column";
shopList.style.gap = "7px";
shopList.style.maxHeight = "185px";
shopList.style.overflowY = "auto";
shopList.style.marginBottom = "10px";
bottomPanel.appendChild(shopList);
toggleMenuBtn.addEventListener("click", function (e) {
e.stopPropagation();
state.menuOpen = !state.menuOpen;
shopList.style.display = state.menuOpen ? "flex" : "none";
toggleMenuBtn.textContent = state.menuOpen ? "✖" : "▲";
});
// Нижние вкладки
var tabsBar = document.createElement("div");
tabsBar.style.display = "grid";
tabsBar.style.gridTemplateColumns = "repeat(5, 1fr)";
tabsBar.style.gap = "6px";
bottomPanel.appendChild(tabsBar);
var TABS = new Array(
{ id: "crib", icon: "🏠", label: "Хата" },
{ id: "music", icon: "📻", label: "Студия" },
{ id: "style", icon: "👕", label: "Стиль" },
{ id: "battle", icon: "👄", label: "Баттл" },
{ id: "girl", icon: "👩", label: "Муза" }
);
var tabButtons = {};
function updateTabStyles() {
for (var i = 0; i < TABS.length; i++) {
var t = TABS[i];
var btn = tabButtons[t.id];
if (!btn) continue;
var active = state.activeTab === t.id;
btn.style.background = active ? "linear-gradient(135deg, #ff8f00, #ff5722)" : "rgba(255,255,255,0.08)";
btn.style.border = active ? "1px solid #ffd54f" : "1px solid rgba(255,255,255,0.1)";
btn.style.transform = active ? "translateY(-2px)" : "none";
}
}
for (var ti = 0; ti < TABS.length; ti++) {
(function (tabObj) {
var btn = document.createElement("button");
btn.style.display = "flex";
btn.style.flexDirection = "column";
btn.style.alignItems = "center";
btn.style.justifyContent = "center";
btn.style.padding = "6px 2px";
btn.style.borderRadius = "12px";
btn.style.color = "#fff";
btn.style.cursor = "pointer";
btn.style.transition = "all 0.15s ease";
var ic = document.createElement("span");
ic.textContent = tabObj.icon;
ic.style.fontSize = "18px";
var lb = document.createElement("span");
lb.textContent = tabObj.label;
lb.style.fontSize = "10px";
lb.style.fontWeight = "700";
lb.style.marginTop = "2px";
btn.appendChild(ic);
btn.appendChild(lb);
btn.addEventListener("click", function (e) {
e.stopPropagation();
state.activeTab = tabObj.id;
if (!state.menuOpen) {
state.menuOpen = true;
shopList.style.display = "flex";
toggleMenuBtn.textContent = "✖";
}
updateTabStyles();
renderShopItems();
});
tabButtons[tabObj.id] = btn;
tabsBar.appendChild(btn);
})(TABS[ti]);
}
function triggerMorph(key) {
if (state.morphs[key]) {
state.morphs[key].active = true;
state.morphs[key].progress = 0;
}
}
function buyUpgrade(key) {
var cost = getUpgradeCost(key);
if (state.money < cost) return;
state.money -= cost;
var prevLvl = state.upgrades[key];
state.upgrades[key] = prevLvl + 1;
state.fans += Math.floor(5 + cost * 0.12);
// Плавный переход со старой модели на новую при достижении 2-го уровня
if (prevLvl === 1 && (key === "mic" || key === "house" || key === "car")) {
triggerMorph(key);
}
saveState();
updateHUD();
renderShopItems();
}
function renderShopItems() {
while (shopList.firstChild) {
shopList.removeChild(shopList.firstChild);
}
var items = new Array();
if (state.activeTab === "music") {
items.push({
key: "mic",
icon: "🎤",
name: "Микрофон",
desc: "+$3 за тап (Ур. 2: Золотой студийный)"
});
items.push({
key: "beat",
icon: "🎹",
name: "Битмейкинг",
desc: "+$4/сек пассивного дохода"
});
} else if (state.activeTab === "crib") {
items.push({
key: "house",
icon: "🏡",
name: "Недвижимость",
desc: "+$8/сек (Ур. 2: Кирпичный коттедж)"
});
items.push({
key: "car",
icon: "🚘",
name: "Тачка",
desc: "+$12/сек (Ур. 2: Чёрный Maybach)"
});
} else if (state.activeTab === "style") {
items.push({
key: "style",
icon: "👟",
name: "Шмот и цепи",
desc: "+25% к доходу за каждый тап"
});
} else if (state.activeTab === "battle") {
items.push({
key: "mic",
icon: "🔥",
name: "Фристайл-скилл",
desc: "Усиливает подачу и криты на улице"
});
} else if (state.activeTab === "girl") {
items.push({
key: "girl",
icon: "💎",
name: "Поддержка музы",
desc: "+50% ко всему пассивному доходу"
});
}
for (var i = 0; i < items.length; i++) {
(function (item) {
var lvl = state.upgrades[item.key] || 0;
var cost = getUpgradeCost(item.key);
var canAfford = state.money >= cost;
var row = document.createElement("div");
row.style.display = "flex";
row.style.alignItems = "center";
row.style.justifyContent = "space-between";
row.style.background = "rgba(255,255,255,0.06)";
row.style.border = "1px solid rgba(255,255,255,0.1)";
row.style.borderRadius = "12px";
row.style.padding = "8px 10px";
var info = document.createElement("div");
info.style.display = "flex";
info.style.alignItems = "center";
info.style.gap = "9px";
var ic = document.createElement("div");
ic.textContent = item.icon;
ic.style.fontSize = "22px";
var textBox = document.createElement("div");
var title = document.createElement("div");
title.textContent = item.name + " • Ур. " + lvl;
title.style.color = "#fff";
title.style.fontWeight = "700";
title.style.fontSize = "13px";
var sub = document.createElement("div");
sub.textContent = item.desc;
sub.style.color = "rgba(255,255,255,0.68)";
sub.style.fontSize = "11px";
textBox.appendChild(title);
textBox.appendChild(sub);
info.appendChild(ic);
info.appendChild(textBox);
var buyBtn = document.createElement("button");
buyBtn.textContent = "$" + formatNumber(cost);
buyBtn.style.padding = "8px 12px";
buyBtn.style.borderRadius = "10px";
buyBtn.style.border = "none";
buyBtn.style.fontWeight = "800";
buyBtn.style.fontSize = "13px";
buyBtn.style.cursor = canAfford ? "pointer" : "default";
buyBtn.style.background = canAfford
? "linear-gradient(135deg, #43a047, #66bb6a)"
: "rgba(255,255,255,0.12)";
buyBtn.style.color = canAfford ? "#fff" : "rgba(255,255,255,0.45)";
buyBtn.addEventListener("click", function (e) {
e.stopPropagation();
buyUpgrade(item.key);
});
row.appendChild(info);
row.appendChild(buyBtn);
shopList.appendChild(row);
})(items[i]);
}
}
function updateHUD() {
moneyPill.valEl.textContent = "$" + formatNumber(state.money);
goldPill.valEl.textContent = formatNumber(state.gold);
incomePill.valEl.textContent = "$" + formatNumber(getPassiveIncome()) + "/сек";
fansPill.valEl.textContent = formatNumber(state.fans);
var pct = Math.min(100, Math.max(0, (state.energy / state.maxEnergy) * 100));
energyBarFill.style.width = pct + "%";
questChapterTitle.textContent = "Глава " + state.chapter + "-" + state.stage;
var targetMic = state.stage * 10;
questDesc.textContent = "Улучшите МИКРОФОН до ур. " + targetMic;
if (state.upgrades.mic >= targetMic) {
questProgress.textContent = "Забрать +15 🟨";
questProgress.style.background = "#43a047";
} else {
questProgress.textContent = state.upgrades.mic + "/" + targetMic;
questProgress.style.background = "rgba(255,255,255,0.12)";
}
}
// Эффекты на сцене (купюры, вылетающий доход, импульс тапа)
var floatingTexts = new Array();
var flyingBills = new Array();
var tapBounce = 0;
function handleSceneTap(clientX, clientY) {
initAudio();
ensureVideoPlaying();
var isCrit = Math.random() < 0.14;
var gain = getTapIncome() * (isCrit ? 3 : 1);
state.money += gain;
state.energy = Math.min(state.maxEnergy, state.energy + 6);
if (Math.random() < 0.35) {
state.fans += 1;
}
tapBounce = 1.0;
floatingTexts.push({
x: clientX + (Math.random() * 40 - 20),
y: clientY - 20,
vy: -1.8,
alpha: 1.0,
text: (isCrit ? "CRIT! +$" : "+$") + formatNumber(gain),
crit: isCrit
});
var billCount = isCrit ? 5 : 2;
for (var i = 0; i < billCount; i++) {
flyingBills.push({
x: clientX,
y: clientY,
vx: (Math.random() - 0.5) * 6,
vy: -3 - Math.random() * 4,
rot: Math.random() * Math.PI * 2,
vrot: (Math.random() - 0.5) * 0.2,
alpha: 1.0
});
}
updateHUD();
renderShopItems();
}
canvas.addEventListener("pointerdown", function (e) {
handleSceneTap(e.clientX, e.clientY);
});
function resizeCanvas() {
var dpr = Math.min(window.devicePixelRatio || 1, 2);
canvas.width = Math.floor(window.innerWidth * dpr);
canvas.height = Math.floor(window.innerHeight * dpr);
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resizeCanvas);
// Отрисовка объекта с плавной морф-анимацией при апгрейде
function drawMorphableSprite(oldSprite, newSprite, fallbackFn, isUpgraded, morphState, x, y, targetW, targetH) {
var progress = isUpgraded ? (morphState.active ? morphState.progress : 1) : 0;
if (progress <= 0.01) {
if (oldSprite) {
ctx.drawImage(oldSprite, x - targetW * 0.5, y - targetH, targetW, targetH);
} else if (fallbackFn) {
fallbackFn(ctx, x, y, targetW, targetH);
}
return;
}
if (progress >= 0.99) {
if (newSprite) {
ctx.drawImage(newSprite, x - targetW * 0.5, y - targetH, targetW, targetH);
} else if (oldSprite) {
ctx.drawImage(oldSprite, x - targetW * 0.5, y - targetH, targetW, targetH);
} else if (fallbackFn) {
fallbackFn(ctx, x, y, targetW, targetH);
}
return;
}
// Морф-переход: старый плавно исчезает, новый проявляется с лёгким увеличением и вспышкой
ctx.save();
ctx.globalAlpha = 1 - progress;
if (oldSprite) {
ctx.drawImage(oldSprite, x - targetW * 0.5, y - targetH, targetW, targetH);
} else if (fallbackFn) {
fallbackFn(ctx, x, y, targetW, targetH);
}
ctx.restore();
ctx.save();
var popScale = 1 + Math.sin(progress * Math.PI) * 0.12;
ctx.globalAlpha = progress;
ctx.translate(x, y);
ctx.scale(popScale, popScale);
if (newSprite) {
ctx.drawImage(newSprite, -targetW * 0.5, -targetH, targetW, targetH);
}
ctx.restore();
// Золотистое сияние во время трансформации
ctx.save();
ctx.globalAlpha = Math.sin(progress * Math.PI) * 0.65;
var grad = ctx.createRadialGradient(x, y - targetH * 0.5, 5, x, y - targetH * 0.5, targetW * 0.65);
grad.addColorStop(0, "rgba(255, 235, 120, 0.95)");
grad.addColorStop(1, "rgba(255, 180, 0, 0)");
ctx.fillStyle = grad;
ctx.beginPath();
ctx.arc(x, y - targetH * 0.5, targetW * 0.65, 0, Math.PI * 2);
ctx.fill();
ctx.restore();
}
var lastTime = performance.now();
var passiveTimer = 0;
function gameLoop(now) {
var dt = Math.min(0.05, (now - lastTime) / 1000);
lastTime = now;
var w = window.innerWidth;
var h = window.innerHeight;
// Пассивный доход и спад энергии
passiveTimer += dt;
if (passiveTimer >= 1.0) {
var pInc = getPassiveIncome();
if (pInc > 0) {
state.money += pInc;
updateHUD();
renderShopItems();
}
saveState();
passiveTimer = 0;
}
if (state.energy > 0) {
state.energy = Math.max(0, state.energy - 9 * dt);
energyBarFill.style.width = Math.min(100, (state.energy / state.maxEnergy) * 100) + "%";
}
tapBounce = Math.max(0, tapBounce - dt * 5.5);
beatPulse = Math.max(0, beatPulse - dt * 4.5);
// Обновление прогресса морф-анимаций
var morphKeys = new Array("mic", "house", "car");
for (var mk = 0; mk < morphKeys.length; mk++) {
var mObj = state.morphs[morphKeys[mk]];
if (mObj && mObj.active) {
mObj.progress += dt * 1.6;
if (mObj.progress >= 1) {
mObj.progress = 1;
mObj.active = false;
}
}
}
// Управление скоростью видео-анимации рэпера под бит и энергию
if (rapperVideo && rapperVideoReady) {
var targetRate = 0.95 + (state.energy / state.maxEnergy) * 0.45 + tapBounce * 0.25;
if (Math.abs(rapperVideo.playbackRate - targetRate) > 0.04) {
rapperVideo.playbackRate = Math.min(1.75, Math.max(0.85, targetRate));
}
}
ctx.clearRect(0, 0, w, h);
// 1. Фон улицы
if (rawImages.bgStreet) {
var bg = rawImages.bgStreet;
var bgRatio = bg.width / bg.height;
var scrRatio = w / h;
var drawW = w;
var drawH = h;
var offsetX = 0;
var offsetY = 0;
if (scrRatio > bgRatio) {
drawH = w / bgRatio;
offsetY = (h - drawH) * 0.5;
} else {
drawW = h * bgRatio;
offsetX = (w - drawW) * 0.5;
}
ctx.drawImage(bg, offsetX, offsetY, drawW, drawH);
} else {
var skyGrad = ctx.createLinearGradient(0, 0, 0, h);
skyGrad.addColorStop(0, "#232a3b");
skyGrad.addColorStop(0.6, "#49546e");
skyGrad.addColorStop(0.61, "#2c2f36");
skyGrad.addColorStop(1, "#181a1f");
ctx.fillStyle = skyGrad;
ctx.fillRect(0, 0, w, h);
}
// Золотое свечение сцены при высоком хайпе
if (state.energy > 65) {
var hypeAlpha = ((state.energy - 65) / 35) * 0.28;
ctx.save();
var hypeGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.45, Math.max(w, h) * 0.65);
hypeGrad.addColorStop(0, "rgba(255, 215, 64, " + hypeAlpha + ")");
hypeGrad.addColorStop(1, "rgba(255, 140, 0, 0)");
ctx.fillStyle = hypeGrad;
ctx.fillRect(0, 0, w, h);
ctx.restore();
}
// Эквалайзер на заднем плане под бит
var barCount = 18;
var eqWidth = Math.min(w * 0.85, 420);
var eqStartX = (w - eqWidth) * 0.5;
var eqBaseY = h * 0.58;
ctx.save();
for (var b = 0; b < barCount; b++) {
var wave = Math.sin(now * 0.008 + b * 0.65) * 0.5 + 0.5;
var barH = 8 + wave * (18 + beatPulse * 34 + tapBounce * 22);
var bx = eqStartX + (b / barCount) * eqWidth;
var bw = (eqWidth / barCount) * 0.65;
ctx.fillStyle = state.energy >= 90 ? "rgba(255, 215, 64, 0.38)" : "rgba(0, 229, 255, 0.25)";
ctx.fillRect(bx, eqBaseY - barH, bw, barH);
}
ctx.restore();
var groundY = h * 0.72;
// 2. Дом (слева на заднем плане)
var houseH = Math.min(h * 0.25, 190);
var houseW = houseH * 1.25;
var houseX = w * 0.22;
var houseY = groundY - h * 0.04;
drawMorphableSprite(
processedSprites.houseOld,
processedSprites.houseNew,
null,
state.upgrades.house >= 2,
state.morphs.house,
houseX,
houseY,
houseW,
houseH
);
// 3. Машина (справа на заднем плане)
var carH = Math.min(h * 0.16, 125);
var carW = carH * 1.9;
var carX = w * 0.77;
var carY = groundY - h * 0.015;
drawMorphableSprite(
processedSprites.carOld,
processedSprites.carNew,
drawFallbackCarOld,
state.upgrades.car >= 2,
state.morphs.car,
carX,
carY,
carW,
carH
);
// 4. Анимированный рэпер в центре
var rapperH = Math.min(h * 0.36, 275);
var rapperW = rapperH * 0.62;
var rapperX = w * 0.46;
var bobY = Math.sin(now * 0.009) * 3 - tapBounce * 10 - beatPulse * 4;
var rapperY = groundY + bobY;
// Тень под рэпером
ctx.save();
ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
ctx.beginPath();
ctx.ellipse(rapperX, groundY - 2, rapperW * 0.36, 10, 0, 0, Math.PI * 2);
ctx.fill();
ctx.restore();
var videoFrame = getProcessedVideoFrame();
if (videoFrame) {
var vAspect = videoFrame.width / videoFrame.height;
var drawRapperW = rapperH * vAspect;
ctx.save();
ctx.translate(rapperX, rapperY);
var squash = 1 + tapBounce * 0.04;
ctx.scale(squash, 1 / squash);
ctx.drawImage(videoFrame, -drawRapperW * 0.5, -rapperH, drawRapperW, rapperH);
ctx.restore();
} else if (processedSprites.rapperStatic) {
var sSprite = processedSprites.rapperStatic;
var sAspect = sSprite.width / sSprite.height;
var drawStaticW = rapperH * sAspect;
ctx.save();
ctx.translate(rapperX, rapperY);
var tilt = Math.sin(now * 0.007) * 0.03;
ctx.rotate(tilt);
ctx.drawImage(sSprite, -drawStaticW * 0.5, -rapperH, drawStaticW, rapperH);
ctx.restore();
}
// 5. Микрофон перед рэпером
var micH = rapperH * 0.68;
var micW = micH * 0.52;
var micX = rapperX + rapperW * 0.42;
var micY = groundY + 4;
drawMorphableSprite(
processedSprites.micOld,
processedSprites.micNew,
function (c, mx, my, mw, mh) {
drawFallbackMicOld(c, mx, my, mh);
},
state.upgrades.mic >= 2,
state.morphs.mic,
micX,
micY,
micW,
micH
);
// 6. Разлетающиеся купюры
for (var bi = flyingBills.length - 1; bi >= 0; bi--) {
var bill = flyingBills[bi];
bill.x += bill.vx;
bill.y += bill.vy;
bill.vy += 0.25;
bill.rot += bill.vrot;
bill.alpha -= dt * 1.1;
if (bill.alpha <= 0) {
flyingBills.splice(bi, 1);
continue;
}
ctx.save();
ctx.globalAlpha = bill.alpha;
ctx.translate(bill.x, bill.y);
ctx.rotate(bill.rot);
ctx.font = "20px sans-serif";
ctx.textAlign = "center";
ctx.fillText("💵", 0, 0);
ctx.restore();
}
// 7. Вылетающий текст дохода
for (var fi = floatingTexts.length - 1; fi >= 0; fi--) {
var ft = floatingTexts[fi];
ft.y += ft.vy;
ft.alpha -= dt * 1.15;
if (ft.alpha <= 0) {
floatingTexts.splice(fi, 1);
continue;
}
ctx.save();
ctx.globalAlpha = ft.alpha;
ctx.font = ft.crit ? "900 20px sans-serif" : "800 16px sans-serif";
ctx.textAlign = "center";
ctx.fillStyle = ft.crit ? "#ffd54f" : "#69f0ae";
ctx.strokeStyle = "rgba(0,0,0,0.75)";
ctx.lineWidth = 3;
ctx.strokeText(ft.text, ft.x, ft.y);
ctx.fillText(ft.text, ft.x, ft.y);
ctx.restore();
}
requestAnimationFrame(gameLoop);
}
loadState();
resizeCanvas();
preloadAllAssets();
updateTabStyles();
renderShopItems();
updateHUD();
requestAnimationFrame(gameLoop);
})();
