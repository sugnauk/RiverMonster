// Feedback controller using the same visible signals as a player.
export function respond(g) {
  if (g.hunting && g.phase === "wait") {
    g.reel = !g.chase;
    return;
  }
  if (g.phase !== "fight") {
    g.reel = false;
    return;
  }
  if (g.fast) {
    g.reel = true;
    return;
  }
  const d = g.duel;
  if (g.hunting && g.trophyMode) {
    g.yaw += Math.max(-0.02, Math.min(0.02, g.bearingError));
    g.lift =
      g.counterHint.startsWith("Lift now") &&
      d.tension > 0.24 &&
      d.tension < 0.72 &&
      !g.lift;
  }
  g.reel = d.tension < 0.33 || (!d.burst && d.tension < 0.69);
  if (g.slack > 0) g.reel = true;
  if (g.target && g.energy < 0.32)
    g.yaw = Math.atan2(g.target.x - g.x, g.z - g.target.z);
}
