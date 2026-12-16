import { CodeXml, Database, GitBranch, Terminal, Layers } from 'lucide-react';

const routes = [
  { x: 146, y: 62, Icon: CodeXml, path: 'M146 62H227Q236 62 244 67L308 104' },
  { x: 573, y: 62, Icon: Database, path: 'M573 62H493Q484 62 476 67L412 104' },
  { x: 212, y: 180, Icon: GitBranch, path: 'M212 180H248Q256 180 264 175L323 141' },
  { x: 508, y: 180, Icon: Terminal, path: 'M508 180H472Q464 180 456 175L397 141' },
];

function Slab({ y, hot }) {
  return (
    <g
      transform={`translate(360 ${y})`}
      strokeLinejoin="round"
      stroke={hot ? '#f6580b' : 'var(--rim)'}
    >
      <path
        d="M-82 0V12Q-82 16 -76 19L-10 56Q0 61 10 56L76 19Q82 16 82 12V0Z"
        fill={hot ? 'url(#hotSide)' : 'url(#side)'}
      />
      <path
        d="M-76 -7L-10 -44Q0 -49 10 -44L76 -7Q88 0 76 7L10 44Q0 49 -10 44L-76 7Q-88 0 -76 -7Z"
        fill={hot ? 'url(#hot)' : 'url(#surface)'}
      />
      {hot && (
        <>
          <path d="M-75 5L-9 42Q0 47 9 42L75 5" stroke="#ffba78" fill="none" />
          <Layers
            transform="translate(-29 -22) scale(1.32 1)"
            size={44}
            strokeWidth={2.1}
            stroke="white"
          />
        </>
      )}
      {[-64, -56, -48].map((x) => (
        <circle
          key={x}
          cx={x}
          cy={56 + x * 0.56}
          r="1.65"
          stroke="none"
          fill={hot ? '#fff' : '#fa6726'}
        />
      ))}
    </g>
  );
}

export default function Blueprint({ busy }) {
  return (
    <svg viewBox="0 0 720 242" aria-hidden="true" className={`blueprint ${busy ? 'busy' : ''}`}>
      <defs>
        <linearGradient id="hot" x2=".8" y2="1">
          <stop stopColor="#ffa253" />
          <stop offset=".6" stopColor="#ff712d" />
          <stop offset="1" stopColor="#ff540f" />
        </linearGradient>
        {['side', 'hotSide', 'surface'].map((id, i) => (
          <linearGradient id={id} key={id}>
            <stop stopColor={i === 1 ? '#ff8033' : 'var(--plate)'} />
            <stop offset=".5" stopColor={i === 1 ? '#ff6416' : 'var(--plate)'} />
            <stop offset=".54" stopColor={i === 1 ? '#ed4700' : 'var(--shade)'} />
            <stop offset="1" stopColor={i === 1 ? '#ff6119' : 'var(--plate)'} />
          </linearGradient>
        ))}
        <linearGradient id="fade">
          <stop stopColor="white" stopOpacity="0" />
          <stop offset=".21" stopColor="white" />
          <stop offset=".79" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id="bounds">
          <rect width="720" height="242" fill="url(#fade)" />
        </mask>
      </defs>
      <g fill="none" stroke="var(--wire)" mask="url(#bounds)">
        <path d="M0 62H146 M574 62H720 M0 180H212 M508 180H720 M0 114H178L218 137H282 M720 114H542L502 137H438" />
        <path
          strokeDasharray="4 5"
          d="M30 90H204L248 115H472L516 90H690 M0 148H120L206 198H260L360 141L460 198H514L600 148H720 M188 0L568 220 M532 0L152 220 M278 40V190 M442 40V190 M360 0V242"
        />
        {routes.map(({ path }) => (
          <g key={path}>
            <path d={path} />
            <path
              d={path}
              className="signal"
              stroke="#ff732e"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray="4 180"
            />
          </g>
        ))}
      </g>
      {[
        [84, 114],
        [636, 114],
        [245, 68],
        [475, 68],
        [268, 173],
        [452, 173],
      ].map(([x, y]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r="3.4"
          fill="var(--panel)"
          stroke="#ff7532"
          strokeWidth="1.6"
        />
      ))}
      {[
        [213, 28],
        [507, 28],
        [116, 198],
        [604, 198],
        [319, 208],
        [401, 208],
      ].map(([x, y]) => (
        <path key={x} d={`M${x - 4} ${y}h8m-4 -4v8`} stroke="var(--rim)" strokeWidth="1.4" />
      ))}
      {routes.map(({ x, y, Icon }) => (
        <g key={x} transform={`translate(${x} ${y})`} className="tile">
          <rect
            x="-26"
            y="-23"
            width="52"
            height="52"
            rx="13"
            fill="url(#side)"
            stroke="var(--rim)"
          />
          <rect
            x="-26"
            y="-26"
            width="52"
            height="52"
            rx="13"
            fill="var(--panel)"
            stroke="var(--rim)"
          />
          <Icon x="-12" y="-12" strokeWidth={1.7} />
        </g>
      ))}
      <g className="stack">
        <Slab y={148} />
        <Slab y={112} />
        <g className="cap">
          <Slab y={76} hot />
        </g>
      </g>
    </svg>
  );
}
