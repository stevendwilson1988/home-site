// The home page: the lab from the front, with the KVM on a cart. Layout is ordinary HTML and CSS; this draws
// the room behind it, measuring where the HTML landed.
import { lab, onChange, start, changed, notice, powerOn, numberKeys } from "/assets/lab.js?v=20261223";
import { Px, C, room, rackFace, wrapped, visitorCables, attackerCables, dim } from "/assets/pixels.js?v=20261223";

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const box = $("#room"), canvas = box.querySelector("canvas"), monitor = $("#kvm");
const rackEls = $$(".rack"), wrapEls = $$(".wrap");

function draw() {
  const phone = innerWidth <= 860;
  const p = new Px(canvas, box.getBoundingClientRect(), phone ? 2 : 3);
  const racks = rackEls.map(e => p.of(e)), wraps = wrapEls.filter(e => e.offsetWidth).map(e => p.of(e)), kvm = p.of(monitor);
  const top = phone ? kvm.y + kvm.h : 0;          // on phones the room starts under the KVM
  p.g.save();
  p.g.translate(0, top);
  const H = p.H; p.H = H - top;
  for (const k of [...racks, ...wraps]) k.y -= top;
  const floorY = racks[0].y + racks[0].h - 4;
  const last = wraps.at(-1) ?? racks.at(-1);
  const r = {
    x0: 0, x1: p.W, floorY, ceilH: 22, trayY: 32, trayH: 15, racks, wraps, reach: phone ? p.W * .9 : p.W - kvm.w - 30,
    cx: p.W * .55, desk: phone ? null : { x: 14, y: kvm.y, w: kvm.w },
    door: p.W - last.x - last.w > 50 ? { x: p.W - 34, w: 30, h: Math.min(82, floorY - 70) } : null,
  };
  room(p, r, lab);
  if (!phone) {                                    // the cart the KVM sits on
    p.rect(kvm.x + 6, kvm.y + kvm.h - 6, kvm.w - 12, 8, C.rail);
    p.rect(kvm.x + 12, kvm.y + kvm.h, 4, 40, C.rail); p.rect(kvm.x + kvm.w - 16, kvm.y + kvm.h, 4, 40, C.rail);
  }
  visitorCables(p, r, lab);
  racks.forEach((k, i) => rackFace(p, k.x, k.y, k.w, k.h, i + 1, lab, lab.power.racks > i));
  wraps.forEach((k, i) => wrapped(p, k.x + 1, k.y + 6 + i * 5, k.w - 2, k.h - 6 - i * 5, i + 1));
  if (!r.door) r.door = { side: -1 };
  attackerCables(p, r, lab);
  if (lab.power.you) {                             // your cable: in along the tray, to the KVM, on to the machine you picked
    const y = r.trayY + 7, t = racks[lab.selected], x = t.x + Math.round(t.w / 2) - 1;
    p.run([[0, y], [x, y], [x, t.y]], C.green, 2);
    if (r.desk && kvm.y > y) p.run([[6, y], [6, kvm.y + 20], [kvm.x + 1, kvm.y + 20]], C.green, 2);
  }
  if (!lab.power.lights) dim(p);
  p.g.restore();
  rackEls.forEach((e, i) => e.classList.toggle("sel", i === lab.selected));
}
onChange(draw);
addEventListener("resize", changed);
document.fonts?.ready.then(changed);
new ResizeObserver(changed).observe(box);

// The highlight follows the mouse, focus and the arrow keys. Enter opens the highlighted machine.
const links = $$("[data-machine]");
function select(i) {
  lab.selected = i;
  links.forEach((a, k) => a.classList.toggle("sel", k === i));
  changed();
}
links.forEach((a, i) => {
  a.addEventListener("focus", () => select(i));
  a.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") select(i); });
});
rackEls.forEach((e, i) => e.addEventListener("pointerenter", ev => { if (ev.pointerType === "mouse") select(i); }));
numberKeys(links);
addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const active = document.activeElement, idle = !active || active === document.body;
  if (!idle && !links.includes(active)) return;
  if (e.key === "Enter" && idle) return links[lab.selected].click();
  const dir = { ArrowDown: 1, ArrowUp: -1 }[e.key], next = lab.selected + dir;
  // Past either end, or once the list has scrolled away, the arrows scroll the page as usual.
  if (!dir || !links[next] || links[0].getBoundingClientRect().top < 0) return;
  e.preventDefault();
  links[next].focus({ preventScroll: true });
});

select(0);
powerOn();
notice($("#notice"));
start({ home: true });
