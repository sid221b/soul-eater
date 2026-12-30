// Scenery is painted once per size/course at a deliberately low pixel resolution.
type Context = CanvasRenderingContext2D;
export const themes = [
  {
    sky: ["#211653", "#6541b4", "#ec729c", "#ffbb75"], sun: "#fff4ae", glow: "#ff9654",
    cloud: "#9452bd", rim: "#ffab98", far: "#b45d99", ridge: "#663d98", light: "#9650a9",
    trees: "#372771", close: "#191840", turf: "#58f4c0", moss: "#20757a",
  },
  {
    sky: ["#081744", "#2448a4", "#498fe6", "#9ccffe"], sun: "#ecfaff", glow: "#90d4ff",
    cloud: "#314aa5", rim: "#719bef", far: "#4e79cc", ridge: "#34449c", light: "#4261bd",
    trees: "#1e286a", close: "#111a46", turf: "#8daeff", moss: "#3c5f99",
  },
  {
    sky: ["#103458", "#157d9e", "#5dd2d2", "#fff4d9"], sun: "#fffddb", glow: "#b9fff1",
    cloud: "#2894ac", rim: "#9cf8ee", far: "#61b1c0", ridge: "#2b7797", light: "#58a5b7",
    trees: "#184c72", close: "#0b274c", turf: "#e0ffff", moss: "#3b95ae",
  },
  {
    sky: ["#330f3f", "#922645", "#f45941", "#ffb251"], sun: "#ffef91", glow: "#ff6a25",
    cloud: "#b13b4a", rim: "#ff8755", far: "#bd4147", ridge: "#7c2444", light: "#ad3645",
    trees: "#481a40", close: "#291336", turf: "#ffb056", moss: "#ab4741",
  },
  {
    sky: ["#261151", "#753ab2", "#c27aec", "#ffcae2"], sun: "#fff7f0", glow: "#fea6ef",
    cloud: "#9253c8", rim: "#f2a0ef", far: "#9451b9", ridge: "#603393", light: "#8343b5",
    trees: "#40236f", close: "#241549", turf: "#ed9fff", moss: "#904aa9",
  },
  {
    sky: ["#023646", "#087b77", "#57c699", "#fff398"], sun: "#ffffb8", glow: "#d3ff68",
    cloud: "#2d9780", rim: "#a4f899", far: "#50ac77", ridge: "#28796a", light: "#42a584",
    trees: "#135759", close: "#093448", turf: "#c4ff64", moss: "#49893d",
  },
  {
    sky: ["#4141b6", "#548bee", "#ff9fc4", "#fff2cd"], sun: "#fffbe0", glow: "#ffaa95",
    cloud: "#8c7cd9", rim: "#ffdeed", far: "#d188cb", ridge: "#8b62b4", light: "#ba80c4",
    trees: "#635299", close: "#353568", turf: "#ffb0eb", moss: "#96437e",
  },
  {
    sky: ["#060c39", "#421787", "#f239a1", "#ffab82"], sun: "#ffdd7e", glow: "#ff258a",
    cloud: "#642e9b", rim: "#da55e6", far: "#793791", ridge: "#3b2c89", light: "#623c94",
    trees: "#202064", close: "#12133d", turf: "#41f8ff", moss: "#176eac",
  },
  {
    sky: ["#59245b", "#dc5f58", "#ffaf52", "#ffedad"], sun: "#fff9ce", glow: "#ffb643",
    cloud: "#c06567", rim: "#ffc571", far: "#d67a45", ridge: "#ad4d47", light: "#ee934f",
    trees: "#843746", close: "#512039", turf: "#ffe175", moss: "#b66339",
  },
  {
    sky: ["#060826", "#261e68", "#2755b4", "#6cffea"], sun: "#ab83ff", glow: "#8360fd",
    cloud: "#384b99", rim: "#668cff", far: "#345ca4", ridge: "#293580", light: "#4860b7",
    trees: "#1e205e", close: "#111038", turf: "#9f96ff", moss: "#4e4aba",
  },
];

function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function pine(c: Context, x: number, y: number, h: number) {
  c.fillRect(x, y - h, 1, h);
  for (let i = 2; i < h; i++) {
    const branch = Math.round((i % Math.ceil(h / 5)) * 0.35 + i * 0.12);
    c.fillRect(x - branch, y - h + i, branch * 2 + 1, 1);
  }
}

