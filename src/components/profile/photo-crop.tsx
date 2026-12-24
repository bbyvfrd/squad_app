"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Range } from "@/components/ui/range";
import { drag, fit, sideOf, startOf, ZOOM_MAX, type Crop } from "@/lib/ui/crop";

const PIXELS = 640; // of the square that is sent
const STEP = 0.05; // of the square, for one press of an arrow key
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
};

// Fits a photo into the circle: drag it, pinch it or use the slider, or the arrow keys. What
// `canvas` shows is what gets saved.
export function PhotoCrop({
  photo,
  canvas,
  disabled,
}: {
  photo: HTMLCanvasElement;
  canvas: React.RefObject<HTMLCanvasElement | null>;
  disabled?: boolean;
}) {
  const [crop, setCrop] = useState<Crop>(() => startOf(photo));
  const fingers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const side = sideOf(photo, crop.zoom);
    const left = crop.x * photo.width - side / 2;
    const top = crop.y * photo.height - side / 2;
    context.imageSmoothingQuality = "high";
    context.drawImage(photo, left, top, side, side, 0, 0, PIXELS, PIXELS);
  }, [photo, canvas, crop]);

  // One finger moves the photo. Two also zoom it, by how far they moved apart.
  function onPointerMove(e: React.PointerEvent<HTMLElement>) {
    const from = fingers.current.get(e.pointerId);
    if (!from || disabled) return;
    const others = [...fingers.current].filter(([id]) => id !== e.pointerId);
    const other = others[0]?.[1];
    const to = { x: e.clientX, y: e.clientY };
    fingers.current.set(e.pointerId, to);
    const width = e.currentTarget.clientWidth;
    const share = fingers.current.size; // each of two fingers moves it half the way
    const spread = other
      ? Math.hypot(to.x - other.x, to.y - other.y) /
        Math.max(1, Math.hypot(from.x - other.x, from.y - other.y))
      : 1;
    setCrop((was) =>
      drag(
        photo,
        fit(photo, { ...was, zoom: was.zoom * spread }),
        (to.x - from.x) / width / share,
        (to.y - from.y) / width / share,
      ),
    );
  }
  const lift = (e: React.PointerEvent) => fingers.current.delete(e.pointerId);

  return (
    <div className="pf-crop">
      <div
        className="pf-crop-box"
        role="group"
        tabIndex={0}
        aria-label="Your photo in the circle. Move it with the arrow keys."
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={onPointerMove}
        onPointerUp={lift}
        onPointerCancel={lift}
        onKeyDown={(e) => {
          const step = ARROWS[e.key];
          if (!step || disabled) return;
          e.preventDefault(); // the sheet would scroll
          setCrop((was) => drag(photo, was, ...step));
        }}
      >
        <canvas ref={canvas} width={PIXELS} height={PIXELS} />
      </div>
      <div className="pf-crop-zoom">
        <Icon name="remove" size={20} />
        <Range
          label="Zoom"
          value={crop.zoom}
          valueText={`${Math.round(crop.zoom * 100)}%`}
          min={1}
          max={ZOOM_MAX}
          step={0.05}
          disabled={disabled}
          onChange={(zoom) => setCrop((was) => fit(photo, { ...was, zoom }))}
        />
        <Icon name="add" size={20} />
      </div>
    </div>
  );
}
