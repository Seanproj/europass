import type { AudioInput } from 'h264-mp4-encoder';
import { paint } from './paint';
import { art, type Story } from './story';

const base = import.meta.env.BASE_URL + 'stories/';
async function decode(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

export async function pictures(story: Story, cards: Map<string, string>) {
  if (story.style === 'Travel-Wrapped') return [];
  const images: HTMLImageElement[] = [];
  for (const stop of story.stops) {
    if (story.style === 'Cinematic-Journey') {
      if (!stop.photo) throw Error('missing photo');
      const url = URL.createObjectURL(stop.photo);
      try {
        images.push(await decode(url));
      } finally {
        URL.revokeObjectURL(url);
      }
    } else {
      const svg = cards.get(stop.city.id);
      if (svg) {
        images.push(await decode('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)));
        continue;
      }
      const key = art[stop.city.id] ?? 'passport';
      images.push(await decode(base + key + '.webp'));
    }
  }
  return images;
}

// 번들에 포함된 48 kHz 모노 효과음의 ADTS 헤더만 떼고 AAC 패킷을 그대로 넣는다.
export function attachSound(encoder: AudioInput, data: Uint8Array) {
  encoder.addAudioTrack({ codec: 'aac', numberOfChannels: 1, sampleRate: 48000 });
  let remaining = 48000 * 15;
  for (let i = 0; i < data.length && remaining > 0;) {
    const length = ((data[i + 3]! & 3) << 11) + (data[i + 4]! << 3) + (data[i + 5]! >> 5);
    if (i + 7 > data.length || data[i] !== 255 || length <= 7 || i + length > data.length)
      throw Error('Invalid AAC');
    encoder.addAudioChunk(data.subarray(i + 7, i + length), Math.min(1024, remaining) / 48000);
    remaining -= 1024;
    i += length;
  }
}
export class EffectError extends Error {}
export async function exportVideo(
  story: Story,
  images: HTMLImageElement[],
  sound: boolean,
  signal: AbortSignal,
  progress: (n: number) => void,
  hd: boolean,
) {
  return encodeFilm(
    (ctx, t) => paint(ctx, story, images, t),
    story.style,
    story.title + story.stops.map((x) => x.caption).join(''),
    sound,
    signal,
    progress,
    hd,
  );
}
export async function encodeFilm(
  draw: (ctx: CanvasRenderingContext2D, t: number) => void,
  style: string,
  glyphs: string,
  sound: boolean,
  signal: AbortSignal,
  progress: (n: number) => void,
  hd = false,
) {
  const { createH264MP4WorkerEncoder } = await import('h264-mp4-encoder');
  const canvas = document.createElement('canvas');
  canvas.width = hd ? 1080 : 720;
  canvas.height = hd ? 1920 : 1280;
  const c = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
  if (hd) c.scale(1.5, 1.5);
  await Promise.all([
    document.fonts.load('700 36px "Pretendard Variable"', glyphs).catch(() => []),
    document.fonts.ready,
  ]);
  signal.throwIfAborted();
  const encoder = await createH264MP4WorkerEncoder({
    width: canvas.width,
    height: canvas.height,
    frameRate: 24,
    workers: 2,
    maxQueuedFrames: 6,
    groupOfPictures: 12,
    quantizationParameter: 22,
    gpu: false,
  });
  try {
    if (sound) {
      try {
        const res = await fetch(base + style + '.aac', { signal });
        if (!res.ok) throw Error('effect');
        attachSound(encoder, new Uint8Array(await res.arrayBuffer()));
      } catch {
        signal.throwIfAborted();
        throw new EffectError();
      }
    }
    for (let frame = 0; frame < 360; frame++) {
      signal.throwIfAborted();
      draw(c, frame / 24);
      await encoder.addFrame(canvas);
      if (frame % 6 === 0) {
        progress(Math.floor(frame / 3.6));
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    const bytes = await encoder.finalize();
    return new File([new Uint8Array(bytes)], 'EuroPassport-' + style + '.mp4', { type: 'video/mp4' });
  } finally {
    encoder.delete();
  }
}