// Landmarks use the same normalized coordinates in thumbnails and in the race.
function landmarks(c: Context, index: number, base: number, rand: () => number) {
  const t = themes[index]!;
  const { width: w, height: h } = c.canvas;
  const unit = Math.max(1, Math.round(h / 64));
  if (index === 5) {
    for (const u of [0.08, 0.19, 0.34, 0.49, 0.88]) {
      const x = Math.round(u * w);
      const y = Math.round(base - h * (0.18 + rand() * 0.3));
      c.fillStyle = t.trees;
      c.fillRect(x - unit, y, 2 * unit, base - y);
      for (let j = 0; j < 5; j++) {
        c.fillStyle = j === 4 ? "#f6de85" : "#d45169";
        c.fillRect(x - (j + 2) * unit, y + (j - 4) * unit, (j + 2) * unit * 2, unit);
      }
      c.fillStyle = "#ffe7b2";
      c.fillRect(x - 3 * unit, y - 2 * unit, unit, unit);
      c.fillRect(x + unit, y - 3 * unit, 2 * unit, unit);
    }
  } else if (index === 6) {
    for (const [u, v] of [[0.18, 0.32], [0.45, 0.45], [0.88, 0.28]] as const) {
      const x = Math.round(w * u), y = Math.round(h * v);
      for (let j = -4; j <= 4; j++) {
        const width = (5 - Math.floor(j * j / 5)) * unit;
        c.fillStyle = "#c94d90";
        c.fillRect(x - width, y + j * unit, width * 2, unit);
        c.fillStyle = "#ffdcab";
        c.fillRect(x - Math.floor(width / 3), y + j * unit, Math.ceil(width * 0.66), unit);
      }
      c.fillStyle = t.trees;
      c.fillRect(x - unit, y + 6 * unit, unit * 2, unit * 2);
    }
  } else if (index === 7) {
    for (let x = 0; x < w; x += 5 * unit) {
      const top = Math.round(base - h * (rand() * 0.4 + 0.1));
      c.fillStyle = t.trees;
      c.fillRect(x, top, 5 * unit, base - top);
      c.fillRect(x + unit, top - 3 * unit, 1, 3 * unit);
      c.fillStyle = rand() > 0.5 ? "#fa5ece" : "#42ccff";
      c.fillRect(x, top, 4 * unit, 1);
      for (let y = top + 2 * unit; y < base; y += 2 * unit) {
        if (rand() > 0.35) c.fillRect(x + unit, y, 2 * unit, 1);
      }
    }
  } else if (index === 8) {
    for (const [u, size] of [[0.21, 0.34], [0.39, 0.48], [0.83, 0.25]] as const) {
      const x = Math.round(u * w), rise = Math.round(h * size);
      for (let y = 0; y < rise; y++) {
        c.fillStyle = t.trees;
        c.fillRect(x - y, base - rise + y, y, 1);
        c.fillStyle = t.light;
        c.fillRect(x, base - rise + y, y + 1, 1);
      }
    }
  }
}

