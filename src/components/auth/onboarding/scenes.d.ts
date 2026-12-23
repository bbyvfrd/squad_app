import type { PerspectiveCamera, Scene, Texture, WebGLRenderer } from "three";

/** One first-run scene: a single take that plays once and rests as a still. */
export interface StageScene {
  scene: Scene;
  cam: PerspectiveCamera;
  /** Length of the take in seconds. `weekly` plays another sport on every take. */
  dur: number | ((take: number) => number);
  bg: { light: string; dark: string };
  theme(dark: boolean): void;
  /** Repaints canvas text once the signage face has loaded. */
  fonts?(): void;
  /** Poses the scene at `t` seconds and returns the phase, an index into the stage's tags. */
  update(t: number, pointerX: number, pointerY: number, take: number): number;
}

export function planet(): StageScene;
export function locker(): StageScene;
export function weekly(): StageScene;
/** Studio softboxes, captured once for reflections. */
export function environment(renderer: WebGLRenderer): Texture;
export function setSignageFont(family: string): void;
