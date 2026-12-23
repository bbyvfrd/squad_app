import {
  Color,
  type Material,
  Mesh,
  NeutralToneMapping,
  PCFShadowMap,
  Texture,
  WebGLRenderer,
} from "three";
import { environment, locker, planet, setSignageFont, type StageScene, weekly } from "./scenes";

// Plays the first-run scenes. One WebGL context serves the whole carousel: a slide mounts
// its scene, the canvas moves to that slide, and the context goes once no slide has asked
// for it for a moment. Nothing runs while a scene rests, so a parked screen costs no battery.
//
// Loaded with a dynamic import (see stage.tsx), so three.js never delays the headline.

export type SceneKind = "planet" | "locker" | "weekly";
/** `flat` = no WebGL (or it was lost): the stage shows the SQUAD mark instead. */
export type StageState = "live" | "flat";

type StageEvents = {
  onPhase: (phase: number) => void;
  onState: (state: StageState) => void;
};

const BUILD: Record<SceneKind, () => StageScene> = { planet, locker, weekly };
const ORDER: SceneKind[] = ["planet", "locker", "weekly"];

/** The last beat of a take eases to a stop over this many seconds. */
const SETTLE = 0.7;
/** Sharper than 2x is invisible on these surfaces and costs phones their frame rate. */
const MAX_RATIO = 2;
/** A slower average frame than this (ms) drops the resolution while the scene moves. */
const SLOW_FRAME = 30;
/** How long an unused context survives. Covers the unmount and mount of a slide change. */
const IDLE_MS = 1000;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Real time, then an ease to the last frame. Returns [scene time, finished]. */
export function takeTime(elapsed: number, length: number): [time: number, done: boolean] {
  const easeFrom = length - SETTLE / 2;
  if (elapsed <= easeFrom) return [Math.max(elapsed, 0), false];
  const x = clamp((elapsed - easeFrom) / SETTLE, 0, 1);
  return [easeFrom + (SETTLE / 2) * (1 - (1 - x) * (1 - x)), x >= 1];
}

class Engine {
  readonly renderer: WebGLRenderer;
  private readonly env: Texture;
  private readonly scenes = new Map<SceneKind, Promise<StageScene>>();

  constructor() {
    // Throws where WebGL is unavailable.
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.localClippingEnabled = true;
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    this.env = environment(this.renderer);
  }

  /** Builds a scene once and compiles its shaders off the main thread where possible. */
  scene(kind: SceneKind): Promise<StageScene> {
    let loading = this.scenes.get(kind);
    if (!loading) {
      loading = this.build(kind);
      this.scenes.set(kind, loading);
    }
    return loading;
  }

  private async build(kind: SceneKind): Promise<StageScene> {
    const built = BUILD[kind]();
    // The auth screens are light only (Direction B), so the scenes are too.
    built.theme(false);
    built.scene.background = new Color(built.bg.light);
    built.scene.environment = this.env;
    await this.renderer.compileAsync(built.scene, built.cam);
    return built;
  }

  async dispose() {
    // compileAsync polls the renderer, so let it finish before the renderer goes.
    const settled = await Promise.allSettled(this.scenes.values());
    for (const result of settled) if (result.status === "fulfilled") release(result.value);
    this.env.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

function release({ scene }: StageScene) {
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    const materials: Material[] = [object.material, object.customDepthMaterial]
      .flat()
      .filter(Boolean);
    for (const material of materials) {
      for (const value of Object.values(material)) if (value instanceof Texture) value.dispose();
      material.dispose();
    }
  });
}

let engine: Engine | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;
/** How often each scene has played: `weekly` moves on to the next sport every time. */
const takes: Record<SceneKind, number> = { planet: 0, locker: 0, weekly: 0 };

function acquire(): Engine | null {
  clearTimeout(idle);
  try {
    engine ??= new Engine();
  } catch {
    return null;
  }
  return engine;
}

function discard() {
  clearTimeout(idle);
  void engine?.dispose();
  engine = null;
}

const whenIdle = (work: () => void) =>
  // Safari has no requestIdleCallback.
  "requestIdleCallback" in window ? requestIdleCallback(work) : setTimeout(work, 200);

