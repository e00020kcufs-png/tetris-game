const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const MINI_BLOCK = 24;

const boardCanvas = document.querySelector("#board");
const boardCtx = boardCanvas.getContext("2d");
const nextCanvas = document.querySelector("#next");
const nextCtx = nextCanvas.getContext("2d");
const holdCanvas = document.querySelector("#hold");
const holdCtx = holdCanvas.getContext("2d");

const scoreEl = document.querySelector("#score");
const linesEl = document.querySelector("#lines");
const levelEl = document.querySelector("#level");
const overlay = document.querySelector("#overlay");
const overlayTitle = document.querySelector("#overlayTitle");
const overlayButton = document.querySelector("#overlayButton");
const startButton = document.querySelector("#startButton");
const pauseButton = document.querySelector("#pauseButton");
const restartButton = document.querySelector("#restartButton");

const COLORS = {
  I: "#38bdf8",
  J: "#5b7cfa",
  L: "#f59e0b",
  O: "#f6d34a",
  S: "#43d17d",
  T: "#b76df2",
  Z: "#f05d72",
};

const SHAPES = {
  I: [[1, 1, 1, 1]],
  J: [
    [1, 0, 0],
    [1, 1, 1],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
  ],
};

const POINTS = [0, 100, 300, 500, 800];

let board;
let bag;
let active;
let next;
let hold;
let canHold;
let score;
let lines;
let level;
let dropCounter;
let dropInterval;
let lastTime;
let running;
let paused;
let gameOver;
let animationId;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function shuffle(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function nextType() {
  if (!bag || bag.length === 0) {
    bag = shuffle(Object.keys(SHAPES));
  }
  return bag.pop();
}

function makePiece(type) {
  const matrix = SHAPES[type].map((row) => [...row]);
  return {
    type,
    matrix,
    x: Math.floor((COLS - matrix[0].length) / 2),
    y: 0,
  };
}

function reset() {
  board = createBoard();
  bag = [];
  active = makePiece(nextType());
  next = makePiece(nextType());
  hold = null;
  canHold = true;
  score = 0;
  lines = 0;
  level = 1;
  dropCounter = 0;
  dropInterval = 900;
  lastTime = 0;
  running = false;
  paused = false;
  gameOver = false;
  updateStats();
  draw();
  showOverlay("TETRIS", "スタート");
}

function start() {
  if (gameOver) {
    reset();
  }
  running = true;
  paused = false;
  hideOverlay();
  cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(update);
}

function togglePause() {
  if (!running || gameOver) return;
  paused = !paused;
  if (paused) {
    showOverlay("PAUSED", "再開");
  } else {
    hideOverlay();
    lastTime = 0;
    animationId = requestAnimationFrame(update);
  }
}

function restart() {
  cancelAnimationFrame(animationId);
  reset();
  start();
}

function update(time = 0) {
  if (!running || paused || gameOver) return;

  const delta = time - lastTime;
  lastTime = time;
  dropCounter += delta;

  if (dropCounter > dropInterval) {
    softDrop(false);
  }

  draw();
  animationId = requestAnimationFrame(update);
}

function collides(piece, offsetX = 0, offsetY = 0, matrix = piece.matrix) {
  for (let y = 0; y < matrix.length; y += 1) {
    for (let x = 0; x < matrix[y].length; x += 1) {
      if (!matrix[y][x]) continue;
      const boardX = piece.x + x + offsetX;
      const boardY = piece.y + y + offsetY;
      if (boardX < 0 || boardX >= COLS || boardY >= ROWS) return true;
      if (boardY >= 0 && board[boardY][boardX]) return true;
    }
  }
  return false;
}

function merge(piece) {
  piece.matrix.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell) {
        const boardY = piece.y + y;
        if (boardY >= 0) board[boardY][piece.x + x] = piece.type;
      }
    });
  });
}

function sweep() {
  let cleared = 0;
  for (let y = ROWS - 1; y >= 0; y -= 1) {
    if (board[y].every(Boolean)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(null));
      cleared += 1;
      y += 1;
    }
  }

  if (cleared > 0) {
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    score += POINTS[cleared] * level;
    dropInterval = Math.max(120, 900 - (level - 1) * 70);
    updateStats();
  }
}

function spawn() {
  active = next;
  active.x = Math.floor((COLS - active.matrix[0].length) / 2);
  active.y = 0;
  next = makePiece(nextType());
  canHold = true;

  if (collides(active)) {
    gameOver = true;
    running = false;
    showOverlay("GAME OVER", "もう一度");
  }
}

function move(dir) {
  if (!canAct()) return;
  if (!collides(active, dir, 0)) {
    active.x += dir;
    draw();
  }
}

function softDrop(addScore = true) {
  if (!canAct()) return;
  if (!collides(active, 0, 1)) {
    active.y += 1;
    dropCounter = 0;
    if (addScore) {
      score += 1;
      updateStats();
    }
  } else {
    merge(active);
    sweep();
    spawn();
    dropCounter = 0;
  }
  draw();
}

function hardDrop() {
  if (!canAct()) return;
  let distance = 0;
  while (!collides(active, 0, 1)) {
    active.y += 1;
    distance += 1;
  }
  score += distance * 2;
  merge(active);
  sweep();
  spawn();
  dropCounter = 0;
  updateStats();
  draw();
}

