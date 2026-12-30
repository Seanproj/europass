import { getCity } from '../../data/cities';
import type { Result } from './api';
import { encodeFilm } from '../stories/video';

export function winners(data: Result) {
  const champion = data.cup?.games[6]?.winner;
  if (champion) return [champion];
  const best = Math.max(...data.counts);
  return best ? data.cities.filter((_, i) => data.counts[i] === best) : [];
}

const name = (id: string) => getCity(id)!.name.ko;
const cream = '#fff5da',
  gold = '#ffd471',
  ink = '#073c37';
const ease = (t: number) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;
export async function makeResult(
  data: Result,
  root: HTMLElement,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const top = winners(data);
  const places = data.cup?.seed ?? data.cities;
  const images = new Map<string, HTMLImageElement>();
  await Promise.all(
    [...root.querySelectorAll('svg')].map(async (node) => {
      const svg = node.cloneNode(true) as SVGSVGElement;
      svg.setAttribute('width', '960');
      svg.setAttribute('height', '594');
      const img = new Image();
      img.src =
        'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await img.decode();
      images.set(node.parentElement!.dataset.city!, img);
    }),
  );
  const cup = data.cup;
  const total = data.counts.reduce((a, b) => a + b, 0);
  const finalTitle = cup ? '우승 도시' : top.length > 1 ? '공동 1위' : '우리의 선택';
  const score =
    (cup ? '결승 ' : '') +
    data.cities.map((id, i) => name(id) + ' ' + data.counts[i]).join(' : ') +
    (cup && data.counts[0] === data.counts[1] ? '   ·   동점 후 개설자 선택' : '');
  const glyphs =
    places.map(name).join('') +
    '친구와 여행지 월드컵 투표 결과 우승 도시 우리의 선택 공동 결승 준결승 다음 여행은 어디로 개설자 동점 후 표 강 까지의 여정 후보 전체';
  return encodeFilm(
    (c, t) => {
      function text(str: string, y: number, size: number, color = cream, x = 360, width = 604) {
        c.fillStyle = color;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '700 ' + size + 'px "Pretendard Variable", sans-serif';
        c.fillText(str, x, y, width);
      }
      function box(x: number, y: number, w: number, h: number, r: number, color: string) {
        c.fillStyle = color;
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fill();
      }
      function postcard(id: string, x: number, y: number, w: number, angle: number) {
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        const img = images.get(id);
        box(-w / 2, -w * 0.39, w, w * 0.78, 15, cream);
        if (img) c.drawImage(img, -w * 0.47, -w * 0.36, w * 0.94, w * 0.5816);
        else {
          box(-w * 0.47, -w * 0.36, w * 0.94, w * 0.58, 8, '#cc6047');
          text(getCity(id)!.country, -w * 0.07, w * 0.23, cream, 0, w * 0.84);
        }
        text(name(id), w * 0.304, w * 0.08, ink, 0, w * 0.88);
        c.restore();
      }
      const bg = c.createLinearGradient(0, 0, 720, 1280);
      bg.addColorStop(0, '#136257');
      bg.addColorStop(1, '#062b34');
      c.fillStyle = bg;
      c.fillRect(0, 0, 720, 1280);
      c.strokeStyle = '#ffffff12';
      c.lineWidth = 2;
      for (let i = 0; i < 13; i++) {
        c.beginPath();
        c.arc(70 + 35 * Math.sin(t * 0.5), 1080, 110 + i * 83 + t * 3, 0, Math.PI * 2);
        c.stroke();
      }
      text('E U R O   P A S S P O R T     /     ' + (cup ? 'CUP' : 'POLL'), 154, 23, gold);
      if (t < 3) {
        text(cup ? '친구와 여행지 월드컵' : '친구와 여행지 투표', 306 - 35 * ease(t), 53);
        text('다음 여행은 어디로?', 374, 36, gold);
        const trio = places.slice(0, 3);
        trio.forEach((id, i) => {
          const a = i - (trio.length - 1) / 2;
          postcard(
            id,
            360 + a * 142,
            746 + Math.abs(a) * 42 + 550 * (1 - ease(t * 1.6 - i * 0.27)) + 10 * Math.sin(t * 2 + i),
            346,
            a * 0.27,
          );
        });
      } else if (t < 10) {
        if (cup) {
          const rows = cup.games.slice(0, 6);
          text('우승까지의 여정', 260, 56);
          rows.forEach((game, i) => {
            const y = 380 + i * 104,
              dx = 730 * (1 - ease((t - 3 - i * 0.78) * 1.6));
            box(52 + dx, y - 40, 616, 82, 18, game.winner === top[0] ? '#ffda82' : cream);
            text(i < 4 ? '8강' : '준결승', y, 23, ink, 121 + dx, 95);
            text(
              game.cities.map((id) => name(id) + (id === game.winner ? ' (승)' : '')).join('  ·  '),
              y,
              28,
              ink,
              350 + dx,
              334,
            );
            text(game.counts.join(' : '), y, 31, ink, 577 + dx, 122);
          });
          text('결승   /   ' + data.cities.map(name).join('  vs  '), 1024, 32, gold);
        } else {
          const time = ((t - 3) * places.length) / 7,
            index = Math.floor(time),
            p = time - index;
          const city = places[index]!,
            n = data.counts[index]!;
          text('후보   0' + (index + 1) + '   /   0' + places.length, 284, 37, gold);
          postcard(city, 360, 608 + 190 * (1 - ease(p * 4)), 527, -0.075 + p * 0.13);
          box(115, 914, 490, 18, 9, '#ffffff33');
          const width = ((490 * n) / total) * ease(p * 2.7);
          if (width > 0) box(115, 914, width, 18, 9, gold);
          text(n + '표  /  ' + total + '표', 995, 41);
        }
      } else {
        const p = t - 10;
        for (let i = 0; i < 54; i++) {
          c.save();
          c.translate((i * 179 + 35 * Math.sin(p + i)) % 720, (i * 133 + 120 * p) % 1280);
          c.rotate(p * 2 + i);
          box(-4, -9, 8, 18, 2, ['#ff996a', '#ffffff77', '#ffdb82'][i % 3]!);
          c.restore();
        }
        text(finalTitle, 260, 39, gold);
        text(top.map(name).join(' · '), 364 + 36 * (1 - ease(p * 2)), 78);
        const w = top.length === 1 ? 528 : 610 / top.length;
        top.forEach((id, i) => {
          const a = i - (top.length - 1) / 2;
          postcard(
            id,
            360 + a * (w + 6),
            673 + 12 * Math.sin(p * 1.6 + i) + 600 * (1 - ease(p * 2.4 - i * 0.2)),
            w,
            a * 0.09 - 0.05,
          );
        });
        text(cup ? score : Math.max(...data.counts) + '표  /  전체 ' + total + '표', 980, 36, gold);
      }
      box(86, 1112, 548, 5, 2, '#ffffff35');
      box(86, 1112, (548 * t) / 15, 5, 2, gold);
    },
    cup ? 'Friends-Cup' : 'Friends-Poll',
    glyphs,
    false,
    signal,
    progress,
  );
}
