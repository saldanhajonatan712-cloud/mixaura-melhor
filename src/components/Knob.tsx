import { useRef } from 'react';
import { cn } from '@project/components/lib/utils';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  def: number;
  display: string;
  onChange: (v: number) => void;
  size?: number;
  active?: boolean;
};

const START = -135;
const SWEEP = 270;

function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p = (a: number) => [cx + r * Math.sin((a * Math.PI) / 180), cy - r * Math.cos((a * Math.PI) / 180)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
}

export function Knob({ label, value, min, max, def, display, onChange, size = 72, active = true }: Props) {
  const drag = useRef<{ y: number; v: number } | null>(null);
  const norm = (value - min) / (max - min);
  const angle = START + norm * SWEEP;
  const c = size / 2;
  const clamp = (v: number) => Math.min(max, Math.max(min, v));

  return (
    <div className="flex select-none flex-col items-center gap-1">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        className="cursor-ns-resize touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary"
        style={{ width: size, height: size }}
        onPointerDown={e => { (e.target as Element).setPointerCapture(e.pointerId); drag.current = { y: e.clientY, v: value }; }}
        onPointerMove={e => {
          if (!drag.current) return;
          const fine = e.shiftKey ? 0.25 : 1;
          onChange(clamp(drag.current.v + ((drag.current.y - e.clientY) / 180) * (max - min) * fine));
        }}
        onPointerUp={() => { drag.current = null; }}
        onDoubleClick={() => onChange(def)}
        onWheel={e => onChange(clamp(value - Math.sign(e.deltaY) * (max - min) * 0.02))}
        onKeyDown={e => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') onChange(clamp(value + (max - min) * 0.01));
          if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') onChange(clamp(value - (max - min) * 0.01));
        }}
      >
        <div className="relative" style={{ width: size, height: size }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0">
            <defs>
              <linearGradient id="goldArc" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#ffe27a" />
                <stop offset="60%" stopColor="#ffb21a" />
                <stop offset="100%" stopColor="#ff6a00" />
              </linearGradient>
              <linearGradient id="bezel" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fff1b0" />
                <stop offset="40%" stopColor="#c8902a" />
                <stop offset="75%" stopColor="#5a3608" />
                <stop offset="100%" stopColor="#d9a63e" />
              </linearGradient>
            </defs>
            {/* engraved scale */}
            {Array.from({ length: 21 }, (_, i) => {
              const t = i / 20, a = ((START + t * SWEEP) * Math.PI) / 180, major = i % 5 === 0;
              const r0 = c - (major ? 6.5 : 4.5), r1 = c - 1;
              return <line key={i} x1={c + r0 * Math.sin(a)} y1={c - r0 * Math.cos(a)} x2={c + r1 * Math.sin(a)} y2={c - r1 * Math.cos(a)} stroke={active && t <= norm + 1e-6 ? '#ffc23a' : '#6b5228'} strokeWidth={major ? 1.6 : 0.8} strokeLinecap="round" style={active && t <= norm + 1e-6 ? { filter: 'drop-shadow(0 0 2px #ff9a00)' } : undefined} />;
            })}
            <path d={arc(c, c, c - 9, START, START + SWEEP)} stroke="#1a0f04" strokeWidth={2.5} fill="none" strokeLinecap="round" />
            {norm > 0.005 && <path d={arc(c, c, c - 9, START, angle)} stroke="url(#goldArc)" strokeWidth={2.5} fill="none" strokeLinecap="round" style={{ opacity: active ? 1 : 0.35, filter: active ? 'drop-shadow(0 0 3px #ff9a00)' : undefined }} />}
            <circle cx={c} cy={c} r={c - 12} fill="#050403" stroke="url(#bezel)" strokeWidth={2} />
          </svg>
          {/* brushed-metal cap; rotates with the real value */}
          <div
            className="knob-metal absolute"
            style={{ inset: Math.max(8, size * 0.19), transform: `rotate(${angle}deg)`, transition: drag.current ? 'none' : 'transform 120ms ease-out' }}
          >
            <div className="absolute left-1/2 top-[7%] h-[38%] w-[3px] -translate-x-1/2 rounded-full bg-[#ffd75a] shadow-[0_0_4px_#ffb000,0_0_1px_#000]" />
            <div className="absolute inset-[30%] rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.7),0_1px_0_rgba(255,255,255,0.15)]" />
          </div>
        </div>
      </div>
      <div className="text-center leading-tight">
        <div className="text-[13px] font-bold tracking-wide text-foreground">{label}</div>
        <div className={cn('text-[13px] font-semibold', active ? 'text-foreground' : 'text-muted-foreground')}>{display}</div>
      </div>
    </div>
  );
}
