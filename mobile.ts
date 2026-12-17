import { clamp, type Game } from "./sim.ts";

type Actions = {
  primary: () => void;
  release: () => void;
  cancel: () => void;
  strike: () => void;
  lower: () => void;
  interact: () => void;
  open: (page: string) => void;
  look: (dx: number, dy: number) => void;
};

export function createTouch(actions: Actions) {
  const panel = document.createElement("section");
  panel.id = "touch-controls";
  panel.setAttribute("aria-label", "Touch controls");
  panel.innerHTML = `
    <nav class="touch-tools" aria-label="Field tools">
      <button data-tool="Case">Notebook</button>
      <button data-tool="Tackle">Tackle</button>
      <button data-tool="Touch">More</button>
    </nav>
    <div class="touch-stick" aria-label="Movement joystick" role="group">
      <span class="stick-knob"></span><span class="stick-caption">Move</span>
    </div>
    <div class="touch-actions">
      <button class="touch-spool" aria-label="Free spool">Give line</button>
      <button class="touch-strike" aria-label="Strike or lift">Strike</button>
      <button class="touch-interact" aria-label="Interact">Board</button>
      <button class="touch-primary" aria-label="Cast or reel">Cast</button>
    </div>
    <span class="touch-look-tip">Swipe to look</span>`;
  document.body.append(panel);
  const el = (selector: string) => panel.querySelector<HTMLElement>(selector)!;
  const stick = el(".touch-stick"),
    knob = el(".stick-knob");
  const primary = el(".touch-primary"),
    strike = el(".touch-strike");
  const spool = el(".touch-spool"),
    interact = el(".touch-interact");
  const coarse = matchMedia("(pointer: coarse)");
  let preference: string | null = null;
  try {
    preference = localStorage.getItem("soundings-touch");
  } catch {}
  const forced = new URLSearchParams(location.search).has("touch");
  let enabled = false;
  let movement = { x: 0, y: 0 };
  let stickId: number | undefined, lookId: number | undefined;
  let lastX = 0,
    lastY = 0;
  let spoolHeld = false;
  const held = new Map<
    number,
    { element: HTMLElement; end: (cancel: boolean) => void }
  >();
  function apply() {
    enabled =
      preference === "on" ||
      (preference !== "off" && (forced || coarse.matches));
    document.body.classList.toggle("touch-mode", enabled);
    panel.hidden = !enabled;
    if (!enabled) reset();
  }
  function reset() {
    movement = { x: 0, y: 0 };
    stickId = lookId = undefined;
    knob.style.transform = "translate(0px,0px)";
    spoolHeld = false;
    for (const [id, entry] of held) {
      entry.element.classList.remove("pressed");
      if (entry.element.hasPointerCapture(id))
        entry.element.releasePointerCapture(id);
    }
    held.clear();
  }
  function bindHold(
    element: HTMLElement,
    start: () => void,
    end: (cancel: boolean) => void,
  ) {
    element.addEventListener("pointerdown", (e) => {
      if (
        !enabled ||
        (held.size && [...held.values()].some((v) => v.element === element))
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      held.set(e.pointerId, { element, end });
      element.setPointerCapture(e.pointerId);
      element.classList.add("pressed");
      start();
    });
    const finish = (e: PointerEvent, cancel: boolean) => {
      const entry = held.get(e.pointerId);
      if (!entry || entry.element !== element) return;
      held.delete(e.pointerId);
      element.classList.remove("pressed");
      end(cancel);
    };
    element.addEventListener("pointerup", (e) => finish(e, false));
    element.addEventListener("pointercancel", (e) => finish(e, true));
    element.addEventListener("lostpointercapture", (e) => finish(e, true));
    // Keyboard activation remains available for the one-shot actions.
  }
  bindHold(primary, actions.primary, (cancel) =>
    cancel ? actions.cancel() : actions.release(),
  );
  bindHold(strike, actions.strike, () => actions.lower());
  bindHold(
    spool,
    () => {
      spoolHeld = true;
    },
    () => {
      spoolHeld = false;
    },
  );
  bindHold(interact, actions.interact, () => {});
  for (const button of panel.querySelectorAll<HTMLButtonElement>(
    "[data-tool]",
  )) {
    button.addEventListener("click", () => actions.open(button.dataset.tool!));
  }
  stick.addEventListener("pointerdown", (e) => {
    if (!enabled || stickId !== undefined) return;
    e.preventDefault();
    e.stopPropagation();
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    moveStick(e);
  });
  function moveStick(e: PointerEvent) {
    const rect = stick.getBoundingClientRect();
    const radius = Math.max(12, rect.width * 0.32);
    let x = e.clientX - rect.left - rect.width / 2;
    let y = e.clientY - rect.top - rect.height / 2;
    const length = Math.hypot(x, y);
    const factor = length > radius ? radius / length : 1;
    x *= factor;
    y *= factor;
    movement = { x: x / radius, y: -y / radius };
    knob.style.transform = `translate(${x}px,${y}px)`;
  }
  stick.addEventListener("pointermove", (e) => {
    if (e.pointerId === stickId) moveStick(e);
  });
  const stopStick = (e: PointerEvent) => {
    if (e.pointerId !== stickId) return;
    stickId = undefined;
    movement = { x: 0, y: 0 };
    knob.style.transform = "translate(0px,0px)";
  };
  stick.addEventListener("pointerup", stopStick);
  stick.addEventListener("pointercancel", stopStick);
  stick.addEventListener("lostpointercapture", stopStick);
  // Canvas swipes work anywhere outside the controls and support a second finger.
  document.addEventListener("pointerdown", (e) => {
    if (
      !enabled ||
      e.pointerType !== "touch" ||
      !(e.target instanceof HTMLCanvasElement) ||
      lookId !== undefined
    )
      return;
    e.preventDefault();
    lookId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    e.target.setPointerCapture(e.pointerId);
  });
  document.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== lookId) return;
      e.preventDefault();
      actions.look(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
    },
    { passive: false },
  );
  const stopLook = (e: PointerEvent) => {
    if (e.pointerId === lookId) lookId = undefined;
  };
  document.addEventListener("pointerup", stopLook);
  document.addEventListener("pointercancel", stopLook);
  document.addEventListener("lostpointercapture", stopLook);
  coarse.addEventListener("change", apply);
  apply();
  function label(element: HTMLElement, value: string) {
    if (element.textContent !== value) element.textContent = value;
  }
  function update(g: Game, aboard: boolean, photo: boolean) {
    if (!enabled) return;
    label(
      primary,
      g.expedition.village
        ? "Talk"
        : g.phase === "land"
          ? g.expedition.active && !g.expedition.measured
            ? "Measure"
            : "Release"
          : g.canLand
            ? "Alongside"
            : photo
              ? "Photo"
              : g.phase === "ready" || g.phase === "load"
                ? "Cast"
                : "Reel",
    );
    label(
      strike,
      g.phase === "take" || g.phase === "inspect" ? "Strike" : "Lift",
    );
    strike.hidden = !["inspect", "take", "fight"].includes(g.phase);
    spool.hidden = g.phase !== "fight";
    interact.hidden = g.expedition.village || g.phase !== "ready" || photo;
    label(interact, aboard ? "Ashore" : "Board");
    primary.setAttribute("aria-label", primary.textContent || "Cast");
    strike.setAttribute("aria-label", strike.textContent || "Strike");
    interact.setAttribute("aria-label", interact.textContent || "Interact");
    primary.classList.toggle(
      "urgent",
      g.phase === "take" || g.canLand || g.phase === "land",
    );
    panel.classList.toggle(
      "fighting",
      g.phase === "fight" || g.phase === "take",
    );
  }
  return {
    get enabled() {
      return enabled;
    },
    get movement() {
      return movement;
    },
    get free() {
      return spoolHeld;
    },
    toggle() {
      preference = enabled ? "off" : "on";
      try {
        localStorage.setItem("soundings-touch", preference);
      } catch {}
      apply();
    },
    reset,
    update,
  };
}
