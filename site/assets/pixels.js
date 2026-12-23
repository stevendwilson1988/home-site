// Pixel drawing for the lab. Everything is flat rectangles on a coarse grid; no gradients, no glow, no images.
// Bright blue, green and pink are only for things that are running. Everything else stays dull.
export const C = {
  wall: "#CDBE97", wallHi: "#D8CBA8", wallLo: "#B8A87F", base: "#4B4237",
  ceil: "#C3BEAA", ceilLine: "#A29C87", lamp: "#F8F9EC", lampOff: "#A9A58F", lampFrame: "#827D6B",
  floorA: "#BCB298", floorB: "#A59A7F", shineA: "#E3DDC6", shineB: "#CFC7AC", shadeA: "#938970", shadeB: "#82785F",
  rack: "#2D2B28", rackHi: "#55514A", rackIn: "#1C1B19", unit: "#3C3A36", unitHi: "#5B5750", slot: "#494640", led: "#5E5A50",
  tray: "#8D8267", trayLo: "#675E48",
  blanket: "#4D5C72", blanketHi: "#5F6E84", blanketLo: "#3A475A", tape: "#8A5C33", tapeHi: "#A57646",
  door: "#80694A", doorLo: "#65523A", ramp: "#7C776B", rampLo: "#625D52", rail: "#4F4B43", plate: "#D9D3C0", ink: "#26221C",
  // Only for things that are running:
  blue: "#1668FF", green: "#17D35A", pink: "#FF3A92",
};
export const DULL = ["#5F594C", "#746852", "#566061", "#705D55", "#827759", "#4F4B42"];
export const ATTACK_DULL = ["#5B4A45", "#8B7A6C"];
export const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

export class Px {
  constructor(canvas, box, scale) {
    this.scale = scale;
    this.W = Math.ceil(box.width / scale);
    this.H = Math.ceil(box.height / scale);
    canvas.width = this.W; canvas.height = this.H;
    canvas.style.width = this.W * scale + "px";
    canvas.style.height = this.H * scale + "px";
    this.g = canvas.getContext("2d");
    this.origin = canvas.getBoundingClientRect();
    this.ox = 0;
  }
  // Where an HTML element sits, in drawing pixels.
  of(el) {
    const r = el.getBoundingClientRect(), s = this.scale, o = this.origin;
    return { x: Math.round((r.left - o.left) / s), y: Math.round((r.top - o.top) / s), w: Math.round(r.width / s), h: Math.round(r.height / s) };
  }
  rect(x, y, w, h, c) { this.g.fillStyle = c; this.g.fillRect(Math.round(x - this.ox), Math.round(y), Math.round(w), Math.round(h)); }
  // A cable: right-angled run through a list of points. `dash` alternates two colours.
  run(points, c, t = 1, dash = null) {
    let n = 0;
    for (let i = 1; i < points.length; i++) {
      let [x, y] = points[i - 1]; const [x2, y2] = points[i];
      const dx = Math.sign(x2 - x), dy = Math.sign(y2 - y);
      if (!dash) { this.rect(Math.min(x, x2), Math.min(y, y2), Math.abs(x2 - x) + t, Math.abs(y2 - y) + t, c); continue; }
      while (x !== x2 || y !== y2) {
        this.rect(x, y, t, t, Math.floor(n / 4) % 2 ? dash : c);
        if (x !== x2) x += dx; else y += dy;
        n++;
      }
    }
  }
}

