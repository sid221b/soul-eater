import { moonRules, physics, type Pose } from "./physics";
import { device, drawObjects, star } from "./objects";
import { outfitAt } from "./outfits";
import type { Race } from "./race";
import { ghostAt } from "./replay";
import { landscape, themes } from "./scenery";

type Context = CanvasRenderingContext2D;
const snap = (n: number) => Math.round(n * 2) / 2;

function cliff(c: Context, start: number, end: number, y: number, index: number) {
  const t = themes[index]!;
  const width = end - start;
  c.fillStyle = "#0d0e25";
  c.fillRect(start, y, width, 240);
  c.save();
  c.beginPath();
  c.rect(start, y - 10, width, 110);
  c.clip();
  for (let row = 0; row < 8; row++) {
    for (let i = 0; i <= width / 12; i++) {
      const x = start + i * 12 - (row % 2) * 6;
      c.fillStyle = ["#191636", "#201b40", "#15152f", "#15132b"][(i * 3 + row * row + row) % 4]!;
      c.fillRect(x + 1, y + row * 9, 11, 8);
      c.fillStyle = "#322754";
      c.fillRect(x + 1, y + row * 9, 5, 1);
    }
  }
  const shade = c.createLinearGradient(0, y, 0, y + 40);
  shade.addColorStop(0, "#09092000");
  shade.addColorStop(1, "#090a21ee");
  c.fillStyle = shade;
  c.fillRect(start, y, width, 90);
  c.fillStyle = t.moss;
  c.fillRect(start, y, width, 5);
  for (let i = 0; i < width; i += 3) {
    const n = Math.abs(Math.round(Math.sin(i * 341 + start) * 176));
    const x = start + i;
    c.fillStyle = t.moss;
    c.fillRect(x, y + 4, 3, n % 5);
    if (n % 8 === 0) {
      c.fillRect(x, y + 6, 1, 7 + n % 13);
      c.fillRect(x - 1, y + 9, 1, 2);
      c.fillRect(x + 1, y + 12, 1, 2);
    }
    if (n % 5 === 1) {
      c.fillRect(x, y - 3, 1, 3);
      c.fillRect(x - 1, y - 2, 3, 2);
      c.fillStyle = t.turf;
      c.fillRect(x, y - 4, 1, 2);
      if (n % 3 === 1) {
        c.fillStyle = "#ffe882";
        c.fillRect(x - 1, y - 5, 2, 2);
      }
    }
    c.fillStyle = t.turf;
    c.fillRect(x, y + 2, 3, n % 3);
  }
  c.fillStyle = t.turf;
  c.fillRect(start, y, width, 2);
  c.fillStyle = "#e1fff5";
  c.fillRect(start, y, width, 1);
  c.restore();
}

function flag(c: Context, x: number, y: number, tick: number) {
  c.fillStyle = "#282047";
  c.fillRect(x - 1, y - 39, 3, 39);
  c.fillStyle = "#fff9df";
  c.fillRect(x, y - 39, 1, 39);
  c.fillStyle = "#ffe36a";
  c.fillRect(x - 1, y - 41, 3, 3);
  for (let col = 0; col < 6; col++) {
    const dy = Math.round(Math.sin(tick * 0.045 + col * 0.8));
    for (let row = 0; row < 4; row++) {
      c.fillStyle = (row + col) % 2 ? "#201a3a" : "#fffef3";
      c.fillRect(x + 1 + col * 3, y - 37 + dy + row * 3, 3, 3);
    }
  }
}

const body = [
  "   kkkkkkkk   ",
  "  khhhhhhhhk  ",
  " khyyyyyyyyyk ",
  " khyyyyyyyyyk ",
  " kyyykkkkkkkk ",
  " kyykbbbwwbwk ",
  " kyykbbbwwbwk ",
  " koyykbbbbbk  ",
  "  kooyyyyyok  ",
  "  krrrrrrrk   ",
  "  kyyyyyyok   ",
  " kyhkyyykokk  ",
  " kokkyyykkok  ",
  "  kkkoookkk   ",
];
const boots = [
  ["   kok kok    ", "   kkk kkkk   "],
  [" kok   kook   ", " kkk    kkk   "],
  ["    kokok     ", "    kkkkk     "],
  ["kok     kook  ", "kkk     kkkk  "],
  ["   kok  kok   ", "   kkk  kkkk  "],
];
function palette(id: number) {
  const outfit = outfitAt(id);
  return {
    k: "#231737", h: outfit.shine, y: outfit.body, o: outfit.edge,
    b: "#171537", w: "#fffdf7", r: outfit.scarf,
  };
}
const aqua: Record<string, string> = {
  k: "#bdfaff", h: "#efffff", y: "#44ebff", o: "#259ada",
  b: "#145799", w: "#ffffff", r: "#198fc6",
};

