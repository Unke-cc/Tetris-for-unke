import { COLS } from './constants.js';

export class Piece {
  constructor(shape, context) {
    this.shape = shape;
    this.color = shape.flat().find(v => v > 0);
    this.ctx = context;
    this.x = Math.floor(COLS / 2) - Math.floor(this.shape[0].length / 2);
    this.y = 0;
  }
  draw(blockSize, colors, isGhost, ghostAlpha) {
    if (isGhost && ghostAlpha === 0) return;
    this.shape.forEach((row, y) => {
      row.forEach((value, x) => {
        if (value > 0) {
          const blockX = (this.x + x) * blockSize;
          const blockY = (this.y + y) * blockSize;
          this.ctx.save();
          if (isGhost) this.ctx.globalAlpha = ghostAlpha;
          const gradient = this.ctx.createLinearGradient(blockX, blockY, blockX + blockSize, blockY + blockSize);
          const color = colors[value];
          const match = color.match(/rgba\([^)]+\)/g);
          if (match && match.length >= 2) {
            gradient.addColorStop(0, match[0]);
            gradient.addColorStop(1, match[1]);
          } else {
            gradient.addColorStop(0, 'rgba(88, 166, 255, 0.9)');
            gradient.addColorStop(1, 'rgba(88, 166, 255, 0.7)');
          }
          this.ctx.fillStyle = gradient;
          this.ctx.fillRect(blockX, blockY, blockSize, blockSize);
          const hg = this.ctx.createLinearGradient(blockX, blockY, blockX + blockSize * 0.6, blockY + blockSize * 0.6);
          hg.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
          hg.addColorStop(1, 'rgba(255, 255, 255, 0)');
          this.ctx.fillStyle = hg;
          this.ctx.fillRect(blockX, blockY, blockSize, blockSize);
          this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
          this.ctx.lineWidth = 1;
          this.ctx.strokeRect(blockX + 0.5, blockY + 0.5, blockSize - 1, blockSize - 1);
          this.ctx.restore();
        }
      });
    });
  }
}

export function rotate(p, dir, grid, checkCollision) {
  let tempShape;
  if (dir === 1) {
    tempShape = p.shape[0].map((_, c) => p.shape.map(r => r[c]).reverse());
  } else if (dir === -1) {
    tempShape = p.shape[0].map((_, c) => p.shape.map(r => r[c])).reverse();
  } else if (dir === 2) {
    tempShape = p.shape.map(row => [...row].reverse()).reverse();
  } else {
    return;
  }
  const original = p.shape;
  const originalX = p.x;
  p.shape = tempShape;
  let offset = 0;
  while (checkCollision(p, grid)) {
    offset = offset >= 0 ? -(offset + 1) : -offset;
    p.x += offset;
    if (Math.abs(offset) > p.shape[0].length + 1) {
      p.shape = original;
      p.x = originalX;
      return;
    }
  }
}
