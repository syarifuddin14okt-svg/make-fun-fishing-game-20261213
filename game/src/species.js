// The eight original species of Lanternmere, and the canvas painter that
// draws each one (body, fins, tail, pattern, eye) at any size and angle.
// No emoji, no images: every fish is vector shapes so it stays crisp from
// a distant shadow to the big catch-card portrait.

export const RARITIES = [
  { name: 'Common', color: '#b8c7d9', stars: 1 },
  { name: 'Uncommon', color: '#7fe0a8', stars: 2 },
  { name: 'Rare', color: '#6fc3ff', stars: 3 },
  { name: 'Epic', color: '#c792ff', stars: 4 },
  { name: 'Legendary', color: '#ffd166', stars: 5 },
];

export const SPECIES = [
  {
    id: 'ember-minnow', name: 'Ember Minnow', rarity: 0, w: 30,
    kg: [0.2, 0.9], base: 6, fight: 0.45, depth: [0.15, 0.45],
    body: '#f2a65a', belly: '#ffe3b3', fin: '#d97b36', pattern: 'speckle',
    blurb: 'A copper spark that gathers where lantern light touches the water.',
  },
  {
    id: 'glass-perch', name: 'Glass Perch', rarity: 0, w: 26,
    kg: [0.4, 1.6], base: 9, fight: 0.6, depth: [0.25, 0.6],
    body: '#9fd8e8', belly: '#eafcff', fin: '#5aa7c4', pattern: 'stripes',
    blurb: 'Nearly transparent; you see the dusk straight through its ribs.',
  },
  {
    id: 'mossback-carp', name: 'Mossback Carp', rarity: 1, w: 18,
    kg: [1.2, 4.2], base: 18, fight: 0.85, depth: [0.45, 0.85],
    body: '#6f9e5a', belly: '#d9e8b0', fin: '#4c7340', pattern: 'scales',
    blurb: 'Old, slow and strong. Its back gardens a whole green world.',
  },
  {
    id: 'violet-pike', name: 'Violet Pike', rarity: 2, w: 11,
    kg: [1.8, 5.5], base: 34, fight: 1.15, depth: [0.3, 0.7],
    body: '#8a6fd6', belly: '#e2d4ff', fin: '#5f439e', pattern: 'chevrons',
    blurb: 'A dusk-coloured ambusher. It strikes once, and hard.',
  },
  {
    id: 'moon-eel', name: 'Moon Eel', rarity: 2, w: 8,
    kg: [0.8, 3.0], base: 42, fight: 1.0, depth: [0.55, 0.95], long: true,
    body: '#c9d6ff', belly: '#ffffff', fin: '#8fa3e8', pattern: 'glowline',
    blurb: 'It surfaces only when the moon is up, trailing silver light.',
  },
  {
    id: 'stone-catfish', name: 'Stone Catfish', rarity: 3, w: 5,
    kg: [4.0, 11.0], base: 70, fight: 1.45, depth: [0.7, 1.0],
    body: '#7d8590', belly: '#cfd6dd', fin: '#565e68', pattern: 'speckle', whiskers: true,
    blurb: 'A boulder with whiskers. The line sings before it moves.',
  },
  {
    id: 'lantern-koi', name: 'Lantern Koi', rarity: 3, w: 4,
    kg: [1.5, 4.8], base: 95, fight: 1.25, depth: [0.2, 0.55],
    body: '#ff8a5c', belly: '#fff1d6', fin: '#e85d3d', pattern: 'patches', glow: true,
    blurb: 'Said to carry a tiny lamp inside. Collectors pay dearly.',
  },
  {
    id: 'gilded-sunfish', name: 'Gilded Sunfish', rarity: 4, w: 1.6,
    kg: [2.5, 7.5], base: 220, fight: 1.7, depth: [0.35, 0.8], round: true,
    body: '#ffd166', belly: '#fff3c4', fin: '#f0a832', pattern: 'rays', glow: true,
    blurb: 'One sighting a season. The whole lake seems to brighten.',
  },
];

export function rollSpecies(rng, baitLevel, lanternLevel) {
  // Better bait and a brighter lantern tilt the table toward rarer fish.
  const boost = 1 + baitLevel * 0.55 + lanternLevel * 0.25;
  const table = SPECIES.map((s) => ({
    ...s,
    w: s.rarity >= 2 ? s.w * boost : s.w,
  }));
  const picked = rng.weighted(table);
  return SPECIES.find((s) => s.id === picked.id);
}

