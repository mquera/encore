// Records the live as it looks on screen: camera plus overlay, composited on a
// canvas, with the microphone audio.

function pickMime(): string {
  const options = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
  return options.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ?? "";
}

export function recordingSupported(): boolean {
  return typeof MediaRecorder !== "undefined" && "captureStream" in HTMLCanvasElement.prototype && pickMime() !== "";
}

export class Recorder {
  private rec: MediaRecorder;
  private chunks: Blob[] = [];

  constructor(canvas: HTMLCanvasElement, audio: MediaStreamTrack | undefined) {
    const stream = canvas.captureStream(30);
    if (audio) stream.addTrack(audio);
    const mimeType = pickMime();
    this.rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_000_000 });
    this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
  }

  start() {
    this.rec.start(1000);
  }

  stop(): Promise<Blob> {
    return new Promise((resolve) => {
      this.rec.onstop = () => resolve(new Blob(this.chunks, { type: this.rec.mimeType }));
      if (this.rec.state !== "inactive") this.rec.stop();
      else resolve(new Blob(this.chunks, { type: this.rec.mimeType }));
    });
  }
}
