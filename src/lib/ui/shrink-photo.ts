// src/lib/ui/shrink-photo.ts
// Makes a phone's photo small enough to send: 12 MB becomes a few hundred KB, also on a slow
// connection. Browser only. The server checks and encodes what it gets again.
const MAX_EDGE = 1600;

// Rejects when the browser can't read the file as a picture.
export async function shrinkPhoto(file: Blob): Promise<Blob> {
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
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Not encoded"))),
        "image/jpeg",
        0.85,
      ),
    );
  } finally {
    picture.close();
  }
}