export function rollCatch(rng, species) {
  // Weight skews small; a trophy roll stretches toward the species max.
  const t = Math.pow(rng.next(), 1.35);
  const kg = species.kg[0] + (species.kg[1] - species.kg[0]) * t;
  const sizeFactor = 0.55 + (kg / species.kg[1]) * 1.15;
  const value = Math.max(2, Math.round(species.base * sizeFactor * rng.range(0.9, 1.12)));
  return { species, kg, value, trophy: t > 0.86 };
}

// Draw one fish centred on (0,0), facing +x, `len` pixels nose-to-tail.
// opts: {alpha, shadow, flip, wiggle (tail phase), glow}
export function drawFish(ctx, species, len, opts = {}) {
  const { alpha = 1, shadow = false, flip = false, wiggle = 0 } = opts;
  const h = len * (species.round ? 0.62 : species.long ? 0.22 : 0.38);
  const body = shadow ? 'rgba(6,24,38,0.55)' : species.body;
  const belly = shadow ? 'rgba(6,24,38,0.35)' : species.belly;
  const fin = shadow ? 'rgba(6,24,38,0.5)' : species.fin;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (flip) ctx.scale(-1, 1);
  const sway = Math.sin(wiggle) * len * 0.045;

  if (!shadow && species.glow) {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, len * 0.85);
    g.addColorStop(0, 'rgba(255,190,90,0.40)');
    g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, len * 0.85, 0, Math.PI * 2); ctx.fill();
  }

  // Tail fin (forked), wagging with the swim phase.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.36, 0);
  ctx.quadraticCurveTo(-len * 0.53, -h * 0.58 + sway, -len * 0.60, -h * 0.78 + sway);
  ctx.quadraticCurveTo(-len * 0.50, sway * 0.6, -len * 0.60, h * 0.78 + sway);
  ctx.quadraticCurveTo(-len * 0.53, h * 0.58 + sway, -len * 0.36, 0);
  ctx.fill();

  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, -h * 0.42);
  ctx.quadraticCurveTo(len * 0.02, -h * 0.95, len * 0.22, -h * 0.40);
  ctx.quadraticCurveTo(len * 0.02, -h * 0.30, -len * 0.18, -h * 0.42);
  ctx.fill();

  // Body: a tapered almond, nose at +len/2.
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(len * 0.5, 0);
    ctx.quadraticCurveTo(len * 0.28, -h * 0.58, -len * 0.05, -h * 0.5);
    ctx.quadraticCurveTo(-len * 0.34, -h * 0.38, -len * 0.42, 0);
    ctx.quadraticCurveTo(-len * 0.34, h * 0.38, -len * 0.05, h * 0.5);
    ctx.quadraticCurveTo(len * 0.28, h * 0.58, len * 0.5, 0);
    ctx.closePath();
  };
  bodyPath();
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, body);
  grad.addColorStop(0.62, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.fill();

  if (!shadow) {
    ctx.save();
    bodyPath();
    ctx.clip();
    drawPattern(ctx, species, len, h);
    ctx.restore();
    // Pectoral fin.
    ctx.fillStyle = fin;
    ctx.globalAlpha = alpha * 0.9;
    ctx.beginPath();
    ctx.moveTo(len * 0.18, h * 0.12);
    ctx.quadraticCurveTo(len * 0.02, h * 0.62, -len * 0.12, h * 0.58);
    ctx.quadraticCurveTo(len * 0.04, h * 0.30, len * 0.18, h * 0.12);
    ctx.fill();
    ctx.globalAlpha = alpha;
    // Gill curve + mouth.
    ctx.strokeStyle = 'rgba(20,30,50,0.35)';
    ctx.lineWidth = Math.max(1.4, len * 0.012);
    ctx.beginPath();
    ctx.arc(len * 0.30, 0, h * 0.34, -1.15, 1.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(len * 0.5, h * 0.04);
    ctx.quadraticCurveTo(len * 0.42, h * 0.10, len * 0.38, h * 0.05);
    ctx.stroke();
    if (species.whiskers) {
      ctx.strokeStyle = 'rgba(230,238,245,0.85)';
      ctx.lineWidth = Math.max(1.2, len * 0.01);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.47, s * h * 0.10);
        ctx.quadraticCurveTo(len * 0.62, s * h * 0.34, len * 0.74, s * h * 0.30);
        ctx.stroke();
      }
    }
    // Eye with a lantern glint.
    const er = Math.max(2.2, len * 0.038);
    ctx.fillStyle = '#101826';
    ctx.beginPath(); ctx.arc(len * 0.36, -h * 0.14, er, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(len * 0.36 + er * 0.35, -h * 0.14 - er * 0.35, er * 0.38, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawPattern(ctx, species, len, h) {
  const dark = 'rgba(18,28,48,0.28)';
  const light = 'rgba(255,255,255,0.35)';
  if (species.pattern === 'stripes') {
    ctx.fillStyle = dark;
    for (let i = 0; i < 5; i++) {
      const x = len * (0.22 - i * 0.15);
      ctx.save(); ctx.translate(x, 0); ctx.rotate(0.22);
      ctx.fillRect(-len * 0.028, -h * 0.6, len * 0.056, h * 1.2);
      ctx.restore();
    }
  } else if (species.pattern === 'scales') {
    ctx.strokeStyle = 'rgba(24,44,24,0.35)';
    ctx.lineWidth = Math.max(1, len * 0.008);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 7; col++) {
        const x = len * (0.30 - col * 0.11) + (row % 2) * len * 0.05;
        const y = -h * 0.34 + row * h * 0.22;
        ctx.beginPath(); ctx.arc(x, y, len * 0.055, 0.15, Math.PI - 0.15); ctx.stroke();
      }
    }
  } else if (species.pattern === 'chevrons') {
    ctx.strokeStyle = light;
    ctx.lineWidth = Math.max(1.6, len * 0.02);
    for (let i = 0; i < 4; i++) {
      const x = len * (0.18 - i * 0.16);
      ctx.beginPath();
      ctx.moveTo(x + len * 0.05, -h * 0.34);
      ctx.lineTo(x - len * 0.05, 0);
      ctx.lineTo(x + len * 0.05, h * 0.34);
      ctx.stroke();
    }
  } else if (species.pattern === 'patches') {
    ctx.fillStyle = 'rgba(255,246,230,0.85)';
    const blobs = [[0.18, -0.16, 0.16], [-0.08, 0.14, 0.20], [-0.30, -0.10, 0.13], [0.34, 0.18, 0.10]];
    for (const [bx, by, br] of blobs) {
      ctx.beginPath();
      ctx.ellipse(len * bx, h * by, len * br, h * br * 1.15, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'rays') {
    ctx.strokeStyle = 'rgba(180,105,20,0.45)';
    ctx.lineWidth = Math.max(1.4, len * 0.016);
    for (let i = 0; i < 7; i++) {
      const a = -0.9 + i * 0.3;
      ctx.beginPath();
      ctx.moveTo(len * 0.05, 0);
      ctx.lineTo(len * 0.05 + Math.cos(a) * len * 0.55, Math.sin(a) * h * 0.75);
      ctx.stroke();
    }
  } else if (species.pattern === 'glowline') {
    ctx.strokeStyle = 'rgba(190,215,255,0.95)';
    ctx.lineWidth = Math.max(1.6, len * 0.022);
    ctx.beginPath();
    ctx.moveTo(len * 0.44, -h * 0.05);
    ctx.quadraticCurveTo(0, -h * 0.30, -len * 0.40, -h * 0.02);
    ctx.stroke();
    ctx.fillStyle = 'rgba(220,235,255,0.95)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(len * (0.34 - i * 0.14), h * 0.16, Math.max(1.4, len * 0.016), 0, Math.PI * 2);
      ctx.fill();
    }
  } else { // speckle
    ctx.fillStyle = dark;
    const dots = [[0.25, -0.2], [0.05, 0.18], [-0.12, -0.22], [-0.28, 0.1], [0.14, 0.3], [-0.02, -0.34], [0.34, 0.12]];
    for (const [dx, dy] of dots) {
      ctx.beginPath();
      ctx.arc(len * dx, h * dy, Math.max(1.3, len * 0.02), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
