import { useState } from 'react';
import { getCity } from '../../data/cities';
import { LockKeyhole, Sparkles, ChevronRight, ChartNoAxesColumn } from 'lucide-react';
import { themes, type Game } from './game';
import { landmark } from './landmarks';
import { editions, taste, styleOf } from './rewards';
import { Scene } from './Scene';
import s from './Explore.module.css';

export function Shortcuts({ g, open }: { g: Game; open: (p: 'rare' | 'taste') => void }) {
  const all = editions(g);
  return (
    <div className={s.shortcuts}>
      <button onClick={() => open('rare')}>
        <Sparkles size={18} />
        <span>희귀 카드</span>
        <strong>
          {all.filter((e) => e.unlocked).length} / {all.length}
        </strong>
      </button>
      <button onClick={() => open('taste')}>
        <ChartNoAxesColumn size={18} />
        <span>여행 취향</span>
        <strong>{taste(g).title}</strong>
      </button>
    </div>
  );
}
export function Rare({ g, show }: { g: Game; show: (id: string) => void }) {
  const all = editions(g);
  return (
    <>
      <p>
        기록이 쌓이면 특별판이 열려요. 일반 카드와 따로 모으며 기간 제한은 없어요. 월드컵에서 우승 도시를
        늘리거나 미수집 도시 퀴즈로 새 나라와 카드를 모아 보세요.
      </p>
      <div className={s.grid}>
        {all.map((e) => (
          <button key={e.id} className={s.foil} disabled={!e.unlocked} onClick={() => show(e.id)}>
            <small>✦ RARE 0{e.number}</small>
            <div>
              <Scene id={e.id} rare />
              {!e.unlocked && <LockKeyhole size={28} />}
            </div>
            <strong>{e.title}</strong>
            <span>{getCity(e.id)!.name.ko}</span>
            <progress aria-label={e.title} value={Math.min(e.count, e.target)} max={e.target} />
            <span>
              {e.goal} · {Math.min(e.count, e.target)}/{e.target}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
export function Taste({
  g,
  show,
  play,
  day,
}: {
  day: string;
  g: Game;
  show: (id: string) => void;
  play: () => void;
}) {
  const [batch, setBatch] = useState(0);
  const t = taste(g, day, batch);
  return (
    <>
      <div className={s.analysis}>
        <small>TRAVEL PROFILE</small>
        <h2>{t.title}</h2>
        {t.total === 0 ? (
          <p>월드컵에서 우승 도시를 정하거나 마음에 드는 도시를 찜해 보세요.</p>
        ) : (
          <>
            <p>
              우승 {g.winners.length}곳과 찜 {g.favorites.length}곳으로 본 여행 취향이에요.{' '}
              {t.top.length > 1
                ? '여러 취향이 공동 1위예요.'
                : themes[t.top[0]!] + ' 테마를 가장 많이 골랐어요.'}
            </p>
            {themes.map((v, i) => (
              <div key={v}>
                <div className={s.goal}>
                  {v}
                  <b>{t.points[i]}점</b>
                </div>
                <progress aria-label={v} max={t.total} value={t.points[i]} />
              </div>
            ))}
          </>
        )}
      </div>
      <p className={s.note}>
        도시별로 우승 2점, 찜 1점을 더해요. 같은 도시가 여러 번 우승해도 한 번만 세요. 퀴즈 정답과 실제 방문은
        점수에 들어가지 않아요.
      </p>
      {t.suggestions.length > 0 && (
        <>
          <h2>다음에 가볼 만한 곳</h2>
          <p>
            매주 월요일 내 취향에 맞는 도시를 추천해요. 찜과 우승 도시는 빼고 미수집 도시와 다양한 나라를
            우선해요.
          </p>
          {t.suggestions.map((c) => (
            <button key={c.id} className={s.theme} onClick={() => show(c.id)}>
              <Scene id={c.id} />
              <div>
                <b>
                  {c.name.ko} · {themes[styleOf(c.id)]}
                </b>
                <p>
                  {landmark(c.id)[1]} · {g.cards.includes(c.id) ? '소장 중' : '미수집'}
                </p>
              </div>
              <ChevronRight />
            </button>
          ))}
          {t.more && (
            <button className={s.secondary} onClick={() => setBatch(batch + 1)}>
              다른 추천 보기
            </button>
          )}
        </>
      )}
      <button className={s.primary} onClick={play}>
        여행지 월드컵 열기
      </button>
    </>
  );
}
