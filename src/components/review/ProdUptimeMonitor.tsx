import { For } from 'solid-js';
import { computeProdUptime } from '../../lib/reviewEngine';

export interface ProdUptimeMonitorProps {
  strikesLeft: number;
}

const PATH_STEADY =
  'M0 11 L16 11 L20 11 L24 4 L28 18 L32 8 L35 11 L56 11 L68 11 L72 4 L76 18 L80 8 L83 11 L112 11';
const PATH_JITTERY =
  'M0 11 L12 11 L16 5 L20 19 L25 3 L30 17 L34 11 L48 11 L54 6 L58 17 L62 11 L74 11 L78 4 L83 19 L87 9 L92 11 L112 11';
const PATH_FLAT = 'M0 12 L112 12';

export function ProdUptimeMonitor(props: ProdUptimeMonitorProps) {
  const uptime = () => computeProdUptime(props.strikesLeft);

  const strokeColor = () => {
    const tone = uptime().tone;
    if (tone === 'ok') return '#5fd39a';
    if (tone === 'warn') return '#e5b55c';
    if (tone === 'critical') return '#f06472';
    return '#9b3a44';
  };

  const textClass = () => {
    const tone = uptime().tone;
    if (tone === 'ok') return 'text-emerald-300';
    if (tone === 'warn') return 'text-amber-300';
    if (tone === 'critical') return 'text-rose-300 animate-pulse';
    return 'text-rose-400';
  };

  const wavePath = () => {
    if (props.strikesLeft <= 0) return PATH_FLAT;
    if (props.strikesLeft === 1) return PATH_JITTERY;
    return PATH_STEADY;
  };

  return (
    <div
      class="flex items-center gap-3 rounded border border-white/10 bg-black/30 px-2.5 py-1"
      title={`Prod Uptime · ${props.strikesLeft}/3 lives`}
    >
      <div class="flex items-center gap-2">
        <svg viewBox="0 0 96 22" class="h-[18px] w-[78px] overflow-hidden" aria-hidden="true">
          <path
            d={wavePath()}
            fill="none"
            stroke={strokeColor()}
            stroke-opacity="0.24"
            stroke-width="1.6"
          />
          <path
            d={wavePath()}
            fill="none"
            stroke={strokeColor()}
            stroke-width="1.9"
            stroke-linecap="round"
            stroke-linejoin="round"
            class={props.strikesLeft > 0 ? 'anim-ecg-line' : ''}
          />
        </svg>
        <div class="flex flex-col leading-none">
          <span class="text-[9px] tracking-[0.14em] text-[#8d877d] uppercase">PROD</span>
          <span class={`font-mono text-[13px] font-semibold tabular-nums ${textClass()}`}>
            {uptime().label}
          </span>
        </div>
      </div>

      <div class="flex items-center gap-1 border-l border-white/10 pl-2">
        <For each={[0, 1, 2]}>
          {(idx) => {
            const active = () => idx < props.strikesLeft;
            return (
              <span
                class={`h-2 w-2 rounded-full transition-all ${
                  active()
                    ? props.strikesLeft === 1
                      ? 'bg-rose-400'
                      : props.strikesLeft === 2
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                    : 'bg-rose-500/20 ring-1 ring-rose-400/45'
                }`}
              />
            );
          }}
        </For>
      </div>
    </div>
  );
}
