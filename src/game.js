import { ROWS, COLS, TETROMINOS, QUIT_HOLD_DURATION, RESTART_HOLD_DURATION } from './constants.js';
import { Piece, rotate } from './piece.js';
import { initAudioSystem, ensureAudioReady, playSound, playClearSound } from './audio.js';
import { setCanvasRefs, updateBgColor, initializeCanvas, initializePreviewCanvases, draw, drawHoldPiece, drawNextPieces } from './renderer.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const holdCanvas = document.getElementById('holdCanvas');
const holdCtx = holdCanvas.getContext('2d');
const nextPreviewContexts = [
  document.getElementById('next-1').getContext('2d'),
  document.getElementById('next-2').getContext('2d'),
  document.getElementById('next-3').getContext('2d'),
  document.getElementById('next-4').getContext('2d'),
  document.getElementById('next-5').getContext('2d')
];

const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const highScoreEl = document.getElementById('highScore');
const sprintTimerEl = document.getElementById('sprintTimer');
const sprintTimerBox = document.getElementById('sprintTimerBox');

const startScreen = document.getElementById('startScreen');
const settingsScreen = document.getElementById('settingsScreen');
const pauseScreen = document.getElementById('pauseScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const finalScoreText = document.getElementById('finalScoreText');
const quitConfirmOverlay = document.getElementById('quitConfirmOverlay');
const restartConfirmOverlay = document.getElementById('restartConfirmOverlay');

const dasSlider = document.getElementById('das-slider');
const dasValue = document.getElementById('das-value');
const arrSlider = document.getElementById('arr-slider');
const arrValue = document.getElementById('arr-value');
const ghostToggle = document.getElementById('ghost-toggle');

let BLOCK_SETTINGS = { das: 160, arr: 40, showGhost: true, keybindings: { moveLeft: 'a', moveRight: 'd', softDrop: 's', hardDrop: 'w', rotateCW: 'arrowright', rotateCCW: 'arrowleft', rotate180: 'arrowup', hold: 'arrowdown', pause: 'p' } };

let gameState = 'MENU';
let gameMode = 'CLASSIC';
let grid, piece, holdPiece, bag, nextPieces;
let score, level, lines, highScore;
let canHold, isAnimating;

const keysPressed = {};
const moveState = { left: { timer: 0, arrTimer: 0 }, right: { timer: 0, arrTimer: 0 }, down: { timer: 0, arrTimer: 0 } };

let sprintStartTime, sprintIntervalId;
let lastTime = 0, dropCounter = 0, dropInterval = 1000;
let isRebinding = false;
let quitConfirmTimer = null;
let restartConfirmTimer = null;

setCanvasRefs(canvas, ctx, holdCanvas, holdCtx, nextPreviewContexts);
updateBgColor();
initializeCanvas();
initializePreviewCanvases();

window.addEventListener('resize', () => {
  clearTimeout(window.__tetris_resize);
  window.__tetris_resize = setTimeout(() => {
    initializeCanvas();
    if (gameState === 'PLAYING' || gameState === 'PAUSED') draw(grid, piece, isAnimating, checkCollision, nextPieces);
    setTimeout(initializePreviewCanvases, 150);
  }, 100);
});

function generateBag() {
  const pieces = [1, 2, 3, 4, 5, 6, 7];
  for (let i = pieces.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
  }
  bag.push(...pieces);
}

function getNextFromBag() {
  if (bag.length < 7) generateBag();
  return new Piece(TETROMINOS[bag.shift()], ctx);
}

function checkCollision(p, g) {
  return p.shape.some((row, dy) => row.some((value, dx) => {
    if (value === 0) return false;
    const nx = p.x + dx;
    const ny = p.y + dy;
    return nx < 0 || nx >= COLS || ny >= ROWS || (g[ny] && g[ny][nx] !== 0);
  }));
}

function lockPiece() {
  piece.shape.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value > 0 && piece.y + y >= 0) grid[piece.y + y][piece.x + x] = value;
    });
  });
}

function clearLines() {
  const newGrid = grid.filter(row => row.some(cell => cell === 0));
  const cleared = ROWS - newGrid.length;
  if (cleared > 0) {
    isAnimating = true;
    playClearSound(cleared);
    let flash = 0;
    const iv = setInterval(() => {
      flash++;
      if (flash >= 4) {
        clearInterval(iv);
        isAnimating = false;
        for (let i = 0; i < cleared; i++) newGrid.unshift(Array(COLS).fill(0));
        grid = newGrid;
        updateScore(cleared);
        spawnNewPiece();
      }
    }, 60);
  } else {
    spawnNewPiece();
  }
}

