import { useEffect, useRef } from 'react';
import { drawPhoto } from './paint';
import type { Framing } from './framing';
import s from './Story.module.css';

export function PhotoFrame({
  city,
  photo,
  frame,
  change,
}: {
  city: string;
  photo: Blob;
  frame: Framing;
  change: (frame: Framing) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    const src = URL.createObjectURL(photo);
    const el = new Image();
    el.src = src;
    image.current = el;
    return () => {
      URL.revokeObjectURL(src);
      image.current = null;
    };
  }, [photo]);
  useEffect(() => {
    const img = image.current!;
    function preview() {
      const c = canvas.current!.getContext('2d')!;
      c.setTransform(0.25, 0, 0, 0.25, 0, 0);
      drawPhoto(c, img, 0.5, frame);
    }
    if (img.complete && img.naturalWidth) preview();
    else img.onload = preview;
    return () => {
      img.onload = null;
    };
  }, [photo, frame]);
  return (
    <div className={s.framing}>
      <canvas ref={canvas} width={180} height={320} aria-label={city + ' 사진 구도 미리보기'} />
      <div>
        <div className={s.modes}>
          {[true, false].map((fit) => (
            <button
              type="button"
              key={String(fit)}
              aria-pressed={frame.fit === fit}
              onClick={() => change({ ...frame, fit })}
            >
              {fit ? '전체 보기' : '화면 채우기'}
            </button>
          ))}
        </div>
        {frame.fit ? (
          <small>사진 전체를 보여주고 여백에 같은 사진을 어둡게 깔아요.</small>
        ) : (
          <>
            {(['x', 'y'] as const).map((axis) => (
              <label key={axis}>
                {axis === 'x' ? '좌우' : '상하'}
                <input
                  aria-label={city + (axis === 'x' ? ' 좌우 초점' : ' 상하 초점')}
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(frame[axis] * 100)}
                  onChange={(e) => change({ ...frame, [axis]: Number(e.target.value) / 100 })}
                />
              </label>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
