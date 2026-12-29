// Kennzeichen-Rahmen aus dem Battle Pass: werden über das fertig gezeichnete Schild gelegt (3D-Auto und Vorschau im Profil).
import { t } from './i18n.js?v=20261229204427';
export const PLATE_FRAMES = {
  plate_retro: { get name() { return t('pass.extra.plate_retro'); } },
  plate_chrome: { get name() { return t('pass.extra.plate_chrome'); } },
  plate_season: { get name() { return t('pass.extra.plate_season'); } },
};

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/** Rahmen um das Schild zeichnen. box = { x, y, w, h } (Standard: ganze Leinwand) */
export function drawPlateFrame(canvas, key, box) {
  if (!PLATE_FRAMES[key] || !canvas) return;
  const g = canvas.getContext('2d');
  const b = box || { x: 0, y: 0, w: canvas.width, h: canvas.height };
  const H = b.h, t = Math.max(3, Math.round(H * 0.085)), r = H * 0.1;
  g.save();
  if (key === 'plate_chrome') {
    const gr = g.createLinearGradient(0, b.y, 0, b.y + H);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.22, '#9aa1aa'); gr.addColorStop(0.5, '#f4f6f9'); gr.addColorStop(0.78, '#5d636c'); gr.addColorStop(1, '#d9dde3');
    g.lineWidth = t; g.strokeStyle = gr;
    rr(g, b.x + t / 2, b.y + t / 2, b.w - t, H - t, r); g.stroke();
    g.lineWidth = Math.max(1, t * 0.18); g.strokeStyle = 'rgba(0,0,0,.35)';
    rr(g, b.x + t, b.y + t, b.w - 2 * t, H - 2 * t, r * 0.7); g.stroke();
  } else if (key === 'plate_retro') {
    g.lineWidth = t * 1.25; g.strokeStyle = '#0b0b0c';
    rr(g, b.x + t * 0.62, b.y + t * 0.62, b.w - t * 1.25, H - t * 1.25, r); g.stroke();
    g.lineWidth = Math.max(1, t * 0.16); g.strokeStyle = '#e8e8e6';
    rr(g, b.x + t * 1.4, b.y + t * 1.4, b.w - t * 2.8, H - t * 2.8, r * 0.6); g.stroke();
    g.fillStyle = '#c9ccd2';
    for (const [x, y] of [[0.035, 0.5], [0.965, 0.5]]) { g.beginPath(); g.arc(b.x + b.w * x, b.y + H * y, t * 0.32, 0, Math.PI * 2); g.fill(); }
  } else if (key === 'plate_season') {
    const bot = Math.round(H * 0.2);
    g.fillStyle = '#0a0b0d';
    g.lineWidth = t; g.strokeStyle = '#0a0b0d';
    rr(g, b.x + t / 2, b.y + t / 2, b.w - t, H - t, r); g.stroke();
    g.fillRect(b.x + t * 0.5, b.y + H - bot, b.w - t, bot - t * 0.5);
    g.lineWidth = Math.max(1, t * 0.2); g.strokeStyle = '#ff2438';
    rr(g, b.x + t, b.y + t, b.w - 2 * t, H - t - bot, r * 0.6); g.stroke();
    g.fillStyle = '#ff2438';
    g.font = `italic 800 ${Math.round(bot * 0.72)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('MIDNIGHT RUN', b.x + b.w / 2, b.y + H - bot / 2 - t * 0.2);
  }
  g.restore();
}