function spawnNewPiece() {
  piece = nextPieces.shift();
  piece.ctx = ctx;
  nextPieces.push(getNextFromBag());
  canHold = true;
  if (checkCollision(piece, grid)) gameOver();
  drawNextPieces(nextPieces);
}

function updateScore(cleared) {
  const pts = [0, 100, 300, 500, 800];
  score += pts[cleared] * level;
  lines += cleared;
  if (gameMode === 'CLASSIC') {
    level = Math.floor(lines / 10) + 1;
    if (level <= 5) {
      dropInterval = Math.max(400, 1000 - (level - 1) * 150);
    } else if (level <= 8) {
      dropInterval = Math.max(100, 400 - (level - 5) * 100);
    } else if (level === 9) {
      dropInterval = 100;
    } else {
      dropInterval = 50;
    }
  } else if (gameMode === 'SPRINT' && lines >= 40) {
    gameOver();
  }
  updateUI();
}

function handleHold() {
  if (!canHold) return;
  if (holdPiece) {
    [piece, holdPiece] = [new Piece(holdPiece.shape, ctx), new Piece(piece.shape, holdCtx)];
    piece.x = Math.floor(COLS / 2) - Math.floor(piece.shape[0].length / 2);
    piece.y = 0;
    if (checkCollision(piece, grid)) gameOver();
  } else {
    holdPiece = new Piece(piece.shape, holdCtx);
    spawnNewPiece();
  }
  canHold = false;
  drawHoldPiece(holdPiece);
  drawNextPieces(nextPieces);
}

export function startGame(mode) {
  ensureAudioReady();
  gameMode = mode;
  gameState = 'PLAYING';
  grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  bag = [];
  nextPieces = [];
  for (let i = 0; i < 5; i++) nextPieces.push(getNextFromBag());
  spawnNewPiece();
  holdPiece = null;
  canHold = true;
  isAnimating = false;
  score = 0; lines = 0; level = 1; dropInterval = 1000;
  Object.keys(keysPressed).forEach(k => keysPressed[k] = false);
  Object.keys(moveState).forEach(d => { moveState[d].timer = 0; moveState[d].arrTimer = 0; });
  [startScreen, pauseScreen, gameOverScreen, settingsScreen, quitConfirmOverlay, restartConfirmOverlay].forEach(s => s.classList.remove('visible'));
  if (gameMode === 'SPRINT') {
    sprintTimerBox.style.display = 'block';
    sprintStartTime = Date.now();
    sprintIntervalId = setInterval(() => {
      if (gameState === 'PLAYING') sprintTimerEl.textContent = ((Date.now() - sprintStartTime) / 1000).toFixed(2);
    }, 50);
  } else {
    sprintTimerBox.style.display = 'none';
  }
  loadHighScore();
  updateUI();
  drawHoldPiece(holdPiece);
  lastTime = 0;
  gameLoop();
}

export function showStartScreen() {
  startScreen.classList.add('visible');
  gameOverScreen.classList.remove('visible');
  settingsScreen.classList.remove('visible');
  document.getElementById('aboutScreen').classList.remove('visible');
  gameState = 'MENU';
}

export function togglePause() {
  if (gameState !== 'PLAYING' && gameState !== 'PAUSED') return;
  gameState = (gameState === 'PAUSED') ? 'PLAYING' : 'PAUSED';
  pauseScreen.classList.toggle('visible', gameState === 'PAUSED');
  if (gameState === 'PLAYING') gameLoop();
}

function gameOver() {
  gameState = 'GAMEOVER';
  saveHighScore();
  if (gameMode === 'SPRINT') {
    clearInterval(sprintIntervalId);
    finalScoreText.innerHTML = (lines >= 40) ? `40行完成!<br>时间: ${sprintTimerEl.textContent}` : `游戏结束<br>行数: ${lines} / 40`;
  } else {
    finalScoreText.innerHTML = `最终得分: ${score}`;
  }
  gameOverScreen.classList.add('visible');
}

