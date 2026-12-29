import { Reminder } from './Reminder';
import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Compass,
  Heart,
  Layers,
  MapPin,
  Ticket,
  Trophy,
} from 'lucide-react';
import { goBack, navigate } from '../../app/nav';
import { getCity, getCountry } from '../../data/cities';
import { db } from '../../db/db';
import { Flag } from '../../components/Flag/Flag';
import { todayISO, stampDate } from '../../lib/date';
import {
  empty,
  add,
  ids,
  places,
  themes,
  startCup,
  question,
  nextQuestion,
  vote,
  answer,
  type Game,
} from './game';
import { Scene } from './Scene';
import s from './Explore.module.css';

type Page = 'home' | 'cup' | 'quiz' | 'cards';
const tabs = ['탐험 카드', '찜한 도시', '역대 우승'];
const name = (id: string) => getCity(id)!.name.ko;
const country = (id: string) => getCountry(getCity(id)!.country)!.name.ko;
const label = (id: string) => places[name(id)]?.[1] ?? getCity(id)!.name.local;
function Card({ id, tag }: { id: string; tag: string }) {
  const city = getCity(id)!;
  return (
    <div className={s.card}>
      <Scene id={id} />
      <div className={s.caption}>
        <small>{tag}</small>
        <strong>{name(id)}</strong>
        <span>
          <Flag code={city.country} size={16} visited alt="" />
          {country(id)}
        </span>
        <p>{label(id)}</p>
      </div>
    </div>
  );
}

