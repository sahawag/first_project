(() => {
 
  const GRID = 20;
  const TILE = 22;              
  const SPEEDS = { slow: 7, normal: 10, fast: 14 }; 

  // --- DOM ---
  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const highEl = document.getElementById("high");
  const speedLabel = document.getElementById("speedLabel");
  const btnStart = document.getElementById("btnStart");
  const btnPause = document.getElementById("btnPause");
  const btnRestart = document.getElementById("btnRestart");
  const speedRadios = document.querySelectorAll("input[name='speed']");
  const touchPad = document.querySelector(".pad");

  // --- State ---
  let snake, dir, nextDir, apple, score, high, running, paused, gameOver, tickRate, lastTick;

  // --- Helpers ---
  const randInt = (n) => Math.floor(Math.random() * n);
  const samePos = (a, b) => a.x === b.x && a.y === b.y;
  const within = (x, min, max) => x >= min && x <= max;

  function init() {
    snake = [
      { x: 10, y: 10 }, // head
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    dir = { x: 1, y: 0 };
    nextDir = { ...dir };
    apple = spawnApple();
    score = 0;
    scoreEl.textContent = score;
    gameOver = false;
    paused = false;
    running = false;
    lastTick = 0;

    // load high score
    high = Number(localStorage.getItem("snake_high") || 0);
    highEl.textContent = high;

    // speed
    const checked = [...speedRadios].find(r => r.checked)?.value || "normal";
    setSpeed(checked);

    draw(); // initial board
  }

  function setSpeed(key) {
    tickRate = SPEEDS[key] ?? SPEEDS.normal;
    speedLabel.textContent = key[0].toUpperCase() + key.slice(1);
  }

  function spawnApple() {
    let p;
    do {
      p = { x: randInt(GRID), y: randInt(GRID) };
    } while (snake.some(s => samePos(s, p)));
    return p;
  }

  function start() {
    if (running && !gameOver) return;
    running = true;
    gameOver = false;
    paused = false;
    lastTick = performance.now();
    requestAnimationFrame(loop);
  }

  function pauseToggle() {
    if (!running || gameOver) return;
    paused = !paused;
    if (!paused) {
      lastTick = performance.now();
      requestAnimationFrame(loop);
    } else {
      drawBanner("Paused");
    }
  }

  function restart() {
    init();
    start();
  }

  function loop(ts) {
    if (!running) return;
    if (paused) return;

    const msPerTick = 1000 / tickRate;
    if (ts - lastTick >= msPerTick) {
      lastTick = ts;
      step();
    }
    draw();
    if (running && !paused) requestAnimationFrame(loop);
  }

  function step() {
    // apply buffered direction (prevents instant reverse)
    if (!(nextDir.x === -dir.x && nextDir.y === -dir.y)) {
      dir = nextDir;
    }

    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    // collisions: wall
    if (!within(head.x, 0, GRID - 1) || !within(head.y, 0, GRID - 1)) {
      return endGame();
    }
    // collisions: self
    if (snake.some(seg => samePos(seg, head))) {
      return endGame();
    }

    // move
    snake.unshift(head);

    // eat?
    if (samePos(head, apple)) {
      score += 10;
      scoreEl.textContent = score;
      apple = spawnApple();
      bumpHigh();
    } else {
      snake.pop();
    }
  }

  function bumpHigh() {
    if (score > high) {
      high = score;
      highEl.textContent = high;
      localStorage.setItem("snake_high", String(high));
    }
  }

  // --- Rendering ---
  function draw() {
    // board bg
    ctx.fillStyle = "#bdc0c6ff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // grid (subtle)
    ctx.globalAlpha = 0.15;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID; i++) {
      // vertical
      ctx.beginPath();
      ctx.moveTo(i * TILE + 0.5, 0);
      ctx.lineTo(i * TILE + 0.5, GRID * TILE);
      ctx.stroke();
      // horizontal
      ctx.beginPath();
      ctx.moveTo(0, i * TILE + 0.5);
      ctx.lineTo(GRID * TILE, i * TILE + 0.5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // apple
    drawCell(apple.x, apple.y, "#ef4444"); // danger
    // small shine
    dot(apple.x, apple.y, 4);

    // snake
    snake.forEach((seg, i) => {
      const isHead = i === 0;
      drawCell(seg.x, seg.y, isHead ? "#f97316" : "#22c55e"); // head/body
      if (isHead) eyes(seg);
    });

    if (gameOver) drawBanner("Game Over — Press Restart");
    else if (!running) drawBanner("Press Start");
  }

  function drawCell(x, y, color) {
    const px = x * TILE, py = y * TILE;
    const r = 5;
    ctx.fillStyle = color;
    roundRect(px + 1, py + 1, TILE - 2, TILE - 2, r);
    ctx.fill();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function dot(x, y, size) {
    const px = x * TILE + TILE * 0.65;
    const py = y * TILE + TILE * 0.25;
    ctx.beginPath();
    ctx.arc(px, py, size, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fill();
  }

  function eyes(head) {
    const baseX = head.x * TILE, baseY = head.y * TILE;
    const cx = baseX + TILE / 2, cy = baseY + TILE / 2;
    const offset = 4;

    // determine eye direction from current movement
    const dx = Math.sign(dir.x), dy = Math.sign(dir.y);

    // positions
    const ex1 = cx + (dx ? dx * 6 : -6);
    const ey1 = cy + (dy ? dy * 6 : -6);
    const ex2 = cx + (dx ? dx * 6 : 6);
    const ey2 = cy + (dy ? dy * 6 : 6);

    ctx.fillStyle = "#0b1220";
    ctx.beginPath(); ctx.arc(ex1, ey1, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex2, ey2, 3, 0, Math.PI * 2); ctx.fill();

    // pupils
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(ex1 + dx * 1, ey1 + dy * 1, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex2 + dx * 1, ey2 + dy * 1, 1.5, 0, Math.PI * 2); ctx.fill();
  }

  function drawBanner(text) {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(0, canvas.height / 2 - 32, canvas.width, 64);
    ctx.fillStyle = "#e5e7eb";
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 6);
    ctx.restore();
  }

  function endGame() {
    running = false;
    gameOver = true;
    draw();
  }

  // --- Input ---
  const DIRS = {
    ArrowUp:    { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
    ArrowLeft:  { x: -1, y: 0 }, ArrowRight:{ x: 1, y: 0 },
    w: { x: 0, y: -1 }, s: { x: 0, y: 1 },
    a: { x: -1, y: 0 }, d: { x: 1, y: 0 },
  };

  function queueDir(nd) {
    // prevent 180° reverse in the queue stage (extra guard)
    if (nd.x === -dir.x && nd.y === -dir.y) return;
    nextDir = nd;
  }

  window.addEventListener("keydown", (e) => {
    const key = e.key;
    if (key in DIRS) {
      e.preventDefault();
      queueDir(DIRS[key]);
    } else if (key === "p" || key === "P") {
      pauseToggle();
    } else if (key === "r" || key === "R") {
      restart();
    } else if (key === " ") {
      // Space starts if idle
      if (!running && !gameOver) start();
    }
  });

  // Touch controls
  if (touchPad) {
    touchPad.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-dir]");
      if (!btn) return;
      const d = btn.getAttribute("data-dir");
      const map = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" };
      queueDir(DIRS[map[d]]);
    });
  }

  // Buttons
  btnStart.addEventListener("click", start);
  btnPause.addEventListener("click", pauseToggle);
  btnRestart.addEventListener("click", restart);

  // Speed radio buttons
  speedRadios.forEach(r => {
    r.addEventListener("change", () => {
      setSpeed(r.value);
    });
  });

  // Safety: ensure canvas and constants align
  (function sanity() {
    const expected = GRID * TILE;
    if (canvas.width !== expected || canvas.height !== expected) {
      // If someone edits sizes, keep visuals correct
      canvas.width = expected;
      canvas.height = expected;
    }
  })();

  // Boot
  init();
})();
