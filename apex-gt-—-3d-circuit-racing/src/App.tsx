import { useCallback, useEffect, useRef, useState } from 'react';
import { FinishModal, PauseModal } from './components/RaceModals';
import { RacingHud } from './components/RacingHud';
import { TitleScreen } from './components/TitleScreen';
import { RaceEngine } from './game/RaceEngine';
import { CAR_SPECS, type ControlInputs, type HudSnapshot, type TrackId } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  trackId: 'solstice_circuit',
  cameraMode: 'chase',
  speedKmh: 0,
  rpm: 1150,
  maxRpm: 8200,
  gear: 1,
  lap: 1,
  totalLaps: 3,
  position: 6,
  totalCars: 6,
  raceTimeMs: 0,
  currentLapMs: 0,
  bestLapMs: null,
  lastLapMs: null,
  countdownValue: 3,
  isDrifting: false,
  offTrack: false,
  wrongWay: false,
  newBestBanner: false,
  standings: [],
  minimapPath: [],
  minimapBlips: [],
  muted: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RaceEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [selectedTrack, setSelectedTrack] = useState<TrackId>('solstice_circuit');
  const [selectedCar, setSelectedCar] = useState<string>(CAR_SPECS[0].id);
  const [muted, setMuted] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;

    const engine = new RaceEngine(
      mountEl,
      (snapshot) => {
        setHud(snapshot);
        setMuted(snapshot.muted);
      },
      (lost) => setContextLost(lost),
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectTrack = useCallback(
    (trackId: TrackId) => {
      setSelectedTrack(trackId);
      engineRef.current?.setTrackAndCar(trackId, selectedCar);
    },
    [selectedCar],
  );

  const handleSelectCar = useCallback(
    (carId: string) => {
      setSelectedCar(carId);
      engineRef.current?.setTrackAndCar(selectedTrack, carId);
    },
    [selectedTrack],
  );

  const handleStartRace = useCallback(() => {
    engineRef.current?.startRace();
  }, []);

  const handleToggleMute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.unlock();
    const nextMuted = engine.audio.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleCycleCamera = useCallback(() => {
    engineRef.current?.cycleCameraMode();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.setPaused(true);
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.setPaused(false);
  }, []);

  const handleQuitToTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleTouchInput = useCallback((inputs: Partial<ControlInputs>) => {
    engineRef.current?.setTouchInputs(inputs);
  }, []);

  // Keyboard shortcut: Enter or Space on Title Screen starts the race
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (hud.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON') return;
        e.preventDefault();
        engineRef.current?.startRace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-zinc-950">
      {/* Isolated WebGL canvas mount container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-zinc-950/95 p-6 text-center">
          <div className="max-w-sm space-y-2">
            <h2 className="font-display font-bold text-xl text-white">Graphics Context Interrupted</h2>
            <p className="text-sm text-zinc-400">
              Your browser suspended WebGL rendering. Reload the page if the scene does not recover automatically.
            </p>
          </div>
        </div>
      )}

      {hud.phase === 'title' && (
        <TitleScreen
          selectedTrack={selectedTrack}
          selectedCar={selectedCar}
          muted={muted}
          onSelectTrack={handleSelectTrack}
          onSelectCar={handleSelectCar}
          onStartRace={handleStartRace}
          onToggleMute={handleToggleMute}
        />
      )}

      {(hud.phase === 'countdown' || hud.phase === 'racing') && (
        <RacingHud
          hud={hud}
          muted={muted}
          onCycleCamera={handleCycleCamera}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onTouchInput={handleTouchInput}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          onResume={handleResume}
          onRestart={handleStartRace}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {hud.phase === 'finished' && (
        <FinishModal
          hud={hud}
          onRaceAgain={handleStartRace}
          onQuitToTitle={handleQuitToTitle}
        />
      )}
    </main>
  );
}
