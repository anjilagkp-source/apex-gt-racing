import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { computeAiInputs } from './ai';
import { RacingAudioEngine } from './audio';
import { createRaceCarModel, type CarMeshRig } from './carModel';
import { ParticlePool } from './particles';
import {
  createInitialRacerState,
  resolveCarCollisions,
  stepCarPhysics,
  type RacerState,
} from './physics';
import { buildTrack, getTrackConfig, type BuiltTrack } from './tracks';
import {
  AI_DRIVERS,
  CAR_SPECS,
  type CameraMode,
  type CarSpec,
  type ControlInputs,
  type GamePhase,
  type HudSnapshot,
  type RacerStandingsEntry,
  type TrackId,
} from './types';

interface CarEntity {
  state: RacerState;
  rig: CarMeshRig;
}

const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();
const _camCurLook = new THREE.Vector3();
const _carFwd = new THREE.Vector3();
const _carRight = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class RaceEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onContextLostChange?: (lost: boolean) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTexture: THREE.Texture;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private particles: ParticlePool;
  public audio: RacingAudioEngine;

  private track: BuiltTrack | null = null;
  private cars: CarEntity[] = [];

  private phase: GamePhase = 'title';
  private trackId: TrackId = 'solstice_circuit';
  private selectedCarId: string = CAR_SPECS[0].id;
  private cameraMode: CameraMode = 'chase';

  private raceElapsedMs = 0;
  private countdownTimer = 3.2;
  private lastCountdownInt = 4;
  private newBestBannerTimer = 0;
  private hitstopTimer = 0;
  private cameraShake = 0;
  private titlePanAngle = 0;

  private heldKeys = new Set<string>();
  private touchInputs: ControlInputs = { throttle: 0, brake: 0, steer: 0, handbrake: false };

  private frameId = 0;
  private lastTime = performance.now();
  private hudEmitAccum = 0;
  private smokeAccum = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onContextLostChange?: (lost: boolean) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onContextLostChange = onContextLostChange;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, w / h, 0.25, 1300);

    // Mandatory Studio RoomEnvironment on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // 3-point atmospheric outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xffe4c4, 0x4b4237, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffd2a1, 1.9);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 360;
    const d = 75;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.5);
    this.rimLight.position.set(-140, 70, 140);
    this.scene.add(this.rimLight);

    this.particles = new ParticlePool(this.scene);
    this.audio = new RacingAudioEngine();

    this.loadScenario(this.trackId, this.selectedCarId);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud(true);
    this.scheduleNextFrame();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextLostChange?.(true);
  };

  private handleContextRestored = (): void => {
    this.onContextLostChange?.(false);
  };

  private handleResize = (): void => {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.heldKeys.add(e.code);

    if (e.code === 'KeyC' && !e.repeat) {
      this.cycleCameraMode();
    } else if (e.code === 'KeyM' && !e.repeat) {
      this.audio.toggleMute();
      this.emitHud(true);
    } else if (e.code === 'KeyR' && !e.repeat && this.phase === 'racing') {
      this.resetPlayerToTrack();
    } else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      if (this.phase === 'racing') {
        this.setPaused(true);
      } else if (this.phase === 'paused') {
        this.setPaused(false);
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  public setTouchInputs(inputs: Partial<ControlInputs>): void {
    Object.assign(this.touchInputs, inputs);
  }

  public setTrackAndCar(trackId: TrackId, carId: string): void {
    const changed = trackId !== this.trackId || carId !== this.selectedCarId;
    this.trackId = trackId;
    this.selectedCarId = carId;
    if (changed) {
      this.loadScenario(trackId, carId);
      this.emitHud(true);
    }
  }

  public startRace(): void {
    this.audio.unlock();
    this.loadScenario(this.trackId, this.selectedCarId);
    this.phase = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownInt = 4;
    this.raceElapsedMs = 0;
    this.newBestBannerTimer = 0;
    this.cameraShake = 0;
    this.snapCameraToPlayer();
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.loadScenario(this.trackId, this.selectedCarId);
    this.audio.updateTelemetry(false, 1200, 8200, 0, 0, false, 0);
    this.emitHud(true);
  }

  public setPaused(paused: boolean): void {
    if (paused && this.phase === 'racing') {
      this.phase = 'paused';
      this.heldKeys.clear();
      this.audio.updateTelemetry(false, 1200, 8200, 0, 0, false, 0);
      this.emitHud(true);
    } else if (!paused && this.phase === 'paused') {
      this.phase = 'racing';
      this.lastTime = performance.now();
      this.emitHud(true);
    }
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['chase', 'hood', 'far'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.emitHud(true);
  }

  public resetPlayerToTrack(): void {
    if (!this.track) return;
    const player = this.cars[0];
    if (!player) return;
    const s = this.track.samples[player.state.sampleIndex];
    player.state.position.copy(s.point);
    player.state.velocity.set(0, 0, 0);
    player.state.angularVel = 0;
    player.state.heading = Math.atan2(-s.tangent.x, -s.tangent.z);
    player.state.speedMs = 0;
  }

  private loadScenario(trackId: TrackId, carId: string): void {
    // Cleanup previous track & cars
    if (this.track) {
      this.scene.remove(this.track.group);
      this.track.dispose();
      this.track = null;
    }
    for (const c of this.cars) {
      this.scene.remove(c.rig.root);
      c.rig.dispose();
    }
    this.cars = [];

    const config = getTrackConfig(trackId);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.track = buildTrack(config, maxAniso, this.isSoftwareGl);
    this.scene.add(this.track.group);

    // Apply atmospheric theme
    const th = config.theme;
    this.scene.background = new THREE.Color(th.skyColor);
    this.scene.fog = new THREE.FogExp2(th.fogColor, th.fogDensity);
    this.hemiLight.color.setHex(th.hemiSky);
    this.hemiLight.groundColor.setHex(th.hemiGround);
    this.hemiLight.intensity = th.hemiIntensity;
    this.sunLight.color.setHex(th.sunColor);
    this.sunLight.intensity = th.sunIntensity;
    this.rimLight.color.setHex(th.rimColor);
    this.rimLight.intensity = th.rimIntensity;

    const playerSpec = CAR_SPECS.find((c) => c.id === carId) ?? CAR_SPECS[0];

    // Spawn 6 cars (Player starts P6 on grid for exciting overtakes!)
    const totalCars = 6;
    for (let slot = 0; slot < totalCars; slot++) {
      const isPlayer = slot === totalCars - 1;
      let spec: CarSpec;
      let driverName: string;
      let carName: string;
      let cssColor: string;
      let skill = 1.0;

      if (isPlayer) {
        spec = playerSpec;
        driverName = 'You';
        carName = playerSpec.name;
        cssColor = playerSpec.cssColor;
      } else {
        const ai = AI_DRIVERS[slot];
        const baseSpec = CAR_SPECS[slot % CAR_SPECS.length];
        spec = {
          ...baseSpec,
          paintHex: ai.paintHex,
          accentHex: ai.accentHex,
          cssColor: ai.cssColor,
        };
        driverName = ai.name;
        carName = ai.carName;
        cssColor = ai.cssColor;
        skill = ai.skill;
      }

      const state = createInitialRacerState(
        isPlayer ? 'player' : `ai_${slot}`,
        driverName,
        carName,
        cssColor,
        isPlayer,
        spec,
        skill,
        this.track,
        slot,
      );

      // In title attract mode, place cars running live around the front section
      if (this.phase === 'title') {
        const idx = (slot * 22 + 12) % this.track.samples.length;
        const s = this.track.samples[idx];
        state.sampleIndex = idx;
        state.position.copy(s.point).addScaledVector(s.right, (slot % 2 === 0 ? -1 : 1) * 2.8);
        state.heading = Math.atan2(-s.tangent.x, -s.tangent.z);
        state.velocity.copy(s.tangent).multiplyScalar(32);
      }

      const rig = createRaceCarModel({
        paintHex: spec.paintHex,
        accentHex: spec.accentHex,
        contactShadowMap: this.track.textures.contactShadowMap,
        isSoftwareGl: this.isSoftwareGl,
      });
      rig.root.position.copy(state.position);
      rig.root.rotation.y = state.heading;
      this.scene.add(rig.root);

      this.cars.push({ state, rig });
    }

    // Move player to index 0 in array for quick access while keeping P6 grid start
    const playerEntity = this.cars.pop()!;
    this.cars.unshift(playerEntity);

    this.snapCameraToPlayer();
  }

  private snapCameraToPlayer(): void {
    const player = this.cars[0]?.state;
    if (!player) return;
    _carFwd.set(-Math.sin(player.heading), 0, -Math.cos(player.heading));
    _camGoalPos.copy(player.position).addScaledVector(_carFwd, -8.5);
    _camGoalPos.y += 3.6;
    this.camera.position.copy(_camGoalPos);
    _camCurLook.copy(player.position).addScaledVector(_carFwd, 8);
    _camCurLook.y += 1.0;
    this.camera.lookAt(_camCurLook);
  }

  private readPlayerInputs(): ControlInputs {
    const up = this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp');
    const down = this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown');
    const left = this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft');
    const right = this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight');
    const space = this.heldKeys.has('Space');

    const kbSteer = (left ? 1 : 0) - (right ? 1 : 0);
    const steer = Math.abs(this.touchInputs.steer) > 0.05 ? this.touchInputs.steer : kbSteer;
    const throttle = Math.max(up ? 1 : 0, this.touchInputs.throttle);
    const brake = Math.max(down ? 1 : 0, this.touchInputs.brake);
    const handbrake = space || this.touchInputs.handbrake;

    return { throttle, brake, steer, handbrake };
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.phase !== 'paused') {
      this.stepSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    if (!this.track || this.cars.length === 0) return;

    // Brief hitstop on heavy collision
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.5);
      this.updateCamera(dt);
      return;
    }

    const player = this.cars[0];
    const playerInputs = this.readPlayerInputs();

    // Countdown logic
    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const cInt = Math.ceil(this.countdownTimer);
      if (cInt < this.lastCountdownInt && cInt >= 1 && cInt <= 3) {
        this.lastCountdownInt = cInt;
        this.audio.playCountdownBeep(false);
        this.emitHud(true);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'racing';
        this.audio.playCountdownBeep(true);
        this.emitHud(true);
      }
    }

    if (this.phase === 'racing') {
      this.raceElapsedMs += dt * 1000;
    }
    if (this.newBestBannerTimer > 0) {
      this.newBestBannerTimer = Math.max(0, this.newBestBannerTimer - dt);
    }

    const canMove = this.phase === 'racing' || this.phase === 'title' || this.phase === 'finished';
    const allStates = this.cars.map((c) => c.state);

    for (let i = 0; i < this.cars.length; i++) {
      const entity = this.cars[i];
      const useAi = !entity.state.isPlayer || this.phase === 'title' || this.phase === 'finished';
      const inputs = useAi
        ? computeAiInputs(entity.state, allStates, this.track, player.state.totalProgress, dt)
        : playerInputs;

      const ev = stepCarPhysics(entity.state, inputs, this.track, dt, this.raceElapsedMs, canMove);

      // Sync visual mesh rig to physics state
      entity.rig.root.position.copy(entity.state.position);
      entity.rig.root.rotation.y = entity.state.heading;
      entity.rig.chassisGroup.rotation.x = entity.state.pitchAngle;
      entity.rig.chassisGroup.rotation.z = entity.state.rollAngle;
      entity.rig.frontLeftSteer.rotation.y = entity.state.steerAngle;
      entity.rig.frontRightSteer.rotation.y = entity.state.steerAngle;
      for (const w of entity.rig.wheels) {
        w.rotation.x = -entity.state.wheelSpin;
      }
      entity.rig.brakeLightMat.emissiveIntensity = entity.state.braking ? 3.2 : 0.85;

      // Player-specific audio, particles, and race events
      if (entity.state.isPlayer && this.phase === 'racing') {
        if (ev.gearChanged) this.audio.playGearShift();
        if (ev.barrierImpactSpeed > 3) {
          this.audio.playImpact(ev.barrierImpactSpeed);
          this.cameraShake = Math.min(0.65, ev.barrierImpactSpeed * 0.028);
          if (ev.barrierImpactSpeed > 15) this.hitstopTimer = 0.04;
          this.particles.spawnImpactSparks(entity.state.position, 10);
        }
        if (ev.lapCompleted) {
          this.audio.playLapChime(ev.newBestLap);
          if (ev.newBestLap) this.newBestBannerTimer = 2.6;
          this.emitHud(true);
        }
        if (ev.raceFinished) {
          this.phase = 'finished';
          this.emitHud(true);
        }
      }
    }

    // Car-to-car collisions
    const carImpacts = resolveCarCollisions(allStates);
    for (const imp of carImpacts) {
      if ((imp.carA.isPlayer || imp.carB.isPlayer) && this.phase === 'racing') {
        this.audio.playImpact(imp.impactSpeed);
        this.cameraShake = Math.min(0.55, imp.impactSpeed * 0.025);
        this.particles.spawnImpactSparks(imp.point, 8);
      }
    }

    // Tire smoke & off-track gravel dust particles
    this.smokeAccum += dt;
    if (this.smokeAccum > 0.045) {
      this.smokeAccum = 0;
      for (const entity of this.cars) {
        const s = entity.state;
        if ((s.isDrifting || s.offTrack) && s.speedMs > 8) {
          _carFwd.set(-Math.sin(s.heading), 0, -Math.cos(s.heading));
          _carRight.set(Math.cos(s.heading), 0, -Math.sin(s.heading));
          const color = s.offTrack ? 0xa89f8d : 0xe4e4e7;
          for (const side of [-0.88, 0.88]) {
            const wx = s.position.x - _carFwd.x * 1.35 + _carRight.x * side;
            const wz = s.position.z - _carFwd.z * 1.35 + _carRight.z * side;
            this.particles.spawn(
              wx,
              s.position.y + 0.18,
              wz,
              (Math.random() - 0.5) * 1.6,
              0.7 + Math.random() * 0.8,
              (Math.random() - 0.5) * 1.6,
              0.42,
              0.22,
              0.85,
              color,
            );
          }
        }
      }
    }
    this.particles.update(dt);

    // Move directional shadow frustum with player car for razor-sharp shadows everywhere
    if (!this.isSoftwareGl && this.track) {
      const sp = this.track.config.theme.sunPosition;
      this.sunLight.position.set(
        player.state.position.x + sp[0] * 0.45,
        player.state.position.y + sp[1] * 0.65,
        player.state.position.z + sp[2] * 0.45,
      );
      this.sunLight.target.position.copy(player.state.position);
      this.sunLight.target.updateMatrixWorld();
    }

    // Audio engine telemetry
    const engineActive = this.phase === 'countdown' || this.phase === 'racing';
    this.audio.updateTelemetry(
      engineActive,
      player.state.rpm,
      player.state.maxRpm,
      playerInputs.throttle,
      player.state.driftIntensity,
      player.state.onCurb,
      player.state.speedMs,
    );

    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);
    this.updateCamera(dt);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
  }

  private updateCamera(dt: number): void {
    const player = this.cars[0]?.state;
    if (!player) return;

    _carFwd.set(-Math.sin(player.heading), 0, -Math.cos(player.heading));
    _carRight.set(Math.cos(player.heading), 0, -Math.sin(player.heading));

    if (this.phase === 'title') {
      // Sweeping cinematic showcase camera following the live pack
      this.titlePanAngle += dt * 0.16;
      const dist = 13.5;
      _camGoalPos.set(
        player.position.x + Math.sin(this.titlePanAngle) * dist,
        player.position.y + 4.4,
        player.position.z + Math.cos(this.titlePanAngle) * dist,
      );
      _camGoalLook.copy(player.position).add(new THREE.Vector3(0, 0.9, 0));
      this.camera.position.lerp(_camGoalPos, 1 - Math.exp(-4.5 * dt));
      _camCurLook.lerp(_camGoalLook, 1 - Math.exp(-6.0 * dt));
      this.camera.lookAt(_camCurLook);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 4, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    const speedNorm = THREE.MathUtils.clamp(player.speedMs / 78, 0, 1);

    if (this.cameraMode === 'hood') {
      _camGoalPos.copy(player.position).addScaledVector(_carFwd, -0.18);
      _camGoalPos.y += 1.24;
      _camGoalLook.copy(player.position).addScaledVector(_carFwd, 24);
      _camGoalLook.y += 0.95;

      this.camera.position.copy(_camGoalPos);
      this.camera.lookAt(_camGoalLook);
      const targetFov = 66 + speedNorm * 14;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    } else {
      const backDist = this.cameraMode === 'far' ? 11.2 : 7.8;
      const height = this.cameraMode === 'far' ? 4.4 : 3.1;
      const lookAhead = this.cameraMode === 'far' ? 10 : 12;

      // Dynamic drift lag keeps car framed off-center naturally through turns
      const lateralLag = THREE.MathUtils.clamp(-player.lateralSpeed * 0.09, -1.6, 1.6);

      _camGoalPos
        .copy(player.position)
        .addScaledVector(_carFwd, -backDist)
        .addScaledVector(_carRight, lateralLag);
      _camGoalPos.y += height;

      if (this.cameraShake > 0.005) {
        _camGoalPos.x += (Math.random() - 0.5) * this.cameraShake;
        _camGoalPos.y += (Math.random() - 0.5) * this.cameraShake * 0.7;
      }

      _camGoalLook.copy(player.position).addScaledVector(_carFwd, lookAhead);
      _camGoalLook.y += 1.05;

      const posDamp = 1 - Math.exp(-9.5 * dt);
      const lookDamp = 1 - Math.exp(-13.0 * dt);
      this.camera.position.lerp(_camGoalPos, posDamp);
      _camCurLook.lerp(_camGoalLook, lookDamp);
      this.camera.lookAt(_camCurLook);

      const targetFov = 62 + speedNorm * 15;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud(force: boolean): void {
    if (!this.track || this.cars.length === 0) return;
    void force;

    const sorted = [...this.cars].sort((a, b) => {
      if (a.state.finished && b.state.finished) {
        return (a.state.finishTimeMs ?? 0) - (b.state.finishTimeMs ?? 0);
      }
      if (a.state.finished) return -1;
      if (b.state.finished) return 1;
      return b.state.totalProgress - a.state.totalProgress;
    });

    const standings: RacerStandingsEntry[] = sorted.map((c, idx) => ({
      id: c.state.id,
      name: c.state.name,
      carName: c.state.carName,
      cssColor: c.state.cssColor,
      isPlayer: c.state.isPlayer,
      position: idx + 1,
      lap: Math.min(c.state.lap, this.track!.config.totalLaps),
      totalProgress: c.state.totalProgress,
      bestLapMs: c.state.bestLapMs,
      finishTimeMs: c.state.finishTimeMs,
      finished: c.state.finished,
    }));

    const player = this.cars[0].state;
    const playerStanding = standings.find((s) => s.isPlayer);

    // Minimap normalized coordinates
    const samples = this.track.samples;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < samples.length; i += 4) {
      const p = samples[i].point;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    const minimapBlips = this.cars.map((c) => ({
      x: (c.state.position.x - cx) / span + 0.5,
      z: (c.state.position.z - cz) / span + 0.5,
      isPlayer: c.state.isPlayer,
      color: c.state.cssColor,
    }));

    this.onHudUpdate({
      phase: this.phase,
      trackId: this.trackId,
      cameraMode: this.cameraMode,
      speedKmh: Math.round(player.speedMs * 3.6),
      rpm: Math.round(player.rpm),
      maxRpm: player.maxRpm,
      gear: player.gear,
      lap: Math.min(player.lap, this.track.config.totalLaps),
      totalLaps: this.track.config.totalLaps,
      position: playerStanding?.position ?? 6,
      totalCars: this.cars.length,
      raceTimeMs: this.raceElapsedMs,
      currentLapMs: Math.max(0, this.raceElapsedMs - player.lapStartTimeMs),
      bestLapMs: player.bestLapMs,
      lastLapMs: player.lastLapMs,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      isDrifting: player.isDrifting,
      offTrack: player.offTrack,
      wrongWay: player.wrongWay,
      newBestBanner: this.newBestBannerTimer > 0,
      standings,
      minimapPath: this.track.minimapPath,
      minimapBlips,
      muted: this.audio.isMuted(),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    this.audio.dispose();
    this.particles.dispose();
    if (this.track) {
      this.track.dispose();
    }
    for (const c of this.cars) {
      c.rig.dispose();
    }
    this.envTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