// ---------------------------------------------------------------- racks
function cells(p, n, cols, x, y, w, ch, draw) {
  const cw = Math.floor((w + 1) / cols) - 1, pad = Math.floor((w - cols * (cw + 1) + 1) / 2);
  for (let i = 0; i < n; i++) draw(i, x + pad + (i % cols) * (cw + 1), y + Math.floor(i / cols) * (ch + 1), cw, ch);
}
// Each rack's lights are that project's data. No data, no lights.
export function rackFace(p, x, y, w, h, n, lab, lit) {
  const big = w > 50, ix = x + 3, iw = w - 6, on = lit && lab.up[n] === true;
  p.rect(x, y, w, h, C.rack);
  p.rect(x, y, w, 1, C.rackHi); p.rect(x, y, 1, h, C.rackHi); p.rect(x + w - 1, y, 1, h, C.rackHi);
  p.rect(x + 2, y + 3, w - 4, h - 6, C.rackIn);
  // power lamp
  p.rect(x + w - 6, y + 1, 3, 1, on ? C.green : C.led);
  // ordinary machines, top and bottom, always dull
  const U = big ? 9 : 6, unit = (uy, k) => {
    p.rect(ix, uy, iw, U - 1, k % 3 === 1 ? C.slot : C.unit);
    p.rect(ix, uy, iw, 1, C.unitHi);
    for (let vx = ix + 2; vx < ix + iw * .6; vx += 2) p.rect(vx, uy + Math.floor(U / 2), 1, 1, C.rackIn);
    p.rect(ix + iw - 3, uy + Math.floor(U / 2), 1, 1, on ? C.green : C.led);
  };
  const top = y + 5, panel = Math.floor(h * (big ? .46 : .4)), rest = top + 2 * U + panel + 3;
  unit(top, 0); unit(top + U, 1);
  for (let uy = rest, k = 2; uy + U < y + h - 3; uy += U, k++) unit(uy, k);
  // the data panel
  const py = top + 2 * U + 1;
  p.rect(ix, py - 1, iw, panel + 2, C.unit);
  if (n === 1) {        // 24 drive bays, one per hour; pink where someone tried something
    const cols = big ? 8 : 6, rows = 24 / cols, ch = Math.floor(panel / rows) - 1;
    cells(p, 24, cols, ix, py, iw, ch, (i, cx, cy, cw) => {
      p.rect(cx, cy, cw, ch, C.slot); p.rect(cx, cy, cw, 1, C.unitHi);
      const hit = on && lab.hours && lab.hours[i] > 0;
      p.rect(cx + (big ? 1 : 0), cy + ch - (big ? 5 : 4), cw - (big ? 2 : 0), big ? 4 : 3, hit ? C.pink : C.rackIn);
    });
  } else if (n === 2) { // one column per week since June 9, 2026; height is CVEs published
    const weeks = (lab.weeks || Array(28).fill(0)), step = 2, count = Math.min(weeks.length, Math.floor(iw / step));
    const shown = weeks.slice(-count), max = Math.max(1, ...weeks), pad = Math.floor((iw - count * step + 1) / 2);
    p.rect(ix, py, iw, panel, C.rackIn);
    shown.forEach((v, i) => {
      const tall = on ? Math.round(v / max * panel / 2) : 0;
      for (let k = 0; k < Math.floor(panel / 2); k++) p.rect(ix + pad + i * step, py + panel - 2 - k * 2, 1, 1, k < tall ? C.blue : C.unit);
    });
  } else if (n === 3) { // one slot per photograph
    const total = lab.photos || 40, cols = big ? 10 : 7, rows = Math.ceil(total / cols), ch = Math.floor(panel / rows) - 1;
    cells(p, total, cols, ix, py, iw, ch, (i, cx, cy, cw) => {
      p.rect(cx, cy, cw, ch, i % 4 === 1 ? "#6B6353" : C.slot);
      p.rect(cx, cy + ch - 2, cw, big ? 2 : 1, on && lab.photos ? C.green : C.rackIn);
    });
  } else {              // the top five Snake scores as bars
    const list = lab.scores || [], bh = Math.floor(panel / 5), max = Math.max(1, ...list.map(s => s.score));
    for (let i = 0; i < 5; i++) {
      p.rect(ix, py + i * bh, iw, bh - 1, C.slot); p.rect(ix, py + i * bh, iw, 1, C.unitHi);
      const len = on && list[i] ? Math.round(list[i].score / max * (iw - 4) / 3) : 0;
      for (let k = 0; k < Math.floor((iw - 4) / 3); k++) p.rect(ix + 2 + k * 3, py + i * bh + Math.floor(bh / 2), 2, Math.max(2, Math.floor(bh / 3)), k < len ? C.green : C.rackIn);
    }
  }
  p.rect(x + 2, y + h, 4, 2, C.ink); p.rect(x + w - 6, y + h, 4, 2, C.ink);
}

