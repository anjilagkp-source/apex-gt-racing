import { Camera, Pause, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ControlInputs, HudSnapshot } from '../game/types';
import { Minimap } from './Minimap';

interface RacingHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onCycleCamera: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onTouchInput: (inputs: Partial<ControlInputs>) => void;
}

export function formatRaceTime(ms: number | null): string {
  if (ms === null || ms < 0) return '--:--.--';
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function RacingHud({
  hud,
  muted,
  onCycleCamera,
  onPause,
  onToggleMute,
  onTouchInput,
}: RacingHudProps) {
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    if (coarse || 'ontouchstart' in window) {
      setIsTouchDevice(Boolean(coarse));
    }
  }, []);

  const rpmRatio = Math.min(1, Math.max(0, hud.rpm / Math.max(hud.maxRpm, 1)));
  const rpmSegments = 16;
  const litSegments = Math.round(rpmRatio * rpmSegments);

  return (
    <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Row: Telemetry Left + Minimap & Compact Controls Right */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Telemetry Cluster */}
        <div className="bg-zinc-950/82 border border-white/12 rounded-lg px-4 py-2.5 flex items-center gap-5">
          <div>
            <div className="text-[11px] text-zinc-400">Position</div>
            <div className="font-display font-bold text-2xl leading-tight text-white font-mono-tabular">
              P{hud.position}
              <span className="text-sm font-medium text-zinc-400">/{hud.totalCars}</span>
            </div>
          </div>

          <div className="h-8 w-px bg-white/12" />

          <div>
            <div className="text-[11px] text-zinc-400">Lap</div>
            <div className="font-display font-bold text-2xl leading-tight text-white font-mono-tabular">
              {hud.lap}
              <span className="text-sm font-medium text-zinc-400">/{hud.totalLaps}</span>
            </div>
          </div>

          <div className="h-8 w-px bg-white/12 hidden sm:block" />

          <div className="hidden sm:block">
            <div className="text-[11px] text-zinc-400">Current / Best Lap</div>
            <div className="font-mono-tabular text-sm font-medium text-zinc-100 leading-tight mt-0.5">
              {formatRaceTime(hud.currentLapMs)}
              <span className="text-zinc-500 mx-1.5">·</span>
              <span className="text-amber-400">{formatRaceTime(hud.bestLapMs)}</span>
            </div>
          </div>
        </div>

        {/* Top-Right Minimap + Action Buttons */}
        <div className="flex items-start gap-2.5">
          <div className="bg-zinc-950/82 border border-white/12 rounded-lg p-1.5 hidden sm:block">
            <Minimap path={hud.minimapPath} blips={hud.minimapBlips} />
          </div>

          <div className="flex flex-col gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause race"
              className="flex items-center justify-center w-10 h-10 rounded-lg bg-zinc-950/82 border border-white/12 text-zinc-200 hover:bg-zinc-900 hover:text-white transition-colors"
            >
              <Pause className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onCycleCamera}
              aria-label="Switch camera view"
              title={`Camera: ${hud.cameraMode}`}
              className="flex items-center justify-center w-10 h-10 rounded-lg bg-zinc-950/82 border border-white/12 text-zinc-200 hover:bg-zinc-900 hover:text-white transition-colors"
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex items-center justify-center w-10 h-10 rounded-lg bg-zinc-950/82 border border-white/12 text-zinc-200 hover:bg-zinc-900 hover:text-white transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Center Alerts: Countdown Lights, Wrong Way, Best Lap */}
      <div className="flex flex-col items-center justify-center gap-2">
        {hud.phase === 'countdown' && (
          <div className="bg-zinc-950/88 border border-white/15 rounded-xl px-8 py-4 text-center">
            <div className="font-display font-bold text-6xl text-amber-400 font-mono-tabular">
              {hud.countdownValue > 0 ? hud.countdownValue : 'GO'}
            </div>
          </div>
        )}

        {hud.wrongWay && hud.phase === 'racing' && (
          <div className="bg-red-950/90 border border-red-500/60 rounded-lg px-5 py-2 text-center">
            <span className="font-display font-bold text-lg tracking-wider text-red-200">
              Wrong Way · Press R to Reset
            </span>
          </div>
        )}

        {hud.newBestBanner && hud.phase === 'racing' && (
          <div className="bg-zinc-950/88 border border-amber-500/70 rounded-lg px-5 py-2 text-center">
            <span className="font-display font-semibold text-sm tracking-wider text-amber-400">
              Fastest Lap · {formatRaceTime(hud.bestLapMs)}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Row: Touch Controls (if touch) & Speedometer/Tachometer Bottom-Right */}
      <div className="flex items-end justify-between gap-4">
        {/* Touch Steering & Pedals (only on touch devices) */}
        {isTouchDevice && hud.phase === 'racing' ? (
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onTouchStart={() => onTouchInput({ steer: 1 })}
              onTouchEnd={() => onTouchInput({ steer: 0 })}
              className="w-14 h-14 rounded-lg bg-zinc-950/82 border border-white/15 text-white font-display font-bold text-lg active:bg-amber-500 active:text-zinc-950"
            >
              L
            </button>
            <button
              type="button"
              onTouchStart={() => onTouchInput({ steer: -1 })}
              onTouchEnd={() => onTouchInput({ steer: 0 })}
              className="w-14 h-14 rounded-lg bg-zinc-950/82 border border-white/15 text-white font-display font-bold text-lg active:bg-amber-500 active:text-zinc-950"
            >
              R
            </button>
          </div>
        ) : (
          <div className="text-xs text-zinc-300/80 hidden sm:block">
            Camera: {hud.cameraMode === 'chase' ? 'Chase' : hud.cameraMode === 'hood' ? 'Hood' : 'Wide'} (C)
          </div>
        )}

        <div className="flex items-end gap-3 ml-auto">
          {isTouchDevice && hud.phase === 'racing' && (
            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                onTouchStart={() => onTouchInput({ brake: 1 })}
                onTouchEnd={() => onTouchInput({ brake: 0 })}
                className="px-4 h-14 rounded-lg bg-red-950/85 border border-red-500/40 text-red-100 font-display font-semibold text-xs"
              >
                Brake
              </button>
              <button
                type="button"
                onTouchStart={() => onTouchInput({ throttle: 1 })}
                onTouchEnd={() => onTouchInput({ throttle: 0 })}
                className="px-5 h-14 rounded-lg bg-amber-500 text-zinc-950 font-display font-bold text-xs"
              >
                Gas
              </button>
            </div>
          )}

          {/* Speedometer & Gear Gauge */}
          <div className="bg-zinc-950/82 border border-white/12 rounded-lg px-4 py-3 min-w-[200px]">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <span className="font-display font-bold text-4xl leading-none text-white font-mono-tabular">
                  {hud.speedKmh}
                </span>
                <span className="ml-1.5 text-xs text-zinc-400">km/h</span>
              </div>

              <div className="text-right">
                <div className="text-[10px] text-zinc-400">Gear</div>
                <div className="font-display font-bold text-2xl leading-none text-amber-400 font-mono-tabular">
                  {hud.gear}
                </div>
              </div>
            </div>

            {/* Segmented RPM Bar */}
            <div className="mt-2.5 flex items-center gap-1" aria-label={`RPM ${hud.rpm}`}>
              {Array.from({ length: rpmSegments }).map((_, idx) => {
                const active = idx < litSegments;
                const isRedline = idx >= 13;
                const isAmber = idx >= 10 && idx < 13;
                const colorClass = !active
                  ? 'bg-zinc-800'
                  : isRedline
                    ? 'bg-red-500'
                    : isAmber
                      ? 'bg-amber-400'
                      : 'bg-sky-400';
                return <div key={idx} className={`h-2 flex-1 rounded-xs ${colorClass}`} />;
              })}
            </div>

            {/* Surface / Drift Status Line (clean unboxed text) */}
            {(hud.isDrifting || hud.offTrack) && (
              <div className="mt-1.5 text-[11px] font-display font-semibold tracking-wider text-amber-400">
                {hud.offTrack ? 'Off-Track · Reduced Grip' : 'Drift Slip Active'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