export default function Explore() {
  const [page, setPage] = useState<Page>('home');
  const [tab, setTab] = useState(0);
  const [selected, select] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [today, setToday] = useState(todayISO);
  const root = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const state = useLiveQuery(
    async () => ((await db.settings.get('explore'))?.value as Game | undefined) ?? empty(),
    [],
  );
  const g = state ?? empty();
  const q = g.quiz,
    cup = g.cup;
  const cityId = q?.queue[0];
  const city = cityId ? getCity(cityId) : undefined;
  const champion = cup?.round.length === 1 ? cup.round[0] : undefined;
  const daily = g.day === today ? (g.daily?.length ?? 0) : 0;
  const list = [g.cards, g.favorites, g.winners][tab]!;
  function change(p: Page) {
    select('');
    setPage(p);
  }
  function back() {
    if (selected) select('');
    else if (page !== 'home') change('home');
    else goBack();
  }
  useEffect(() => {
    const timer = window.setInterval(() => setToday(todayISO()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    root.current?.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [page, selected, cityId, cup?.picks]);
  async function update(next: Game, p?: Page) {
    if (!state || busy) return;
    setBusy(true);
    setError('');
    try {
      await db.transaction('rw', db.settings, async () => {
        const current = (await db.settings.get('explore'))?.value as Game | undefined;
        if ((current?.revision ?? 0) !== g.revision) throw new Error('conflict');
        await db.settings.put({ key: 'explore', value: { ...next, revision: g.revision + 1 } });
      });
      if (p) change(p);
    } catch (e) {
      setError(
        e instanceof Error && e.message === 'conflict'
          ? '진행 상황이 바뀌었어요. 다시 선택해 주세요.'
          : '저장하지 못했어요. 저장 공간을 확인해 주세요.',
      );
    } finally {
      setBusy(false);
    }
  }
  function favorite(id: string) {
    const liked = g.favorites.includes(id);
    return (
      <button
        className={s.secondary}
        aria-pressed={liked}
        onClick={() =>
          update({ ...g, favorites: liked ? g.favorites.filter((x) => x !== id) : add(g.favorites, id) })
        }
      >
        <Heart size={17} fill={liked ? 'currentColor' : 'none'} />
        {liked ? '찜 해제' : '여행 후보로 찜'}
      </button>
    );
  }
  function detail(id: string) {
    return (
      <>
        <Card
          id={id}
          tag={
            g.winners.includes(id)
              ? 'CUP WINNER'
              : g.cards.includes(id)
                ? 'EXPLORER • ' + String(ids.indexOf(id) + 1).padStart(3, '0')
                : 'WISH LIST'
          }
        />
        <div className={s.actions}>
          {favorite(id)}
          <button className={s.secondary} onClick={() => navigate({ kind: 'city', id })}>
            <MapPin size={17} />
            도시 보기
          </button>
        </div>
      </>
    );
  }
  function album(n: number) {
    setTab(n);
    change('cards');
  }
  return (
    <main
      className={s.page}
      ref={root}
      onKeyDown={(e) => {
        if (e.key === 'Escape') back();
      }}
    >
      <div className={s.inner}>
        <header>
          <button onClick={back} aria-label="뒤로">
            <ArrowLeft />
          </button>
          <span>EURO PASSPORT</span>
          <button aria-label="찜한 도시 열기" onClick={() => album(1)}>
            <Heart size={20} />
            {g.favorites.length}
          </button>
        </header>
        <h1 tabIndex={-1} ref={title}>
          {selected
            ? name(selected)
            : { home: '오늘의 탐험', cup: '여행지 월드컵', quiz: '도시 퀴즈', cards: '내 탐험 수첩' }[page]}
        </h1>
        {error && <p role="alert">{error}</p>}
        {!state ? (
          <p>수첩을 여는 중…</p>
        ) : (
          <fieldset disabled={busy}>
            {selected ? (
              detail(selected)
            ) : (
              <>
                {page === 'home' && (
                  <>
                    <div className={s.goal}>
                      <span>{daily >= 3 ? '오늘의 탐험 완료!' : '오늘 세 도시의 카드를 받아 보세요'}</span>
                      <b>{Math.min(3, daily)} / 3</b>
                    </div>
                    <progress aria-label="오늘의 탐험" max={3} value={Math.min(3, daily)} />
                    <button className={s.hero} onClick={() => change('cup')}>
                      <Scene id={cup?.round[0] ?? ids.find((id) => name(id) === '루체른')!} />
                      <div>
                        <small>
                          <Trophy size={15} />
                          DESTINATION CUP
                        </small>
                        <strong>여행지 월드컵</strong>
                        <span>
                          {champion
                            ? name(champion) + ' 우승 · 결과 보기'
                            : cup
                              ? '이어서 선택하기 · ' + cup.picks + '/7'
                              : '여덟 도시 중 내 마음속 1위는?'}
                        </span>
                        <b>
                          {cup ? '다시 열기' : '대진표 고르기'}
                          <ArrowRight size={17} />
                        </b>
                      </div>
                    </button>
                    <button
                      className={s.tile}
                      onClick={() => (q ? change('quiz') : update({ ...g, quiz: question() }, 'quiz'))}
                    >
                      <i>
                        <Compass size={28} />
                      </i>
                      <div>
                        <strong>도시 퀴즈</strong>
                        <span>{q ? '이어서 풀기 · ' + q.count + '/5' : '다섯 문제로 떠나는 유럽 여행'}</span>
                      </div>
                      <ChevronRight />
                    </button>
                    <button className={s.tile} onClick={() => album(0)}>
                      <i>
                        <Layers size={26} />
                      </i>
                      <div>
                        <strong>
                          탐험 카드 · {g.cards.length}/{ids.length}
                        </strong>
                        <span>
                          찜한 도시 {g.favorites.length}곳 · 우승 도시 {g.winners.length}곳
                        </span>
                      </div>
                      <ChevronRight />
                    </button>
                    <p className={s.note}>
                      월드컵 우승과 퀴즈 정답으로 카드를 모아요. 탐험은 실제 방문 도장과 여권 점수에 영향을
                      주지 않아요.
                    </p>
                    <Reminder />
                    {g.cards.length > 0 && (
                      <>
                        <h2>최근에 모은 카드</h2>
                        <div className={s.grid}>
                          {g.cards.slice(0, 2).map((id) => (
                            <button key={id} onClick={() => select(id)}>
                              <Card id={id} tag="EXPLORE" />
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    <p className={s.note}>
                      이 기기에 자동 저장돼요. 카드·찜·우승 기록은 프로필에서 ZIP으로 백업할 수 있어요.
                    </p>
                  </>
                )}
                {page === 'cup' &&
                  (!cup ? (
                    <>
                      <p>더 가고 싶은 곳을 골라 보세요. 일곱 번 고르면 우승 도시가 탐험 카드가 돼요.</p>
                      {['모두 섞기', ...themes].map((t, j) => (
                        <button
                          key={t}
                          className={s.theme}
                          onClick={() => update({ ...g, cup: startCup(j - 1) })}
                        >
                          <Scene
                            id={ids.find((id) => name(id) === ['프라하', '파리', '베네치아', '체르마트'][j])!}
                          />
                          <strong>{t}</strong>
                          <small>8강</small>
                          <ChevronRight />
                        </button>
                      ))}
                    </>
                  ) : champion ? (
                    <>
                      <p role="status">
                        <Trophy size={18} /> 가장 가고 싶은 도시 · 우승 카드 보유
                      </p>
                      {detail(champion)}
                      <button className={s.primary} onClick={() => update({ ...g, cup: undefined })}>
                        다른 대진으로 다시 하기
                      </button>
                    </>
                  ) : (
                    <>
                      <div className={s.goal}>
                        <b>
                          {cup.picks < 4 ? '8강' : cup.picks < 6 ? '준결승' : '결승'} ·{' '}
                          {cup.theme === -1 ? '모두 섞기' : themes[cup.theme]}
                        </b>
                        <span>{cup.picks + 1} / 7</span>
                      </div>
                      <progress aria-label="월드컵 진행" max={7} value={cup.picks} />
                      <h2>둘 중 어디로 떠날까요?</h2>
                      <div className={s.grid}>
                        {cup.round.slice(0, 2).map((id) => (
                          <button key={id} onClick={() => update(vote(g, id, todayISO()))}>
                            <Card id={id} tag="EURO TRIP" />
                            <b className={s.pick}>여기로 갈래요</b>
                          </button>
                        ))}
                      </div>
                      <p className={s.note} aria-live="polite">
                        {cup.next.length
                          ? '다음 라운드 · ' + cup.next.map(name).join(' / ')
                          : '선택할 때마다 자동 저장돼요.'}
                      </p>
                      <button
                        className={s.secondary}
                        onClick={() => {
                          if (!cup.picks || window.confirm('진행 중인 대진표를 지우고 다시 고를까요?'))
                            void update({ ...g, cup: undefined });
                        }}
                      >
                        대진표 다시 고르기
                      </button>
                    </>
                  ))}
                {page === 'quiz' && q && city && (
                  <>
                    <div className={s.goal}>
                      <span>맞힌 문제 {q.correct}개</span>
                      <b>{q.count + Number(!q.answer)} / 5</b>
                    </div>
                    <progress aria-label="퀴즈 진행" max={5} value={q.count} />
                    <div className={s.ticket}>
                      <small>
                        <Ticket size={16} /> CITY QUIZ / {stampDate(today)}
                      </small>
                      <strong>{city.name.ko}</strong>
                      <span>{city.name.en}</span>
                      <p>어느 나라에 있는 도시일까요?</p>
                    </div>
                    <div className={s.grid}>
                      {q.choices.map((code) => (
                        <button
                          className={s.option}
                          key={code}
                          disabled={!!q.answer}
                          data-result={
                            q.answer
                              ? code === city.country
                                ? 'right'
                                : code === q.answer
                                  ? 'wrong'
                                  : ''
                              : ''
                          }
                          onClick={() => update(answer(g, code, todayISO()))}
                        >
                          <Flag code={code} size={21} visited alt="" />
                          {getCountry(code)?.name.ko}
                        </button>
                      ))}
                    </div>
                    {q.answer && (
                      <div className={s.result} role="status">
                        <strong>
                          {q.answer === city.country
                            ? '정답! 탐험 카드에 담았어요.'
                            : '정답은 ' + country(city.id) + ' · 세 문제 뒤에 다시 만나요.'}
                        </strong>
                        {q.count === 5 && <p>이번 라운드에서 5문제 중 {q.correct}문제를 맞혔어요.</p>}
                        <button className={s.primary} onClick={() => update({ ...g, quiz: nextQuestion(q) })}>
                          {q.count === 5 ? '다섯 문제 더 풀기' : '다음 문제'}
                          <ArrowRight size={18} />
                        </button>
                        <div className={s.actions}>
                          {favorite(city.id)}
                          <button className={s.secondary} onClick={() => album(0)}>
                            카드 보기
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
                {page === 'cards' && (
                  <>
                    <div className={s.tabs}>
                      {tabs.map((t, i) => (
                        <button aria-pressed={tab === i} key={t} onClick={() => setTab(i)}>
                          {t}
                        </button>
                      ))}
                    </div>
                    <p>
                      {tabs[tab]} {list.length}
                      {tab === 0 ? ' / ' + ids.length + '장' : '곳'}
                    </p>
                    {list.length === 0 ? (
                      <>
                        <p className={s.note}>
                          {
                            [
                              '퀴즈를 맞히거나 월드컵에서 우승한 도시가 여기에 모여요.',
                              '퀴즈와 월드컵에서 가고 싶은 도시에 하트를 눌러 보세요.',
                              '월드컵을 끝내면 우승한 도시를 모아 볼 수 있어요.',
                            ][tab]
                          }
                        </p>
                        <button className={s.primary} onClick={() => change('home')}>
                          탐험하러 가기
                        </button>
                      </>
                    ) : (
                      <div className={s.grid}>
                        {list.map((id) => (
                          <button key={id} onClick={() => select(id)}>
                            <Card
                              id={id}
                              tag={
                                tab === 1
                                  ? 'WISH LIST'
                                  : tab === 2
                                    ? 'WINNER'
                                    : 'NO. ' + String(ids.indexOf(id) + 1).padStart(3, '0')
                              }
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </fieldset>
        )}
      </div>
    </main>
  );
}