function rotate() {
  if (!canAct() || active.type === "O") return;
  const rotated = active.matrix[0].map((_, i) =>
    active.matrix.map((row) => row[i]).reverse(),
  );
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collides(active, kick, 0, rotated)) {
      active.matrix = rotated;
      active.x += kick;
      draw();
      return;
    }
  }
}

function holdPiece() {
  if (!canAct() || !canHold) return;
  const currentType = active.type;
  if (hold) {
    active = makePiece(hold.type);
    hold = makePiece(currentType);
  } else {
    hold = makePiece(currentType);
    spawn();
  }
  canHold = false;
  draw();
}

function canAct() {
  return running && !paused && !gameOver;
}

function ghostPiece() {
  const ghost = {
    ...active,
    matrix: active.matrix.map((row) => [...row]),
  };
  while (!collides(ghost, 0, 1)) {
    ghost.y += 1;
  }
  return ghost;
}

function draw() {
  boardCtx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  drawGrid(boardCtx, COLS, ROWS, BLOCK);
  drawMatrix(boardCtx, board, 0, 0, BLOCK, 1);

  if (active) {
    drawPiece(boardCtx, ghostPiece(), BLOCK, 0.2);
    drawPiece(boardCtx, active, BLOCK, 1);
  }

  drawMini(nextCtx, next);
  drawMini(holdCtx, hold);
}

function drawGrid(ctx, cols, rows, size) {
  ctx.fillStyle = "#101114";
  ctx.fillRect(0, 0, cols * size, rows * size);
  ctx.strokeStyle = "rgba(244, 241, 232, 0.06)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= cols; x += 1) {
    ctx.beginPath();
    ctx.moveTo(x * size + 0.5, 0);
    ctx.lineTo(x * size + 0.5, rows * size);
    ctx.stroke();
  }
  for (let y = 0; y <= rows; y += 1) {
    ctx.beginPath();
    ctx.moveTo(0, y * size + 0.5);
    ctx.lineTo(cols * size, y * size + 0.5);
    ctx.stroke();
  }
}

function drawMatrix(ctx, matrix, offsetX, offsetY, size, alpha) {
  matrix.forEach((row, y) => {
    row.forEach((type, x) => {
      if (type) {
        drawBlock(ctx, (x + offsetX) * size, (y + offsetY) * size, size, COLORS[type], alpha);
      }
    });
  });
}

function drawPiece(ctx, piece, size, alpha) {
  piece.matrix.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell) {
        drawBlock(
          ctx,
          (piece.x + x) * size,
          (piece.y + y) * size,
          size,
          COLORS[piece.type],
          alpha,
        );
      }
    });
  });
}

function drawBlock(ctx, x, y, size, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
  ctx.fillRect(x + 3, y + 3, size - 6, 5);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
  ctx.restore();
}

function drawMini(ctx, piece) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.fillStyle = "#18191d";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (!piece) return;

  const width = piece.matrix[0].length * MINI_BLOCK;
  const height = piece.matrix.length * MINI_BLOCK;
  const offsetX = Math.floor((ctx.canvas.width - width) / 2);
  const offsetY = Math.floor((ctx.canvas.height - height) / 2);

  piece.matrix.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell) {
        drawBlock(
          ctx,
          offsetX + x * MINI_BLOCK,
          offsetY + y * MINI_BLOCK,
          MINI_BLOCK,
          COLORS[piece.type],
          1,
        );
      }
    });
  });
}

function updateStats() {
  scoreEl.textContent = score.toLocaleString("ja-JP");
  linesEl.textContent = lines.toString();
  levelEl.textContent = level.toString();
}

function showOverlay(title, buttonText) {
  overlayTitle.textContent = title;
  overlayButton.textContent = buttonText;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function handleAction(action) {
  const actions = {
    left: () => move(-1),
    right: () => move(1),
    down: () => softDrop(true),
    rotate,
    drop: hardDrop,
    hold: holdPiece,
  };
  actions[action]?.();
}

document.addEventListener("keydown", (event) => {
  const keys = ["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", " ", "x", "X", "c", "C", "p", "P"];
  if (keys.includes(event.key)) event.preventDefault();

  switch (event.key) {
    case "ArrowLeft":
      move(-1);
      break;
    case "ArrowRight":
      move(1);
      break;
    case "ArrowDown":
      softDrop(true);
      break;
    case "ArrowUp":
    case "x":
    case "X":
      rotate();
      break;
    case " ":
      hardDrop();
      break;
    case "c":
    case "C":
      holdPiece();
      break;
    case "p":
    case "P":
      togglePause();
      break;
    default:
      break;
  }
});

document.querySelectorAll("[data-action]").forEach((button) => {
  button.addEventListener("click", () => handleAction(button.dataset.action));
});

overlayButton.addEventListener("click", () => {
  if (paused) {
    togglePause();
  } else {
    start();
  }
});
startButton.addEventListener("click", start);
pauseButton.addEventListener("click", togglePause);
restartButton.addEventListener("click", restart);

reset();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.warn("Service worker registration failed:", error);
    });
  });
}