function runner(c: Context, pose: Pose, colors: Record<string, string>, scale = 1) {
  c.save();
  c.translate(snap(pose.x), snap(pose.y));
  c.scale(pose.facing * scale, scale);
  if (colors === aqua) c.globalAlpha = 0.66;
  c.fillStyle = colors.r!;
  const tail = pose.frame === 0 ? 1 : -1;
  c.fillRect(-10, -7, 6, 2);
  c.fillRect(-13, -7 + tail, 4, 2);
  c.fillRect(-15, -7 + tail * 2, 3, 1);
  const rows = body.concat(boots[pose.frame]!);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = colors[row[x]!]!;
      if (!color) continue;
      c.fillStyle = color;
      c.fillRect(x - 7, y - 16, 1, 1);
    }
  });
  c.restore();
}

function intro(c: Context, race: Race, w: number, h: number, tick: number) {
  const left = Math.round(w * 0.28), bottom = Math.round(h * 0.795);
  const right = Math.round(w * 0.79), top = Math.round(h * 0.72);
  cliff(c, 0, left, bottom, race.theme);
  cliff(c, Math.round(w * 0.39), Math.round(w * 0.54), Math.round(h * 0.855), race.theme);
  cliff(c, Math.round(w * 0.625), Math.round(w * 0.715), bottom, race.theme);
  cliff(c, right, w, top, race.theme);
  if (race.course.launchers.some(l => l.kind === "spring")) {
    device(c, { x: Math.round(w * 0.51), y: Math.round(h * 0.855), kind: "spring" }, tick);
  }
  if (race.course.launchers.some(l => l.kind === "ring")) {
    device(c, { x: Math.round(w * 0.62), y: Math.round(h * 0.64), kind: "ring" }, tick);
  } else {
    star(c, { x: Math.round(w * 0.58), y: Math.round(h * 0.67) }, tick);
  }
  flag(c, Math.round(w * 0.88), top, tick);
  const x = Math.round(w * 0.155);
  const scale = w > 370 ? 1.5 : 1;
  const colors = palette(race.save.outfit);
  runner(c, { x, y: bottom, facing: 1, frame: 0 }, colors, scale);
  c.fillStyle = colors.y;
  const tip = bottom - 16 * scale - 9 + Math.round(Math.sin(tick * 0.05));
  for (let i = 0; i < 4; i++) c.fillRect(x - 4 + i, tip + i, 8 - 2 * i, 1);
  if (race.save.showGhost) {
    const gx = Math.round(w * 0.344);
    const gy = Math.round(h * 0.66 + Math.sin(tick * 0.024) * 2);
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 3 === 0 ? "#c5ffff" : "#71f6ffa0";
      const d = i * scale * 1.6;
      c.fillRect(gx - 11 - Math.round(d), gy - 7 + Math.round(d * d * 0.012 + Math.sin(i * 4) * 3), 2, 2);
    }
    runner(c, { x: gx, y: gy, facing: 1, frame: 3 }, aqua, scale);
  }
}

