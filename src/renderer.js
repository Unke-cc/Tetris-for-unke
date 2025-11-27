import { COLS, ROWS, COLORS, GHOST_ALPHA } from './constants.js';
import { Piece } from './piece.js';

let canvas, ctx, holdCanvas, holdCtx, nextPreviewContexts = [];
let BLOCK_SIZE = 30;
let BG_COLOR = '#0a0a0f';
let DPR = 1;

export function setCanvasRefs(mainCanvas, mainCtx, hCanvas, hCtx, previews) {
  canvas = mainCanvas;
  ctx = mainCtx;
  holdCanvas = hCanvas;
  holdCtx = hCtx;
  nextPreviewContexts = previews;
}

export function updateBgColor() {
  const cs = getComputedStyle(document.documentElement);
  BG_COLOR = cs.getPropertyValue('--bg-color').trim() || '#0a0a0f';
}

function calculateOptimalSize() {
  const gameArea = document.querySelector('.game-area');
  const areaRect = gameArea ? gameArea.getBoundingClientRect() : { width: window.innerWidth * 0.6 };
  const containerWidth = Math.max(160, Math.min(areaRect.width, 600));
  const maxHeight = Math.max(240, Math.min(window.innerHeight - 140, 800));
  const byW = Math.floor(containerWidth / COLS);
  const byH = Math.floor(maxHeight / ROWS);
  BLOCK_SIZE = Math.min(byW, byH, 40);
  BLOCK_SIZE = Math.max(BLOCK_SIZE, 14);
  return { width: COLS * BLOCK_SIZE, height: ROWS * BLOCK_SIZE };
}

export function initializeCanvas() {
  DPR = Math.max(1, Math.floor(window.devicePixelRatio || 1));
  const size = calculateOptimalSize();
  canvas.width = Math.floor(size.width * DPR);
  canvas.height = Math.floor(size.height * DPR);
  canvas.style.width = size.width + 'px';
  canvas.style.height = size.height + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

export function initializePreviewCanvases() {
  [holdCtx, ...nextPreviewContexts].forEach(c => {
    const el = c.canvas;
    const rect = el.getBoundingClientRect();
    el.width = Math.floor(rect.width * DPR);
    el.height = Math.floor(rect.height * DPR);
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
  });
}

export function drawGrid(grid) {
  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  grid.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value > 0) {
        const bx = x * BLOCK_SIZE;
        const by = y * BLOCK_SIZE;
        const g = ctx.createLinearGradient(bx, by, bx + BLOCK_SIZE, by + BLOCK_SIZE);
        const color = COLORS[value];
        const match = color.match(/rgba\([^)]+\)/g);
        if (match && match.length >= 2) {
          g.addColorStop(0, match[0]);
          g.addColorStop(1, match[1]);
        } else {
          g.addColorStop(0, 'rgba(88, 166, 255, 0.9)');
          g.addColorStop(1, 'rgba(88, 166, 255, 0.7)');
        }
        ctx.fillStyle = g;
        ctx.fillRect(bx, by, BLOCK_SIZE, BLOCK_SIZE);
        const hg = ctx.createLinearGradient(bx, by, bx + BLOCK_SIZE * 0.6, by + BLOCK_SIZE * 0.6);
        hg.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
        hg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = hg;
        ctx.fillRect(bx, by, BLOCK_SIZE, BLOCK_SIZE);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 0.5, by + 0.5, BLOCK_SIZE - 1, BLOCK_SIZE - 1);
      }
    });
  });
}

export function drawPiece(piece) {
  piece.draw(BLOCK_SIZE, COLORS, false, GHOST_ALPHA);
}

export function drawGhost(piece, checkCollision, grid) {
  const ghost = new Piece(piece.shape, ctx);
  ghost.x = piece.x; ghost.y = piece.y;
  while (!checkCollision(ghost, grid)) ghost.y++;
  ghost.y--;
  ghost.draw(BLOCK_SIZE, COLORS, true, GHOST_ALPHA);
}

export function draw(grid, piece, isAnimating, checkCollision, nextPieces) {
  drawGrid(grid);
  if (!isAnimating && piece) {
    drawGhost(piece, checkCollision, grid);
    drawPiece(piece);
  }
  if (nextPieces && nextPieces.length) drawNextPieces(nextPieces);
}

export function drawPreview(p, context) {
  const el = context.canvas;
  context.fillStyle = BG_COLOR;
  context.fillRect(0, 0, el.clientWidth, el.clientHeight);
  if (!p) return;
  const shape = p.shape;
  const cssW = el.clientWidth;
  const cssH = el.clientHeight;
  const s = Math.min(cssW / 6, cssH / 6);
  const sw = shape[0].length * s;
  const sh = shape.length * s;
  const sx = (cssW - sw) / 2;
  const sy = (cssH - sh) / 2;
  shape.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value > 0) {
        const bx = sx + x * s;
        const by = sy + y * s;
        const g = context.createLinearGradient(bx, by, bx + s, by + s);
        const color = COLORS[value];
        const match = color.match(/rgba\([^)]+\)/g);
        if (match && match.length >= 2) {
          g.addColorStop(0, match[0]);
          g.addColorStop(1, match[1]);
        } else {
          g.addColorStop(0, 'rgba(88, 166, 255, 0.9)');
          g.addColorStop(1, 'rgba(88, 166, 255, 0.7)');
        }
        context.fillStyle = g;
        context.fillRect(bx, by, s, s);
        const hg = context.createLinearGradient(bx, by, bx + s * 0.6, by + s * 0.6);
        hg.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
        hg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        context.fillStyle = hg;
        context.fillRect(bx, by, s, s);
        context.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        context.lineWidth = 1;
        context.strokeRect(bx + 0.5, by + 0.5, s - 1, s - 1);
      }
    });
  });
}

export const drawNextPieces = pieces => pieces.forEach((p, i) => drawPreview(p, nextPreviewContexts[i]));
export const drawHoldPiece = p => drawPreview(p, holdCtx);
export const getBlockSize = () => BLOCK_SIZE;
