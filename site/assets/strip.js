// The wall and KVM strip across the top of every page but the home page.
import { lab, onChange, start, changed, numberKeys } from "/assets/lab.js?v=20261223";
import { Px, strip } from "/assets/pixels.js?v=20261223";

const top = document.getElementById("top"), canvas = top.querySelector("canvas"), kvm = top.querySelector(".kvm");
onChange(() => {
  const narrow = innerWidth <= 1000, p = new Px(canvas, top.getBoundingClientRect(), narrow ? 2 : 3), box = p.of(kvm);
  const here = p.of(top.querySelector("[aria-current]"));
  strip(p, box, narrow ? box.x + box.w - 14 : here.x + Math.round(here.w / 2), lab);
});
new ResizeObserver(changed).observe(top);
document.fonts?.ready.then(changed);
numberKeys([...kvm.querySelectorAll("a")]);
start();
