import type { HudSnapshot } from '../game/types';
import { formatRaceTime } from './RacingHud';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onQuitToTitle }: PauseModalProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-zinc-950/72 p-4">
      <div className="w-full max-w-sm bg-zinc-950/95 border border-white/14 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display font-bold text-2xl text-white">Race Paused</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Press Esc to resume or restart your session.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-display font-bold text-sm tracking-wider transition-colors"
          >
            Resume Race
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/12 text-zinc-100 font-display font-semibold text-sm transition-colors"
          >
            Restart Session
          </button>
          <button
            type="button"
            onClick={onQuitToTitle}
            className="w-full py-2.5 px-4 rounded-lg bg-zinc-950 hover:bg-zinc-900 border border-white/10 text-zinc-300 font-display font-medium text-sm transition-colors"
          >
            Circuit &amp; Car Select
          </button>
        </div>
      </div>
    </div>
  );
}

interface FinishModalProps {
  hud: HudSnapshot;
  onRaceAgain: () => void;
  onQuitToTitle: () => void;
}

export function FinishModal({ hud, onRaceAgain, onQuitToTitle }: FinishModalProps) {
  const playerPos = hud.position;
  const headline =
    playerPos === 1
      ? 'Victory — P1 Finish'
      : playerPos <= 3
        ? `Podium Finish — P${playerPos}`
        : `Race Complete — P${playerPos}`;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-zinc-950/75 p-4">
      <div className="w-full max-w-xl bg-zinc-950/95 border border-white/14 rounded-xl p-6 space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-white">
              {headline}
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Total Time {formatRaceTime(hud.raceTimeMs)} · Best Lap {formatRaceTime(hud.bestLapMs)}
            </p>
          </div>
        </div>

        {/* Standings Table */}
        <div className="overflow-hidden rounded-lg border border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-900/90 text-zinc-400">
              <tr>
                <th className="py-2.5 px-3 font-medium">Pos</th>
                <th className="py-2.5 px-3 font-medium">Driver</th>
                <th className="py-2.5 px-3 font-medium hidden sm:table-cell">Machine</th>
                <th className="py-2.5 px-3 font-medium text-right">Best Lap</th>
                <th className="py-2.5 px-3 font-medium text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {hud.standings.map((row) => (
                <tr
                  key={row.id}
                  className={row.isPlayer ? 'bg-amber-500/12 text-white font-semibold' : 'text-zinc-300'}
                >
                  <td className="py-2.5 px-3 font-mono-tabular">P{row.position}</td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: row.cssColor }}
                      />
                      <span>{row.name}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-zinc-400 hidden sm:table-cell">{row.carName}</td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular">
                    {formatRaceTime(row.bestLapMs)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular">
                    {row.finished
                      ? formatRaceTime(row.finishTimeMs)
                      : `Lap ${row.lap}/${hud.totalLaps}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={onRaceAgain}
            className="flex-1 py-2.5 px-5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-display font-bold text-sm tracking-wider transition-colors"
          >
            Race Again
          </button>
          <button
            type="button"
            onClick={onQuitToTitle}
            className="flex-1 py-2.5 px-5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/12 text-zinc-200 font-display font-semibold text-sm transition-colors"
          >
            Circuit &amp; Car Select
          </button>
        </div>
      </div>
    </div>
  );
}
