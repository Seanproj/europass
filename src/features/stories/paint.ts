import { defaultFrame, photoRect, type Framing } from './framing';
import { getCountry } from '../../data/cities';
import { places } from '../explore/game';
import { type Story } from './story';

type Context = CanvasRenderingContext2D;
const paper = '#fff6df',
  ink = '#17283d',
  white = '#ffffff',
  lime = '#deff50',
  blue = '#433aff',
  navy = '#11112c';
const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const point = (i: number) => String(i).padStart(2, '0');
function label(
  c: Context,
  y: number,
  text: string,
  size: number,
  color = white,
  x = 360,
  max = 614,
  serif = false,
) {
  c.font = serif
    ? 'italic ' + size + 'px Georgia, serif'
    : '700 ' + size + 'px "Pretendard Variable", sans-serif';
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y, max);
}
function band(c: Context, top: string, bottom: string) {
  const g = c.createLinearGradient(0, 0, 0, 1280);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, 720, 1280);
}
function sprite(c: Context, img: HTMLImageElement, x: number, y: number, w: number, t: number) {
  const sheet = img.naturalWidth === 2048 && img.naturalHeight === 812;
  if (img.naturalWidth === 960 && img.naturalHeight === 594) {
    c.save();
    c.translate(x, y);
    c.rotate(-0.07 + 0.12 * t);
    const size = w * 0.83,
      h = (size * 594) / 960;
    c.fillStyle = white;
    c.fillRect(-size * 0.53, -h * 0.55, size * 1.06, h * 1.13);
    c.drawImage(img, -size / 2, -h / 2, size, h);
    c.restore();
    return;
  }
  const n = sheet ? Math.round(7 * ease(t)) : 0;
  const sw = sheet ? 512 : img.naturalWidth,
    sh = sheet ? 406 : img.naturalHeight,
    h = (w * sh) / sw;
  c.drawImage(img, (n % 4) * sw, Math.floor(n / 4) * sh, sw, sh, x - w / 2, y - h / 2, w, h);
}
export function drawPhoto(
  c: Context,
  img: HTMLImageElement,
  t: number,
  frame: Framing = defaultFrame(img.naturalWidth, img.naturalHeight),
) {
  const w = img.naturalWidth,
    h = img.naturalHeight;
  const rect = photoRect(w, h, frame, t);
  c.fillStyle = '#0c1016';
  c.fillRect(0, 0, 720, 1280);
  if (frame.fit) {
    const k = Math.max(720 / w, 1280 / h) * 1.12;
    c.save();
    c.globalAlpha = 0.28;
    c.drawImage(img, (720 - w * k) / 2, (1280 - h * k) / 2, w * k, h * k);
    c.restore();
  }
  c.drawImage(img, rect.left, rect.top, rect.width, rect.height);
  band(c, '#0c11204a', '#090b1acc');
  c.fillStyle = '#0c1016';
  c.fillRect(0, 0, 720, 92);
  c.fillRect(0, 1188, 720, 92);
}
function burst(c: Context, x: number, y: number, r: number, t: number, n: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 2 * n; i++) {
    const a = t + (Math.PI * i) / n,
      s = r * (i % 2 ? (n === 4 ? 0.28 : 0.78) : 1);
    c.lineTo(x + s * Math.cos(a), y + s * Math.sin(a));
  }
  c.closePath();
  c.fill();
}
function wrapped(c: Context, story: Story, j: number, t: number) {
  const { stops, year } = story;
  const { countries, cities, km } = story.totals;
  const bg = [blue, lime, navy, '#ffb3da', blue][j]!;
  const color = j === 1 || j === 3 ? navy : white;
  band(c, bg, bg);
  label(c, 184, 'EURO PASSPORT     /     0' + (j + 1) + '   OF   05', 24, color);
  const e = ease(t * 2.2);
  if (!j) {
    c.strokeStyle = lime;
    c.lineWidth = 4;
    for (let i = 0; i < 14; i++) {
      c.beginPath();
      c.ellipse(360, 630, 294 - i * 6, 110, t + i * 0.09, 0, Math.PI * 2);
      c.stroke();
    }
    label(c, 340, 'TRAVEL', 110);
    label(c, 630, year || 'MY TRIP', 128 + 36 * e);
    label(c, 953, 'WRAPPED', 108);
  } else if (j === 1 || j === 3) {
    const n = j === 1 ? countries : cities;
    label(c, 331, j === 1 ? '내 여권에 담은 나라' : '직접 걸어 본 도시', 49, color);
    burst(c, 360, 635, 230 + 50 * e, (Math.PI * t) / 3, j === 1 ? 20 : 11, blue);
    label(c, 645, String(Math.round(n * e)), 201, white, 360, 365);
    label(
      c,
      1003,
      j === 1 ? countries + '개국' : cities + '개 도시  ·  도장 ' + stops.length + '개',
      46,
      color,
    );
  } else if (j === 2) {
    label(c, 332, '도시 사이를 이은 거리', 46);
    label(c, 485, Math.round(km * e).toLocaleString('ko-KR') + ' km', 112, lime);
    if (cities === 1) {
      burst(c, 360, 760, 28, t, 4, lime);
      label(c, 850, stops[0]!.city.name.ko, 46);
    } else {
      if (stops.length > 2)
        label(c, 573, '경유 ' + (stops.length - 2) + '회 · 총 ' + (stops.length - 1) + '구간', 32);
      const ends = [stops[0]!, stops.at(-1)!];
      c.strokeStyle = lime;
      c.lineWidth = 5;
      c.beginPath();
      for (let i = 0; i <= 100 * e; i++) {
        const a = i / 100;
        c.lineTo(129 + 462 * a, 828 - 168 * Math.sin(a * Math.PI));
      }
      c.stroke();
      ends.forEach((s, i) => {
        const x = 129 + i * 462;
        burst(c, x, 828, 22, t, 4, lime);
        label(c, 904, s.city.name.ko, 36, white, x, 228);
      });
    }
    label(c, 1030, '방문 순서에 따른 도시 간 직선거리 합계', 28);
  } else {
    label(c, 338, story.title || '나의 여행 결산', 51, lime);
    [countries + '개국', cities + '개 도시', km.toLocaleString('ko-KR') + ' km'].forEach((a, i) =>
      label(c, 500 + 158 * i + 52 * (1 - ease(3 * t - 0.24 * i)), a, 102),
    );
    label(c, 1025, '다음엔 어디까지 가볼까?', 42, lime);
  }
}
export function paint(c: Context, story: Story, images: HTMLImageElement[], seconds: number) {
  const { style, title, stops } = story;
  const wrap = style === 'Travel-Wrapped',
    dream = style === 'Dream-Trip',
    film = style === 'Cinematic-Journey';
  const count = wrap ? 5 : stops.length + 2;
  const clock = (Math.min(14.999, seconds) * count) / 15;
  const j = Math.floor(clock),
    t = clock - j,
    first = j === 0,
    last = j === count - 1;
  const i = Math.max(0, Math.min(j - 1, stops.length - 1));
  const stop = stops[i]!,
    city = stop.city,
    country = getCountry(city.country)!.name.ko;
  const img = images[i]!,
    y = 30 * (1 - ease(t * 4));
  const intro = title || (dream ? 'Dream Trip' : film ? 'My Journey' : 'My Passport');
  const caption =
    stop.caption ||
    (dream ? places[city.name.ko]?.[1] : undefined) ||
    (dream ? '나의 다음 여행 후보' : country + '  ·  ' + city.name.ko);
  c.save();
  if (wrap) wrapped(c, story, j, t);
  else if (film) {
    drawPhoto(c, img, first || last ? 1 - t : t, stop.frame);
    label(c, 181, 'E U R O    P A S S P O R T', 21);
    label(c, 694, first ? 'P R O L O G U E' : last ? 'E P I L O G U E' : country, 26, paper);
    label(c, 804 + y, first ? intro : last ? 'Still with me' : city.name.en, 97, white, 360, 594, true);
    label(c, 936, first ? '여행의 첫 장면' : last ? '돌아와서도 문득, 그날의 빛.' : caption, 39);
    c.fillStyle = white;
    c.fillRect(275, 1030, 170 * t, 3);
  } else {
    const fg = dream ? paper : ink;
    band(
      c,
      dream ? ['#211950', '#552777', '#203d82', '#093355'][first || last ? 0 : j]! : '#faf6ed',
      dream ? ['#e3a9dc', '#ffc393', '#9bd4ff', '#92e3c9'][first || last ? 0 : j]! : '#ede4d6',
    );
    if (dream)
      for (let k = 0; k < 52; k++)
        burst(c, (k * 313 + 35 * t) % 720, (k * 997) % 1280, 6 + 4 * Math.sin(k + t * 5), 0, 4, '#ffedbcaa');
    label(c, 169, 'E U R O    P A S S P O R T', 22, fg);
    if (first || last) {
      label(c, 328 + y, first ? intro : dream ? 'Your pick?' : 'My memories', 96, fg, 360, 605, true);
      label(
        c,
        450,
        first
          ? dream
            ? '언젠가 꼭 가보고 싶은 곳'
            : '나만의 여행 수첩'
          : dream
            ? '같이 간다면 어디가 좋을까?'
            : '다음 도장은 어디에 찍을까?',
        38,
        fg,
      );
      const span = 610 / images.length;
      images.forEach((image, k) => {
        const x = 55 + span * (k + 0.5),
          h = 735 + 26 * Math.sin(t * 5 + k);
        sprite(c, image, x, h, Math.min(span * 1.26, 474), t);
        if (dream) {
          c.fillStyle = '#211950ce';
          c.beginPath();
          c.roundRect(x - span / 2 + 3, 952, span - 6, 60, 21);
          c.fill();
        }
        label(c, 982, stops[k]!.city.name.ko, 34, fg, x, span - 15);
      });
    } else {
      label(c, 296 + y, city.name.en, 94, fg, 360, 598, true);
      c.strokeStyle = dream ? '#fff5cd88' : '#ccbaa2';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(360, 625, 251, 0, Math.PI * 2);
      c.stroke();
      sprite(c, img, 360, 630 + 15 * Math.sin(5 * t), 493 + 120 * ease(t * 3), t);
      if (dream) {
        c.fillStyle = paper;
        c.beginPath();
        c.roundRect(75, 916, 570, 152, 24);
        c.fill();
        c.strokeStyle = '#cbbfb6';
        c.setLineDash([6, 7]);
        c.beginPath();
        c.moveTo(533, 916);
        c.lineTo(533, 1068);
        c.stroke();
        label(c, 963, country + '  /  ' + city.name.ko, 27, '#754478', 304, 411);
        const chars = Array.from(caption);
        if (chars.length > 13) {
          const mid = Math.ceil(chars.length / 2);
          label(c, 1005, chars.slice(0, mid).join(''), 30, ink, 304, 411);
          label(c, 1040, chars.slice(mid).join(''), 30, ink, 304, 411);
        } else label(c, 1019, caption, 35, ink, 304, 411);
        label(c, 965, 'WISH', 21, ink, 587);
        label(c, 1014, point(j), 38, ink, 587);
      } else {
        c.save();
        c.translate(535, 807);
        c.rotate(-0.16);
        const scale = 1 + 0.8 * (1 - ease(t * 5));
        c.scale(scale, scale);
        c.strokeStyle = '#943e31';
        c.lineWidth = 4;
        for (const r of [91, 100]) {
          c.beginPath();
          c.arc(0, 0, r, 0, Math.PI * 2);
          c.stroke();
        }
        label(c, -21, city.name.en.toUpperCase(), 27, '#943e31', 0, 146);
        label(c, 25, stop.date || city.country, 24, '#943e31', 0, 152);
        c.restore();
        label(c, 980, caption, 39, ink);
        label(c, 1051, city.name.ko + '   /   ' + point(j), 27, ink);
      }
    }
  }
  if (t > 0.92 || (j > 0 && t < 0.06)) {
    c.globalAlpha = 0.92 * Math.max(0, 1 - Math.min(t / 0.06, (1 - t) / 0.08));
    c.fillStyle = wrap ? navy : film ? '#080c19' : dream ? '#251d52' : paper;
    c.fillRect(0, 0, 720, 1280);
  }
  c.restore();
}
