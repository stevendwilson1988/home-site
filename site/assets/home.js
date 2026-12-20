// Home page readouts: each build's live numbers, read from that build's own public API.
// A value whose request fails stays "—"; nothing here is ever a stored number.
(() => {
  "use strict";
  const fmt = new Intl.NumberFormat("en-US");
  const set = (key, value) => {
    for (const el of document.querySelectorAll(`[data-r="${key}"]`)) el.textContent = value;
  };
  const json = (url, init) => fetch(url, { cache: "no-store", ...init }).then(r => {
    if (!r.ok) throw new Error(url + " " + r.status);
    return r.json();
  });
  const quietly = p => p.catch(err => console.info("readout unavailable:", err.message));

  // 01 Who's hacking: every visit logged, and attacker IPs and their networks (all time).
  quietly(json("/whos-hacking-me/api/visits", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ counts: true, limit: 1 }),
  }).then(d => set("visits", fmt.format(d.total))));
  quietly(json("/whos-hacking-me/api/charts?window=all").then(d => {
    set("ips", fmt.format(d.asns.total_ips));
    set("networks", fmt.format(d.asns.networks));
  }));

  // 02 CVEs: days since Mythos, CVEs since then, and how that compares with the same weeks of 2025.
  quietly(json("/the-ai-cve-patch-apocalypse/api/summary").then(s => {
    set("day", fmt.format(s.days_since));
    set("cves", fmt.format(s.global.since_mythos));
    if (s.global.same_period_last_year) set("ratio", (s.global.since_mythos / s.global.same_period_last_year).toFixed(1));
  }));

  // 03 Family Photos: count the plates on the page itself.
  quietly(fetch("/family-photos/", { cache: "no-cache" }).then(r => {
    if (!r.ok) throw new Error("/family-photos/ " + r.status);
    return r.text();
  }).then(html => {
    const n = new DOMParser().parseFromString(html, "text/html").querySelectorAll("article.plate").length;
    if (n) set("photos", fmt.format(n));
  }));

  // 04 Snake: the top score on the shared board.
  quietly(json("/snake/api/scores").then(d => {
    const top = d.top && d.top[0];
    set("best", top ? `${top.name}, ${fmt.format(top.score)}` : "nobody yet");
  }));
})();
