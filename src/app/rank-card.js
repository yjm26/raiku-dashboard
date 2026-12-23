import { MARK_HEIGHT, MARK_PATH, MARK_WIDTH } from './components/Logo.jsx';
import { formatAddress, formatNumber } from './data.js';

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
const SCALE = 2; // drawn at twice the size so it stays sharp when a feed enlarges it
const INK = '#223d0e';
const PAPER = '#efeee9';
const MIX = { 40: '#798769', 62: '#a3aa97', 78: '#c2c5b8' };
const SANS = '"Geist Variable", Geist, system-ui, sans-serif';
const MONO = '"Geist Mono Variable", "Geist Mono", ui-monospace, monospace';

const whole = (value) => formatNumber(value, { maximumFractionDigits: 0 });

// "0.1", "4.2", "38": the share of wallets ranked at or above this one, never rounded down to zero.
export function topPercent(rank, total) {
  const value = Math.max(0.1, rank / total * 100);
  const digits = value < 10 ? 1 : 0;
  return formatNumber(value, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/**
 * What the card says about a wallet, apart from how it is drawn.
 */
export function cardFacts(wallet, total, snapshotTime) {
  const top = topPercent(wallet.rank, total);
  const date = snapshotTime ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(snapshotTime)) : null;
  return {
    rank: `#${whole(wallet.rank)}`,
    of: `Top ${top}% of ${whole(total)} wallets`,
    // The slot out of 100 this wallet's rank falls in, from the top.
    slot: Math.min(99, Math.floor((wallet.rank - 1) / total * 100)),
    figures: [
      ['Estimated points', whole(wallet.score)],
      wallet.lent ? ['In Jupiter Lend', `${whole(wallet.lent)} rkuSOL`] : ['Balance', `${formatNumber(wallet.amount, { maximumFractionDigits: wallet.amount < 1000 ? 2 : 0 })} rkuSOL`],
      ['Days held', whole(wallet.daysHeld)],
    ],
    address: formatAddress(wallet.owner, 4, 4),
    date,
  };
}

const font = (ctx, weight, size, family, spacing = 0) => {
  ctx.font = `${weight} ${size}px ${family}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing * size}px`;
};

function fitted(ctx, text, max, weight, size, spacing) {
  let s = size;
  do { font(ctx, weight, s, SANS, spacing); s -= 4; } while (ctx.measureText(text).width > max && s > 40);
}

function drawMark(ctx, x, y, height) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(height / MARK_HEIGHT, height / MARK_HEIGHT);
  ctx.fill(new Path2D(MARK_PATH));
  ctx.restore();
}

export async function drawRankCard(canvas, facts) {
  canvas.width = CARD_WIDTH * SCALE;
  canvas.height = CARD_HEIGHT * SCALE;
  await Promise.all([document.fonts?.load(`500 40px ${SANS}`), document.fonts?.load(`400 20px ${MONO}`)]).catch(() => {});
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Corner marks.
  ctx.strokeStyle = MIX[40];
  ctx.lineWidth = 1.5;
  for (const [x, y, dx, dy] of [[28, 28, 1, 1], [1172, 28, -1, 1], [28, 602, 1, -1], [1172, 602, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x + 16 * dx, y); ctx.lineTo(x, y); ctx.lineTo(x, y + 16 * dy); ctx.stroke();
  }

  // Logo.
  ctx.fillStyle = PAPER;
  drawMark(ctx, 64, 64, 32);
  font(ctx, 500, 34, SANS, -0.035);
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('raikustats', 118, 93);

  // Rank.
  fitted(ctx, facts.rank, 600, 500, 208, -0.025);
  ctx.fillText(facts.rank, 60, 334);
  font(ctx, 400, 30, SANS, -0.012);
  ctx.fillStyle = MIX[78];
  ctx.fillText(facts.of, 64, 392);

  // Figures.
  ctx.fillStyle = MIX[40];
  ctx.fillRect(64, 438, 1072, 1.5);
  facts.figures.forEach(([label, value], i) => {
    const x = 64 + [0, 372, 744][i];
    font(ctx, 400, 21, MONO, 0);
    ctx.fillStyle = MIX[78];
    ctx.fillText(label, x, 482);
    ctx.fillStyle = PAPER;
    fitted(ctx, value, 350, 500, 44, -0.026);
    ctx.fillText(value, x, 530);
  });
  font(ctx, 400, 21, MONO, 0);
  ctx.fillStyle = MIX[62];
  ctx.fillText(`${facts.address}${facts.date ? ` · ${facts.date}` : ''}`, 64, 584);
  ctx.textAlign = 'right';
  ctx.fillText('raikustats.xyz', 1136, 584);
  ctx.textAlign = 'left';

  // Every wallet as 100 slots, best rank first: slots behind this one are toned, its own is solid.
  const [gx, gy, w, h, gap] = [716, 64, 38, 28, 4.4];
  for (let i = 0; i < 100; i++) {
    const x = gx + (i % 10) * (w + gap);
    const y = gy + Math.floor(i / 10) * (h + gap);
    if (i === facts.slot) {
      ctx.fillStyle = PAPER;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = INK;
      const size = 15;
      drawMark(ctx, x + (w - size * MARK_WIDTH / MARK_HEIGHT) / 2, y + (h - size) / 2, size);
      continue;
    }
    ctx.strokeStyle = 'rgb(121 135 105 / 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (i < facts.slot) continue;
    ctx.fillStyle = 'rgb(239 238 233 / 0.14)';
    ctx.fillRect(x, y, w, h);
  }
}
