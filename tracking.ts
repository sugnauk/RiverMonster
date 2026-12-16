import type { Game } from "./sim.ts";
import { roll } from "./atlas.ts";

export const tags = [
  [
    "Daybreak",
    "A gold flank crossed the shallows. The bait scattered in a single rush.",
    "A bright lure or minnow just below the surface.",
  ],
  [
    "Orchard",
    "A low thump under a fruit tree. Only husks floated downstream.",
    "Fruit on a sinking rig.",
  ],
  [
    "Needle",
    "A dozen small wakes converged on one scrap of meat.",
    "Cut bait in the upper water.",
  ],
  [
    "Mirror",
    "A silver ribbon lifted clean out of the river to take a beetle.",
    "An insect drifting on a float.",
  ],
  [
    "Kiln",
    "A trail of silt ended in the print of a broad flat head.",
    "Cut bait on the bed. Bring a heavy rod.",
  ],
  [
    "Bellows",
    "Two hollow gulps. A plate of scales the size of a thumb washed ashore.",
    "A heavy float with a minnow. Watch for breaths.",
  ],
];
export function quarry(g: Game) {
  const c = g.tour;
  if (c.region || !c.listening || c.recovered >= 6) return;
  const kind = (Math.floor(roll(c.seed) * 6) + 5 * c.recovered) % 6;
  const site =
    kind === 5
      ? roll(c.seed + 81) < 0.5
        ? 2
        : 5
      : Math.floor(roll(c.seed + 37 + kind) * 6);
  return g.fish.find((f) => f.id === site + "-" + (kind === 5 ? 6 : kind));
}
export function bearing(g: Game) {
  const f = quarry(g);
  if (!f) return;
  const x = f.x - g.x,
    z = g.z - f.z;
  const range = Math.hypot(x, z),
    delta = Math.atan2(x, z) - g.yaw;
  const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
  const side = angle < 0 ? "left" : "right";
  const degrees = Math.round((Math.abs(angle) * 180) / Math.PI);
  const close = range <= 34;
  const signal = range > 420 ? "Faint" : range > 180 ? "Steady" : "Strong";
  const text = close
    ? f.cool > 0
      ? "Tag resting • wait for movement"
      : (degrees < 5 ? "Straight ahead" : degrees + "° " + side) +
        " · " +
        Math.round(range) +
        " m"
    : signal + " · " + (z > 0 ? "towards the lake" : "towards Timber landing");
  return { f, angle, range, close, text };
}
