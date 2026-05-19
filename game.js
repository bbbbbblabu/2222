const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");

const scoreEl = document.querySelector("#score");
const comboEl = document.querySelector("#combo");
const livesEl = document.querySelector("#lives");
const timeEl = document.querySelector("#time");
const overlay = document.querySelector("#overlay");
const startBtn = document.querySelector("#startBtn");
const pauseBtn = document.querySelector("#pauseBtn");
const restartBtn = document.querySelector("#restartBtn");

const coffeeImage = new Image();
const coffeeImageSources = ["cat-head-cutout.png", "assets/cat-head-cutout.png"];
let coffeeImageSourceIndex = 0;
coffeeImage.src = coffeeImageSources[coffeeImageSourceIndex];

coffeeImage.addEventListener("error", () => {
  coffeeImageSourceIndex += 1;
  if (coffeeImageSourceIndex < coffeeImageSources.length) {
    coffeeImage.src = coffeeImageSources[coffeeImageSourceIndex];
  }
});

const hammerImage = new Image();
const hammerImageSources = ["hammer-clean.png", "assets/hammer-clean.png", "hammer.webp", "assets/hammer.webp"];
let hammerImageSourceIndex = 0;
hammerImage.src = hammerImageSources[hammerImageSourceIndex];

hammerImage.addEventListener("error", () => {
  hammerImageSourceIndex += 1;
  if (hammerImageSourceIndex < hammerImageSources.length) {
    hammerImage.src = hammerImageSources[hammerImageSourceIndex];
  }
});

const state = {
  running: false,
  paused: false,
  score: 0,
  combo: 0,
  maxCombo: 0,
  lives: 3,
  timeLeft: 45,
  lastTime: 0,
  spawnTimer: 0,
  targets: [],
  particles: [],
  hitMarks: [],
  pointerX: canvas.width / 2,
  pointerY: canvas.height / 2,
  hammerTimer: 0,
  hammerDuration: 0.26,
};

const holes = [
  { x: 210, y: 205 },
  { x: 450, y: 190 },
  { x: 690, y: 205 },
  { x: 190, y: 360 },
  { x: 450, y: 345 },
  { x: 710, y: 360 },
  { x: 230, y: 505 },
  { x: 450, y: 495 },
  { x: 670, y: 505 },
];

const hammerSize = 184;
const hammerHeadAnchor = { x: 132, y: 64 };

function resetGame() {
  state.running = false;
  state.paused = false;
  state.score = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.lives = 3;
  state.timeLeft = 45;
  state.spawnTimer = 0;
  state.targets = [];
  state.particles = [];
  state.hitMarks = [];
  state.hammerTimer = 0;
  state.lastTime = performance.now();
  updateHud();
  draw();
}

function startGame() {
  resetGame();
  state.running = true;
  overlay.classList.add("hidden");
  pauseBtn.disabled = false;
  pauseBtn.textContent = "暂停";
  state.lastTime = performance.now();
  requestAnimationFrame(loop);
}

function finishGame(message) {
  state.running = false;
  pauseBtn.disabled = true;
  overlay.classList.remove("hidden");
  overlay.querySelector("h1").textContent = message;
  overlay.querySelector("p").textContent = `最终得分 ${state.score}，最高连击 ${state.maxCombo}。`;
  startBtn.textContent = "再玩一次";
}

function togglePause() {
  if (!state.running) return;
  state.paused = !state.paused;
  pauseBtn.textContent = state.paused ? "继续" : "暂停";
  if (!state.paused) {
    state.lastTime = performance.now();
    requestAnimationFrame(loop);
  }
}

function updateHud() {
  scoreEl.textContent = state.score;
  comboEl.textContent = state.combo;
  livesEl.textContent = state.lives;
  timeEl.textContent = Math.ceil(Math.max(0, state.timeLeft));
}

function spawnTarget() {
  const occupied = new Set(state.targets.map((target) => target.holeIndex));
  const available = holes
    .map((_, index) => index)
    .filter((index) => !occupied.has(index));

  if (!available.length) return;

  const holeIndex = available[Math.floor(Math.random() * available.length)];
  const isBad = Math.random() < 0.2;
  const speedBoost = Math.max(0, 45 - state.timeLeft) * 0.01;
  state.targets.push({
    holeIndex,
    bad: isBad,
    age: 0,
    duration: Math.max(0.74, 1.28 - speedBoost - Math.random() * 0.18),
    hit: false,
  });
}

