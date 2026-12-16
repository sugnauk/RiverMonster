// Load on the hook hold, distinct from instantaneous reel drag.
export class Duel {
  tension = 0.42;
  risk = 0;
  warning = "";

  clean = 0;
  wasHigh = false;
  airborne = false;
  burst = false;
  phase = 0;
  direction = 0;
  start(seed: number) {
    this.phase = seed * 6.28;
  }
  tick(
    dt: number,
    t: number,
    big: boolean,
    tiger: boolean,
    running: boolean,
    air: boolean,
    wind: boolean,
    free: boolean,
    lift: boolean,
    force: number,
    slack: number,
    energy: number,
  ) {
    const wave = Math.sin(t * 1.74 + this.phase + 0.57 * Math.sin(t * 0.84));
    this.burst =
      energy > 0.23 && (air || (running && wave > -0.58) || wave > 0.78);
    this.airborne = air;
    this.direction = Math.sin(this.phase + t * 1.95) > 0 ? 1 : -1;
    const strain = tiger ? 1.28 : big ? 1.1 : 1;
    // Letting go leaves the clutch engaged. Free spool sheds load much faster.
    const change = free
      ? -0.86
      : air
        ? wind
          ? 0.72
          : lift
            ? 0.51
            : -0.13
        : this.burst
          ? wind
            ? 0.48 + 0.14 * force
            : lift
              ? 0.34
              : 0.025
          : wind
            ? running
              ? 0.28
              : 0.17
            : -0.32;
    this.tension = Math.min(
      1.1,
      Math.max(
        -0.1,
        this.tension + dt * (change * strain - (slack > 0.65 ? 0.24 : 0)),
      ),
    );
    if (this.tension > 0.84) this.wasHigh = true;
    if (this.wasHigh && this.tension < 0.62) {
      this.wasHigh = false;
      this.clean++;
    }
    const high = this.tension >= 0.95,
      low = this.tension <= 0.065;
    this.risk = Math.max(0, this.risk + dt * (high || low ? strain : -1.8));
    this.warning = high
      ? "STOP REELING · give line"
      : low
        ? "SLACK · reel now"
        : this.tension > 0.79
          ? "Release the reel"
          : this.tension < 0.23
            ? "Take up slack"
            : air
              ? "Breach · let go"
              : this.burst
                ? "Surge · stop winding"
                : "Reel in short pulls";
    if (this.risk > 0.62)
      return high
        ? "Leader parted • stop winding on surges"
        : "Hook slipped • take up slack sooner";
    return "";
  }
}
