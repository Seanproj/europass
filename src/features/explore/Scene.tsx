import { useId } from 'react';
import { getCity } from '../../data/cities';
import { places } from './game';

const palettes = [
  ['#ffdaae', '#ed7852', '#973f38', '#55373a', '#57847f'],
  ['#ffedbc', '#ec985a', '#357478', '#153e48', '#50aeac'],
  ['#d3defa', '#f7a789', '#637ca0', '#224559', '#559598'],
  ['#f6c6bf', '#fff0ad', '#ad5961', '#53374a', '#6685a4'],
  ['#b2dfe5', '#fff5b4', '#648f8a', '#1c464a', '#3e888b'],
];
export function Scene({ id }: { id: string }) {
  const city = getCity(id)!;
  const uid = useId();
  const seed = Array.from(id).reduce((a, c) => a + c.charCodeAt(0), 0);
  const theme = places[city.name.ko]?.[0] ?? (city.lat > 55 ? 2 : seed % 3);
  const [sky, sun, mid, ink, water] = palettes[(seed + theme) % palettes.length]!;
  const alpine = theme === 2 || city.country === 'CH';
  const paris = city.name.ko === '파리';
  return (
    <svg viewBox="0 0 320 198" width="100%" aria-hidden="true" style={{ display: 'block' }}>
      <defs>
        <linearGradient id={uid} x2="0" y2="1">
          <stop stopColor={sky} />
          <stop offset="1" stopColor="#fff0d6" />
        </linearGradient>
      </defs>
      <rect width="320" height="198" fill={`url(#${uid})`} />
      <circle cx={seed % 2 ? 78 : 229} cy={54 + (seed % 23)} r="34" fill={sun} />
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
      {Array.from({ length: 42 }, (_, i) => (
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
      {['로마', '베로나'].includes(city.name.ko) ? (
        <g stroke={ink} strokeWidth="2">
          <path d="M75 132V79L169 43V75L245 86V132Z" fill="#e9a364" />
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={i}
              transform={`translate(${81 + i * 16} 0)`}
              d="M0 125v-10a5 5 0 0 1 10 0v10ZM0 103v-10a5 5 0 0 1 10 0v10Z"
              fill={ink}
            />
          ))}
          <path d="M75 83H229M75 107H245M86 78l68 -25" fill="none" />
        </g>
      ) : ['프라하', '퓌센', '에든버러', '신트라', '잘츠부르크', '베른', '하이델베르크'].includes(
          city.name.ko,
        ) ? (
        <g fill={ink}>
          <path d="M106 131V78H220V131Z" />
          {[0, 1, 2].map((j) => (
            <g key={j} transform={`translate(${98 + j * 50} ${j === 1 ? -20 : 0})`}>
              <path d="M0 130V72L14 34L28 72V130Z" />
              <path d="M9 78v13m10 -13v13" stroke="#fddf9f" strokeWidth="4" />
            </g>
          ))}
        </g>
      ) : ['루체른', '런던', '세비야', '베네치아', '브뤼허', '탈린'].includes(city.name.ko) ? (
        <g fill={ink} transform="translate(85 0)">
          <path d="M0 132V64H-4L15 25L34 64H30V132" />
          <circle cx="15" cy="79" r="11" fill="#ffefbc" />
          <path d="M15 71v8l6 3M8 100v22m14 -22v22" stroke={mid} strokeWidth="3" fill="none" />
        </g>
      ) : ['빈', '잘츠부르크', '피렌체', '산토리니', '부다페스트', '베를린', '드레스덴', '헬싱키'].includes(
          city.name.ko,
        ) ? (
        <g fill="#fff1d2" stroke={ink} strokeWidth="2">
          <path d="M127 131V80h68v51M134 131v-17q9 -21 18 0v17M170 131v-17q9 -21 18 0v17" />
          <path
            d="M124 80Q124 56 160 40Q198 55 198 80ZM160 40V26"
            fill={city.name.ko === '산토리니' ? '#30549d' : mid}
          />
        </g>
      ) : paris ? (
        <path
          fill={ink}
          d="M110 135Q149 96 157 28L160 12L163 28Q171 96 210 135H190Q160 90 130 135ZM145 98H175L160 62Z"
          fillRule="evenodd"
        />
      ) : (
        <path
          transform={`translate(${alpine ? 59 : 80 + (seed % 143)} 0)`}
          d="M0 130V72L9 39L18 72V130"
          fill={ink}
        />
      )}
      {theme === 0 ? (
        <path d="M0 159V133H320V159H298Q260 125 220 159H204Q160 120 116 159H99Q55 125 19 159Z" fill={ink} />
      ) : (
        <>
          <path d="M205 160h42l-8 7h-27" fill={ink} />
          <path d="M228 118V157H206ZM231 129V157H245Z" fill="#fff9dc" />
        </>
      )}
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
