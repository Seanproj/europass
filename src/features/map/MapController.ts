import type { GeoJSONSource, LngLatBoundsLike } from 'maplibre-gl';
import { LngLatBounds, MapLibreMap } from './maplibre';
import type { SnapshotRequest } from './snapshot';
import type { StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import { CITIES, getCity } from '../../data/cities';
import type { Bbox, City, Region } from '../../data/types';
import { CITY_DOT_LAYERS, CITY_SOURCE, HOME_ICON, cityLayers, citySourceData } from './cities/layers';
import { renderHomeIcon } from './cities/homeIcon';
import { FogLayer, type Hole } from './fog/FogLayer';
import { drawLenses, type LensItem } from './lens/drawLenses';
import { LensSnapshotter, maskLens, type LensResult } from './lens/snapshots';
import {
  PUZZLE_REGIONS_SOURCE,
  PUZZLE_SOURCE,
  emptyFilter,
  paintedFilter,
  puzzleLayers,
} from './puzzle/layers';
import {
  countryProgress,
  newlyCompleted,
  paintedRegions,
  puzzleSourceData,
  type CountryProgress,
  type FlagCollection,
} from './puzzle/puzzle';
import {
  STAMP_SIZE,
  holeRadiusPx,
  lensMix,
  lensOpacity,
  lensRadius,
  lensRadiusAt,
  openProgress,
} from './radius';
import { declutterLenses } from './lens/declutter';
import { drawStamp } from '../../components/Stamp/drawStamp';
import { ATTRIBUTION, LOCAL_IDEOGRAPH_FONT, fallbackStyle, isBoundaryLayer, themeStyle } from './style';
import type { Circle } from './tags/collision';
import type { MapTokens } from './tokens';

/** 첫 화면: 유럽 전체. 세로 화면은 너비가 기준이 되므로 남쪽을 더 넣어 시트 위로 유럽이 오게 */
export function europeBounds(portrait: boolean): LngLatBoundsLike {
  return portrait
    ? [
        [-10, 36],
        [30, 62],
      ]
    : [
        [-11, 35],
        [32, 70],
      ];
}
/** 유럽 밖으로는 못 나가게 */
const MAX_BOUNDS: LngLatBoundsLike = [
  [-45, 22],
  [65, 78],
];

export interface MapData {
  regions: Region[];
  bboxes: Record<string, Bbox>;
  flag: FlagCollection;
  outlines?: import('geojson').FeatureCollection;
}

export type MapSelection = { kind: 'city'; id: string } | { kind: 'country'; code: string };

export interface FrameInfo {
  zoom: number;
  lenses: Circle[];
}

interface Options {
  container: HTMLElement;
  overlay: HTMLCanvasElement;
  base: StyleSpecification | null;
  data: MapData;
  tokens: MapTokens;
  onSelect: (s: MapSelection) => void;
  onFrame: (f: FrameInfo) => void;
  /** 지도 타일을 받지 못했을 때 (오프라인, 서버 오류) */
  onTileError?: () => void;
}

const APPEAR_MS = 400;
const FLASH_MS = 900;

/**
 * 지도 한 개를 만들고 안개·국기 퍼즐·렌즈·도시 마커를 관리한다.
 * React는 방문 기록과 테마가 바뀔 때만 set*을 부르고, 매 프레임 일은 여기서 한다.
 */
export class MapController {
  readonly map: MapLibreMap;
  private tokens: MapTokens;
  private visits = new Map<string, number>();
  private visited: City[] = [];
  private homeId: string | undefined;
  private painted = new Set<string>();
  private progress = new Map<string, CountryProgress>();
  private openedAt = new Map<string, number>();
  private pendingReveal = new Set<string>();
  private initialized = false;
  private featureIdsByRegion = new Map<string, number[]>();
  private lensSources = new Map<string, LensResult>();
  private lensMasks = new Map<string, HTMLCanvasElement>();
  /** 유럽 전체 줌에서 그릴 도시별 가장 최근 도장 */
  private stamps = new Map<string, { id: string; date: string; nth: number }>();
  private stampImages = new Map<string, HTMLCanvasElement>();
  private lastLenses: { cityId: string; c: Circle }[] = [];
  private snapshotter: LensSnapshotter;
  private destroyed = false;
  private snapshotQueue: Promise<void> = Promise.resolve();

  constructor(private opts: Options) {
    this.tokens = opts.tokens;
    opts.data.flag.features.forEach((f, i) => {
      const list = this.featureIdsByRegion.get(f.properties.regionId) ?? [];
      list.push(i);
      this.featureIdsByRegion.set(f.properties.regionId, list);
    });

    this.map = new MapLibreMap({
      container: opts.container,
      style: this.styleFor(this.tokens),
      bounds: europeBounds(opts.container.clientHeight > opts.container.clientWidth),
      fitBoundsOptions: { padding: { top: 70, bottom: 170, left: 16, right: 16 } },
      maxBounds: MAX_BOUNDS,
      minZoom: 1.5,
      maxZoom: 16,
      maxPitch: 0,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      renderWorldCopies: false,
      localIdeographFontFamily: LOCAL_IDEOGRAPH_FONT,
      attributionControl: { compact: true, customAttribution: opts.base ? undefined : ATTRIBUTION },
    });
    // 출처 표기는 접힌 (i) 버튼으로 시작 (MapLibre는 처음에 펼쳐 둔다). 만들자마자 접어서 펼친 글자가 잠깐도 보이지 않게
    // MapLibre가 시작할 때 몇 번 다시 펼치므로, 사용자가 (i)를 눌러 연 경우(data-user-open)에만 펼쳐 보이게 한다 (MapView.module.css)
    const attrib = opts.container.querySelector<HTMLElement>('.maplibregl-ctrl-attrib');
    const collapse = () => attrib?.classList.remove('maplibregl-compact-show');
    collapse();
    this.map.once('load', collapse);
    attrib?.querySelector('.maplibregl-ctrl-attrib-button')?.addEventListener('click', () => {
      // MapLibre가 먼저 열고 닫은 뒤에 불린다
      if (attrib.classList.contains('maplibregl-compact-show')) attrib.dataset.userOpen = 'true';
      else delete attrib.dataset.userOpen;
    });
    this.map.touchZoomRotate.disableRotation();
    this.map.keyboard.disableRotation();

    this.map.on('style.load', () => void this.install());
    this.map.on('render', () => this.frame());
    // 타일 요청 실패 (MapLibre는 다음에 다시 시도한다). 앱은 안내만 한다
    this.map.on('error', (e) => {
      if ((e as { sourceId?: string; tile?: unknown }).tile) opts.onTileError?.();
    });
    this.map.on('click', (e) => this.handleClick(e.point));
    this.map.on('mousemove', (e) => {
      this.map.getCanvas().style.cursor = this.hitTest(e.point) ? 'pointer' : '';
    });

    this.snapshotter = new LensSnapshotter(
      () => ({
        style: opts.base ? themeStyle(opts.base, this.tokens, true) : null,
        theme: this.tokens.theme,
      }),
      (cityId, theme, result) => {
        if (this.destroyed || theme !== this.tokens.theme) return;
        this.lensSources.set(cityId, result);
        this.map.triggerRepaint();
      },
    );
  }

  destroy() {
    this.destroyed = true;
    this.snapshotter.destroy();
    this.map.remove();
  }

  // ── 외부에서 부르는 갱신 ──────────────────────────────

  /** 도시별 가장 최근 방문 (유럽 전체 줌의 도장 배지) */
  setStamps(stamps: Map<string, { id: string; date: string; nth: number }>) {
    this.stamps = stamps;
    this.map.triggerRepaint();
  }

  setVisits(counts: Map<string, number>) {
    const now = performance.now();
    if (this.initialized) {
      for (const id of counts.keys()) if (!this.visits.has(id)) this.openedAt.set(id, now);
    }
    this.visits = counts;
    this.visited = [...counts.keys()].map(getCity).filter((c): c is City => !!c);

    const prevPainted = this.painted;
    const prevProgress = this.progress;
    this.painted = paintedRegions(counts.keys(), getCity);
    this.progress = countryProgress(this.painted, this.opts.data.regions);
    if (this.initialized) {
      const fresh = [...this.painted].filter((r) => !prevPainted.has(r));
      this.animateAppear(fresh);
      for (const code of newlyCompleted(prevProgress, this.progress)) this.animateFlash(code);
    }
    this.initialized = true;
    for (const c of this.visited) this.snapshotter.request({ cityId: c.id, lon: c.lon, lat: c.lat });
    this.applyData();
  }

  setHome(id: string | undefined) {
    this.homeId = id;
    this.applyData();
  }

  setTokens(tokens: MapTokens) {
    const themeChanged = tokens.theme !== this.tokens.theme;
    this.tokens = tokens;
    this.lensMasks.clear();
    this.stampImages.clear();
    if (themeChanged) {
      this.lensSources.clear();
      for (const c of this.visited) this.snapshotter.request({ cityId: c.id, lon: c.lon, lat: c.lat });
    }
    // 스타일을 통째로 바꾸고 style.load에서 우리 레이어를 다시 얹는다
    this.map.setStyle(this.styleFor(tokens), { diff: false });
  }

  /**
   * 공유 카드용 스냅샷: 방문한 도시가 카드의 보이는 영역에 들어오게 카메라를 잠깐 옮겨
   * 타일이 다 온 뒤 지도 + 렌즈 오버레이를 한 장으로 합치고, 카메라를 되돌린다.
   * 'render' 이벤트 안에서 바로 복사하므로 preserveDrawingBuffer 없이도 그림이 남아 있다
   */
  snapshot(req: SnapshotRequest): Promise<HTMLCanvasElement | null> {
    // 한 번에 하나씩 (겹치면 카메라 되돌리기가 꼬인다)
    const run = this.snapshotQueue.then(() => this.takeSnapshot(req));
    this.snapshotQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async takeSnapshot(req: SnapshotRequest): Promise<HTMLCanvasElement | null> {
    const map = this.map;
    const el = map.getContainer();
    const W = el.clientWidth;
    const H = el.clientHeight;
    if (!W || !H) return null;
    let cw = W;
    let ch = W / req.aspect;
    if (ch > H) {
      ch = H;
      cw = H * req.aspect;
    }
    const cx = (W - cw) / 2;
    const cy = (H - ch) / 2;
    const m = Math.min(cw, ch) * 0.08;
    // 위쪽은 렌즈와 도시명 태그가 점 위로 솟으니 더 비운다
    const padding = {
      left: cx + m,
      right: W - cx - cw + m,
      top: cy + m + 48,
      bottom: H - (cy + ch * req.visible) + m,
    };

    const prev = { center: map.getCenter(), zoom: map.getZoom() };
    // 아래 판이 덮는 만큼 여백을 크게 주면 maxBounds가 줌을 당겨 버리므로 잠깐 푼다.
    // 방문 도시가 넓게 퍼져 있으면 평소 최소 줌보다 더 멀리서 봐야 한다
    const maxBounds = map.getMaxBounds();
    const minZoom = map.getMinZoom();
    map.setMaxBounds(null);
    map.setMinZoom(0);
    const bounds = new LngLatBounds();
    for (const c of this.visited) bounds.extend([c.lon, c.lat]);
    if (this.visited.length === 0) map.fitBounds(europeBounds(false), { padding, animate: false });
    else {
      // 도시 한 곳뿐이어도 너무 확대되지 않게
      map.fitBounds(bounds, { padding, animate: false, maxZoom: 6 });
    }
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 8_000);
      map.once('idle', () => {
        clearTimeout(timer);
        resolve();
      });
      map.triggerRepaint();
    });
    const out = await new Promise<HTMLCanvasElement>((resolve) => {
      map.once('render', () => {
        const src = map.getCanvas();
        const k = src.width / W;
        const c = document.createElement('canvas');
        c.width = Math.round(cw * k);
        c.height = Math.round(ch * k);
        const g = c.getContext('2d')!;
        g.drawImage(src, cx * k, cy * k, cw * k, ch * k, 0, 0, c.width, c.height);
        const ov = this.opts.overlay;
        const ok = ov.width / W;
        if (ok > 0) g.drawImage(ov, cx * ok, cy * ok, cw * ok, ch * ok, 0, 0, c.width, c.height);
        resolve(c);
      });
      map.triggerRepaint();
    });
    map.setMinZoom(minZoom);
    map.setMaxBounds(maxBounds);
    map.jumpTo(prev);
    return out;
  }

  /** 지금 스타일의 벡터 타일 주소 틀 (타일 미리 받기용) */
  tileTemplates(): string[] {
    const style = this.map.getStyle();
    return Object.keys(style?.sources ?? {}).flatMap((id) => {
      const src = this.map.getSource(id) as { type?: string; tiles?: string[] } | undefined;
      return src?.type === 'vector' && Array.isArray(src.tiles) ? src.tiles : [];
    });
  }

  getProgress(): Map<string, CountryProgress> {
    return this.progress;
  }

  flyToCountry(code: string) {
    const bbox = this.opts.data.bboxes[code];
    if (!bbox) return;
    const h = this.map.getContainer().clientHeight;
    this.map.fitBounds(
      [
        [bbox[0], bbox[1]],
        [bbox[2], bbox[3]],
      ],
      // 시트가 아래 절반쯤을 덮으므로 그 위 영역에 나라가 들어오게
      {
        padding: { top: 70, bottom: Math.round(h * 0.55) + 10, left: 24, right: 24 },
        maxZoom: 7.5,
        duration: 900,
      },
    );
  }

  /**
   * 안개 리플레이: 다녀온 도시들의 구멍·렌즈를 모두 닫았다가 order 순서대로 차례로 연다 (spanMs 동안).
   * 돌려준 함수를 부르면 남은 것을 한 번에 연다 (탭해서 건너뛰기)
   */
  replay(order: string[], spanMs = 1800): () => void {
    const now = performance.now();
    const ids = order.filter((id) => this.visits.has(id));
    const step = ids.length > 1 ? spanMs / (ids.length - 1) : 0;
    // 아직 차례가 안 온 도시는 시작 시각이 미래라 openProgress가 0 (닫힌 채)
    ids.forEach((id, i) => this.openedAt.set(id, now + i * step));
    this.map.triggerRepaint();
    return () => {
      const t = performance.now();
      for (const [id, t0] of this.openedAt) if (t0 > t) this.openedAt.set(id, t - 10_000);
      this.map.triggerRepaint();
    };
  }

  /**
   * 도시로 날아간다. reveal이면 도착할 때까지 그 도시의 구멍·렌즈를 닫아 두었다가 도착하면 연다 (체크인 연출)
   */
  flyToCity(id: string, { reveal = false } = {}) {
    const c = getCity(id);
    if (!c) return;
    if (reveal) {
      this.pendingReveal.add(id);
      const open = () => {
        if (!this.pendingReveal.delete(id)) return;
        this.openedAt.set(id, performance.now());
        this.map.triggerRepaint();
      };
      this.map.once('moveend', open);
      // 이동이 취소되거나 이벤트가 안 와도 열리게
      setTimeout(open, 2500);
    }
    const h = this.map.getContainer().clientHeight;
    this.map.flyTo({
      center: [c.lon, c.lat],
      // 이미 더 확대해 있으면 그 줌을 유지
      zoom: Math.max(this.map.getZoom(), 9),
      // 아래 절반은 시트가 덮으므로 위쪽 영역 가운데에 오게
      padding: { top: 60, bottom: Math.round(h * 0.55), left: 0, right: 0 },
      duration: 1100,
      essential: true,
    });
  }

  // ── 스타일과 레이어 ──────────────────────────────────

  private styleFor(t: MapTokens): StyleSpecification {
    return this.opts.base ? themeStyle(this.opts.base, t) : fallbackStyle(t);
  }

  private async install() {
    const map = this.map;
    const t = this.tokens;
    const { regions, flag } = this.opts.data;

    if (!this.opts.base) {
      // 오프라인에서도 국경과 해안선은 퍼즐 조각과 별개로 표시한다.
      map.addSource('fallback-land', {
        type: 'geojson',
        data: this.opts.data.outlines ?? regionsGeoJSON(regions),
      });
      map.addLayer({
        id: 'fallback-land',
        type: 'fill',
        source: 'fallback-land',
        paint: { 'fill-color': ['interpolate', ['linear'], ['zoom'], 5, t.land, 9, t.dBg] },
      });
    }

    map.addLayer(
      new FogLayer({
        fogColor: t.fog,
        cloudColor: t.fogCloud,
        holes: () => this.holes(),
      }),
    );

    map.addSource(PUZZLE_SOURCE, { type: 'geojson', data: puzzleSourceData(flag, t.flagBlack) as never });
    map.addSource(PUZZLE_REGIONS_SOURCE, { type: 'geojson', data: regionsGeoJSON(regions) });
    for (const layer of puzzleLayers(t)) map.addLayer(layer as never);

    if (!this.opts.base && this.opts.data.outlines) {
      map.addLayer({
        id: 'fallback-outline',
        type: 'line',
        source: 'fallback-land',
        paint: { 'line-color': t.text2, 'line-opacity': 0.66, 'line-width': 1 },
      });
    }

    // 나라 경계는 국기 퍼즐 위로
    for (const layer of map.getStyle().layers) if (isBoundaryLayer(layer as never)) map.moveLayer(layer.id);

    map.addSource(CITY_SOURCE, { type: 'geojson', data: citySourceData(CITIES, this.visits, this.homeId) });
    try {
      const icon = await renderHomeIcon({ fg: t.tagText, bg: t.accent }, 2);
      if (!map.hasImage(HOME_ICON)) map.addImage(HOME_ICON, icon, { pixelRatio: 2 });
    } catch {
      // 아이콘이 없으면 홈 도시는 일반 점으로 보인다
    }
    for (const layer of cityLayers(t)) map.addLayer(layer as never);
    this.applyData();
  }

  /** 방문 기록이 바뀌면 필터와 소스 갱신 */
  private applyData() {
    const map = this.map;
    if (!map.getSource(CITY_SOURCE)) return;
    const painted = [...this.painted];
    const countries = [...this.progress].filter(([, p]) => p.painted > 0).map(([code]) => code);
    for (const id of ['puzzle-fill', 'puzzle-flash', 'puzzle-line-painted'])
      map.setFilter(id, paintedFilter(painted));
    map.setFilter('puzzle-line-empty', emptyFilter(painted, countries));
    (map.getSource(CITY_SOURCE) as GeoJSONSource).setData(citySourceData(CITIES, this.visits, this.homeId));
    map.triggerRepaint();
  }

  // ── 매 프레임 ───────────────────────────────────────

  private openScale(cityId: string, now: number): number {
    if (this.pendingReveal.has(cityId)) return 0;
    const t0 = this.openedAt.get(cityId);
    if (t0 === undefined) return 1;
    const p = openProgress(now - t0);
    if (p >= 1) this.openedAt.delete(cityId);
    return p;
  }

  private holes(): Hole[] {
    const map = this.map;
    const zoom = map.getZoom();
    const { clientWidth: w, clientHeight: h } = map.getCanvas();
    const now = performance.now();
    const out: Hole[] = [];
    for (const c of this.visited) {
      const p = map.project([c.lon, c.lat]);
      const r = holeRadiusPx(c.tier, this.visits.get(c.id) ?? 1, c.lat, zoom) * this.openScale(c.id, now);
      if (p.x + r < 0 || p.y + r < 0 || p.x - r > w || p.y - r > h) continue;
      out.push({ x: p.x, y: p.y, r });
    }
    return out;
  }

  private frame() {
    const map = this.map;
    const canvas = this.opts.overlay;
    const { clientWidth: w, clientHeight: h } = map.getCanvas();
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const zoom = map.getZoom();
    const alpha = lensOpacity(zoom);
    // 유럽 전체(z<5)는 도장 배지, 나라 크기(z5~6)부터 렌즈로 바뀐다
    const mix = lensMix(zoom);
    const now = performance.now();
    const items: LensItem[] = [];
    const t = this.tokens;
    if (alpha > 0) {
      for (const c of this.visited) {
        const p = map.project([c.lon, c.lat]);
        const visits = this.visits.get(c.id) ?? 1;
        const open = this.openScale(c.id, now);
        const r = (mix > 0 ? lensRadiusAt(c.tier, visits, c.lat, zoom) : STAMP_SIZE / 2) * open;
        if (p.x + r < 0 || p.y + r < 0 || p.x - r > w || p.y - r > h + 40) continue;
        items.push({
          cityId: c.id,
          x: p.x,
          y: p.y,
          r,
          // 렌즈 이미지는 기본 크기로 한 번 만들고 지금 반지름으로 줄여 그린다
          image: mix > 0 ? this.lensImage(c.id, lensRadius(c.tier, visits), dpr) : null,
          name: c.name.ko,
          visits,
          home: c.id === this.homeId,
        });
      }
    }
    // 렌즈가 서로 겹치면 홈 · 많이 간 도시 · 큰 도시만 렌즈로, 나머지는 점으로
    if (mix > 0) {
      const keep = declutterLenses(
        items.map((it) => ({
          cityId: it.cityId,
          x: it.x,
          y: it.y,
          r: it.r,
          priority: (it.home ? 1000 : 0) + it.visits * 10 + (4 - (getCity(it.cityId)?.tier ?? 3)),
        })),
      );
      for (const it of items) if (!keep.has(it.cityId)) it.dot = true;
    }
    // 도장 배지: 처음 간 순서대로 찍어 최근 도장이 위로 온다
    if (mix < 1 && alpha > 0) {
      ctx.save();
      ctx.globalAlpha = alpha * (1 - mix);
      const order = [...items].sort((a, b) =>
        (this.stamps.get(a.cityId)?.date ?? '').localeCompare(this.stamps.get(b.cityId)?.date ?? ''),
      );
      for (const it of order) {
        const img = this.stampImage(it.cityId, dpr);
        if (!img) continue;
        // 새로 찍힌 도장은 열리는 만큼 커진다 (it.r = 도장 반 변 × 열림)
        const s = STAMP_SIZE * 1.4 * Math.min(1, it.r / (STAMP_SIZE / 2));
        ctx.drawImage(img, it.x - s / 2, it.y - s / 2, s, s);
      }
      ctx.restore();
    }
    const circles = drawLenses(
      ctx,
      items,
      alpha,
      { bg: t.tagBg, text: t.tagText, badge: t.tagBadge, home: t.accent, font: t.font, dot: t.accent },
      alpha * mix,
    );
    this.lastLenses = items.map((it, i) => ({ cityId: it.cityId, c: circles[i]! }));
    this.opts.onFrame({ zoom, lenses: circles });

    // 구멍이 열리는 중이면 다음 프레임도 그린다
    if (this.openedAt.size > 0) map.triggerRepaint();
  }

  /** 도장 배지 이미지 (도시·방문·테마마다 한 번 그려 둔다). 회전 여유로 한 변의 1.4배 캔버스 */
  private stampImage(cityId: string, dpr: number): HTMLCanvasElement | null {
    const visit = this.stamps.get(cityId);
    const city = getCity(cityId);
    if (!visit || !city) return null;
    const key = `${cityId}@${visit.id}@${visit.nth}@${dpr}`;
    let img = this.stampImages.get(key);
    if (!img) {
      const box = STAMP_SIZE * 1.4;
      img = document.createElement('canvas');
      img.width = img.height = Math.ceil(box * dpr * 2);
      const g = img.getContext('2d')!;
      g.scale(dpr * 2, dpr * 2);
      // 국기 색 위에서도 읽히게 종이색 원(가는 테두리)을 깔고 찍는다
      g.fillStyle = this.tokens.surface;
      g.strokeStyle = this.tokens.line;
      g.lineWidth = 1;
      g.beginPath();
      g.arc(box / 2, box / 2, STAMP_SIZE * 0.58, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      drawStamp(g, {
        city,
        visit,
        nth: visit.nth,
        x: box / 2,
        y: box / 2,
        size: STAMP_SIZE,
        ink: city.gem ? this.tokens.gold : this.tokens.accent,
        paper: this.tokens.surface,
        mono: this.tokens.mono,
      });
      this.stampImages.set(key, img);
    }
    return img;
  }

  private lensImage(cityId: string, radius: number, dpr: number): HTMLCanvasElement | null {
    if (!this.lensSources.has(cityId)) return null;
    const key = `${cityId}@${radius}@${dpr}`;
    let mask = this.lensMasks.get(key);
    if (!mask) {
      mask = maskLens(this.lensSources.get(cityId)!, radius, dpr, {
        bg: this.tokens.dBg,
        dot: this.tokens.accent,
      });
      this.lensMasks.set(key, mask);
    }
    return mask;
  }

  // ── 애니메이션 (feature-state) ──────────────────────

  private animate(ids: number[], key: 'appear' | 'flash', ms: number, value: (t: number) => number) {
    if (ids.length === 0) return;
    const start = performance.now();
    const step = () => {
      if (this.destroyed || !this.map.getSource(PUZZLE_SOURCE)) return;
      const t = Math.min((performance.now() - start) / ms, 1);
      for (const id of ids) this.map.setFeatureState({ source: PUZZLE_SOURCE, id }, { [key]: value(t) });
      if (t < 1) requestAnimationFrame(step);
    };
    step();
  }

  /** 새 조각: 불투명도 0 → 1 (400ms) */
  private animateAppear(regionIds: string[]) {
    const ids = regionIds.flatMap((r) => this.featureIdsByRegion.get(r) ?? []);
    this.animate(ids, 'appear', APPEAR_MS, (t) => 1 - (1 - t) ** 3);
  }

  /** 나라 완성: 국기 전체가 한 번 반짝인다 */
  private animateFlash(code: string) {
    const ids = this.opts.data.regions
      .filter((r) => r.country === code)
      .flatMap((r) => this.featureIdsByRegion.get(r.id) ?? []);
    setTimeout(() => this.animate(ids, 'flash', FLASH_MS, (t) => Math.sin(Math.PI * t)), APPEAR_MS);
  }

  // ── 탭 ─────────────────────────────────────────────

  private hitTest(point: { x: number; y: number }): MapSelection | null {
    if (lensOpacity(this.map.getZoom()) > 0.3) {
      const lens = this.lastLenses.find(({ c }) => (point.x - c.x) ** 2 + (point.y - c.y) ** 2 <= c.r ** 2);
      if (lens) return { kind: 'city', id: lens.cityId };
    }
    const pad = 10;
    const layers = [...CITY_DOT_LAYERS, 'city-home'].filter((id) => this.map.getLayer(id));
    const hits = this.map.queryRenderedFeatures(
      [
        [point.x - pad, point.y - pad],
        [point.x + pad, point.y + pad],
      ],
      { layers },
    );
    const id = hits[0]?.properties?.id as string | undefined;
    return id ? { kind: 'city', id } : null;
  }

  private handleClick(point: { x: number; y: number }) {
    const hit = this.hitTest(point);
    if (hit) this.opts.onSelect(hit);
  }
}

function regionsGeoJSON(regions: Region[]) {
  return {
    type: 'FeatureCollection' as const,
    features: regions.map((r) => ({
      type: 'Feature' as const,
      properties: { regionId: r.id, country: r.country },
      geometry: { type: 'MultiPolygon' as const, coordinates: r.polygon },
    })),
  };
}
