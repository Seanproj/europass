export type Framing = { fit: boolean; x: number; y: number };

export function defaultFrame(width: number, height: number): Framing {
  const ratio = width / height;
  return { fit: ratio > 0.85 || ratio < 0.44, x: 0.5, y: 0.5 };
}

// 영상은 720 × 1280 좌표계. 전체 보기에서는 위아래 레터박스와 중앙 제목을 피한다.
export function photoRect(w: number, h: number, frame: Framing, t: number) {
  const scale = frame.fit ? Math.min(720 / w, 1096 / h) : Math.max(720 / w, 1096 / h) * (1 + 0.12 * t);
  const width = w * scale,
    height = h * scale;
  return {
    width,
    height,
    left: (720 - width) * (frame.fit ? 0.5 : frame.x),
    top: frame.fit ? Math.max(92, 420 - height / 2) : 92 + (1096 - height) * frame.y,
  };
}

export async function preparePhoto(blob: Blob) {
  const src = URL.createObjectURL(blob);
  const image = new Image();
  const canvas = document.createElement('canvas');
  let bitmap: ImageBitmap | undefined;
  try {
    // 크기를 확인한 뒤 지원되는 브라우저에서는 디코딩할 때부터 축소한다.
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('photo'));
      image.src = src;
    });
    const { naturalWidth: w, naturalHeight: h } = image;
    const scale = Math.min(1, 1920 / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    if (scale < 1 && typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(blob, {
        resizeWidth: canvas.width,
        resizeHeight: canvas.height,
        resizeQuality: 'high',
        imageOrientation: 'from-image',
      }).catch(() => undefined);
    }
    canvas.getContext('2d')!.drawImage(bitmap ?? image, 0, 0, canvas.width, canvas.height);
    const photo = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.91));
    if (!photo) throw Error('photo');
    return { photo, frame: defaultFrame(w, h) };
  } finally {
    bitmap?.close();
    image.removeAttribute('src');
    URL.revokeObjectURL(src);
    canvas.width = canvas.height = 0;
  }
}
