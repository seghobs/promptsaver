const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const sizes = [16, 48, 128];
const outDir = path.join(__dirname, 'icons');

if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

sizes.forEach(size => {
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');

    // Background
    const bg = ctx.createLinearGradient(0, 0, size, size);
    bg.addColorStop(0, '#13141d');
    bg.addColorStop(1, '#0d0e14');
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, size, size, size * 0.22);
    ctx.fill();

    // Glow
    const glow = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    glow.addColorStop(0, 'rgba(99,102,241,0.25)');
    glow.addColorStop(1, 'rgba(99,102,241,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    // Lightning bolt
    ctx.save();
    const grad = ctx.createLinearGradient(size * 0.3, size * 0.1, size * 0.7, size * 0.9);
    grad.addColorStop(0, '#818cf8');
    grad.addColorStop(1, '#a855f7');
    ctx.fillStyle = grad;
    ctx.shadowColor = '#6366f1';
    ctx.shadowBlur = size * 0.25;

    const s = size;
    ctx.beginPath();
    ctx.moveTo(s * 0.58, s * 0.08);
    ctx.lineTo(s * 0.28, s * 0.52);
    ctx.lineTo(s * 0.48, s * 0.52);
    ctx.lineTo(s * 0.42, s * 0.92);
    ctx.lineTo(s * 0.72, s * 0.48);
    ctx.lineTo(s * 0.52, s * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const buffer = canvas.toBuffer('image/png');
    fs.writeFileSync(path.join(outDir, `icon${size}.png`), buffer);
    console.log(`Generated icon${size}.png`);
});

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}