function handleMovement(deltaTime) {
  if (isAnimating || gameState !== 'PLAYING') return;
  if (keysPressed[BLOCK_SETTINGS.keybindings.moveLeft]) moveState.left.timer += deltaTime;
  if (keysPressed[BLOCK_SETTINGS.keybindings.moveRight]) moveState.right.timer += deltaTime;
  if (keysPressed[BLOCK_SETTINGS.keybindings.softDrop]) moveState.down.timer += deltaTime;
  if (moveState.left.timer > BLOCK_SETTINGS.das) {
    moveState.left.arrTimer += deltaTime;
    if (moveState.left.arrTimer > BLOCK_SETTINGS.arr) {
      const ox = piece.x; piece.x--; if (checkCollision(piece, grid)) piece.x++; else if (ox !== piece.x) playSound('move');
      moveState.left.arrTimer = 0;
    }
  }
  if (moveState.right.timer > BLOCK_SETTINGS.das) {
    moveState.right.arrTimer += deltaTime;
    if (moveState.right.arrTimer > BLOCK_SETTINGS.arr) {
      const ox = piece.x; piece.x++; if (checkCollision(piece, grid)) piece.x--; else if (ox !== piece.x) playSound('move');
      moveState.right.arrTimer = 0;
    }
  }
  if (moveState.down.timer > 0) {
    moveState.down.arrTimer += deltaTime;
    if (moveState.down.arrTimer > BLOCK_SETTINGS.arr / 2) {
      const oy = piece.y; piece.y++; if (checkCollision(piece, grid)) { piece.y--; } else { if (gameMode === 'CLASSIC') score += 1; dropCounter = 0; if (oy !== piece.y) playSound('move'); }
      moveState.down.arrTimer = 0;
    }
  }
}

function gameLoop(time = 0) {
  if (gameState !== 'PLAYING') return;
  const delta = time - lastTime; lastTime = time;
  handleMovement(delta);
  if (!isAnimating) {
    dropCounter += delta;
    if (dropCounter > dropInterval) {
      piece.y++;
      if (checkCollision(piece, grid)) { piece.y--; playSound('drop'); lockPiece(); clearLines(); }
      dropCounter = 0;
    }
  }
  draw(grid, piece, isAnimating, checkCollision, nextPieces);
  requestAnimationFrame(gameLoop);
}

function updateUI() {
  scoreEl.textContent = score;
  levelEl.textContent = level;
  linesEl.textContent = (gameMode === 'SPRINT') ? `${lines} / 40` : String(lines);
  highScoreEl.textContent = highScore;
}

function loadHighScore() {
  highScore = parseInt(localStorage.getItem('tetrisHighScore_v4') || 0, 10);
}

function saveHighScore() {
  if (score > highScore) {
    highScore = score;
    localStorage.setItem('tetrisHighScore_v4', highScore);
    updateUI();
  }
}

function loadSettings() {
  const saved = localStorage.getItem('tetrisSettings_v3');
  if (saved) BLOCK_SETTINGS = { ...BLOCK_SETTINGS, ...JSON.parse(saved) };
}

export function saveSettings() {
  BLOCK_SETTINGS.das = parseInt(dasSlider.value, 10);
  BLOCK_SETTINGS.arr = parseInt(arrSlider.value, 10);
  BLOCK_SETTINGS.showGhost = ghostToggle.checked;
  localStorage.setItem('tetrisSettings_v3', JSON.stringify(BLOCK_SETTINGS));
  showStartScreen();
}

export function showSettingsScreen() {
  startScreen.classList.remove('visible');
  settingsScreen.classList.add('visible');
  dasSlider.value = BLOCK_SETTINGS.das; dasValue.textContent = BLOCK_SETTINGS.das;
  arrSlider.value = BLOCK_SETTINGS.arr; arrValue.textContent = BLOCK_SETTINGS.arr;
  ghostToggle.checked = BLOCK_SETTINGS.showGhost;
  updateKeybindingButtons();
}

export function showAboutScreen() {
  startScreen.classList.remove('visible');
  document.getElementById('aboutScreen').classList.add('visible');
}

function updateKeybindingButtons() {
  document.querySelectorAll('.keybind-button').forEach(button => {
    const action = button.dataset.action;
    button.textContent = formatKeyName(BLOCK_SETTINGS.keybindings[action]);
  });
}

function startRebinding(action, button) {
  if (isRebinding) return;
  isRebinding = true;
  button.textContent = '按下一个键';
  button.classList.add('is-binding');
  const handler = (e) => {
    e.preventDefault();
    const nk = e.key.toLowerCase();
    for (const act in BLOCK_SETTINGS.keybindings) {
      if (BLOCK_SETTINGS.keybindings[act] === nk) BLOCK_SETTINGS.keybindings[act] = null;
    }
    BLOCK_SETTINGS.keybindings[action] = nk;
    isRebinding = false;
    button.classList.remove('is-binding');
    updateKeybindingButtons();
    window.removeEventListener('keydown', handler, true);
  };
  window.addEventListener('keydown', handler, true);
}

document.querySelectorAll('.keybind-button').forEach(button => {
  button.addEventListener('click', () => startRebinding(button.dataset.action, button));
});

