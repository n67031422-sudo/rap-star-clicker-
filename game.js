(function () {
  "use strict";

  var SAVE_KEY = "rapStarDOMV7";

  var ASSET_CANDIDATES = {
    bgStreet: new Array(
      "bg-street.png", "bg-street.webp", "bg-street.jpg",
      "assets/bg-street.png", "images/bg-street.png", "BG-STREET.png"
    ),
    rapperStatic: new Array(
      "rapper-new.png", "rapper-new.webp", "rapper.png",
      "assets/rapper-new.png", "images/rapper-new.png", "RAPPER-NEW.png"
    ),
    micOld: new Array(
      "mic-old.png", "mic-old.webp", "mic-old.jpg", "mic_old.png",
      "assets/mic-old.png", "images/mic-old.png", "MIC-OLD.png"
    ),
    micNew: new Array(
      "mic-new.png", "mic-new.webp", "mic-new.jpg", "mic_new.png",
      "assets/mic-new.png", "images/mic-new.png", "MIC-NEW.png"
    ),
    houseOld: new Array(
      "house-old.png", "house-old.webp", "house-old.jpg", "house_old.png",
      "assets/house-old.png", "images/house-old.png", "HOUSE-OLD.png"
    ),
    houseNew: new Array(
      "house-new.png", "house-new.webp", "house-new.jpg", "house_new.png",
      "assets/house-new.png", "images/house-new.png", "HOUSE-NEW.png"
    ),
    carOld: new Array(
      "car-old.png", "car-old.webp", "car-old.jpg", "car_old.png",
      "assets/car-old.png", "images/car-old.png", "CAR-OLD.png"
    ),
    carNew: new Array(
      "car-new.png", "car-new.webp", "car-new.jpg", "car_new.png",
      "assets/car-new.png", "images/car-new.png", "CAR-NEW.png"
    )
  };

  var VIDEO_CANDIDATES = new Array(
    "rapper-anim.mp4", "rapper-anim.webm",
    "assets/rapper-anim.mp4", "images/rapper-anim.mp4", "RAPPER-ANIM.mp4"
  );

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
      return r > 226 && g > 226 && b > 226 && Math.abs(r - g) < 20 && Math.abs(g - b) < 20;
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
return r > 222 && g > 222 && b > 222 && Math.abs(r - g) < 22 && Math.abs(g - b) < 22;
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
function drawFallbackMicOld(ctx, x, y, h) {
ctx.save();
ctx.translate(x, y);
var scale = h / 190;
ctx.scale(scale, scale);
ctx.fillStyle = "rgba(0,0,0,0.4)";
ctx.beginPath();
ctx.ellipse(0, 2, 32, 8, 0, 0, Math.PI * 2);
ctx.fill();
var baseGrad = ctx.createLinearGradient(-28, -8, 28, 4);
baseGrad.addColorStop(0, "#191d24");
baseGrad.addColorStop(0.5, "#3d4452");
baseGrad.addColorStop(1, "#14171d");
ctx.fillStyle = baseGrad;
ctx.beginPath();
ctx.ellipse(0, 0, 28, 7, 0, 0, Math.PI * 2);
ctx.fill();
var poleGrad = ctx.createLinearGradient(-3, 0, 3, 0);
poleGrad.addColorStop(0, "#2b303a");
poleGrad.addColorStop(0.5, "#8b95a6");
poleGrad.addColorStop(1, "#22262e");
ctx.fillStyle = poleGrad;
ctx.fillRect(-3, -142, 6, 142);
ctx.fillStyle = "#14171c";
ctx.fillRect(-6, -85, 12, 10);
ctx.fillStyle = "#181c22";
ctx.fillRect(-7, -150, 14, 15);
ctx.save();
ctx.translate(0, -152);
ctx.rotate(-0.38);
var bodyGrad = ctx.createLinearGradient(-6, 0, 6, 0);
bodyGrad.addColorStop(0, "#1c2026");
bodyGrad.addColorStop(0.5, "#4c5463");
bodyGrad.addColorStop(1, "#15181d");
ctx.fillStyle = bodyGrad;
ctx.beginPath();
ctx.roundRect(-6, -20, 12, 26, 4);
ctx.fill();
var headGrad = ctx.createRadialGradient(-3, -27, 2, 0, -25, 13);
headGrad.addColorStop(0, "#d0d7e3");
headGrad.addColorStop(0.6, "#7b8494");
headGrad.addColorStop(1, "#3b414d");
ctx.fillStyle = headGrad;
ctx.beginPath();
ctx.arc(0, -25, 12, 0, Math.PI * 2);
ctx.fill();
ctx.strokeStyle = "#1c2026";
ctx.lineWidth = 2.5;
ctx.beginPath();
ctx.moveTo(-12, -25);
ctx.lineTo(12, -25);
ctx.stroke();
ctx.restore();
ctx.restore();
}
function drawFallbackCarOld(ctx, x, y, w, h) {
ctx.save();
ctx.translate(x, y);
ctx.fillStyle = "rgba(0,0,0,0.45)";
ctx.beginPath();
ctx.ellipse(0, 2, w * 0.46, h * 0.13, 0, 0, Math.PI * 2);
ctx.fill();
var bodyGrad = ctx.createLinearGradient(0, -h * 0.52, 0, -h * 0.12);
bodyGrad.addColorStop(0, "#8c735b");
bodyGrad.addColorStop(0.55, "#6e5844");
bodyGrad.addColorStop(1, "#4a3b2d");
ctx.fillStyle = bodyGrad;
ctx.beginPath();
ctx.roundRect(-w * 0.45, -h * 0.5, w * 0.9, h * 0.36, 12);
ctx.fill();
ctx.fillStyle = "rgba(110, 48, 22, 0.55)";
ctx.beginPath();
ctx.ellipse(-w * 0.15, -h * 0.25, w * 0.08, h * 0.05, 0.2, 0, Math.PI * 2);
ctx.ellipse(w * 0.22, -h * 0.22, w * 0.07, h * 0.04, -0.3, 0, Math.PI * 2);
ctx.fill();
var roofGrad = ctx.createLinearGradient(0, -h * 0.82, 0, -h * 0.48);
roofGrad.addColorStop(0, "#7d6650");
roofGrad.addColorStop(1, "#5c4938");
ctx.fillStyle = roofGrad;
ctx.beginPath();
ctx.roundRect(-w * 0.28, -h * 0.8, w * 0.54, h * 0.34, 14);
ctx.fill();
var glassGrad = ctx.createLinearGradient(0, -h * 0.76, 0, -h * 0.52);
glassGrad.addColorStop(0, "#9ab6cc");
glassGrad.addColorStop(1, "#52697a");
ctx.fillStyle = glassGrad;
ctx.beginPath();
ctx.roundRect(-w * 0.23, -h * 0.74, w * 0.2, h * 0.22, 5);
ctx.roundRect(w * 0.01, -h * 0.74, w * 0.2, h * 0.22, 5);
ctx.fill();
ctx.fillStyle = "#9da3ad";
ctx.fillRect(-w * 0.47, -h * 0.24, w * 0.06, h * 0.09);
ctx.fillRect(w * 0.41, -h * 0.24, w * 0.06, h * 0.09);
ctx.fillStyle = "#ffe082";
ctx.beginPath();
ctx.arc(-w * 0.44, -h * 0.36, h * 0.05, 0, Math.PI * 2);
ctx.fill();
var wheelPositions = new Array(-w * 0.28, w * 0.28);
for (var wi = 0; wi < wheelPositions.length; wi++) {
var wx = wheelPositions[wi];
var wy = -h * 0.14;
var wr = h * 0.17;
ctx.fillStyle = "#181a1f";
ctx.beginPath();
ctx.arc(wx, wy, wr, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = "#7a808a";
ctx.beginPath();
ctx.arc(wx, wy, wr * 0.52, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = "#2b2f38";
ctx.beginPath();
ctx.arc(wx, wy, wr * 0.2, 0, Math.PI * 2);
ctx.fill();
}
ctx.restore();
}
// Надёжный Web Audio хип-хоп бит с разблокировкой на iOS/мобильных браузерах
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
// Короткий неслышимый импульс для разблокировки звука на iPhone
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
// Kick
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
// Snare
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
hGain.gain.setValueAtTime(0.14, now);
hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
hat.connect(hFilter);
hFilter.connect(hGain);
hGain.connect(audioCtx.destination);
hat.start(now);
}
// 808 Bass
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
// Находим или создаём canvas сцены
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
// Панель управления справа сверху: кнопка звука + сброс на 1-й уровень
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
// Всплывающее окно магазина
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
var floatingTexts = new Array();
var flyingBills = new Array();
var tapBounce = 0;
var isPointerDown = false;
var holdX = window.innerWidth * 0.5;
var holdY = window.innerHeight * 0.5;
var holdTimer = 0;
function triggerIncomeTap(clientX, clientY) {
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
x: clientX + (Math.random() * 44 - 22),
y: clientY - 24,
vy: -2.0,
alpha: 1.0,
text: (isCrit ? "CRIT! +$" : "+$") + formatNumber(gain),
crit: isCrit
});
var billCount = isCrit ? 4 : 2;
for (var i = 0; i < billCount; i++) {
flyingBills.push({
x: clientX,
y: clientY,
vx: (Math.random() - 0.5) * 6,
vy: -3.2 - Math.random() * 3.8,
rot: Math.random() * Math.PI * 2,
vrot: (Math.random() - 0.5) * 0.22,
alpha: 1.0
});
}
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
triggerIncomeTap(holdX, holdY);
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
if (isPointerDown) {
holdTimer += dt;
if (holdTimer >= 0.14) {
holdTimer = 0;
triggerIncomeTap(holdX, holdY);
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
var groundY = h * 0.72;
var houseH = Math.min(h * 0.24, 185);
var houseW = houseH * 1.25;
var houseX = w * 0.2;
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
var rapperH = Math.min(h * 0.36, 275);
var rapperW = rapperH * 0.62;
var rapperX = w * 0.44;
var bobY = Math.sin(now * 0.009) * 3 - tapBounce * 10 - beatPulse * 4;
var rapperY = groundY + bobY;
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
var micH = rapperH * 0.68;
var micW = micH * 0.52;
var micX = rapperX + rapperW * 0.44;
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
