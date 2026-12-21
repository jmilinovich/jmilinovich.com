// Maelstrom's side of the /art contract (src/pages/art/[...slug].astro): generate(seed) draws one maze
// and returns { seed, svg, caption }. A seed of null means a new one.
//
// maelstrom.js is bantam's pieces/008-maelstrom/maelstrom.js at c66b6c0, byte for byte. Don't edit it
// here: change it in bantam (where test/verify.py holds it to build.py) and copy it over. Pinning it is
// what keeps a seed in a shared link drawing the same maze after bantam moves on.
import './maelstrom.js'; // sets globalThis.Maelstrom

const n = (v) => v.toLocaleString('en-US');

export function generate(seed) {
  const d = globalThis.Maelstrom.draw(seed == null ? null : Number(seed));
  const r = d.report;
  return {
    seed: d.seed,
    svg: d.svg,
    caption: `${r.whorls} whorls · ${n(r.cells)} cells · ${n(r.solution_cells)} on the way through`,
  };
}