export function landscape(c: Context, index: number, small = false) {
  const { width: w, height: h } = c.canvas;
  const t = themes[index]!;
  const rand = random(index + 37);
  const horizon = Math.round(h * (small ? 0.84 : 0.73));
  const sky = c.createLinearGradient(0, 0, 0, horizon);
  t.sky.forEach((color, i) => sky.addColorStop([0, 0.42, 0.78, 1][i]!, color));
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);

  for (let i = 0; i < w * h / 790; i++) {
    const x = Math.floor(rand() * w), y = Math.floor(rand() * h * 0.53);
    c.fillStyle = rand() < 0.55 ? "#ffe5ff88" : "#fff8db";
    c.fillRect(x, y, 1, 1);
    if (!small && rand() < 0.1) {
      c.fillRect(x - 1, y, 3, 1);
      c.fillRect(x, y - 2, 1, 5);
    }
  }

  // Layered banks of stepped clouds, with a thin illuminated lower edge.
  for (let i = 0; i < (small ? 7 : 18); i++) {
    const x = Math.floor(rand() * w);
    const y = Math.floor((0.23 + rand() * 0.64) * horizon);
    const len = Math.floor((0.06 + rand() * 0.26) * w);
    c.globalAlpha = i % 2 ? 0.42 : 0.65;
    c.fillStyle = t.cloud;
    for (let j = 0; j < len; j += 3) {
      const rise = Math.round((0.06 + 0.05 * Math.cos(j * 0.22) + rand() * 0.017) *
        Math.sin(j / len * Math.PI) * len);
      c.fillRect(x + j - Math.floor(len / 2), y - rise, 3, rise + 1);
    }
    c.fillStyle = t.rim;
    c.fillRect(x - Math.floor(len / 2), y + 1, len, 1);
    c.fillRect(x - Math.floor(len / 3), y + 3, Math.floor(len / 3), 1);
  }
  c.globalAlpha = 1;
  const sx = Math.round(w * (small ? 0.64 : 0.747));
  const sy = Math.round(h * (small ? 0.43 : 0.545));
  const radius = Math.round(h * (small ? 0.18 : 0.125));
  const glow = c.createRadialGradient(sx, sy, 0, sx, sy, radius * 3);
  glow.addColorStop(0, t.sun);
  glow.addColorStop(0.35, t.glow + "cc");
  glow.addColorStop(1, t.glow + "00");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  c.fillStyle = t.sun;
  for (let y = -radius; y <= radius; y++) {
    if (!small && index !== 1 && index !== 9 && y > 4 && y % 5 === 0) continue;
    const span = Math.round(Math.sqrt(radius * radius - y * y));
    c.fillRect(sx - span, sy + y, span * 2, 1);
  }
  if (index === 9) {
    for (let x = -2 * radius; x <= 2 * radius; x++) {
      const y = Math.round(x * -0.32);
      c.fillStyle = "#c6ffff";
      c.fillRect(sx + x, sy + y, 1, Math.ceil(radius / 7));
      c.fillStyle = "#ff98ef";
      c.fillRect(sx + x, sy + y + Math.ceil(radius / 4), 1, 1);
    }
  }

  // Backlit peaks. Break up the slopes on a pixel grid, shading the sunward face.
  function peak(cx: number, base: number, width: number, rise: number, far: boolean) {
    let drift = 0;
    for (let y = 0; y <= rise; y++) {
      drift += rand() * 1.6 - 0.8;
      const extent = Math.round(width * y / rise);
      const left = cx - extent + Math.round(drift);
      const right = cx + extent + Math.round(drift);
      const cut = cx + Math.round(drift + y * 0.32 * Math.sin(cx) + rand() * 3);
      c.fillStyle = far ? t.far : t.ridge;
      c.fillRect(left, base - rise + y, right - left + 1, 1);
      if (!far) {
        c.fillStyle = t.light;
        c.fillRect(cut, base - rise + y, (cx < sx ? right : left) - cut, 1);
        if (index === 2 && y < rise * (0.25 + rand() * 0.12)) {
          c.fillStyle = "#cdfaff";
          c.fillRect(left, base - rise + y, right - left + 1, 1);
        }
      }
    }
  }
  for (let i = 0; i < 14; i++) {
    peak(Math.round(w * i / 13), horizon, Math.round(w * 0.14),
      Math.round(h * (0.08 + 0.11 * rand())), true);
  }
  const peaks = small ? [0.05, 0.33, 0.84, 1] : [0, 0.2, 0.32, 0.54, 0.92, 1.1];
  peaks.forEach((x, i) => {
    const size = small ? [0.4, 0.57, 0.34, 0.52][i]! : [0.34, 0.25, 0.16, 0.19, 0.29, 0.39][i]!;
    peak(Math.round(x * w), horizon, Math.round(w * 0.19), Math.round(h * size), false);
  });

  if (index === 4) {
    c.fillStyle = t.trees;
    for (let i = -3; i <= 3; i++) {
      const unit = Math.ceil(w / 70);
      const x = Math.floor(w * 0.33) + i * (unit + 1);
      const top = horizon - Math.round(h * (0.25 + rand() * 0.23));
      c.fillRect(x, top, unit, horizon - top);
      for (let j = 0; j < unit; j++) c.fillRect(x + j, top - Math.min(j, unit - j) * 2, 1, unit);
      c.fillStyle = t.sun;
      c.fillRect(x + 1, top + 3, 1, 2);
      c.fillStyle = t.trees;
    }
  }

  landmarks(c, index, horizon, rand);
  const lake = c.createLinearGradient(0, horizon, 0, h);
  lake.addColorStop(0, t.rim);
  lake.addColorStop(0.42, t.light);
  lake.addColorStop(1, t.trees);
  c.fillStyle = lake;
  c.fillRect(0, horizon, w, h - horizon);
  for (let i = 0; i < w; i++) {
    const y = horizon + Math.floor(rand() * (h - horizon));
    const x = Math.floor(rand() * w);
    c.fillStyle = Math.abs(x - sx) < radius ? t.sun + "aa" : t.ridge + "55";
    c.fillRect(x, y, Math.ceil(rand() * w * 0.05), 1);
  }
  for (let layer = 0; layer < 2; layer++) {
    c.fillStyle = layer ? t.close : t.trees;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const slope = Math.max(0, 1 - Math.abs(u - 0.68) * 2);
      const y = Math.floor(h * (0.69 + layer * 0.12 + slope * 0.24 + Math.sin(u * 14) * 0.047));
      c.fillRect(x, y, 1, h);
      if (index <= 5 && rand() < 0.34) {
        const size = Math.round(h * (0.03 + rand() * (layer ? 0.18 : 0.11)));
        pine(c, x, y + 2, size);
      }
    }
  }
  if (!small && index <= 5) {
    c.fillStyle = "#10112e";
    for (const u of [0.013, 0.055, 0.096, 0.96, 0.988]) {
      pine(c, Math.round(u * w), Math.round(h * 0.85), Math.round((0.26 + rand() * 0.36) * h));
    }
  }
}
