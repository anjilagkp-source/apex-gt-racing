import { Volume2, VolumeX } from 'lucide-react';
import { TRACK_CONFIGS } from '../game/tracks';
import { CAR_SPECS, type TrackId } from '../game/types';

interface TitleScreenProps {
  selectedTrack: TrackId;
  selectedCar: string;
  muted: boolean;
  onSelectTrack: (id: TrackId) => void;
  onSelectCar: (id: string) => void;
  onStartRace: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  selectedTrack,
  selectedCar,
  muted,
  onSelectTrack,
  onSelectCar,
  onStartRace,
  onToggleMute,
}: TitleScreenProps) {
  const activeTrack = TRACK_CONFIGS.find((t) => t.id === selectedTrack) ?? TRACK_CONFIGS[0];
  const activeCar = CAR_SPECS.find((c) => c.id === selectedCar) ?? CAR_SPECS[0];

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 pointer-events-none">
      {/* Subtle left contrast scrim so typography stays razor-sharp over live 3D track */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-full md:w-[520px] bg-gradient-to-r from-zinc-950/92 via-zinc-950/76 to-transparent" />

      {/* Top Row: Bespoke SVG Brand Lockup & Mute Toggle */}
      <div className="relative z-10 flex items-start justify-between">
        <div className="pointer-events-auto">
          <svg
            width="230"
            height="54"
            viewBox="0 0 230 54"
            fill="none"
            aria-label="APEX GT"
            className="block"
          >
            <path d="M4 42L18 10H36L22 42H4Z" fill="#f59e0b" />
            <path d="M26 42L40 10H49L35 42H26Z" fill="#ef4444" />
            <text
              x="58"
              y="36"
              fill="#fafafa"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="700"
              fontSize="32"
              letterSpacing="0.06em"
            >
              APEX GT
            </text>
            <text
              x="60"
              y="50"
              fill="#a1a1aa"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="500"
              fontSize="10.5"
              letterSpacing="0.16em"
            >
              CIRCUIT CHAMPIONSHIP
            </text>
          </svg>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex items-center justify-center w-10 h-10 rounded-lg bg-zinc-950/85 border border-white/12 text-zinc-200 hover:bg-zinc-900 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Left Selector Column (Leaves right 65% of 3D viewport open!) */}
      <div className="relative z-10 my-auto w-full max-w-[420px] space-y-5 pointer-events-auto">
        {/* Track Selection */}
        <div>
          <div className="flex items-baseline justify-between mb-2">
            <h2 className="font-display text-sm font-semibold tracking-wider text-zinc-300">
              Select Circuit
            </h2>
            <span className="text-xs text-zinc-400">
              {activeTrack.location} · {activeTrack.lengthLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            {TRACK_CONFIGS.map((track) => {
              const selected = track.id === selectedTrack;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => onSelectTrack(track.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                    selected
                      ? 'bg-zinc-900/95 border-amber-500 text-white'
                      : 'bg-zinc-950/75 border-white/10 text-zinc-300 hover:bg-zinc-900/80 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-semibold text-base tracking-wide whitespace-nowrap">
                      {track.name}
                    </span>
                    <span className="text-xs text-zinc-400 whitespace-nowrap shrink-0">
                      {track.surfaceLabel} · {track.difficulty}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            {activeTrack.description}
          </p>
        </div>

        {/* Car Selection */}
        <div>
          <div className="flex items-baseline justify-between mb-2">
            <h2 className="font-display text-sm font-semibold tracking-wider text-zinc-300">
              Select Machine
            </h2>
            <span className="text-xs text-zinc-400">
              {activeCar.drivetrain} · {activeCar.topSpeedKmh} km/h
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {CAR_SPECS.map((car) => {
              const selected = car.id === selectedCar;
              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => onSelectCar(car.id)}
                  className={`px-3 py-2.5 rounded-lg border text-left transition-colors ${
                    selected
                      ? 'bg-zinc-900/95 border-amber-500 text-white'
                      : 'bg-zinc-950/75 border-white/10 text-zinc-300 hover:bg-zinc-900/80 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className="inline-block w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: car.cssColor }}
                    />
                    <span className="font-display font-semibold text-xs truncate">
                      {car.name}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono-tabular">
                    {car.drivetrain} · {car.topSpeedKmh}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            {activeCar.tagline}
          </p>
        </div>

        {/* Start Race Primary CTA */}
        <div className="pt-1">
          <button
            type="button"
            onClick={onStartRace}
            className="w-full sm:w-auto px-8 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-zinc-950 font-display font-bold text-base tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-white"
          >
            Start Race
          </button>
        </div>
      </div>

      {/* Bottom Single Control-Hint Line */}
      <div className="relative z-10 text-xs text-zinc-400 tracking-wide">
        WASD / Arrows Drive · Space Handbrake · C Camera · R Reset · Esc Pause · Enter Start
      </div>
    </div>
  );
}
