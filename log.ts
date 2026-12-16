import { Game, posts, places, river, width } from "./sim.ts";
import { Survey } from "./survey.ts";
export function riverMap(g: Game, s: Survey) {
  const x = (z: number) => 32 - z * 0.64;
  const y = (z: number) => 76 + river(z) * 1.75;
  const samples = Array.from({ length: 205 }, (_, i) => 20 - i * 5);
  const edge = (sign: number) =>
    samples.map((z) => x(z) + "," + (y(z) + sign * width(z) * 0.87));
  const labels = ["Landing", "Sandbar", "Split fig", "Forest", "Mouth", "Lake"];
  return `<svg class="chart" viewBox="0 0 680 165" role="img" aria-label="Survey reaches from the landing to the sheltered lake">
 <polygon fill="#8eafa0" points="${[...edge(1), ...edge(-1).reverse()].join(" ")}"/>
 <polyline points="${samples.map((z) => x(z) + "," + y(z)).join(" ")}" stroke="#d5e2c9" stroke-dasharray="4 5" fill="none"/>
 ${posts.map(({ z }, i) => `<path d="M${x(z)},${y(z)} V${i % 2 ? 135 : 28}" stroke="#f2ddaa"/><circle cx="${x(z)}" cy="${y(z)}" r="5" fill="#ffb451"/><text x="${x(z)}" y="${i % 2 ? 151 : 21}" fill="#fff1ce" font-size="14" text-anchor="middle">${labels[i]}</text>`).join("")}
 <circle cx="${x(g.z)}" cy="${y(g.z) + (g.x - river(g.z)) * 0.87}" r="9" stroke="#fff" stroke-width="3" fill="#143d38"/>
 </svg><div class="legend">○ You &nbsp; • &nbsp; 944 m upstream &nbsp; / &nbsp; Trail camera ${s.camera < 0 ? "in pack" : places[s.camera ? 5 : 2]}</div>`;
}
export function board(g: Game, s: Survey) {
  const count = Object.values(g.records).reduce((a, b) => a + b, 0);
  const measured = s.measured["5-6"];
  const cards = ["2-6", "5-6"]
    .map((id, i) => {
      const url = s.photos[id];
      return `<article>${url ? `<img src="${url}" alt="Field photograph of ${places[+id[0]]}">` : `<div class="blank">${id in s.photos ? "Frame archived" : "No photograph"}</div>`}
 <strong>${places[+id[0]]}</strong><br>${id in s.photos ? (i ? "Pale crescent by tail" : "Unmarked flank") : "Identity unresolved"}<br>${s.sightings[i]} breaths · ${g.records[id] || 0} released</article>`;
    })
    .join("");
  return `<section class="brief"><small>${s.done ? "FILED   /   AMAZON 01" : "NEXT LEAD"}</small>${
    s.done
      ? "Two arapaima use this reach. " +
        (s.proof === "time"
          ? "Both sites recorded a breath inside the same two-second window."
          : "The lake fish has a crescent near its tail. The fig fish has a plain flank.") +
        " The team will count them separately."
      : s.proof && g.records["5-6"]
        ? "Return to Timber landing and file your report with Lia."
        : s.lead
  }</section>
 <div class="plates">${cards}</div>
 ${s.pair ? `<p>Overlapping breaths · ${s.pairedAt.length === 2 ? s.pairedAt.map((n, i) => (i ? "Lake " : "Fig ") + n.toFixed(1) + " s").join(" / ") + " since start" : "archived"} · ${s.synced ? "clocks corrected" : "verify clocks with Lia"}</p>` : ""}
 ${measured ? `<p>Lake specimen · ${measured} ± 2 cm · measured and released</p>` : ""}
 ${s.done ? `<p>${s.sightings[0] + s.sightings[1]} observed breaths · ${Object.keys(s.photos).length} photographic records · ${count} releases</p>` : ""}`;
}
