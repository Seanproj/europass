import type { Motif } from './landmarks';
const repeat = (n: number, step: number, d: string) =>
  Array.from({ length: n }, (_, i) => <path key={i} transform={`translate(${i * step})`} d={d} />);
export function Iconic({ kind, ink, mid }: { kind: Motif; ink: string; mid: string }) {
  const ivory = '#fff2cd',
    gold = '#ffd16a';
  const windows = <g fill={ink}>{repeat(9, 18, 'M82 124v-18h7v18Z M82 98v-12h7v12Z')}</g>;
  const tower = <path d="M142 136V55H138L160 12L182 55H178V136Z" fill={ink} />;
  const sails = (
    <path
      d="M96 155h72l-10 10h-51Z M133 92V151H101Z M138 105V151H162Z"
      fill={ivory}
      stroke={ink}
      strokeWidth="2"
    />
  );
  const columns = <g fill={ivory}>{repeat(8, 20, 'M84 128V75h11v53Z')}</g>;
  const art = () => {
    switch (kind) {
      case 'eiffel':
        return (
          <g fill={ink}>
            <path
              d="M96 136Q147 95 158 24L160 6L162 24Q173 95 224 136H201Q160 92 119 136ZM143 96H177L160 52Z"
              fillRule="evenodd"
            />
            <path d="M135 73h50m-62 27h74M152 32h16" stroke={ink} strokeWidth="5" />
          </g>
        );
      case 'tram':
        return (
          <g transform="rotate(-6 160 110)" stroke={ink} strokeWidth="3" fill={gold}>
            <path d="M0 26H320M146 58L160 26L176 58M116 143L70 198M204 143L250 198" fill="none" />
            <rect x="106" y="52" width="108" height="100" rx="14" />
            <path d="M114 72H206V105H114Z" fill={ivory} />
            <path d="M146 72v33m28 -33v33M108 132H212M116 144H204" />
            <circle cx="160" cy="121" r="10" fill={ivory} />
            <text x="160" y="67" textAnchor="middle" stroke="none" fill={ink} fontSize="14" fontWeight="bold">
              28
            </text>
          </g>
        );
      case 'atom':
        return (
          <g stroke={ink} strokeWidth="5" fill={ivory}>
            {[0, 60, 120].map((a) => (
              <g key={a} transform={`rotate(${a} 160 83)`}>
                <path d="M160 28V138" />
                <circle cx="160" cy="28" r="13" />
                <circle cx="160" cy="138" r="13" />
              </g>
            ))}
            <circle cx="160" cy="83" r="18" />
          </g>
        );
      case 'jet':
      case 'falls':
        return (
          <g stroke={ivory} strokeWidth="7" fill="none" opacity=".92">
            {kind === 'jet' ? (
              <path d="M167 146Q155 0 146 40M165 146Q160 12 183 32" />
            ) : (
              repeat(8, 17, 'M88 81Q116 92 93 142')
            )}
          </g>
        );
      case 'arena':
        return (
          <g stroke={ink} strokeWidth="2">
            <path d="M64 135V74L174 33V65L254 83V135Z" fill="#edaa69" />
            <g fill={ink}>{repeat(10, 18, 'M72 127v-12a6 6 0 0 1 12 0v12ZM72 100v-12a6 6 0 0 1 12 0v12Z')}</g>
            <path d="M66 79H235M65 104H254M89 71L166 43" />
          </g>
        );
      case 'peak':
      case 'glide':
      case 'cable':
      case 'lake':
        return (
          <>
            <path d="M25 121L104 64L126 73L173 17L186 22L256 115Z" fill={mid} />
            <path d="M104 64L126 73L173 17L186 22L220 68L182 45L165 59L161 44L133 83Z" fill={ivory} />
            {kind === 'glide' ? (
              <g transform="rotate(-15 150 85)">
                <path d="M103 66Q149 2 216 66Q159 45 103 66" fill="#f35f30" />
                <path d="M106 65L160 107L213 65M160 105v11" fill="none" stroke={ink} strokeWidth="2" />
                <circle cx="160" cy="107" r="6" fill={ink} />
              </g>
            ) : kind === 'cable' ? (
              <g stroke={ink} strokeWidth="3">
                <path d="M0 110L320 5M170 54v26" />
                <rect x="141" y="76" width="58" height="44" rx="10" fill="#ea5b3e" />
                <path d="M146 82h48v19h-48Z" fill={ivory} />
              </g>
            ) : kind === 'lake' ? (
              <g transform="translate(-70 20) scale(.85)">{tower}</g>
            ) : null}
          </>
        );
      case 'fair':
      case 'castle':
        return (
          <g fill={kind === 'fair' ? ivory : '#dfad82'} stroke={ink} strokeWidth="2">
            <path d="M44 134L88 82H230L277 134" fill={ink} />
            <path d="M91 123V70H227V123Z" />
            {[0, 1, 2].map((j) => (
              <g key={j} transform={`translate(${82 + j * 60} ${j === 1 ? -17 : 0})`}>
                <path d="M0 120V55H32V120Z" />
                <path
                  d={kind === 'fair' ? 'M-4 55L16 13L36 55Z' : 'M0 57V42H7V50H13V42H19V50H25V42H32V57Z'}
                  fill={ink}
                />
                <path d="M9 65v15m14 -15v15" strokeWidth="5" />
              </g>
            ))}
          </g>
        );
      case 'dome':
      case 'blue':
        return (
          <g fill={ivory} stroke={ink} strokeWidth="2">
            <path d="M104 135V74H216V135Z" />
            <path
              d="M100 78Q100 36 160 30Q220 36 220 78ZM160 30V12M152 20h16"
              fill={kind === 'blue' ? '#2360a7' : mid}
            />
            <g fill={ink}>{repeat(4, 24, 'M117 129V99a7 7 0 0 1 14 0V129Z')}</g>
          </g>
        );
      case 'tower':
      case 'spire':
      case 'clock':
      case 'giralda':
        return (
          <>
            {kind === 'tower' ? <path d="M130 135V38H190V135Z" fill={ink} /> : tower}
            <path d="M146 57h28M147 101h26M152 109v19m16 -19v19" stroke={ivory} strokeWidth="3" />
            {kind === 'clock' ? (
              <>
                <circle cx="160" cy="79" r="16" fill={ivory} />
                <path d="M160 66v13l10 5" stroke={ink} strokeWidth="3" fill="none" />
              </>
            ) : (
              <path d="M151 92V76a9 9 0 0 1 18 0v16Z" fill={gold} />
            )}
          </>
        );
      case 'twin':
      case 'familia':
      case 'organ':
        return (
          <g fill={ink}>
            {Array.from({ length: 9 }, (_, j) => {
              const h =
                kind === 'organ'
                  ? Math.abs(j - 4) * 15
                  : kind === 'twin'
                    ? j === 1 || j === 7
                      ? 4
                      : 70
                    : j % 2
                      ? 7 + Math.abs(4 - j) * 5
                      : 46;
              return <path key={j} d={`M${79 + j * 18} 134V${h + 40}l9 -34 9 34V134Z`} />;
            })}
            <g fill={gold}>{repeat(9, 18, 'M85 123v-10h5v10Z')}</g>
          </g>
        );
      case 'gate':
      case 'temple':
      case 'palace':
        return (
          <g stroke={ink} strokeWidth="2">
            <path d="M70 132V72H250V132Z" fill={mid} />
            {columns}
            <path d={kind === 'temple' ? 'M60 75L160 30L260 75Z' : 'M67 75V55H253V75Z'} fill={ivory} />
            {kind === 'gate' && <path d="M130 56l10 -19 12 9 8 -23 10 23 12 -9 10 19" fill={ink} />}
          </g>
        );
      case 'bridge':
      case 'arch':
      case 'iron':
      case 'covered':
      case 'cablebridge':
        return (
          <g fill={ink}>
            {kind === 'bridge' && <g transform="translate(24 22) scale(.85)">{tower}</g>}
            {kind === 'iron' || kind === 'cablebridge' ? (
              <path
                d={
                  kind === 'iron'
                    ? 'M25 158Q160 0 295 158M5 77H315M0 133H320M45 77V133M275 77V133'
                    : 'M5 133L198 29L310 133M60 133L198 29L244 133M188 133L198 29'
                }
                stroke={ink}
                strokeWidth="5"
                fill="none"
              />
            ) : kind === 'covered' ? (
              <>
                <path d="M0 143V110L320 80V115" fill="#a55332" />
                <path d="M0 116L320 86" stroke={ivory} strokeWidth="9" />
                <path d="M192 132V73L214 37L236 73V132Z" />
              </>
            ) : null}
            <path
              d={
                kind === 'arch'
                  ? 'M0 160V106H320V160H269Q160 67 51 160Z'
                  : 'M0 154V126H320V154H298Q260 116 220 154H204Q160 112 116 154H99Q55 116 19 154Z'
              }
            />
          </g>
        );
      case 'wave':
        return (
          <path d="M55 132V70Q106 116 171 38Q206 111 269 52V132Z" fill={ivory} stroke={ink} strokeWidth="4" />
        );
      case 'leaning':
      case 'towers':
      case 'needle':
      case 'skyline':
        return (
          <g fill={ink}>
            {kind === 'skyline' ? (
              repeat(4, 39, 'M80 132V64H96V30H112V132Z')
            ) : kind === 'needle' ? (
              <path d="M155 134L159 12H161L165 134M139 60h42l-5 14h-32" />
            ) : (
              <g transform="rotate(8 160 133)">
                <path d="M130 133V32H189V133Z" />
                <g fill={ivory}>{repeat(5, 11, 'M135 42h6v76h-6Z')}</g>
                <path d="M130 58h59m-59 20h59m-59 20h59" stroke={ink} strokeWidth="5" />
              </g>
            )}
            {kind === 'towers' && <path d="M80 133V58H110V133Z" />}
          </g>
        );
      case 'island':
      case 'aurora':
        return (
          <>
            <path d="M52 150Q157 97 268 150" fill={ink} />
            {kind === 'island' ? (
              <>
                {tower}
                <path d="M164 125V77L190 51L220 77V125Z" fill={ivory} />
              </>
            ) : (
              <>
                <path
                  d="M0 36Q130 140 320 9M0 14Q140 124 320 27"
                  fill="none"
                  stroke="#75f5b5"
                  opacity=".7"
                  strokeWidth="14"
                />
                <path d="M91 133L160 40L229 133Z" fill={ivory} />
                <path d="M121 133L160 65L198 133Z" fill={mid} />
              </>
            )}
          </>
        );
      case 'mill':
        return (
          <g fill={ivory}>
            <path d="M128 132L144 60H176L192 132Z" />
            <path d="M113 20L207 112M113 112L207 20" stroke={ink} strokeWidth="9" />
          </g>
        );
      case 'gondola':
        return (
          <g fill={ink}>
            <path d="M40 143Q141 178 275 133Q239 178 91 169Z" />
            <path d="M210 155V104M190 117L253 178" stroke={ink} strokeWidth="6" />
            <circle cx="210" cy="99" r="8" />
          </g>
        );
      case 'wall':
        return (
          <g fill={ivory} stroke={ink} strokeWidth="2">
            <path d="M0 136V93H320V136Z" />
            {repeat(8, 40, 'M4 136V75h26v61Z')}
          </g>
        );
      case 'palm':
      case 'beach':
        return (
          <g fill={ink}>
            <path d="M75 162Q98 109 73 59Q109 109 89 162ZM74 65Q26 47 15 91Q45 67 74 65Q98 41 130 72Q113 77 74 65Q20 5 21 41Q57 44 74 65Q90 12 116 31Z" />
            {sails}
          </g>
        );
      case 'harbor':
        return sails;
      case 'timber':
      case 'houses':
      case 'canal':
        return (
          <g stroke={ink} strokeWidth="2">
            <path
              d="M72 132V71L94 43L116 71V132H160V61L182 25L204 61V132H248V80L270 48L292 80V132Z"
              fill="#ffb465"
            />
            {windows}
            {kind === 'timber' && (
              <path d="M72 72l44 60M72 132l44 -60M160 62l44 70M160 132l44 -70" strokeWidth="4" />
            )}
          </g>
        );
    }
  };
  return <g strokeLinejoin="round">{art()}</g>;
}