function addParticles(x, y, shape = "heart") {
  for (let i = 0; i < 12; i += 1) {
    state.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 190,
      vy: -80 - Math.random() * 130,
      life: 0.48 + Math.random() * 0.34,
      shape,
      size: 13 + Math.random() * 8,
      color: shape === "heart" ? "#d44d2e" : "#3b3027",
    });
  }
}

function addHitMark(x, y, bad) {
  state.hitMarks.push({
    x,
    y,
    bad,
    life: 0.34,
  });
}

function update(dt) {
  state.timeLeft -= dt;
  state.spawnTimer -= dt;

  const spawnEvery = Math.max(0.38, 0.92 - (45 - state.timeLeft) * 0.012);
  if (state.spawnTimer <= 0) {
    spawnTarget();
    if (Math.random() < 0.26) spawnTarget();
    state.spawnTimer = spawnEvery;
  }

  for (const target of state.targets) {
    target.age += dt;
    if (target.age >= target.duration && !target.bad && !target.hit) {
      target.missed = true;
      state.lives -= 1;
      state.combo = 0;
    }
  }

  state.targets = state.targets.filter((target) => target.age < target.duration && !target.hit && !target.missed);

  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 280 * dt;
    particle.life -= dt;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);

  for (const mark of state.hitMarks) mark.life -= dt;
  state.hitMarks = state.hitMarks.filter((mark) => mark.life > 0);
  state.hammerTimer = Math.max(0, state.hammerTimer - dt);

  if (state.lives <= 0) finishGame("咖啡跑掉了！");
  if (state.timeLeft <= 0) finishGame("时间到！");
  updateHud();
}

function hitAt(clientX, clientY) {
  if (!state.running || state.paused) return;

  const { x, y } = canvasPoint(clientX, clientY);
  state.pointerX = x;
  state.pointerY = y;
  state.hammerTimer = state.hammerDuration;

  const candidates = state.targets
    .map((target) => ({ target, hole: holes[target.holeIndex], progress: targetProgress(target) }))
    .filter(({ progress }) => progress > 0.18)
    .sort((a, b) => b.progress - a.progress);

  for (const item of candidates) {
    const radius = item.target.bad ? 44 : 58;
    const centerY = item.hole.y - 48 * item.progress;
    const dx = x - item.hole.x;
    const dy = y - centerY;

    if (Math.hypot(dx, dy) <= radius) {
      item.target.hit = true;
      addHitMark(item.hole.x, centerY, item.target.bad);
      if (item.target.bad) {
        state.lives -= 1;
        state.combo = 0;
        addParticles(item.hole.x, centerY, "dot");
      } else {
        state.combo += 1;
        state.maxCombo = Math.max(state.maxCombo, state.combo);
        state.score += 10 + Math.min(60, state.combo * 3);
        addParticles(item.hole.x, centerY, "heart");
      }
      updateHud();
      return;
    }
  }

  state.combo = 0;
  updateHud();
}

function targetProgress(target) {
  const t = target.age / target.duration;
  if (t < 0.18) return smooth(t / 0.18);
  if (t > 0.78) return smooth((1 - t) / 0.22);
  return 1;
}

function smooth(value) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

