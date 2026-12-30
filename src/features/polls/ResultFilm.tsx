import { useEffect, useRef, useState } from 'react';
import { Film } from 'lucide-react';
import { Scene } from '../explore/Scene';
import { landmarks } from '../explore/landmarks';
import { canShareFiles, shareOrDownload } from '../share/share';
import type { Result } from './api';
import s from './Poll.module.css';
import ui from '../../components/Dialog/ui.module.css';

export function ResultFilm({ data }: { data: Result }) {
  const ref = useRef<HTMLDivElement>(null);
  const job = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<number>();
  const [message, setMessage] = useState('');
  const [output, setOutput] = useState<{ file: File; url: string; key: string }>();
  const key = JSON.stringify(data.counts);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(
    () => () => {
      if (output) URL.revokeObjectURL(output.url);
    },
    [output],
  );
  async function make() {
    if (job.current) return;
    const controller = new AbortController();
    job.current = controller;
    setMessage('');
    setProgress(0);
    setOutput(undefined);
    try {
      const { makeResult } = await import('./film');
      controller.signal.throwIfAborted();
      const file = await makeResult(data, ref.current!, controller.signal, setProgress);
      if (!controller.signal.aborted) setOutput({ file, url: URL.createObjectURL(file), key });
    } catch {
      if (!controller.signal.aborted) setMessage('영상을 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      job.current = null;
      setProgress(undefined);
    }
  }
  const stale = output && key !== output.key;
  return (
    <div className={s.film}>
      <div hidden ref={ref}>
        {(data.cup?.seed ?? data.cities)
          .filter((id) => Object.hasOwn(landmarks, id))
          .map((id) => (
            <div key={id} data-city={id}>
              <Scene id={id} />
            </div>
          ))}
      </div>
      {progress !== undefined && (
        <>
          <progress aria-label="결과 영상 제작" max={100} value={progress} />
          <button className={ui.button} onClick={() => job.current?.abort()}>
            만들기 취소 · {progress}%
          </button>
        </>
      )}
      {output && (
        <>
          <video aria-label="투표 결과 영상" src={output.url} controls playsInline />
          {stale ? (
            <small>표가 바뀌었어요. 최신 결과로 다시 만들어 주세요.</small>
          ) : (
            <div className={s.row}>
              <a className={ui.primary} href={output.url} download={output.file.name}>
                결과 MP4 저장
              </a>
              {canShareFiles(output.file) && (
                <button
                  className={ui.button}
                  onClick={async () => {
                    const result = await shareOrDownload(output.file, output.file.name, '우리의 여행지');
                    setMessage(
                      {
                        shared: '공유창에 전달했어요.',
                        cancelled: '공유를 취소했어요.',
                        downloaded: '다운로드를 요청했어요.',
                      }[result],
                    );
                  }}
                >
                  영상 공유
                </button>
              )}
            </div>
          )}
        </>
      )}
      {progress === undefined && (!output || stale) && (
        <button className={ui.button} onClick={make}>
          <Film size={18} />
          {stale ? '최신 결과로 다시 만들기' : '15초 결과 영상 만들기'}
        </button>
      )}
      {message && <small role="status">{message}</small>}
    </div>
  );
}
