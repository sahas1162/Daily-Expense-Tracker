const PALETTES = [
  { id: 'sage', name: 'Sage', bg1: '#dcebe2', bg2: '#b6d5c3', fg: '#395d49', accent: '#547b65', cheek: '#e8a898' },
  { id: 'peach', name: 'Peach', bg1: '#fbe8dc', bg2: '#f3cbb3', fg: '#7c452d', accent: '#d9845b', cheek: '#e99684' },
  { id: 'lilac', name: 'Lilac', bg1: '#ece8fb', bg2: '#cfc7f4', fg: '#4b417c', accent: '#7b6fd1', cheek: '#e8a8bd' },
  { id: 'sky', name: 'Sky', bg1: '#e1f0f5', bg2: '#badbe8', fg: '#2e5768', accent: '#4a8ea6', cheek: '#e9a5a0' },
  { id: 'amber', name: 'Amber', bg1: '#faf0d7', bg2: '#eed49b', fg: '#6b501c', accent: '#c99335', cheek: '#e69d85' },
  { id: 'rose', name: 'Rose', bg1: '#fae6ea', bg2: '#efc2cc', fg: '#743647', accent: '#c96b82', cheek: '#e4889a' },
];

export const AVATAR_STYLES = [
  { id: 'character', label: 'Character' },
  { id: 'geometric', label: 'Geometric' },
  { id: 'monogram', label: 'Monogram' },
  { id: 'identicon', label: 'Pattern' },
];

export { PALETTES as AVATAR_PALETTES };

function createRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function drawBackground(ctx, size, palette, rand) {
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, palette.bg1);
  grad.addColorStop(1, palette.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 3; i++) {
    const r = size * (0.18 + rand() * 0.24);
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCharacter(ctx, size, palette, rand) {
  const cx = size / 2;
  const skinTones = ['#fde2cf', '#f6cbb0', '#e3ac87', '#c48660', '#8f5b3c'];
  const skin = skinTones[Math.floor(rand() * skinTones.length)];
  const hairColors = [palette.fg, '#35403a', '#5b4336', '#8d5b3e', '#2c3340'];
  const hair = hairColors[Math.floor(rand() * hairColors.length)];
  const hairStyle = Math.floor(rand() * 3);
  const smileType = Math.floor(rand() * 2);

  // Shoulders
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.ellipse(cx, size * 0.96, size * 0.34, size * 0.24, 0, Math.PI, 0);
  ctx.fill();

  // Back hair for longer style
  if (hairStyle === 2) {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.roundRect(cx - size * 0.23, size * 0.23, size * 0.46, size * 0.46, size * 0.2);
    ctx.fill();
  }

  // Neck
  ctx.fillStyle = skin;
  ctx.fillRect(cx - size * 0.06, size * 0.62, size * 0.12, size * 0.13);

  // Head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(cx, size * 0.46, size * 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Hair top
  ctx.fillStyle = hair;
  ctx.beginPath();
  if (hairStyle === 0) {
    ctx.arc(cx, size * 0.41, size * 0.205, Math.PI * 0.96, Math.PI * 2.04);
  } else if (hairStyle === 1) {
    ctx.arc(cx - size * 0.03, size * 0.39, size * 0.21, Math.PI * 0.92, Math.PI * 2.05);
    ctx.arc(cx + size * 0.09, size * 0.33, size * 0.11, 0, Math.PI * 2);
  } else {
    ctx.arc(cx, size * 0.41, size * 0.21, Math.PI * 0.92, Math.PI * 2.08);
  }
  ctx.fill();

  // Cheeks
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = palette.cheek;
  ctx.beginPath();
  ctx.arc(cx - size * 0.1, size * 0.5, size * 0.032, 0, Math.PI * 2);
  ctx.arc(cx + size * 0.1, size * 0.5, size * 0.032, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Eyes
  ctx.fillStyle = '#26323b';
  ctx.beginPath();
  ctx.arc(cx - size * 0.07, size * 0.46, size * 0.021, 0, Math.PI * 2);
  ctx.arc(cx + size * 0.07, size * 0.46, size * 0.021, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.strokeStyle = '#26323b';
  ctx.lineWidth = size * 0.018;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (smileType === 0) {
    ctx.arc(cx, size * 0.5, size * 0.055, 0.18 * Math.PI, 0.82 * Math.PI);
  } else {
    ctx.arc(cx, size * 0.51, size * 0.045, 0.22 * Math.PI, 0.78 * Math.PI);
  }
  ctx.stroke();
}

function drawGeometric(ctx, size, palette, rand) {
  const colors = [palette.accent, palette.fg, '#ffffff', palette.cheek];
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.globalAlpha = i === 2 ? 0.55 : 0.82;
    ctx.fillStyle = colors[i % colors.length];
    const x = size * (0.18 + rand() * 0.64);
    const y = size * (0.18 + rand() * 0.64);
    const r = size * (0.11 + rand() * 0.2);
    ctx.beginPath();
    if (i % 2 === 0) {
      ctx.arc(x, y, r, 0, Math.PI * 2);
    } else {
      ctx.roundRect(x - r, y - r, r * 2, r * 1.4, r * 0.45);
    }
    ctx.fill();
    ctx.restore();
  }
}

function drawMonogram(ctx, size, palette, rand, name) {
  const letter = (name || '?').trim().charAt(0).toUpperCase() || '?';
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = size * 0.03;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * (0.34 + rand() * 0.05), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = palette.fg;
  ctx.font = `700 ${Math.round(size * 0.44)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, size / 2, size * 0.52);
}

function drawIdenticon(ctx, size, palette, rand) {
  const grid = 5;
  const pad = size * 0.18;
  const cell = (size - pad * 2) / grid;
  for (let row = 0; row < grid; row++) {
    for (let col = 0; col < Math.ceil(grid / 2); col++) {
      if (rand() > 0.45) {
        ctx.fillStyle = rand() > 0.35 ? palette.fg : palette.accent;
        const r = cell * 0.22;
        ctx.beginPath();
        ctx.roundRect(pad + col * cell + 2, pad + row * cell + 2, cell - 4, cell - 4, r);
        ctx.fill();
        const mirrorCol = grid - 1 - col;
        if (mirrorCol !== col) {
          ctx.beginPath();
          ctx.roundRect(pad + mirrorCol * cell + 2, pad + row * cell + 2, cell - 4, cell - 4, r);
          ctx.fill();
        }
      }
    }
  }
}

export function generateAvatarDataUrl({ style = 'character', paletteId = 'sage', seed = 1, name = 'User', size = 256 }) {
  const palette = PALETTES.find((item) => item.id === paletteId) || PALETTES[0];
  const rand = createRng(seed);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize avatar canvas.');

  drawBackground(ctx, size, palette, rand);
  if (style === 'character') drawCharacter(ctx, size, palette, rand);
  else if (style === 'geometric') drawGeometric(ctx, size, palette, rand);
  else if (style === 'monogram') drawMonogram(ctx, size, palette, rand, name);
  else drawIdenticon(ctx, size, palette, rand);

  let output = canvas.toDataURL('image/webp', 0.9);
  if (!output.startsWith('data:image/webp')) {
    output = canvas.toDataURL('image/png');
  }
  return output;
}