function formatKeyName(key) {
  if (!key) return 'N/A';
  const map = { arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', ' ': '空格' };
  return map[key] || key.toUpperCase();
}

document.addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  if (key === BLOCK_SETTINGS.keybindings.pause) {
    if (gameState === 'PLAYING' || gameState === 'PAUSED') togglePause();
    return;
  }
  if (key === 'escape' && (gameState === 'PLAYING' || gameState === 'PAUSED')) {
    if (!quitConfirmTimer && !e.repeat) {
      quitConfirmOverlay.classList.add('visible');
      quitConfirmTimer = setTimeout(() => { quitConfirmOverlay.classList.remove('visible'); showStartScreen(); }, QUIT_HOLD_DURATION);
    }
    return;
  }
  if (key === 'r' && (gameState === 'PLAYING' || gameState === 'PAUSED')) {
    if (!restartConfirmTimer && !e.repeat) {
      restartConfirmOverlay.classList.add('visible');
      restartConfirmTimer = setTimeout(() => { restartConfirmOverlay.classList.remove('visible'); startGame(gameMode); }, RESTART_HOLD_DURATION);
    }
    return;
  }
  if (isRebinding) return;
  if (keysPressed[key] && [BLOCK_SETTINGS.keybindings.moveLeft, BLOCK_SETTINGS.keybindings.softDrop, BLOCK_SETTINGS.keybindings.moveRight].includes(key)) return;
  keysPressed[key] = true;
  if (gameState !== 'PLAYING' || isAnimating) return;
  let taken = true;
  if (!e.repeat) {
    if (key === BLOCK_SETTINGS.keybindings.hardDrop) {
      while (!checkCollision(piece, grid)) piece.y++;
      piece.y--; playSound('drop'); lockPiece(); clearLines(); taken = false;
    } else if (key === BLOCK_SETTINGS.keybindings.moveLeft) {
      const ox = piece.x; piece.x--; if (checkCollision(piece, grid)) piece.x++; else if (ox !== piece.x) playSound('move');
    } else if (key === BLOCK_SETTINGS.keybindings.moveRight) {
      const ox = piece.x; piece.x++; if (checkCollision(piece, grid)) piece.x--; else if (ox !== piece.x) playSound('move');
    } else if (key === BLOCK_SETTINGS.keybindings.softDrop) {
      const oy = piece.y; piece.y++; if (checkCollision(piece, grid)) { piece.y--; } else { dropCounter = 0; if (gameMode === 'CLASSIC') score += 1; if (oy !== piece.y) playSound('move'); }
    } else if (key === BLOCK_SETTINGS.keybindings.rotate180) {
      rotate(piece, 2, grid, checkCollision); playSound('rotate');
    } else if (key === BLOCK_SETTINGS.keybindings.rotateCW) {
      rotate(piece, 1, grid, checkCollision); playSound('rotate');
    } else if (key === BLOCK_SETTINGS.keybindings.rotateCCW) {
      rotate(piece, -1, grid, checkCollision); playSound('rotate');
    } else if (key === BLOCK_SETTINGS.keybindings.hold) {
      handleHold();
    } else {
      taken = false;
    }
  } else {
    taken = false;
  }
  if (taken) draw(grid, piece, isAnimating, checkCollision, nextPieces);
});

document.addEventListener('keyup', e => {
  const key = e.key.toLowerCase();
  if (key === 'escape') { clearTimeout(quitConfirmTimer); quitConfirmTimer = null; quitConfirmOverlay.classList.remove('visible'); }
  if (key === 'r') { clearTimeout(restartConfirmTimer); restartConfirmTimer = null; restartConfirmOverlay.classList.remove('visible'); }
  keysPressed[key] = false;
  if (key === BLOCK_SETTINGS.keybindings.moveLeft) { moveState.left.timer = 0; moveState.left.arrTimer = 0; }
  else if (key === BLOCK_SETTINGS.keybindings.moveRight) { moveState.right.timer = 0; moveState.right.arrTimer = 0; }
  else if (key === BLOCK_SETTINGS.keybindings.softDrop) { moveState.down.timer = 0; moveState.down.arrTimer = 0; }
});

document.addEventListener('click', function initAudioOnFirstClick() {
  ensureAudioReady();
  document.removeEventListener('click', initAudioOnFirstClick);
});

document.addEventListener('keydown', function initAudioOnFirstKey() {
  ensureAudioReady();
  document.removeEventListener('keydown', initAudioOnFirstKey);
});

initAudioSystem();
loadSettings();
loadHighScore();
updateUI();
