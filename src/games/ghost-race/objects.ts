import type { Launcher, Point } from "./courses";
import { launchRules } from "./physics";
import type { Race } from "./race";

type Context = CanvasRenderingContext2D;
const colors = { spring: "#a4ff51", ring: "#f990ff", star: "#ffda40" };
const starRows = [
  "     *     ",
  "    ***    ",
  "    ***    ",
  "***********",
  " ********* ",
  "  *******  ",
  "  *******  ",
  "  *** ***  ",
  " **     ** ",
];

export function star(c: Context, point: Point, tick: number) {
  c.save();
  c.translate(point.x, point.y + Math.round(Math.sin(tick / 28) * 2));
  for (const outline of [true, false]) {
    starRows.forEach((row, j) => {
      c.fillStyle = outline ? "#843e28" : j < 4 ? "#fff99a" : colors.star;
      const size = outline ? 3 : 1;
      const offset = outline ? 1 : 0;
      for (let i = 0; i < row.length; i++) {
        if (row[i] === "*") c.fillRect(i - 5 - offset, j - 4 - offset, size, size);
      }
    });
  }
  if (tick % 100 < 45) {
    c.fillStyle = "#ffffdf";
    c.fillRect(6, -6, 3, 1);
    c.fillRect(7, -7, 1, 3);
  }
  c.restore();
}

export function device(c: Context, item: Launcher, tick: number) {
  c.save();
  c.translate(item.x, item.y);
  const color = colors[item.kind];
  if (item.kind === "spring") {
    const width = launchRules.springHalfWidth;
    c.fillStyle = "#17233a";
    c.fillRect(-width - 1, -5, width * 2 + 2, 10);
    c.fillStyle = color;
    c.fillRect(-width, -4, width * 2, 3);
    for (let i = -8; i < 10; i += 5) c.fillRect(i, 1, 2, 3);
    c.translate(0, -12 + Math.round(Math.sin(tick / 12) * 2));
  } else {
    const radius = launchRules.ringRadius;
    c.fillStyle = "#49167766";
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#56157e";
    c.lineWidth = 4;
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.stroke();
    c.strokeStyle = "#fff";
    for (const angle of [tick / 32, tick / 32 + Math.PI]) {
      c.beginPath();
      c.arc(0, 0, radius, angle, angle + 0.65);
      c.stroke();
    }
  }
  for (let i = -5; i <= 5; i++) {
    c.fillStyle = "#22153d";
    c.fillRect(i, Math.abs(i) - 6, 1, 11);
    c.fillStyle = color;
    c.fillRect(i, Math.abs(i) - 5, 1, 3);
    c.fillStyle = "#fff";
    c.fillRect(i, Math.abs(i), 1, 3);
  }
  c.restore();
}

function burst(c: Context, point: Point, age: number, color: string) {
  if (age > 45) return;
  c.save();
  c.globalAlpha = 1 - age / 46;
  for (let i = 0; i < 12; i++) {
    const radius = 5 + age * (i % 2 ? 0.48 : 0.75);
    const angle = i * Math.PI / 6;
    c.fillStyle = i % 2 ? "#fff" : color;
    c.fillRect(Math.round(point.x + radius * Math.cos(angle)),
      Math.round(point.y + radius * Math.sin(angle) - age / 4), 2, 2);
  }
  c.restore();
}

export function drawObjects(c: Context, race: Race, camera: number, width: number) {
  const visible = (p: Point) => p.x >= camera - 30 && p.x <= camera + width + 30;
  for (const item of race.course.launchers) {
    if (visible(item)) device(c, item, race.ticks);
  }
  race.course.stars.forEach((point, i) => {
    if (!visible(point)) return;
    const pickup = race.pickups.get(i);
    if (pickup === undefined) star(c, point, race.ticks);
    else burst(c, point, race.ticks - pickup, colors.star);
  });
  if (race.launch) burst(c, race.launch, race.ticks - race.launch.tick, colors[race.launch.kind]);
}