// An unfinished project: a rack in a moving blanket. No lights, no number.
export function wrapped(p, x, y, w, h, seed) {
  p.rect(x + 2, y + h - 1, w - 4, 3, C.ink);
  for (let r = 0; r < h - 2; r++) {   // lumpy outline
    const a = Math.floor(hash(Math.floor(r / 7), seed) * 3), b = Math.floor(hash(Math.floor(r / 9), seed + 5) * 3);
    p.rect(x - a, y + r, w + a + b, 1, C.blanket);
    for (let c = 0; c < w; c++) {     // quilting
      const d = (c + r) % 10, e = ((c - r) % 10 + 10) % 10;
      if (d === 0 || e === 0) p.rect(x + c, y + r, 1, 1, C.blanketLo);
      else if (d === 1 && e > 4) p.rect(x + c, y + r, 1, 1, C.blanketHi);
    }
  }
  p.rect(x + Math.round(w * .62), y + 4, 2, h - 10, C.blanketLo);       // where it overlaps
  p.rect(x + Math.round(w * .62) + 2, y + 4, 1, h - 10, C.blanketHi);
  const band = (at, slope, t) => {
    for (let c = -2; c < w + 2; c++) {
      const yy = y + at + Math.round(c * slope);
      p.rect(x + c, yy, 1, t, C.tape); p.rect(x + c, yy, 1, 1, C.tapeHi);
    }
  };
  const t = w > 50 ? 6 : 4, s = seed % 2 ? 1 : -1;
  band(h * .2, .11 * s, t); band(h * .5, -.16 * s, t); band(h * .8, .07 * s, t);
  p.rect(x + Math.round(w * .55), y + h * .28, t, h * .2, C.tape);
  p.rect(x + Math.round(w * .55), y + h * .28, 1, h * .2, C.tapeHi);
}

