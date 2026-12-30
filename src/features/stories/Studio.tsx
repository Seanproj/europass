import { PollButton } from '../polls/Poll';
import { preparePhoto } from './framing';
import { PhotoFrame } from './PhotoFrame';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowUp, Check, Download, Film, Pause, Play, Share2, X } from 'lucide-react';
import { Dialog } from '../../components/Dialog/Dialog';
import ui from '../../components/Dialog/ui.module.css';
import { CITIES, COUNTRIES, getCity, getCountry } from '../../data/cities';
import { db } from '../../db/db';
import type { Visit } from '../../db/types';
import { Scene } from '../explore/Scene';
import { landmarks } from '../explore/landmarks';
import { empty, type Game } from '../explore/game';
import { buildIndex, searchCities } from '../checkin/search';
import { shareOrDownload, canShareFiles } from '../share/share';
import { historyStops, summary, styles, suggestions, art, type Story, type Stop, type Style } from './story';
import { paint } from './paint';
import { exportVideo, pictures, EffectError } from './video';
import s from './Story.module.css';

type Props = { first?: string; close: () => void };
const index = buildIndex(CITIES, COUNTRIES);
export default function Studio({ first, close }: Props) {
  const data = useLiveQuery(
    async () => ({
      visits: await db.visits.toArray(),
      game: ((await db.settings.get('explore'))?.value as Game | undefined) ?? empty(),
    }),
    [],
  );
  return (
    <div onKeyDown={(e) => e.stopPropagation()}>
      {data ? (
        <Editor first={first} close={close} {...data} />
      ) : (
        <Dialog open title="여행 영상" onClose={close}>
          기록을 불러오는 중…
        </Dialog>
      )}
    </div>
  );
}
function Preview({ story, images }: { story: Story; images: HTMLImageElement[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(false);
  const position = useRef(5.5);
  const [pos, setPos] = useState(5.5);
  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!;
    let frame = 0,
      stopped = false;
    let start = performance.now();
    let previous = start - 50;
    function draw(now: number) {
      if (stopped) return;
      if (playing && now - previous < 1000 / 24) {
        frame = requestAnimationFrame(draw);
        return;
      }
      previous = now;
      const sec = playing ? (position.current + (now - start) / 1000) % 15 : pos;
      start = now;
      position.current = sec;
      paint(ctx, story, images, sec);
      if (playing) frame = requestAnimationFrame(draw);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!playing || stopped) return;
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) {
        start = performance.now();
        frame = requestAnimationFrame(draw);
      }
    });
    observer.observe(canvas.current!);
    draw(start);
    if (!playing) void document.fonts.ready.then(() => draw(start));
    return () => {
      observer.disconnect();
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }, [story, images, pos, playing]);
  return (
    <div className={s.preview}>
      <canvas width={720} height={1280} ref={canvas} aria-label="여행 영상 미리보기" />
      <button
        type="button"
        className={ui.button}
        onClick={() => {
          if (playing) setPos(position.current);
          setPlaying(!playing);
        }}
      >
        {playing ? <Pause size={17} /> : <Play size={17} />} {playing ? '정지' : '재생'}
      </button>
      {!playing && (
        <button
          type="button"
          className={ui.button}
          onClick={() => {
            position.current = 0;
            setPlaying(true);
          }}
        >
          처음부터 보기
        </button>
      )}
      {!playing && (
        <input
          type="range"
          min="0"
          max="15"
          step=".1"
          aria-label="미리보기 시간"
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
        />
      )}
    </div>
  );
}
function Editor({ first, close, visits, game }: Props & { visits: Visit[]; game: Game }) {
  const options = suggestions(game, first);
  const history = useMemo(() => historyStops(visits), [visits]);
  const [style, setStyle] = useState<Style>('Dream-Trip');
  const [year, setYear] = useState('');
  const [title, setTitle] = useState('');
  const postcards = useRef<HTMLDivElement>(null);
  const [hd, setHD] = useState(false);
  const [sound, setSound] = useState(true);
  const [replaceId, setReplaceId] = useState('');
  const [query, search] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<number>();
  const [file, setFile] = useState<File>();
  const [notice, setNotice] = useState('');
  const [url, setUrl] = useState('');
  const job = useRef<AbortController | null>(null);
  const [dream, setDream] = useState<Stop[]>(() =>
    options.slice(0, 3).map((id) => ({ city: getCity(id)!, caption: '' })),
  );
  const [past, setPast] = useState<Stop[]>(() =>
    [...new Set([...history].reverse().map((x) => x.city.id))]
      .slice(0, 3)
      .reverse()
      .map((id) => history.findLast((x) => x.city.id === id)!),
  );
  const isDream = style === 'Dream-Trip',
    film = style === 'Cinematic-Journey',
    wrap = style === 'Travel-Wrapped';
  const setStops = isDream ? setDream : setPast;
  const stops = useMemo<Stop[]>(
    () => (wrap ? historyStops(visits, year) : isDream ? dream : past),
    [wrap, year, isDream, past, visits, dream],
  );
  const totals = useMemo(() => summary(stops), [stops]);
  const story = useMemo(
    () => ({ style, year, title: title.trim(), stops, totals }),
    [style, year, title, stops, totals],
  );
  const ready = !!stops.length && (!film || stops.every((x) => x.photo));
  const [assets, setAssets] = useState<{ key: string; images: HTMLImageElement[] }>();
  const [failed, setFailed] = useState(false);
  const [reload, retry] = useState(0);

  const key = wrap ? style : style + stops.map((x) => x.city.id).join(',');
  useEffect(() => {
    let alive = true;
    if (ready && assets?.key !== key) {
      const cards = new Map<string, string>();
      postcards.current?.querySelectorAll('svg').forEach((svg) => {
        const clone = svg.cloneNode(true) as SVGSVGElement;
        clone.setAttribute('width', '960');
        clone.setAttribute('height', '594');
        cards.set(svg.parentElement!.dataset.city!, new XMLSerializer().serializeToString(clone));
      });
      void pictures(story, cards)
        .then((images) => {
          if (alive) {
            setAssets({ key, images });
            setFailed(false);
          }
        })
        .catch(() => {
          if (alive) setFailed(true);
        });
    }
    return () => {
      alive = false;
    };
  }, [story, ready, key, reload, assets]);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  const images = ready && assets?.key === key ? assets.images : undefined;
  const [dirty, setDirty] = useState(false);
  const guard = dirty || progress !== undefined;
  const promptText = '화면을 닫으면 편집 중인 영상이 사라져요. 닫을까요?';
  useEffect(() => {
    if (!guard) return;
    const url = location.href;
    const depth = window.history.state?.depth ?? 0;
    function back(event: PopStateEvent) {
      if (location.href === url || window.confirm(promptText)) return;
      event.stopImmediatePropagation();
      window.history.go((event.state?.depth ?? 0) < depth ? 1 : -1);
    }
    function unload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('popstate', back, true);
    window.addEventListener('beforeunload', unload);
    return () => {
      window.removeEventListener('popstate', back, true);
      window.removeEventListener('beforeunload', unload);
    };
  }, [guard]);
  function resetPicker() {
    setReplaceId('');
    search('');
  }
  function change(next: Stop[]) {
    resetPicker();
    setDirty(true);
    setStops(next);
    setError('');
    setAssets(undefined);
    setFailed(false);
  }
  function update(i: number, values: Partial<Stop>) {
    setDirty(true);
    const next = stops.map((a, k) => (i === k ? { ...a, ...values } : a));
    if ('photo' in values) change(next);
    else setStops(next);
  }
  async function photo(i: number, blob: Blob) {
    setLoading(true);
    setError('');
    try {
      update(i, await preparePhoto(blob));
    } catch {
      setError('이 사진을 읽지 못했어요. JPG 또는 PNG로 다시 선택해 주세요.');
    } finally {
      setLoading(false);
    }
  }
  const [missingSound, setMissingSound] = useState(false);
  async function make(withSound = sound) {
    setMissingSound(false);
    if (!images || job.current) return;
    const controller = new AbortController();
    job.current = controller;
    setProgress(0);
    setError('');
    setNotice('');
    try {
      const result = await exportVideo(story, images, withSound, controller.signal, setProgress, hd);
      if (!controller.signal.aborted) {
        setUrl(URL.createObjectURL(result));
        setFile(result);
      }
    } catch (e) {
      if (!controller.signal.aborted && e instanceof EffectError) {
        setMissingSound(true);
        setError('효과음을 불러오지 못했어요.');
        return;
      }
      if (!controller.signal.aborted)
        setError('영상을 만들지 못했어요. 연결을 확인하고 고화질이나 효과음을 끈 뒤 다시 시도해 주세요.');
    } finally {
      job.current = null;
      setProgress(undefined);
    }
  }
  const full = stops.length >= 3;
  const ids = stops.map((x) => x.city.id);
  const choices = query.trim()
    ? searchCities(index, query, 10).map((h) => h.city.id)
    : [...new Set([...(isDream ? options : history.map((x) => x.city.id).reverse()), ...options])];
  const available = choices.filter((id) => !ids.includes(id)).slice(0, 6);
  const list = useMemo(() => new Map(history.map((x) => [x.city.id, x])), [history]);
  const target = stops.find((x) => x.city.id === replaceId);
  const picker = (
    <div className={s.picker}>
      {target && (
        <div className={s.row}>
          <b>{target.city.name.ko} 대신 갈 도시</b>
          <button aria-label="교체 취소" onClick={resetPicker}>
            <X size={18} />
          </button>
        </div>
      )}
      <input
        type="search"
        className={ui.input}
        aria-label="영상 도시 검색"
        placeholder="도시 또는 나라 검색"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {target && (
        <small>
          새 도시를 고르면 자막은 유지돼요.{target.photo ? ' 이 장면의 사진은 다시 골라 주세요.' : ''}
        </small>
      )}
      <div className={s.photos}>
        {available.map((id) => (
          <button
            className={ui.button}
            key={id}
            onClick={() => {
              const visit = isDream ? undefined : list.get(id);
              const city = {
                city: getCity(id)!,
                visitId: visit?.visitId,
                date: visit?.date,
                caption: target?.caption ?? '',
              };
              change(target ? stops.map((x) => (x === target ? city : x)) : [...stops, city]);
            }}
          >
            {target ? '교체 · ' : '+ '}
            {getCity(id)!.name.ko}
          </button>
        ))}
        {!available.length && '다른 도시를 검색해 주세요.'}
      </div>
    </div>
  );
  const actions = file ? (
    <>
      <button
        className={ui.button}
        onClick={() => {
          setFile(undefined);
          setUrl('');
        }}
      >
        다시 편집
      </button>
      <a
        href={url}
        download={file.name}
        onClick={() => setNotice('MP4 다운로드를 요청했어요.')}
        className={ui.primary}
      >
        <Download size={18} />
        MP4 저장
      </a>
      {canShareFiles(file) && (
        <button
          className={ui.primary}
          onClick={async () => {
            const result = await shareOrDownload(file, file.name, title || '나의 여행');
            setNotice(
              {
                shared: '기기 공유창에 영상을 전달했어요.',
                cancelled: '공유를 취소했어요. 완성한 영상은 그대로예요.',
                downloaded: '공유할 수 없어 MP4 다운로드를 요청했어요.',
              }[result],
            );
          }}
        >
          <Share2 size={18} />
          공유
        </button>
      )}
    </>
  ) : progress !== undefined ? (
    <button className={ui.button} onClick={() => job.current?.abort()}>
      만들기 취소
    </button>
  ) : (
    <button className={ui.primary} disabled={!images || loading || failed} onClick={() => void make()}>
      <Film size={18} />
      15초 영상 만들기
    </button>
  );
  return (
    <Dialog
      open
      title={file ? '내 여행 영상' : progress !== undefined ? '영상 만드는 중' : '나만의 여행 영상'}
      onClose={() => {
        if (!guard || window.confirm(promptText)) close();
      }}
      footer={actions}
    >
      {file ? (
        <div className={s.result}>
          {url && <video controls playsInline src={url} aria-label="완성된 영상" />}
          <p>
            {canShareFiles(file)
              ? '공유 목록에서 Instagram 또는 Threads를 선택하세요. 앱이 보이지 않으면 파일을 저장한 뒤 올려 주세요.'
              : 'MP4를 저장한 뒤 Instagram 또는 Threads에서 새 게시물을 열고 영상을 선택하세요.'}
          </p>
          {isDream && ids.length >= 2 && <PollButton initial={ids} story />}
          <details>
            <summary>영상 장면 확인 · {stops.length}곳</summary>
            {stops.map((stop, i) => (
              <p key={i}>
                {i + 1}. {stop.city.name.ko} {stop.date} {stop.caption}{' '}
                {film && stop.photo ? '· 사진 포함' : ''}
              </p>
            ))}
          </details>
          <small role="status">{notice}</small>
        </div>
      ) : progress !== undefined ? (
        <div className={s.result}>
          <progress aria-label="영상 생성 진행률" value={progress} max={100} />
          <p role="status">{progress}% · 이 화면을 열어 두세요.</p>
        </div>
      ) : (
        <fieldset
          onChangeCapture={(e) => {
            if (!(e.target instanceof HTMLInputElement) || !['range', 'search'].includes(e.target.type))
              setDirty(true);
          }}
          disabled={loading}
          className={s.edit}
        >
          <div className={s.top}>
            <div ref={postcards} hidden>
              {!wrap &&
                !film &&
                ids
                  .filter((id) => !art[id] && Object.hasOwn(landmarks, id))
                  .map((id) => (
                    <div key={id} data-city={id}>
                      <Scene id={id} />
                    </div>
                  ))}
            </div>
            <div className={s.styles}>
              {(Object.keys(styles) as Style[]).map((k) => (
                <button
                  type="button"
                  key={k}
                  aria-pressed={style === k}
                  onClick={() => {
                    if (style === k) return;
                    setDirty(true);
                    resetPicker();
                    setStyle(k);
                    search('');
                    setError('');
                    setFailed(false);
                  }}
                >
                  <b>
                    {styles[k][0]} {style === k && <Check size={16} />}
                  </b>
                  <small>{styles[k][1]}</small>
                </button>
              ))}
            </div>
            {failed ? (
              <button
                className={ui.button}
                onClick={() => {
                  setFailed(false);
                  retry((n) => n + 1);
                }}
              >
                소재 다시 받기
              </button>
            ) : images ? (
              <Preview story={story} images={images} />
            ) : (
              <p className={s.empty}>
                {!stops.length
                  ? wrap
                    ? '방문 도장을 찍으면 결산을 만들 수 있어요.'
                    : '아래에서 도시를 추가하세요.'
                  : !ready
                    ? '도시마다 사진을 한 장씩 골라 주세요.'
                    : '장면을 준비하고 있어요.'}
              </p>
            )}
          </div>
          {!wrap && stops.length > 0 && (
            <div className={s.route} aria-label="영상 도시 순서">
              {stops.map((stop, i) => (
                <span key={stop.city.id}>
                  {i + 1} · {stop.city.name.ko}
                </span>
              ))}
            </div>
          )}
          <input
            className={ui.input}
            aria-label="영상 제목"
            maxLength={24}
            placeholder="나만의 제목 입력 (선택)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {wrap ? (
            <>
              <select
                className={ui.input}
                aria-label="결산 연도"
                value={year}
                onChange={(e) => setYear(e.target.value)}
              >
                <option value="">전체 방문 기록</option>
                {[...new Set(history.map((x) => x.date.slice(0, 4)))].reverse().map((y) => (
                  <option key={y} value={y}>
                    {y}년
                  </option>
                ))}
              </select>
              <small>방문 도장 {stops.length}개 · 도시 사이의 직선거리 합계를 표시해요.</small>
            </>
          ) : (
            <>
              <b>
                {isDream ? '가고 싶은 곳' : '영상에 넣을 도시'} · {stops.length}/3
              </b>
              <small>
                {isDream
                  ? '우승·찜·탐험 카드와 추천 도시를 담았어요.'
                  : '최근 방문 도시부터 담았어요. 도시를 바꿔도 여권 기록은 그대로예요.'}{' '}
                {'교체할 도시를 고르거나 순서를 바꿀 수 있어요.'}
              </small>
              {stops.map(({ city, caption, photo: chosen, date, visitId, frame }, i) => {
                const days = history.filter((h) => h.city.id === city.id);
                const existing = visits.find((v) => v.id === visitId)?.photos[0];
                return (
                  <div className={s.stop} key={city.id}>
                    <div className={s.row}>
                      <b>
                        {i + 1}. {city.name.ko}
                      </b>
                      <small>{!isDream && date ? date : getCountry(city.country)?.name.ko}</small>
                      {i > 0 && (
                        <button
                          aria-label={city.name.ko + ' 위로'}
                          onClick={() => {
                            const a = [...stops];
                            a[i] = a[i - 1]!;
                            a[i - 1] = stops[i]!;
                            change(a);
                          }}
                        >
                          <ArrowUp size={18} />
                        </button>
                      )}
                      <button
                        aria-label={city.name.ko + ' 빼기'}
                        onClick={() => change(stops.filter((_, k) => i !== k))}
                      >
                        <X size={18} />
                      </button>
                    </div>
                    <button
                      className={s.swap}
                      aria-label={city.name.ko + ' 교체'}
                      aria-expanded={city.id === replaceId}
                      onClick={() => {
                        search('');
                        setReplaceId(city.id === replaceId ? '' : city.id);
                      }}
                    >
                      도시 교체
                    </button>
                    {city.id === replaceId && picker}
                    {film && days.length > 1 && (
                      <select
                        className={ui.input}
                        aria-label={city.name.ko + ' 방문일'}
                        value={visitId}
                        onChange={(e) => {
                          const visit = days.find((h) => h.visitId === e.target.value);
                          if (visit)
                            update(i, { visitId: visit.visitId, date: visit.date, photo: undefined });
                        }}
                      >
                        {days.map((h, n) => (
                          <option key={h.visitId} value={h.visitId}>
                            {h.date} · 방문 {n + 1}
                          </option>
                        ))}
                      </select>
                    )}
                    <input
                      className={ui.input}
                      aria-label={city.name.ko + ' 자막'}
                      maxLength={24}
                      placeholder="한 줄 자막 (선택)"
                      value={caption}
                      onChange={(e) => update(i, { caption: e.target.value })}
                    />
                    {film && (
                      <div className={s.photos}>
                        <label className={ui.button}>
                          {chosen ? '사진 변경' : '사진 선택'}
                          <input
                            type="file"
                            aria-label={city.name.ko + ' 사진'}
                            accept="image/*"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (f) void photo(i, f);
                            }}
                          />
                        </label>
                        {existing && (
                          <button className={ui.button} onClick={() => photo(i, existing)}>
                            방문 사진 사용
                          </button>
                        )}
                        {chosen && (
                          <button className={ui.button} onClick={() => update(i, { photo: undefined })}>
                            사진 빼기
                          </button>
                        )}
                      </div>
                    )}
                    {film && chosen && frame && (
                      <PhotoFrame
                        city={city.name.ko}
                        photo={chosen}
                        frame={frame}
                        change={(next) => update(i, { frame: next })}
                      />
                    )}
                  </div>
                );
              })}
              {!full && !target && picker}
              {isDream && ids.length >= 2 && <PollButton initial={ids} story />}
              {!film && ids.some((id) => !art[id]) && (
                <small>전용 모형이 없는 도시는 랜드마크 엽서나 여권으로 표시해요.</small>
              )}
            </>
          )}
          <label className={s.sound}>
            <input type="checkbox" checked={hd} onChange={(e) => setHD(e.target.checked)} />
            고화질 저장 (1080p)
          </label>
          <label className={s.sound}>
            <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} />
            저장할 영상에 효과음 넣기
          </label>
          <small>
            9:16 · {hd ? '1080p' : '720p'} MP4 · 기기에서만 제작합니다. 공유 전 영상에 담긴 날짜와 사진을
            확인하세요.
          </small>
        </fieldset>
      )}
      {error && <p role="alert">{error}</p>}
      {missingSound && (
        <button className={ui.button} disabled={!images || loading} onClick={() => void make(false)}>
          무음으로 계속
        </button>
      )}
    </Dialog>
  );
}