/** Plays `kind` inside `host`. A tap replays it. Returns the unmount. */
export function mountStage(
  host: HTMLElement,
  kind: SceneKind,
  { onPhase, onState }: StageEvents,
): () => void {
  const owner = acquire();
  if (!owner) {
    onState("flat");
    return () => {};
  }
  const { renderer } = owner;
  const canvas = renderer.domElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  let stage: StageScene | null = null;
  let gone = false;
  let frame = 0;
  let take = 0;
  let startedAt: number | null = null;
  let rested = false;
  let dirty = true;
  let live = false;
  let warmed = false;
  let phase = -1;
  // pointer parallax: where it is, and where it is heading
  const at = { x: 0, y: 0 };
  const to = { x: 0, y: 0 };
  // adaptive resolution, for motion only: the resting still is always drawn sharp
  let ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
  let average = 16;
  let frames = 0;
  let last = 0;

  const wake = () => {
    if (!frame && !gone && stage) frame = requestAnimationFrame(tick);
  };

  const play = () => {
    take = takes[kind]++;
    startedAt = null;
    rested = false;
    average = 16;
    frames = 0;
    wake();
  };

  function draw(current: StageScene, pixelRatio: number) {
    const { offsetWidth: w, offsetHeight: h } = host;
    if (!w || !h) return;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    current.cam.aspect = w / h;
    current.cam.updateProjectionMatrix();
    renderer.render(current.scene, current.cam);
    if (!live) {
      live = true;
      onState("live");
    }
  }

  function tick(now: number) {
    frame = 0;
    if (gone || !stage) return;

    const length = typeof stage.dur === "function" ? stage.dur(take) : stage.dur;
    // The clock starts once the first frame is on screen, so slow phones miss nothing.
    const [time, done] = reduced.matches
      ? [length, true]
      : startedAt === null
        ? [0, false]
        : takeTime((now - startedAt) / 1000, length);

    const drifting = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) > 0.003;
    if (drifting) {
      at.x += (to.x - at.x) * 0.09;
      at.y += (to.y - at.y) * 0.09;
    }

    if (!(done && rested && !drifting && !dirty)) {
      const gap = now - last;
      if (gap < 250) average = average * 0.95 + gap * 0.05;
      if (++frames > 30 && average > SLOW_FRAME && ratio > 1) {
        ratio = ratio > 1.5 ? 1.5 : 1;
        frames = 0;
      }
      const next = stage.update(time, at.x, at.y, take);
      const still = done && !drifting;
      draw(stage, still ? Math.min(window.devicePixelRatio || 1, MAX_RATIO) : ratio);
      if (next !== phase) {
        phase = next;
        onPhase(phase);
      }
      startedAt ??= performance.now();
      rested = done;
      dirty = false;
    }
    last = now;

    if (!done || drifting) wake();
    else if (!warmed) {
      // At rest: get the next slide's scene ready, so it starts the moment it is opened.
      warmed = true;
      const following = ORDER[ORDER.indexOf(kind) + 1];
      if (following) whenIdle(() => !gone && void owner?.scene(following).catch(() => {}));
    }
  }

  const redraw = () => {
    dirty = true;
    wake();
  };
  const onMove = (e: PointerEvent) => {
    if (reduced.matches || e.pointerType === "touch") return;
    const box = host.getBoundingClientRect();
    to.x = clamp(((e.clientX - box.left) / box.width) * 2 - 1, -1, 1);
    to.y = clamp(((e.clientY - box.top) / box.height) * 2 - 1, -1, 1);
    wake();
  };
  const onLeave = () => {
    to.x = to.y = 0;
    wake();
  };
  const onTap = () => {
    if (!reduced.matches) play();
  };
  const fail = () => {
    unmount();
    if (engine === owner) discard();
    onState("flat");
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    fail();
  };
  const resize = new ResizeObserver(redraw);

  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerleave", onLeave);
  host.addEventListener("click", onTap);
  canvas.addEventListener("webglcontextlost", onLost);
  reduced.addEventListener("change", redraw);
  resize.observe(host);

  function unmount() {
    if (gone) return;
    gone = true;
    cancelAnimationFrame(frame);
    resize.disconnect();
    host.removeEventListener("pointermove", onMove);
    host.removeEventListener("pointerleave", onLeave);
    host.removeEventListener("click", onTap);
    canvas.removeEventListener("webglcontextlost", onLost);
    reduced.removeEventListener("change", redraw);
    if (canvas.parentNode === host) canvas.remove();
    if (engine === owner) {
      clearTimeout(idle);
      idle = setTimeout(discard, IDLE_MS);
    }
  }

  // next/font gives Montserrat a private family name; the token resolves to it.
  const signage = getComputedStyle(host).getPropertyValue("--font-sans").trim();
  if (signage) setSignageFont(signage);

  owner.scene(kind).then((built) => {
    if (gone) return;
    stage = built;
    host.prepend(canvas);
    play();
    // The shirt numbers are canvas text: repaint them if the face arrived late.
    if (signage && built.fonts) {
      document.fonts
        .load(`800 40px ${signage}`, "0123456789")
        .then(() => {
          built.fonts?.();
          redraw();
        })
        .catch(() => {});
    }
  }, fail);

  return unmount;
}