// ---------------------------------------------------------------- the room, seen from the front
// r: { floorY, ceilH, trayY, racks:[{x,y,w,h}], wraps:[{x,y,w,h}], door:{x,w,h}, desk:{x,y,w,h}|null, x0, x1 }
export function room(p, r, lab) {
  const { x0, x1, floorY } = r, W = x1 - x0;
  // wall, with block courses
  p.rect(x0, r.ceilH, W, floorY - r.ceilH, C.wall);
  for (let y = r.ceilH + 12, k = 0; y < floorY - 6; y += 14, k++) {
    p.rect(x0, y, W, 1, C.wallLo);
    for (let x = x0 - (x0 % 28) + (k % 2 ? 14 : 0); x < x1; x += 28) p.rect(x, y - 13, 1, 13, C.wallLo);
  }
  p.rect(x0, floorY - 5, W, 5, C.base);
  // ceiling tiles and lights
  p.rect(x0, 0, W, r.ceilH, C.ceil);
  p.rect(x0, Math.floor(r.ceilH * .45), W, 1, C.ceilLine); p.rect(x0, r.ceilH - 1, W, 1, C.ceilLine);
  for (let x = x0 - (x0 % 24); x < x1; x += 24) p.rect(x, 0, 1, r.ceilH, C.ceilLine);
  const lamps = []; for (let x = Math.floor(x0 / 96) * 96 + 24; x < x1; x += 96) lamps.push(x);
  for (const x of lamps) {
    p.rect(x - 1, r.ceilH * .45 + 1, 50, r.ceilH * .55 - 2, C.lampFrame);
    p.rect(x + 1, r.ceilH * .45 + 2, 46, r.ceilH * .55 - 4, lab.power.lights ? C.lamp : C.lampOff);
    p.rect(x + 24, r.ceilH * .45 + 2, 1, r.ceilH * .55 - 4, C.lampFrame);
  }
  // waxed floor
  const hy = floorY - 34, cx = r.cx ?? (x0 + x1) / 2, solid = [...r.racks, ...r.wraps];
  for (let y = floorY; y < p.H; y++) {
    const d = y - hy, v = Math.floor(420 / d + 100), jag = Math.floor(hash(y) * 5);
    for (let x = x0; x < x1; x++) {
      const odd = (Math.floor((x - cx) / (d * .42) + 1000) + v) % 2;
      const shine = lab.power.lights && lamps.some(l => x > l + 6 + jag - (d - 34) * .12 && x < l + 42 - jag + (d - 34) * .12);
      const shade = y < floorY + 30 + jag && solid.some(k => x >= k.x + jag / 2 && x < k.x + k.w - jag / 2);
      p.rect(x, y, 1, 1, shade ? (odd ? C.shadeB : C.shadeA) : shine ? (odd ? C.shineB : C.shineA) : odd ? C.floorB : C.floorA);
    }
  }
  if (r.door) door(p, r, floorY);
  tray(p, r);
}
function door(p, r, floorY) {
  const { x, w, h } = r.door, side = r.door.side || -1, lift = 12, y = floorY - lift - h;
  p.rect(x - 3, y - 3, w + 6, h + 3, C.doorLo);
  p.rect(x, y, w, h, C.door);
  p.rect(x + Math.round(w * .58), y + 8, Math.round(w * .24), 22, C.doorLo); p.rect(x + Math.round(w * .58) + 1, y + 9, Math.round(w * .24) - 2, 20, "#B9B49E");
  p.rect(x + 3, y + Math.round(h * .55), 5, 2, C.plate);
  p.rect(x + 1, y + h - 9, w - 2, 8, "#9A8F76");     // kick plate
  // the ramp, down from the door to the lab floor
  const len = 46, front = floorY + 9;
  for (let i = 0; i < w + len; i++) {
    const px = side < 0 ? x + w - 1 - i : x + i, drop = i < w ? 0 : Math.round((i - w) / len * (lift + 3));
    p.rect(px, floorY - lift + drop, 1, front - (floorY - lift + drop), i % 6 === 0 ? C.rampLo : C.ramp);
    p.rect(px, front - 1, 1, 2, C.rampLo);
  }
  for (const i of [w + 2, w + len - 8]) {
    const px = side < 0 ? x + w - 1 - i : x + i, drop = Math.round((i - w) / len * lift);
    p.rect(px, floorY - lift + drop - 22, 2, 30, C.rail);
  }
  for (let i = w + 2; i < w + len - 6; i++) p.rect(side < 0 ? x + w - 1 - i : x + i, floorY - lift - 22 + Math.round((i - w) / len * lift), 1, 2, C.rail);
}
function tray(p, r) {
  const { trayY: y, trayH: h, x0, x1, ceilH } = r;
  for (let x = x0 - (x0 % 72) + 10; x < x1; x += 72) { p.rect(x, ceilH, 1, y - ceilH, C.trayLo); p.rect(x - 1, y - 2, 3, 2, C.trayLo); }
  for (let x = x0 - (x0 % 9); x < x1; x += 9) p.rect(x, y, 2, h, C.trayLo);
  p.rect(x0, y - 1, x1 - x0, 2, C.tray); p.rect(x0, y + h, x1 - x0, 2, C.tray); p.rect(x0, y + h + 2, x1 - x0, 1, C.trayLo);
}

