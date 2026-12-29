import { lazy, Suspense, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clapperboard, ChevronRight } from 'lucide-react';
import s from './Story.module.css';
const Studio = lazy(() => import('./Studio'));
export function StoryButton({ first }: { first?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={s.launch} onClick={() => setOpen(true)}>
        <Clapperboard aria-hidden />
        <span>
          나만의 여행 영상 만들기<small>드림 트립 외 3가지 스타일 · 15초</small>
        </span>
        <ChevronRight aria-hidden />
      </button>
      {open &&
        createPortal(
          <Suspense fallback={<div role="status">영상 도구를 여는 중…</div>}>
            <Studio first={first} close={() => setOpen(false)} />
          </Suspense>,
          document.body,
        )}
    </>
  );
}
