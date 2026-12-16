(function () {
  "use strict";

  var SAVE_KEY = "rapStarDOMV7";

  var ASSET_PATHS = {
    bgStreet: "bg-street.png",
    rapperStatic: "rapper-new.png",
    micOld: "mic-old.png",
    micNew: "mic-new.png",
    houseOld: "house-old.png",
    houseNew: "house-new.png",
    carOld: "car-old.png",
    carNew: "car-new.png",
    bill: "bill.png"
  };

  var VIDEO_PATH = "rapper-anim.mp4";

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
    menuOpen: false,
    soundOn: true,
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

  // Запасной векторный спрайт купюры (точная копия твоей картинки на случай, если bill.png ещё не загружен)
  function createFallbackBillCanvas() {
    var c = document.createElement("canvas");
    c.width = 160;
    c.height = 96;
    var g = c.getContext("2d");

    g.save();
    g.translate(80, 48);

    function traceWaveBill(w, h) {
      var hw = w * 0.5;
      var hh = h * 0.5;
      g.beginPath();
      g.moveTo(-hw, -hh - 4);
      g.bezierCurveTo(-hw * 0.3, -hh + 6, hw * 0.3, -hh - 6, hw, -hh + 2);
      g.lineTo(hw, hh + 2);
      g.bezierCurveTo(hw * 0.3, hh - 6, -hw * 0.3, hh + 6, -hw, hh - 4);
      g.closePath();
    }

    // Светло-зелёная внешняя окантовка
    traceWaveBill(148, 82);
    g.fillStyle = "#b9f68c";
    g.fill();

    // Чёрный контур
    traceWaveBill(134, 70);
    g.fillStyle = "#111612";
    g.fill();

    // Основное зелёное тело купюры
    traceWaveBill(120, 58);
    g.fillStyle = "#69d836";
    g.fill();

    // Тёмно-зелёные угловые вырезы и кружки
    g.fillStyle = "#3ca81e";
    g.beginPath();
    g.arc(-44, -16, 7, 0, Math.PI * 2);
    g.arc(44, -16, 7, 0, Math.PI * 2);
    g.arc(-44, 16, 7, 0, Math.PI * 2);
    g.arc(44, 16, 7, 0, Math.PI * 2);
    g.fill();

    // Центральный круг
    g.fillStyle = "#48bd25";
    g.beginPath();
    g.arc(0, 0, 23, 0, Math.PI * 2);
    g.fill();

    // Белый знак доллара
    g.fillStyle = "#ffffff";
    g.font = "900 34px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("$", 0, 2);

    g.restore();
    return c;
  }

  var fallbackBillSprite = createFallbackBillCanvas();

  function processSpriteImage(img, cropBottomRightWatermark, featherEdges) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    if (!w || !h) return null;

    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    var cx = c.getContext("2d");
    cx.drawImage(img, 0, 0, w, h);

    var imgData;
    try {
      imgData = cx.getImageData(0, 0, w, h);
    } catch (e) {
      return img;
    }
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

    var corners = new Array(
      0,
      (w - 1) * 4,
      ((h - 1) * w) * 4,
      ((h - 1) * w + (w - 1)) * 4
    );

    var bgR = 255;
    var bgG = 255;
    var bgB = 255;
    var opaqueCornerCount = 0;
    var sumR = 0;
    var sumG = 0;
    var sumB = 0;

    for (var ci = 0; ci < corners.length; ci++) {
      var cIdx = corners[ci];
      if (data[cIdx + 3] > 200) {
        sumR += data[cIdx];
        sumG += data[cIdx + 1];
        sumB += data[cIdx + 2];
        opaqueCornerCount++;
      }
    }

    if (opaqueCornerCount > 0) {
      bgR = Math.round(sumR / opaqueCornerCount);
      bgG = Math.round(sumG / opaqueCornerCount);
      bgB = Math.round(sumB / opaqueCornerCount);
    }

    var visited = new Uint8Array(w * h);
    var stack = new Int32Array(w * h);
    var top = 0;

    function isBackgroundPixel(pos) {
      var i = pos * 4;
      if (data[i + 3] < 25) return true;
      if (opaqueCornerCount === 0) return false;
      var r = data[i];
      var g = data[i + 1];
      var b = data[i + 2];
      var diffCorner = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
      var isWhite = r > 220 && g > 220 && b > 220 && Math.abs(r - g) < 25 && Math.abs(g - b) < 25;
      return diffCorner < 58 || isWhite;
    }

    for (var bx = 0; bx < w; bx++) {
      var pTop = bx;
      var pBot = (h - 1) * w + bx;
      if (!visited[pTop] && isBackgroundPixel(pTop)) {
        visited[pTop] = 1;
        stack[top++] = pTop;
      }
      if (!visited[pBot] && isBackgroundPixel(pBot)) {
        visited[pBot] = 1;
        stack[top++] = pBot;
      }
    }

    for (var by = 0; by < h; by++) {
      var pLeft = by * w;
      var pRight = by * w + (w - 1);
      if (!visited[pLeft] && isBackgroundPixel(pLeft)) {
        visited[pLeft] = 1;
        stack[top++] = pLeft;
      }
      if (!visited[pRight] && isBackgroundPixel(pRight)) {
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
        if (!visited[nL] && isBackgroundPixel(nL)) {
          visited[nL] = 1;
          stack[top++] = nL;
        }
      }
      if (cxPos < w - 1) {
        var nR = curr + 1;
        if (!visited[nR] && isBackgroundPixel(nR)) {
          visited[nR] = 1;
          stack[top++] = nR;
        }
      }
      if (cyPos > 0) {
        var nU = curr - w;
        if (!visited[nU] && isBackgroundPixel(nU)) {
          visited[nU] = 1;
          stack[top++] = nU;
        }
      }
      if (cyPos < h - 1) {
        var nD = curr + w;
        if (!visited[nD] && isBackgroundPixel(nD)) {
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
var edgeDiff = Math.abs(data[fIdx] - bgR) + Math.abs(data[fIdx + 1] - bgG) + Math.abs(data[fIdx + 2] - bgB);
if (edgeDiff < 95) {
data[fIdx + 3] = Math.max(0, data[fIdx + 3] - transparentNeighbors * 55);
}
}
}
}
}
}
cx.putImageData(imgData, 0, 0);
var minX = w;
var minY = h;
var maxX = 0;
var maxY = 0;
var hasOpaque = false;
for (var ty = 0; ty < h; ty++) {
for (var tx = 0; tx < w; tx++) {
var alpha = data[(ty * w + tx) * 4 + 3];
if (alpha > 25) {
hasOpaque = true;
if (tx < minX) minX = tx;
if (tx > maxX) maxX = tx;
if (ty < minY) minY = ty;
if (ty > maxY) maxY = ty;
}
}
}
if (!hasOpaque) return img;
var trimW = Math.max(1, maxX - minX + 1);
var trimH = Math.max(1, maxY - minY + 1);
var trimmed = document.createElement("canvas");
trimmed.width = trimW;
trimmed.height = trimH;
var tCtx = trimmed.getContext("2d");
tCtx.drawImage(c, minX, minY, trimW, trimH, 0, 0, trimW, trimH);
return trimmed;
}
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
var visited = new Uint8Array(w * h);
var stack = new Int32Array(w * h);
var top = 0;
function isBg(pos) {
var i = pos * 4;
if (data[i + 3] < 20) return true;
var r = data[i];
var g = data[i + 1];
var b = data[i + 2];
return r > 220 && g > 220 && b > 220 && Math.abs(r - g) < 24 && Math.abs(g - b) < 24;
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
for (var py = Math.floor(h * 0.25); py < Math.floor(h * 0.85); py++) {
for (var px = 4; px < w - 4; px++) {
var pIdx = (py * w + px) * 4;
if (data[pIdx + 3] > 0) {
var pr = data[pIdx];
var pg = data[pIdx + 1];
var pb = data[pIdx + 2];
if (pr > 240 && pg > 240 && pb > 240) {
var inChestLogo = px > w * 0.36 && px < w * 0.64 && py > h * 0.28 && py < h * 0.48;
if (!inChestLogo) {
data[pIdx + 3] = 0;
}
}
}
}
}
videoWorkCtx.putImageData(imgData, 0, 0);
return videoWorkCanvas;
} catch (err) {
return null;
}
}
function loadSingleImage(key, src, onReady) {
var img = new Image();
img.onload = function () {
rawImages[key] = img;
if (onReady) onReady(img);
};
img.src = src;
}
function initRapperVideo() {
var vid = document.createElement("video");
vid.muted = true;
vid.loop = true;
vid.playsInline = true;
vid.setAttribute("playsinline", "true");
vid.setAttribute("muted", "true");
vid.preload = "auto";
vid.src = VIDEO_PATH;
vid.addEventListener("loadeddata", function () {
rapperVideo = vid;
rapperVideoReady = true;
var playPromise = vid.play();
if (playPromise && typeof playPromise.catch === "function") {
playPromise.catch(function () {});
}
});
vid.load();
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
loadSingleImage("bgStreet", ASSET_PATHS.bgStreet);
loadSingleImage("rapperStatic", ASSET_PATHS.rapperStatic, function (img) {
processedSprites.rapperStatic = processSpriteImage(img, true, true);
});
loadSingleImage("micOld", ASSET_PATHS.micOld, function (img) {
processedSprites.micOld = processSpriteImage(img, false, true);
});
loadSingleImage("micNew", ASSET_PATHS.micNew, function (img) {
processedSprites.micNew = processSpriteImage(img, false, true);
});
loadSingleImage("houseOld", ASSET_PATHS.houseOld, function (img) {
processedSprites.houseOld = processSpriteImage(img, false, true);
});
loadSingleImage("houseNew", ASSET_PATHS.houseNew, function (img) {
processedSprites.houseNew = processSpriteImage(img, false, true);
});
loadSingleImage("carOld", ASSET_PATHS.carOld, function (img) {
processedSprites.carOld = processSpriteImage(img, false, true);
});
loadSingleImage("carNew", ASSET_PATHS.carNew, function (img) {
processedSprites.carNew = processSpriteImage(img, false, true);
});
loadSingleImage("bill", ASSET_PATHS.bill, function (img) {
processedSprites.bill = processSpriteImage(img, false, true);
});
}
// Встроенный хип-хоп бит
var audioCtx = null;
var beatTimer = null;
var beatStep = 0;
var beatPulse = 0;
function unlockAndStartAudio() {
if (!state.soundOn) return;
if (!audioCtx) {
var AudioContextClass = window.AudioContext || window.webkitAudioContext;
if (AudioContextClass) {
audioCtx = new AudioContextClass();
}
}
if (audioCtx) {
if (audioCtx.state === "suspended") {
audioCtx.resume().catch(function () {});
}
try {
var silentBuf = audioCtx.createBuffer(1, 1, 22050);
var src = audioCtx.createBufferSource();
src.buffer = silentBuf;
src.connect(audioCtx.destination);
src.start(0);
} catch (e) {}
}
if (!beatTimer && audioCtx) {
beatTimer = setInterval(playBeatStep, 165);
playBeatStep();
}
}
function playBeatStep() {
if (!audioCtx || !state.soundOn) return;
if (audioCtx.state === "suspended") {
audioCtx.resume().catch(function () {});
return;
}
var now = audioCtx.currentTime;
var step = beatStep % 16;
if (step === 0 || step === 3 || step === 7 || step === 10) {
var osc = audioCtx.createOscillator();
var gain = audioCtx.createGain();
osc.type = "sine";
osc.frequency.setValueAtTime(145, now);
osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
gain.gain.setValueAtTime(0.5, now);
gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
osc.connect(gain);
gain.connect(audioCtx.destination);
osc.start(now);
osc.stop(now + 0.19);
beatPulse = 1.0;
}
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
filter.frequency.value = 850;
var sGain = audioCtx.createGain();
sGain.gain.setValueAtTime(0.32, now);
sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
noise.connect(filter);
filter.connect(sGain);
sGain.connect(audioCtx.destination);
noise.start(now);
beatPulse = Math.max(beatPulse, 0.75);
}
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
hGain.gain.setValueAtTime(0.14, now);
hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
hat.connect(hFilter);
hFilter.connect(hGain);
hGain.connect(audioCtx.destination);
hat.start(now);
}
if (step === 0 || step === 6 || step === 8 || step === 14) {
var notes = new Array(55, 55, 65.41, 49);
var freq = notes[Math.floor(step / 4) % notes.length];
var bOsc = audioCtx.createOscillator();
var bGain = audioCtx.createGain();
bOsc.type = "triangle";
bOsc.frequency.setValueAtTime(freq, now);
bGain.gain.setValueAtTime(0.24, now);
bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
bOsc.connect(bGain);
bGain.connect(audioCtx.destination);
bOsc.start(now);
bOsc.stop(now + 0.25);
}
beatStep++;
}
var canvas = document.querySelector("canvas");
if (!canvas) {
canvas = document.createElement("canvas");
document.body.insertBefore(canvas, document.body.firstChild);
}
canvas.style.position = "fixed";
canvas.style.top = "0";
canvas.style.left = "0";
canvas.style.width = "100vw";
canvas.style.height = "100vh";
canvas.style.zIndex = "1";
canvas.style.pointerEvents = "auto";
var ctx = canvas.getContext("2d");
var hudRefs = {
moneyEl: null,
goldEl: null,
incomeEl: null,
fansEl: null,
chapterTitleEl: null,
questProgressEl: null,
questDescEl: null
};
function bindExistingDOM() {
var allNodes = document.querySelectorAll("div, span, p, b, strong, button");
for (var i = 0; i < allNodes.length; i++) {
var el = allNodes[i];
if (el.children.length > 0) continue;
var txt = (el.textContent || "").trim();
if (txt === "$0" && !hudRefs.moneyEl) {
hudRefs.moneyEl = el;
} else if (txt === "10" && !hudRefs.goldEl) {
hudRefs.goldEl = el;
} else if (txt === "$0/сек" && !hudRefs.incomeEl) {
hudRefs.incomeEl = el;
} else if (txt === "0" && !hudRefs.fansEl) {
hudRefs.fansEl = el;
} else if (txt.indexOf("Глава") === 0 && !hudRefs.chapterTitleEl) {
hudRefs.chapterTitleEl = el;
} else if (txt === "1/10" && !hudRefs.questProgressEl) {
hudRefs.questProgressEl = el;
} else if (txt.indexOf("Улучшите МИКРОФОН") !== -1 && !hudRefs.questDescEl) {
hudRefs.questDescEl = el;
}
}
var tabKeywords = new Array(
{ icon: "🏠", id: "crib" },
{ icon: "📻", id: "music" },
{ icon: "👕", id: "style" },
{ icon: "👄", id: "battle" },
{ icon: "👩", id: "girl" }
);
var clickables = document.querySelectorAll("button, div");
for (var c = 0; c < clickables.length; c++) {
var node = clickables[c];
if (node.dataset && node.dataset.rapBound) continue;
var t = (node.textContent || "").trim();
for (var k = 0; k < tabKeywords.length; k++) {
if (t.indexOf(tabKeywords[k].icon) !== -1 && t.length <= 6) {
(function (btnNode, tabId) {
btnNode.dataset.rapBound = "1";
btnNode.style.cursor = "pointer";
btnNode.addEventListener("pointerdown", function (e) {
e.stopPropagation();
unlockAndStartAudio();
state.activeTab = tabId;
state.menuOpen = true;
shopOverlay.style.display = "block";
renderShopItems();
});
})(node, tabKeywords[k].id);
}
}
}
}
var topRightControls = document.createElement("div");
topRightControls.style.position = "fixed";
topRightControls.style.top = "68px";
topRightControls.style.right = "10px";
topRightControls.style.zIndex = "60";
topRightControls.style.display = "flex";
topRightControls.style.flexDirection = "column";
topRightControls.style.gap = "6px";
document.body.appendChild(topRightControls);
var soundBtn = document.createElement("button");
soundBtn.textContent = "🔊 Бит: ВКЛ";
soundBtn.style.padding = "5px 9px";
soundBtn.style.borderRadius = "10px";
soundBtn.style.border = "1px solid rgba(255, 213, 79, 0.5)";
soundBtn.style.background = "rgba(24, 34, 54, 0.92)";
soundBtn.style.color = "#ffd54f";
soundBtn.style.fontWeight = "800";
soundBtn.style.fontSize = "11px";
soundBtn.style.cursor = "pointer";
soundBtn.style.boxShadow = "0 3px 8px rgba(0,0,0,0.4)";
soundBtn.addEventListener("pointerdown", function (e) {
e.stopPropagation();
state.soundOn = !state.soundOn;
soundBtn.textContent = state.soundOn ? "🔊 Бит: ВКЛ" : "🔇 Бит: ВЫКЛ";
soundBtn.style.color = state.soundOn ? "#ffd54f" : "#aaa";
if (state.soundOn) {
unlockAndStartAudio();
}
});
topRightControls.appendChild(soundBtn);
var resetBtn = document.createElement("button");
resetBtn.textContent = "🔄 Ур. 1";
resetBtn.style.padding = "5px 9px";
resetBtn.style.borderRadius = "10px";
resetBtn.style.border = "1px solid rgba(255, 110, 110, 0.5)";
resetBtn.style.background = "rgba(130, 24, 24, 0.9)";
resetBtn.style.color = "#fff";
resetBtn.style.fontWeight = "800";
resetBtn.style.fontSize = "11px";
resetBtn.style.cursor = "pointer";
resetBtn.style.boxShadow = "0 3px 8px rgba(0,0,0,0.4)";
resetBtn.addEventListener("pointerdown", function (e) {
e.stopPropagation();
resetProgress();
});
topRightControls.appendChild(resetBtn);
var shopOverlay = document.createElement("div");
shopOverlay.style.position = "fixed";
shopOverlay.style.left = "12px";
shopOverlay.style.right = "12px";
shopOverlay.style.bottom = "86px";
shopOverlay.style.zIndex = "55";
shopOverlay.style.display = "none";
shopOverlay.style.background = "linear-gradient(180deg, rgba(20, 26, 40, 0.96), rgba(12, 15, 24, 0.98))";
shopOverlay.style.border = "1px solid rgba(255, 213, 79, 0.35)";
shopOverlay.style.borderRadius = "16px";
shopOverlay.style.padding = "10px 12px";
shopOverlay.style.boxShadow = "0 8px 24px rgba(0,0,0,0.6)";
document.body.appendChild(shopOverlay);
var shopHeader = document.createElement("div");
shopHeader.style.display = "flex";
shopHeader.style.alignItems = "center";
shopHeader.style.justifyContent = "space-between";
shopHeader.style.marginBottom = "8px";
shopOverlay.appendChild(shopHeader);
var shopTitle = document.createElement("div");
shopTitle.textContent = "Прокачка";
shopTitle.style.color = "#ffd54f";
shopTitle.style.fontWeight = "800";
shopTitle.style.fontSize = "14px";
shopHeader.appendChild(shopTitle);
var closeShopBtn = document.createElement("button");
closeShopBtn.textContent = "✖";
closeShopBtn.style.background = "rgba(255,255,255,0.14)";
closeShopBtn.style.border = "none";
closeShopBtn.style.color = "#fff";
closeShopBtn.style.borderRadius = "8px";
closeShopBtn.style.width = "26px";
closeShopBtn.style.height = "26px";
closeShopBtn.style.fontWeight = "700";
closeShopBtn.style.cursor = "pointer";
closeShopBtn.addEventListener("pointerdown", function (e) {
e.stopPropagation();
state.menuOpen = false;
shopOverlay.style.display = "none";
});
shopHeader.appendChild(closeShopBtn);
var shopList = document.createElement("div");
shopList.style.display = "flex";
shopList.style.flexDirection = "column";
shopList.style.gap = "7px";
shopOverlay.appendChild(shopList);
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
var tabTitles = {
crib: "🏠 Недвижимость и тачки",
music: "📻 Студия и звук",
style: "👕 Стиль и имидж",
battle: "👄 Уличные баттлы",
girl: "👩 Муза и поддержка"
};
shopTitle.textContent = tabTitles[state.activeTab] || "Прокачка";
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
name: "Дом",
desc: "+$8/сек (Ур. 2: Кирпичный коттедж)"
});
items.push({
key: "car",
icon: "🚘",
name: "Машина",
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
name: "Фристайл-подача",
desc: "Увеличивает доход и криты за клик"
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
row.style.background = "rgba(255,255,255,0.07)";
row.style.border = "1px solid rgba(255,255,255,0.12)";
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
sub.style.color = "rgba(255,255,255,0.7)";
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
: "rgba(255,255,255,0.14)";
buyBtn.style.color = canAfford ? "#fff" : "rgba(255,255,255,0.45)";
buyBtn.addEventListener("pointerdown", function (e) {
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
if (hudRefs.moneyEl) hudRefs.moneyEl.textContent = "$" + formatNumber(state.money);
if (hudRefs.goldEl) hudRefs.goldEl.textContent = formatNumber(state.gold);
if (hudRefs.incomeEl) hudRefs.incomeEl.textContent = "$" + formatNumber(getPassiveIncome()) + "/сек";
if (hudRefs.fansEl) hudRefs.fansEl.textContent = formatNumber(state.fans);
var targetMic = state.stage * 10;
if (hudRefs.chapterTitleEl) {
hudRefs.chapterTitleEl.textContent = "Глава " + state.chapter + "-" + state.stage;
}
if (hudRefs.questDescEl) {
hudRefs.questDescEl.textContent = "Улучшите МИКРОФОН до ур. " + targetMic;
}
if (hudRefs.questProgressEl) {
hudRefs.questProgressEl.textContent = state.upgrades.mic >= targetMic
? "Готово!"
: state.upgrades.mic + "/" + targetMic;
}
}
// Плотный денежный фонтан из купюр (как на референсе)
var floatingTexts = new Array();
var flyingBills = new Array();
var tapBounce = 0;
var isPointerDown = false;
var holdX = window.innerWidth * 0.5;
var holdY = window.innerHeight * 0.5;
var holdTimer = 0;
function spawnDenseBillCluster(originX, originY, count) {
// Ограничиваем максимум купюр на экране для плавных 60 FPS на телефоне
if (flyingBills.length > 150) {
flyingBills.splice(0, flyingBills.length - 150);
}
for (var i = 0; i < count; i++) {
// Плотный спавн в компактном облаке вокруг точки тапа/персонажа
var spreadX = (Math.random() - 0.5) * 95;
var spreadY = (Math.random() - 0.5) * 55;
var angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.45;
var speed = 2.2 + Math.random() * 4.8;
flyingBills.push({
x: originX + spreadX,
y: originY + spreadY,
vx: Math.cos(angle) * speed * 1.35,
vy: Math.sin(angle) * speed - 1.2,
gravity: 0.14 + Math.random() * 0.08,
drag: 0.985,
flutterPhase: Math.random() * Math.PI * 2,
flutterSpeed: 5 + Math.random() * 5,
rot: (Math.random() - 0.5) * 1.6,
vrot: (Math.random() - 0.5) * 0.14,
scale: 0.78 + Math.random() * 0.34,
alpha: 1.0,
life: 0,
maxLife: 1.4 + Math.random() * 0.65
});
}
}
function triggerIncomeTap(clientX, clientY, isHoldTick) {
unlockAndStartAudio();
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
x: clientX + (Math.random() * 50 - 25),
y: clientY - 30,
vy: -2.1,
alpha: 1.0,
text: (isCrit ? "CRIT! +$" : "+$") + formatNumber(gain),
crit: isCrit
});
// Плотная пачка купюр при каждом тапе и при удержании
var billCount = isHoldTick ? (isCrit ? 10 : 6) : (isCrit ? 14 : 9);
spawnDenseBillCluster(clientX, clientY - 15, billCount);
updateHUD();
if (state.menuOpen) {
renderShopItems();
}
}
function isInteractiveTarget(target) {
if (!target) return false;
var el = target;
while (el && el !== document.body) {
var tag = (el.tagName || "").toUpperCase();
if (tag === "BUTTON" || (el.dataset && el.dataset.rapBound)) return true;
if (el === shopOverlay || el === topRightControls) return true;
el = el.parentElement;
}
return false;
}
document.addEventListener("pointerdown", function (e) {
if (isInteractiveTarget(e.target)) return;
isPointerDown = true;
holdX = e.clientX;
holdY = e.clientY;
holdTimer = 0;
triggerIncomeTap(holdX, holdY, false);
}, true);
document.addEventListener("touchstart", function (e) {
unlockAndStartAudio();
ensureVideoPlaying();
if (e.touches && e.touches.length > 0) {
holdX = e.touches[0].clientX;
holdY = e.touches[0].clientY;
}
}, { passive: true });
document.addEventListener("pointermove", function (e) {
if (isPointerDown) {
holdX = e.clientX;
holdY = e.clientY;
}
}, true);
document.addEventListener("pointerup", function () {
isPointerDown = false;
}, true);
document.addEventListener("pointercancel", function () {
isPointerDown = false;
}, true);
function resizeCanvas() {
var dpr = Math.min(window.devicePixelRatio || 1, 2);
canvas.width = Math.floor(window.innerWidth * dpr);
canvas.height = Math.floor(window.innerHeight * dpr);
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resizeCanvas);
function drawProportionalSprite(sprite, x, y, targetH, maxW) {
if (!sprite || !sprite.width || !sprite.height) return;
var aspect = sprite.width / sprite.height;
var drawH = targetH;
var drawW = drawH * aspect;
if (maxW && drawW > maxW) {
drawW = maxW;
drawH = drawW / aspect;
}
ctx.drawImage(sprite, x - drawW * 0.5, y - drawH, drawW, drawH);
}
function drawMorphableProportional(oldSprite, newSprite, isUpgraded, morphState, x, y, oldH, newH, maxW) {
var progress = isUpgraded ? (morphState.active ? morphState.progress : 1) : 0;
if (progress <= 0.01) {
if (oldSprite) {
drawProportionalSprite(oldSprite, x, y, oldH, maxW);
}
return;
}
if (progress >= 0.99) {
if (newSprite) {
drawProportionalSprite(newSprite, x, y, newH, maxW);
} else if (oldSprite) {
drawProportionalSprite(oldSprite, x, y, oldH, maxW);
}
return;
}
ctx.save();
ctx.globalAlpha = 1 - progress;
if (oldSprite) {
drawProportionalSprite(oldSprite, x, y, oldH, maxW);
}
ctx.restore();
ctx.save();
var popScale = 1 + Math.sin(progress * Math.PI) * 0.1;
ctx.globalAlpha = progress;
ctx.translate(x, y);
ctx.scale(popScale, popScale);
if (newSprite) {
drawProportionalSprite(newSprite, 0, 0, newH, maxW);
}
ctx.restore();
ctx.save();
ctx.globalAlpha = Math.sin(progress * Math.PI) * 0.65;
var grad = ctx.createRadialGradient(x, y - newH * 0.5, 5, x, y - newH * 0.5, newH * 0.75);
grad.addColorStop(0, "rgba(255, 235, 120, 0.95)");
grad.addColorStop(1, "rgba(255, 180, 0, 0)");
ctx.fillStyle = grad;
ctx.beginPath();
ctx.arc(x, y - newH * 0.5, newH * 0.75, 0, Math.PI * 2);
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
// Непрерывный плотный спавн купюр и денег при зажатии пальца
if (isPointerDown) {
holdTimer += dt;
if (holdTimer >= 0.11) {
holdTimer = 0;
triggerIncomeTap(holdX, holdY, true);
}
}
passiveTimer += dt;
if (passiveTimer >= 1.0) {
var pInc = getPassiveIncome();
if (pInc > 0) {
state.money += pInc;
updateHUD();
if (state.menuOpen) renderShopItems();
}
saveState();
passiveTimer = 0;
}
if (state.energy > 0) {
state.energy = Math.max(0, state.energy - 9 * dt);
}
tapBounce = Math.max(0, tapBounce - dt * 5.5);
beatPulse = Math.max(0, beatPulse - dt * 4.5);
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
var groundY = h * 0.73;
// 2. Дом слева
var houseOldH = Math.min(h * 0.22, 165);
var houseNewH = Math.min(h * 0.28, 215);
var houseX = w * 0.2;
var houseY = groundY - h * 0.045;
drawMorphableProportional(
processedSprites.houseOld || rawImages.houseOld,
processedSprites.houseNew || rawImages.houseNew,
state.upgrades.house >= 2,
state.morphs.house,
houseX,
houseY,
houseOldH,
houseNewH,
w * 0.48
);
// 3. Машина справа
var carOldH = Math.min(h * 0.16, 125);
var carNewH = Math.min(h * 0.17, 135);
var carX = w * 0.76;
var carY = groundY - h * 0.01;
drawMorphableProportional(
processedSprites.carOld || rawImages.carOld,
processedSprites.carNew || rawImages.carNew,
state.upgrades.car >= 2,
state.morphs.car,
carX,
carY,
carOldH,
carNewH,
w * 0.52
);
// 4. Анимированный рэпер в центре
var rapperH = Math.min(h * 0.37, 285);
var rapperX = w * 0.44;
var bobY = Math.sin(now * 0.009) * 3 - tapBounce * 10 - beatPulse * 4;
var rapperY = groundY + bobY;
ctx.save();
ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
ctx.beginPath();
ctx.ellipse(rapperX, groundY - 2, rapperH * 0.22, 10, 0, 0, Math.PI * 2);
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
} else if (processedSprites.rapperStatic || rawImages.rapperStatic) {
var sSprite = processedSprites.rapperStatic || rawImages.rapperStatic;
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
var micOldH = rapperH * 0.66;
var micNewH = rapperH * 0.72;
var micX = rapperX + rapperH * 0.28;
var micY = groundY + 4;
drawMorphableProportional(
processedSprites.micOld || rawImages.micOld,
processedSprites.micNew || rawImages.micNew,
state.upgrades.mic >= 2,
state.morphs.mic,
micX,
micY,
micOldH,
micNewH,
w * 0.26
);
// 6. Плотный поток вылетающих зелёных купюр (bill.png)
var activeBillImg = processedSprites.bill || fallbackBillSprite;
var billAspect = activeBillImg.width / activeBillImg.height;
for (var bi = 0; bi < flyingBills.length; bi++) {
var bill = flyingBills[bi];
bill.life += dt;
if (bill.life >= bill.maxLife) {
flyingBills.splice(bi, 1);
bi--;
continue;
}
bill.vx *= bill.drag;
bill.vy += bill.gravity;
bill.flutterPhase += bill.flutterSpeed * dt;
bill.x += bill.vx + Math.sin(bill.flutterPhase) * 1.1;
bill.y += bill.vy;
bill.rot += bill.vrot;
// Мягкое затухание в последние 0.35 сек полёта
var remaining = bill.maxLife - bill.life;
bill.alpha = remaining < 0.35 ? Math.max(0, remaining / 0.35) : 1.0;
var bH = 26 * bill.scale;
var bW = bH * billAspect;
ctx.save();
ctx.globalAlpha = bill.alpha;
ctx.translate(bill.x, bill.y);
ctx.rotate(bill.rot);
ctx.drawImage(activeBillImg, -bW * 0.5, -bH * 0.5, bW, bH);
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
bindExistingDOM();
resizeCanvas();
preloadAllAssets();
updateHUD();
requestAnimationFrame(gameLoop);
})();
