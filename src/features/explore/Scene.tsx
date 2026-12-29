import { useId } from 'react';

import { landmark } from './landmarks';
import { Iconic } from './Iconic';

const palettes = [
  ['#ffdaae', '#ed7852', '#973f38', '#55373a', '#57847f'],
  ['#ffedbc', '#ec985a', '#357478', '#153e48', '#50aeac'],
  ['#d3defa', '#f7a789', '#637ca0', '#224559', '#559598'],
  ['#f6c6bf', '#fff0ad', '#ad5961', '#53374a', '#6685a4'],
  ['#b2dfe5', '#fff5b4', '#648f8a', '#1c464a', '#3e888b'],
];
export function Scene({ id, rare = false }: { id: string; rare?: boolean }) {
  const uid = useId();
  const seed = Array.from(id).reduce((a, c) => a + c.charCodeAt(0), 0);
  const kind = landmark(id)[0];
  const theme = seed % 3;
  const [sky, sun, mid, ink, water] = rare
    ? ['#13112f', '#ffe598', '#6163a5', '#211933', '#464688']
    : palettes[(seed + theme) % palettes.length]!;
  const alpine = ['glide', 'lake', 'peak', 'cable', 'island', 'aurora', 'fair'].includes(kind);

  return (
    <svg viewBox="0 0 320 198" width="100%" aria-hidden="true" style={{ display: 'block' }}>
      <defs>
        <linearGradient id={uid} x2="0" y2="1">
          <stop stopColor={!rare && kind === 'aurora' ? '#203066' : sky} />
          <stop offset="1" stopColor={rare ? '#cc839d' : '#fff0d6'} />
        </linearGradient>
      </defs>
      <rect width="320" height="198" fill={`url(#${uid})`} />
      <circle cx={seed % 2 ? 78 : 229} cy={54 + (seed % 23)} r="34" fill={sun} />
      {rare &&
        Array.from({ length: 18 }, (_, i) => (
          <path
            key={i}
            transform={`translate(${(i * 67 + seed) % 314} ${((i * 17) % 74) + 5}) scale(${i % 3 === 0 ? 1 : 0.48})`}
            d="M0 -7L2 -2L6 0L2 2L0 7L-2 2L-6 0L-2 -2Z"
            fill="#fff3ba"
          />
        ))}
      <path d="M25 42h70m-51 5h67M190 27h50m-27 4h62" stroke="#fff9" strokeWidth="2" />
      <path
        d="M120 45q5 -2 9 3q4 -6 10 -5m4 -9q4 -2 7 2q4 -5 9 -4"
        fill="none"
        stroke={ink}
        strokeWidth="2"
      />
      {alpine ? (
        <>
          <path d="M0 128V75L27 48L89 97L168 17L213 69L239 52L320 104V133" fill={mid} />
          <path d="M114 72L168 17L201 55L173 42L163 54L161 38L143 62L145 51Z" fill="#fffae7" />
        </>
      ) : (
        <path d="M0 110Q65 63 144 116Q261 55 320 95V139H0" fill={mid} opacity=".48" />
      )}
      <path d="M0 79L64 106L85 101L207 134L320 79V150H0" fill={mid} />
      <rect y="127" width="320" height="71" fill={water} />
      {Array.from({ length: 20 }, (_, i) => (
        <path
          key={i}
          d={`M${(i * 53 + seed) % 320} ${131 + ((i * 17) % 67)}h${5 + (i % 20)}`}
          stroke="#fff9"
        />
      ))}
      {Array.from({ length: alpine ? 7 : 16 }, (_, i) => {
        const h = 14 + ((i * seed + 11) % 26);
        return (
          <g key={i} transform={`translate(${i * 21 - 4} 131)`}>
            <path
              d={`M0 0v-${h}l11 -9 11 9V0Z`}
              fill={['#ffe2ac', '#e99867', '#fff2d6', mid][(seed + i) % 4]}
              stroke={ink}
            />
            <path d={`M0 -${h}l11 -10 11 10`} stroke={ink} strokeWidth="3" fill="none" />
            <path d="M6 -11v6m8 -6v6" stroke={ink} strokeWidth="3" />
          </g>
        );
      })}
      <Iconic kind={kind} ink={ink!} mid={mid!} />
      {alpine &&
        Array.from({ length: 9 }, (_, i) => (
          <path
            key={i}
            transform={`translate(${320 - i * 8} ${95 + i * 10})`}
            d="M0 0l-11 38h5l-13 30h8l-17 42h56L11 68h8L6 38h5Z"
            fill={ink}
          />
        ))}
      <path d="M0 173L114 198H0M320 174L256 198H320" fill={ink} />
    </svg>
  );
}
