import { createPortal } from 'react-dom';
import { useState, useRef, useEffectEvent, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Copy, Share2, RefreshCw, UsersRound, X } from 'lucide-react';
import { getCity, getCountry, CITIES, COUNTRIES } from '../../data/cities';
import { buildIndex, searchCities } from '../checkin/search';
import { Scene } from '../explore/Scene';
import { landmarks } from '../explore/landmarks';
import { Dialog } from '../../components/Dialog/Dialog';
import ui from '../../components/Dialog/ui.module.css';
import { type Result, type Room, Closed, linkFor, join, result, create, remove, forget, recent } from './api';
import s from './Poll.module.css';
const index = buildIndex(CITIES, COUNTRIES);
const name = (id: string) => getCity(id)!.name.ko;
const problem = '투표 서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.';

function Ballot({ id, back }: { id: string; back: () => void }) {
  const [room, setRoom] = useState<Room>();
  const [data, setData] = useState<Result>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [closed, setClosed] = useState(false);
  const [message, setMessage] = useState('');
  const link = linkFor(id);
  async function refresh(action: 'read' | 'vote' | 'undo' | 'delete' = 'read', choice = '') {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const current = room ?? (await join(id));
      setRoom(current);
      if (action === 'delete') {
        await remove(current);
        back();
        return;
      }
      const voter = current.voter;
      const response = await result(
        action === 'vote' ? { action, id, voter, choice } : { action, id, voter },
      );
      setData(response);
      setError('');
      if (action === 'vote') setMessage(name(choice) + '에 투표했어요.');
      if (action === 'undo') setMessage('내 표를 취소했어요.');
    } catch (e) {
      if (e instanceof Closed) {
        setClosed(true);
        await forget(id).catch(() => undefined);
      } else setError(problem);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const autoRefresh = useEffectEvent(() => void refresh());
  useEffect(() => {
    if (closed) return;
    const read = () => {
      if (!document.hidden) autoRefresh();
    };
    read();
    const timer = window.setInterval(read, 15000);
    document.addEventListener('visibilitychange', read);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', read);
    };
  }, [id, closed]);
  if (closed)
    return (
      <>
        <p role="status">종료됐거나 찾을 수 없는 투표예요.</p>
        <button className={ui.button} onClick={back}>
          새 투표 만들기
        </button>
      </>
    );
  const total = data?.counts.reduce((sum, n) => sum + n, 0) ?? 0;
  const high = data ? Math.max(...data.counts) : 0;
  const leaders = data?.cities.filter((_, i) => data.counts[i] === high) ?? [];
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p>여행 후보를 불러오는 중…</p>}
      {data && room && (
        <>
          <div className={s.ticket}>
            <small>GROUP TRIP / {total}표</small>
            <strong>
              {!total
                ? '같이 어디로 갈까요?'
                : leaders.length > 1
                  ? '공동 1위 · ' + leaders.map(name).join(' · ')
                  : '현재 1위 · ' + name(leaders[0]!)}
            </strong>
            <span>
              {data.mine
                ? '다른 도시를 누르면 내 표가 옮겨져요.'
                : '가장 가고 싶은 도시 한 곳을 눌러 주세요.'}
            </span>
          </div>
          {data.cities.map((city, i) => {
            const n = data.counts[i]!,
              mine = city === data.mine;
            return (
              <button
                key={city}
                className={s.city}
                aria-pressed={mine}
                disabled={busy}
                onClick={() => {
                  if (!mine) void refresh('vote', city);
                }}
              >
                {Object.hasOwn(landmarks, city) ? (
                  <Scene id={city} />
                ) : (
                  <b className={s.code}>{getCity(city)!.country}</b>
                )}
                <span>
                  <b>
                    {name(city)} {mine && <Check size={17} aria-label="내 선택" />}
                  </b>
                  <small>{getCountry(getCity(city)!.country)?.name.ko}</small>
                  <progress value={n} max={total || 1} aria-label={name(city) + ' 득표'} />
                </span>
                <b>{n}표</b>
              </button>
            );
          })}
          <div className={s.row}>
            <button
              className={ui.primary}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  setMessage('링크를 복사했어요. 친구에게 보내세요.');
                } catch {
                  setMessage('아래 링크를 길게 눌러 복사해 주세요.');
                }
              }}
            >
              <Copy size={16} />
              링크 복사
            </button>
            {typeof navigator.share === 'function' && (
              <button
                className={ui.button}
                onClick={async () => {
                  try {
                    await navigator.share({
                      title: '같이 어디로 갈까요?',
                      text: data.cities.map(name).join(' · ') + ' 중에 골라 주세요.',
                      url: link,
                    });
                  } catch (e) {
                    if ((e as Error).name !== 'AbortError') setMessage('링크를 복사해 보내 주세요.');
                  }
                }}
              >
                <Share2 size={16} />
                친구에게 공유
              </button>
            )}
          </div>
          <input
            aria-label="투표 링크"
            className={ui.input}
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
          />
          <span role="status">{message}</span>
          <small>
            링크를 가진 누구나 참여하고 결과를 볼 수 있어요. 브라우저별 한 표로 집계하며 15초마다 갱신해요.{' '}
            {new Date(data.expires).toLocaleDateString('ko-KR')} 종료
          </small>
        </>
      )}
      <div className={s.row}>
        <button className={ui.button} disabled={busy} onClick={() => refresh()}>
          <RefreshCw size={15} />
          새로고침
        </button>
        {data?.mine && (
          <button className={ui.button} disabled={busy} onClick={() => refresh('undo')}>
            내 투표 취소
          </button>
        )}
        {room?.owner && (
          <button
            className={ui.button}
            disabled={busy}
            onClick={() => {
              if (confirm('모든 표를 삭제하고 초대 링크를 종료할까요?')) void refresh('delete');
            }}
          >
            투표 삭제
          </button>
        )}
        <button className={ui.button} onClick={back}>
          투표 목록
        </button>
      </div>
    </>
  );
}
function Setup({ initial, open }: { initial: string[]; open: (id: string) => void }) {
  const [cities, set] = useState(() => [...new Set(initial.filter((x) => getCity(x)))].slice(0, 3));
  const [query, search] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saved = useLiveQuery(async () => (await recent()).filter((r) => r.expires > Date.now()), []) ?? [];
  const choices = (
    query.trim()
      ? searchCities(index, query, 12).map((x) => x.city.id)
      : ['fr-paris', 'it-rome', 'pt-lisbon', 'cz-prague', 'gb-london', 'it-venice']
  )
    .filter((x) => !cities.includes(x))
    .slice(0, 6);
  return (
    <>
      <div className={s.ticket}>
        <small>GROUP TRIP / {cities.length} OF 3</small>
        <strong>같이 어디로 갈까요?</strong>
        <span>도시 2~3곳을 고르고 친구에게 링크를 보내세요.</span>
      </div>
      <div className={s.row}>
        {cities.map((id) => (
          <button
            key={id}
            disabled={busy}
            className={ui.button}
            aria-label={name(id) + ' 제외'}
            onClick={() => set(cities.filter((c) => c !== id))}
          >
            {name(id)}
            <X size={15} />
          </button>
        ))}
      </div>
      {cities.length < 3 && (
        <>
          <input
            className={ui.input}
            type="search"
            aria-label="투표 후보 검색"
            placeholder="도시 또는 나라 검색"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div className={s.row}>
            {choices.map((id) => (
              <button
                className={ui.button}
                disabled={busy}
                key={id}
                onClick={() => {
                  set([...cities, id]);
                  search('');
                }}
              >
                + {name(id)}
              </button>
            ))}
            {!choices.length && '다른 도시를 검색해 주세요.'}
          </div>
        </>
      )}
      <small>
        후보와 익명 투표 정보는 별도 서버에 저장되고 30일 동안 참여할 수 있어요. 사진·날짜·메모·영상 제목은
        보내지 않아요. 링크를 받은 사람은 누구나 결과를 볼 수 있어요.
      </small>
      <button
        className={ui.primary}
        disabled={busy || cities.length < 2}
        onClick={async () => {
          setBusy(true);
          try {
            const room = await create(cities);
            open(room.id);
          } catch {
            setError(problem);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? '만드는 중…' : '투표 링크 만들기'}
      </button>
      {error && <p role="alert">{error}</p>}
      {saved.length > 0 && (
        <>
          <b>최근 투표</b>
          {saved.map((r) => (
            <button key={r.id} className={ui.button} onClick={() => open(r.id)}>
              {r.owner ? '내가 만든' : '참여 링크'} · {r.cities.map(name).join(' / ')}
            </button>
          ))}
        </>
      )}
    </>
  );
}
export function Poll({
  initial = [],
  invite,
  close,
}: {
  initial?: string[];
  invite?: string;
  close: () => void;
}) {
  const [id, open] = useState(invite);
  return createPortal(
    <Dialog open title="친구와 여행지 투표" onClose={close}>
      <div className={s.body}>
        {id ? (
          <Ballot id={id} key={id} back={() => open(undefined)} />
        ) : (
          <Setup initial={initial} open={open} />
        )}
      </div>
    </Dialog>,
    document.body,
  );
}
export function PollButton({ initial, story = false }: { initial: string[]; story?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={story ? ui.button : s.launch} onClick={() => setOpen(true)}>
        <UsersRound size={20} />
        {story ? '이 도시들로 친구 투표' : '친구와 여행지 투표'}
      </button>
      {open && <Poll initial={initial} close={() => setOpen(false)} />}
    </>
  );
}
