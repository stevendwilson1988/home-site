// The live state of the lab, shared by every page: which machines are up, who's connected, and the numbers.
// Every value is read from a project's own public feed. One that can't be read stays "—", its lights stay
// dark, and nothing is ever stored, estimated or made up.

const DAY_CHECK = 5 * 60e3, POLL = 60e3;

export const lab = {
  up: { 1: null, 2: null, 3: null, 4: null },   // null = still checking
  hours: null,       // attack attempts in each of the last 24 hours, oldest first
  weeks: null,       // CVEs published worldwide per week since June 9, 2026
  photos: null,      // photographs on the page
  scores: null,      // Snake's top five
  visitors: null,    // everyone else here in the last 24 hours: { minutes, on, machine }
  attackers: null,   // the same for attackers: { minutes, on }
  power: { lights: true, racks: 4, you: true },
  selected: 0,
};

const fmt = new Intl.NumberFormat("en-US");
const listeners = [];
export const onChange = fn => { listeners.push(fn); };
let queued = false;
export function changed() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; listeners.forEach(fn => fn(lab)); });
}
const put = (key, value) => {
  for (const el of document.querySelectorAll(`[data-r="${key}"]`)) el.textContent = value;
};
async function get(url, init) {
  let r = await fetch(url, { cache: "no-store", ...init });
  // 429 is this site's own rate limit, not a machine that's down. Wait and ask again.
  for (let tries = 0; r.status === 429 && tries < 4; tries++) {
    await new Promise(done => setTimeout(done, 2500));
    r = await fetch(url, { cache: "no-store", ...init });
  }
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return r;
}
const json = async (url, init) => (await get(url, init)).json();
const many = (n, one, more) => `${fmt.format(n)} ${n === 1 ? one : more}`;

function status(n, up) {
  lab.up[n] = up;
  for (const el of document.querySelectorAll(`[data-up="${n}"]`)) {
    el.textContent = up ? "up" : "down";
    el.dataset.state = up ? "up" : "down";
  }
  changed();
}
const check = (n, work) => work().then(() => status(n, true), err => {
  console.info("machine", n, "isn't answering:", err.message);
  status(n, false);
});

// ---------------------------------------------------------------- who's on
async function connections() {
  try {
    const d = await json("/whos-hacking-me/api/connections");
    Object.assign(lab, { visitors: d.visitors, attackers: d.attackers, hours: d.hours });
    const others = [];
    if (d.on.visitors) others.push(many(d.on.visitors, "visitor", "visitors"));
    if (d.on.attackers) others.push(many(d.on.attackers, "attacker", "attackers"));
    put("on", others.length ? `You, plus ${others.join(" and ")} in the last ${d.on.minutes} minutes.`
      : `Just you. Nobody else in the last ${d.on.minutes} minutes.`);
    put("attempts", fmt.format(d.day.attempts));
  } catch (err) {
    Object.assign(lab, { visitors: null, attackers: null, hours: null });
    put("on", "—"); put("attempts", "—");
    throw err;
  } finally { changed(); }
}

// ---------------------------------------------------------------- the machines
// The "?check" addresses are this site asking itself; the visitor log knows not to count them as visits.
const answers = {
  1: connections,
  2: () => json("/the-ai-cve-patch-apocalypse/api/summary"),
  3: () => get("/family-photos/?check", { method: "HEAD" }),
  4: () => get("/snake/?check", { method: "HEAD" }),
};
// The home page also wants each machine's numbers.
const numbers = {
  async 1() {
    const [totals, charts] = await Promise.all([
      json("/whos-hacking-me/api/visits", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ counts: true, limit: 1 }),
      }),
      json("/whos-hacking-me/api/charts?window=all"),
    ]);
    put("visits", fmt.format(totals.total));
    put("ips", fmt.format(charts.asns.total_ips));
    put("networks", fmt.format(charts.asns.networks));
    await connections().catch(err => console.info("connections:", err.message));
  },
  async 2() {
    const s = await answers[2]();
    put("day", fmt.format(s.days_since));
    put("cves", fmt.format(s.global.since_mythos));
    if (s.global.same_period_last_year) put("ratio", (s.global.since_mythos / s.global.same_period_last_year).toFixed(1));
    const trend = await json("/the-ai-cve-patch-apocalypse/api/trend");
    lab.weeks = trend.weeks.filter(w => w.week >= trend.since).map(w => w.total);
  },
  async 3() {
    const html = await (await get("/family-photos/?check")).text();
    const n = new DOMParser().parseFromString(html, "text/html").querySelectorAll("article.plate").length;
    if (!n) throw new Error("no photographs on the page");
    lab.photos = n;
    put("photos", fmt.format(n));
  },
  async 4() {
    await answers[4]();
    try {   // the game still plays when the scoreboard is down
      lab.scores = (await json("/snake/api/scores")).top || [];
      const top = lab.scores[0];
      put("best", top ? `${top.name}, ${fmt.format(top.score)}` : "nobody yet");
    } catch (err) { console.info("scoreboard:", err.message); }
  },
};

export function start({ home = false } = {}) {
  const ask = home ? numbers : answers;
  for (const n of [1, 2, 3, 4]) check(n, ask[n]);
  const whenSeen = work => () => { if (!document.hidden) work(); };
  setInterval(whenSeen(() => check(1, connections)), POLL);
  setInterval(whenSeen(() => { for (const n of [2, 3, 4]) check(n, answers[n]); }), DAY_CHECK);
}

// ---------------------------------------------------------------- Steve's notice
// /notices.txt, newest first: "2026-12-23 What he wants to say". No file or no lines, no notice.
export async function notice(el) {
  try {
    const r = await fetch("/notices.txt", { cache: "no-store" });
    if (!r.ok) return;
    const line = (await r.text()).split("\n").map(l => l.trim())
      .map(l => l.match(/^(\d{4})-(\d\d)-(\d\d)\s+(.+)$/)).find(Boolean);
    if (!line) return;
    const date = new Date(+line[1], line[2] - 1, +line[3]);
    el.textContent = `${date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}: ${line[4]} — Steve`;
    el.hidden = false;
    changed();
  } catch (err) { console.info("notice:", err.message); }
}

// One power-on sequence, 1.7 s. The links are ordinary HTML and work from the first moment.
export function powerOn() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const p = lab.power, step = (ms, fn) => setTimeout(() => { fn(); changed(); }, ms);
  Object.assign(p, { lights: false, racks: 0, you: false });
  step(250, () => { p.lights = true; });
  for (let i = 1; i <= 4; i++) step(400 + i * 250, () => { p.racks = i; });
  step(1700, () => { p.you = true; });
}

// ---------------------------------------------------------------- number keys
const typing = e => e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat
  || e.target.closest?.("input, textarea, select, [contenteditable], dialog, [role=dialog]") || document.querySelector("dialog[open]");
export function numberKeys(links) {
  addEventListener("keydown", e => {
    if (/^[1-4]$/.test(e.key) && !typing(e)) links[e.key - 1].click();
  });
}
