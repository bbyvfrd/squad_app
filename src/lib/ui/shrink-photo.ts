// src/lib/ui/shrink-photo.ts
// Makes a phone's photo small enough to send: 12 MB becomes a few hundred KB, also on a slow
// connection. Browser only. The server checks and encodes what it gets again.
const MAX_EDGE = 1600;

// The photo upright and at most MAX_EDGE long. Rejects when the browser can't read the file as
// a picture.
export async function readPhoto(file: Blob): Promise<HTMLCanvasElement> {
  const picture = await createImageBitmap(file); // upright, whichever way the phone was held
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    context.fillStyle = "white"; // JPEG has no transparency, and would turn it black
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    picture.close();
  }
}

export const toJpeg = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Not encoded"))),
      "image/jpeg",
      0.85,
    ),
  );

export const shrinkPhoto = async (file: Blob): Promise<Blob> => toJpeg(await readPhoto(file));