// Visitors come in along the tray and plug in. Dull = been and gone today. Blue = on now.
export function visitorCables(p, r, lab) {
  if (!lab.visitors) return;
  const lanes = r.trayH - 3, used = {};
  const list = [...lab.visitors].sort((a, b) => a.on - b.on);
  list.forEach((v, i) => {
    const k = v.machine - 1, n = used[k] = (used[k] ?? -1) + 1, ly = r.trayY + 2 + (i * 5) % lanes;
    const c = v.on ? C.blue : DULL[i % DULL.length];
    if (k >= 0) { const t = r.racks[k], x = t.x + 3 + (n * 2) % (t.w - 12); p.run([[r.x0, ly], [x, ly], [x, t.y]], c, 1); }
    else if (r.desk) { const x = r.desk.x + 4 + (n * 2) % 44; p.run([[r.x0, ly], [x, ly], [x, r.desk.y]], c, 1); }
    else p.run([[r.x0, ly], [r.x1, ly]], c, 1);
  });
}
// Attackers come in under the door and across the floor, on striped cable that isn't plugged into anything.
export function attackerCables(p, r, lab) {
  if (!lab.attackers || !r.door) return;
  const s = r.door.side || -1, room = p.H - r.floorY - 24;
  lab.attackers.slice(0, 10).reverse().forEach((a, j, all) => {
    const i = all.length - 1 - j, y1 = r.floorY + 13 + Math.round((i + .5) / all.length * Math.min(room, 74));
    const from = s < 0 ? r.x1 : r.x0, reach = r.reach * (.35 + hash(i, 3) * .6), x2 = Math.round(from + s * reach);
    const mid = Math.round(from + s * reach * (.3 + hash(i, 8) * .3)), y2 = y1 + (i % 2 ? 5 : -4);
    const [c, dash] = a.on ? [C.pink, "#7A1B47"] : ATTACK_DULL;
    p.run([[from, y1], [mid, y1], [mid, y2], [x2, y2]], c, 2, dash);
    p.rect(s < 0 ? x2 - 4 : x2 + 2, y2 - 1, 4, 4, C.plate); p.rect(s < 0 ? x2 - 5 : x2 + 6, y2, 1, 2, C.tapeHi);
  });
}
// The same tray, seen from any other page: everyone's cables overhead, and yours dropping into the KVM.
export function strip(p, kvm, dropX, lab) {
  const y = 6, h = 14;
  p.rect(0, 0, p.W, p.H, C.wall);
  for (let r = 0, k = 0; r < p.H; r += 14, k++) {
    p.rect(0, r + 13, p.W, 1, C.wallLo);
    for (let x = k % 2 ? 14 : 0; x < p.W; x += 28) p.rect(x, r, 1, 13, C.wallLo);
  }
  for (let x = 0; x < p.W; x += 9) p.rect(x, y, 2, h, C.trayLo);
  p.rect(0, y - 1, p.W, 2, C.tray); p.rect(0, y + h, p.W, 2, C.tray); p.rect(0, y + h + 2, p.W, 1, C.trayLo);
  [...(lab.visitors || [])].sort((a, b) => a.on - b.on).forEach((v, i) => {
    const ly = y + 2 + (i * 5) % (h - 3);
    p.run([[0, ly], [p.W, ly]], v.on ? C.blue : DULL[i % DULL.length]);
  });
  p.run([[0, y + 7], [dropX, y + 7], [dropX, kvm.y + 1]], C.green, 2);
  p.rect(dropX - 2, kvm.y - 3, 6, 4, C.rail);
}
// One 24-bay unit: a bay per hour, pink where someone tried something.
export function bays(p, lab) {
  const { W, H } = p, rows = W < 260 ? 2 : 1, cols = 24 / rows, ear = 10, on = lab.up[1] === true && lab.hours;
  p.rect(0, 0, W, H, C.rack); p.rect(0, 0, W, 1, C.rackHi); p.rect(0, H - 1, W, 1, C.ink);
  for (const x of [3, W - 6]) { p.rect(x, 5, 3, 3, C.rackIn); p.rect(x, H - 8, 3, 3, C.rackIn); }
  const cw = Math.floor((W - ear * 2 - 14) / cols), ch = Math.floor((H - 6) / rows);
  for (let i = 0; i < 24; i++) {
    const x = ear + (i % cols) * cw, y = 3 + Math.floor(i / cols) * ch, w = cw - 1, h = ch - 1;
    p.rect(x, y, w, h, C.slot); p.rect(x, y, w, 1, C.unitHi);
    for (let k = 3; k < w - 3; k += 2) p.rect(x + k, y + 3, 1, Math.max(2, h - 13), C.rackIn);
    p.rect(x + 2, y + h - 8, w - 4, 6, on && lab.hours[i] > 0 ? C.pink : C.rackIn);
  }
  p.rect(W - ear - 8, 5, 5, 3, lab.up[1] ? C.green : C.led);
  for (let k = 11; k < H - 5; k += 3) p.rect(W - ear - 10, k, 8, 1, C.rackIn);
}
export function dim(p) { p.g.fillStyle = "rgba(38,33,24,.55)"; p.g.fillRect(0, 0, p.W, p.H); }