function play(c: Context, race: Race, w: number) {
  const { player, ghost } = race.view();
  const { platforms, spikes, finish } = race.course;
  const camera = Math.max(0, Math.min(finish - w * 0.78, player.x - w * 0.28));
  c.save();
  c.translate(-snap(camera), 0);
  for (const p of platforms) {
    if (p.x > camera + w || p.end < camera) continue;
    cliff(c, p.x, p.end, p.y, race.theme);
    if (race.course.infinite?.moons.includes(p)) {
      const x = p.end - moonRules.runway;
      const glow = c.createLinearGradient(0, p.y, 0, p.y - 46);
      glow.addColorStop(0, "#1fc4ffcc");
      glow.addColorStop(1, "#43faff00");
      c.fillStyle = glow;
      c.fillRect(x, p.y - 46, moonRules.runway, 46);
      c.fillStyle = "#0879da";
      c.fillRect(x, p.y, moonRules.runway, 7);
      c.fillStyle = "#c8ffff";
      c.fillRect(x, p.y, moonRules.runway, 2);
      for (let j = 0; j < 6; j++) {
        c.fillRect(x + 2 + j * 7, p.y - 4 - Math.floor((race.ticks / 4 + j * 13) % 35), 2, 3);
      }
      // A dotted arc marks the longer flight, not a solid bridge.
      for (let j = 1; j < 12; j++) {
        c.fillRect(p.end - 16 + j * 13, p.y - Math.round(2 * j * (12 - j)), 2, 2);
      }
    }
  }
  for (const strip of spikes) {
    if (strip.x > camera + w || strip.x + strip.width < camera) continue;
    // Cover the bright turf and flowers so the hazard reads against every palette.
    c.fillStyle = "#420f31";
    c.fillRect(strip.x - 1, strip.y - 5, strip.width + 2, 9);
    c.fillStyle = "#ff3657";
    c.fillRect(strip.x, strip.y, strip.width, 2);
    if (race.index === 0 && strip === spikes[0] && player.x < strip.x + strip.width) {
      const center = strip.x + strip.width / 2;
      c.save();
      c.translate(center, strip.y - 75);
      c.fillStyle = "#380f2d";
      c.fillRect(-21, -7, 42, 14);
      c.fillStyle = "#ff6770";
      c.fillRect(-21, 6, 42, 1);
      for (let i = 0; i < 5; i++) c.fillRect(-5 + i, 7 + i, 10 - 2 * i, 1);
      c.fillStyle = "#fff4de";
      c.font = "bold 9px monospace";
      c.textAlign = "center";
      c.fillText("SPIKES", 0, 3);
      c.restore();
    }
    for (let x = strip.x; x < strip.x + strip.width; x += physics.spikeWidth) {
      for (let j = 0; j < physics.spikeHeight; j++) {
        const inset = Math.floor(j / 3);
        c.fillStyle = "#490f31";
        c.fillRect(x + inset - 1, strip.y - j - 1, physics.spikeWidth - inset * 2 + 2, 1);
        c.fillStyle = "#ff334e";
        c.fillRect(x + inset, strip.y - j - 1, physics.spikeWidth - inset * 2, 1);
        c.fillStyle = "#ffe1cf";
        c.fillRect(x + inset, strip.y - j - 1, 1, 1);
      }
    }
  }
  flag(c, finish, platforms[platforms.length - 1]!.y, race.ticks);
  drawObjects(c, race, camera, w);
  if (ghost) {
    // Keep the replay visible even when both runners follow the same line.
    for (let i = 1; i <= 10; i++) {
      const past = ghostAt(race.best, race.ticks - i * 3);
      if (!past) break;
      c.fillStyle = `rgba(112, 250, 255, ${0.9 - i * 0.075})`;
      c.fillRect(Math.round(past.x) - past.facing * 6, Math.round(past.y) - 8 + (i % 3), 2, 2);
    }
    runner(c, ghost, aqua);
  }
  runner(c, player, palette(race.save.outfit));
  c.restore();
}

export class Renderer {
  private sky = document.createElement("canvas");
  private scene = "";
  private ctx: Context;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
  }

  draw(race: Race, now: number) {
    const select = race.phase === "select";
    const ratio = this.canvas.clientWidth / (this.canvas.clientHeight || 1);
    const h = select ? 216 : 230;
    const w = Math.round(h * Math.max(1.15, Math.min(3.4, ratio)));
    const scene = `${race.index}:${w}:${h}`;
    if (scene !== this.scene) {
      this.scene = scene;
      this.sky.width = w;
      this.sky.height = h;
      this.canvas.width = w * 2;
      this.canvas.height = h * 2;
      this.ctx.scale(2, 2);
      this.ctx.imageSmoothingEnabled = false;
      landscape(this.sky.getContext("2d")!, race.theme);
    }
    const c = this.ctx;
    c.drawImage(this.sky, 0, 0, w, h);
    const tick = select ? now * 0.1 : race.ticks;
    const weather = race.course.infinite?.weather;
    if (weather) {
      const clock = now === 0 ? 0 : tick;
      const rain = weather === "rain";
      const meteors = weather === "meteors";
      const embers = weather === "embers";
      c.fillStyle = embers ? "#ffb64bce" : rain ? "#c6edff64" : "#fffafaac";
      for (let i = 0; i < (meteors ? 9 : 80); i++) {
        const drift = meteors ? clock * 1.25 : Math.sin(i + clock * 0.012) * 7;
        const x = Math.round((i * 203.17 + w + drift) % w);
        const y = Math.round((i * 137.3 + clock * (rain ? 1.9 : meteors ? 0.46 : 0.32)) % h);
        if (meteors) {
          if (y < h * 0.55) for (let j = 0; j < 6; j++) c.fillRect(x - 3 * j, y - j, 3, 1);
        } else c.fillRect(x, embers ? h - y : y, 1, rain ? 6 : 2);
      }
    }
    for (let i = 0; i < 34; i++) {
      const x = Math.round((i * 153.7 + Math.sin(i + tick * 0.009) * 5 + w) % w);
      const y = Math.floor(h * (0.59 + Math.abs(Math.sin(i * 55 + tick * 0.003)) * 0.38));
      c.fillStyle = i % 3 ? "#fff6a3" : "#a1ffff";
      c.fillRect(x, y, 1, 1);
    }
    if (select) intro(c, race, w, h, tick);
    else play(c, race, w);
  }
}