function drawBackground() {
  ctx.fillStyle = "#f9e9cd";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = "#8f564d";
  ctx.lineWidth = 2;
  for (let i = 0; i < 34; i += 1) {
    const x = (i * 97 + 42) % canvas.width;
    const y = (i * 131 + 78) % canvas.height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 8, y - 9, x + 18, y - 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHole(hole) {
  ctx.save();
  ctx.translate(hole.x, hole.y);

  ctx.fillStyle = "rgba(121, 71, 56, 0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 24, 85, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#bf7e6d";
  ctx.strokeStyle = "#8f564d";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 13, 76, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 226, 204, 0.24)";
  ctx.beginPath();
  ctx.ellipse(-17, 3, 37, 8, -0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawTarget(target) {
  const hole = holes[target.holeIndex];
  const progress = targetProgress(target);
  const y = hole.y - 48 * progress;

  ctx.save();
  ctx.beginPath();
  ctx.rect(hole.x - 92, hole.y - 140, 184, 152);
  ctx.clip();

  if (target.bad) {
    drawBad(hole.x, y, progress);
  } else {
    drawCatHead(hole.x, y, progress);
  }

  ctx.restore();
}

function drawCatHead(x, y, progress) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-110 * Math.PI) / 180 + Math.sin(performance.now() * 0.008 + x) * 0.025);
  ctx.scale(0.72 + progress * 0.28, 0.72 + progress * 0.28);
  ctx.shadowColor = "rgba(35, 33, 29, 0.24)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 8;
  const size = 132;
  if (coffeeImage.complete && coffeeImage.naturalWidth) {
    ctx.drawImage(coffeeImage, -size / 2, -size / 2, size, size);
  } else {
    ctx.fillStyle = "#d44d2e";
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBad(x, y, progress) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.82 + progress * 0.18, 0.82 + progress * 0.18);
  ctx.fillStyle = "#2a2520";
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f0c94a";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-18, -18);
  ctx.lineTo(18, 18);
  ctx.moveTo(18, -18);
  ctx.lineTo(-18, 18);
  ctx.stroke();
  ctx.restore();
}

function drawHitMarks() {
  for (const mark of state.hitMarks) {
    const alpha = clamp(mark.life / 0.34, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(mark.x, mark.y - 8);
    ctx.rotate(-0.22);
    ctx.font = '700 38px "Microsoft YaHei", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = mark.bad ? "#2a2520" : "#d44d2e";
    ctx.fillText(mark.bad ? "哎呀!" : "打中!", 0, 0);
    ctx.restore();
  }
}

function drawHammer() {
  if (!state.running || state.paused) return;

  const strikeLeft = state.hammerTimer / state.hammerDuration;
  const striking = strikeLeft > 0;
  const slam = striking ? 1 - Math.abs(strikeLeft * 2 - 1) : 0;
  const lift = striking ? Math.max(0, strikeLeft - 0.58) / 0.42 : 0;

  ctx.save();
  ctx.translate(state.pointerX, state.pointerY);
  ctx.translate(lift * 64 - slam * 18, -lift * 30);
  ctx.rotate(-0.9 + lift * 0.58 - slam * 0.18);
  ctx.scale(0.64 + slam * 0.12, 0.64 + slam * 0.12);
  ctx.globalAlpha = 0.98;
  ctx.shadowColor = "rgba(80, 50, 43, 0.25)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 8;

  if (hammerImage.complete && hammerImage.naturalWidth) {
    ctx.drawImage(hammerImage, -hammerHeadAnchor.x, -hammerHeadAnchor.y, hammerSize, hammerSize);
  } else {
    ctx.fillStyle = "#d74d5f";
    ctx.fillRect(-104, 6, 26, 112);
    ctx.fillStyle = "#d9dce5";
    ctx.fillRect(-48, -28, 112, 48);
  }
  ctx.restore();
}

function drawParticles() {
  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillStyle = particle.color;
    if (particle.shape === "heart") {
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate((particle.vx / 180) * 0.35);
      ctx.font = `${particle.size}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("❤️", 0, 0);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function draw() {
  drawBackground();
  for (const hole of holes) drawHole(hole);
  for (const target of state.targets) drawTarget(target);
  drawParticles();
  drawHitMarks();
  drawHammer();
}

function loop(now) {
  if (!state.running || state.paused) return;
  const dt = Math.min(0.033, (now - state.lastTime) / 1000);
  state.lastTime = now;
  update(dt);
  draw();
  if (state.running) requestAnimationFrame(loop);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function canvasPoint(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * canvas.width,
    y: ((clientY - rect.top) / rect.height) * canvas.height,
  };
}

function movePointer(clientX, clientY) {
  const point = canvasPoint(clientX, clientY);
  state.pointerX = point.x;
  state.pointerY = point.y;
  draw();
}

startBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", startGame);
pauseBtn.addEventListener("click", togglePause);
canvas.addEventListener("pointerdown", (event) => hitAt(event.clientX, event.clientY));
canvas.addEventListener("pointermove", (event) => movePointer(event.clientX, event.clientY));
coffeeImage.addEventListener("load", draw);
hammerImage.addEventListener("load", draw);

resetGame();
