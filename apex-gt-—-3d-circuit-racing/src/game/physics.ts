import * as THREE from 'three';
import type { BuiltTrack } from './tracks';
import type { CarSpec, ControlInputs } from './types';

export interface RacerState {
  id: string;
  name: string;
  carName: string;
  cssColor: string;
  isPlayer: boolean;
  spec: CarSpec;
  aiSkill: number;
  aiLaneOffset: number;
  aiTargetLaneOffset: number;

  position: THREE.Vector3;
  velocity: THREE.Vector3;
  heading: number;
  angularVel: number;

  speedMs: number;
  forwardSpeed: number;
  lateralSpeed: number;
  steerAngle: number;
  wheelSpin: number;

  gear: number;
  rpm: number;
  maxRpm: number;

  pitchAngle: number;
  rollAngle: number;
  pitchVel: number;
  rollVel: number;

  isDrifting: boolean;
  driftIntensity: number;
  offTrack: boolean;
  onCurb: boolean;
  braking: boolean;
  wrongWay: boolean;

  sampleIndex: number;
  lap: number;
  lapProgress: number; // 0..1 along spline
  totalProgress: number; // lap + lapProgress
  furthestLapProgress: number;
  lapStartTimeMs: number;
  bestLapMs: number | null;
  lastLapMs: number | null;
  finished: boolean;
  finishTimeMs: number | null;
}

const GEAR_RATIOS = [3.6, 2.35, 1.72, 1.32, 1.04, 0.84];
const FINAL_DRIVE = 3.45;
const WHEEL_RADIUS = 0.34;
const MAX_RPM = 8200;
const IDLE_RPM = 1150;

// Reusable scratch vectors (zero GC in physics loop)
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _rel = new THREE.Vector3();

export function createInitialRacerState(
  id: string,
  name: string,
  carName: string,
  cssColor: string,
  isPlayer: boolean,
  spec: CarSpec,
  aiSkill: number,
  track: BuiltTrack,
  gridSlot: number,
): RacerState {
  // Place cars in staggered 2-wide F1/GT starting grid behind start line
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2 === 0 ? -1 : 1;
  const backMeters = 8 + row * 8.5;
  const stepMeters = track.totalLength / track.samples.length;
  const offsetIdx = Math.round(backMeters / stepMeters);
  const sampleIdx = (track.samples.length - offsetIdx) % track.samples.length;
  const sample = track.samples[sampleIdx];

  const latOffset = col * 3.1;
  const pos = new THREE.Vector3()
    .copy(sample.point)
    .addScaledVector(sample.right, latOffset);

  const heading = Math.atan2(-sample.tangent.x, -sample.tangent.z);

  return {
    id,
    name,
    carName,
    cssColor,
    isPlayer,
    spec,
    aiSkill,
    aiLaneOffset: latOffset,
    aiTargetLaneOffset: latOffset,

    position: pos,
    velocity: new THREE.Vector3(),
    heading,
    angularVel: 0,

    speedMs: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    steerAngle: 0,
    wheelSpin: 0,

    gear: 1,
    rpm: IDLE_RPM,
    maxRpm: MAX_RPM,

    pitchAngle: 0,
    rollAngle: 0,
    pitchVel: 0,
    rollVel: 0,

    isDrifting: false,
    driftIntensity: 0,
    offTrack: false,
    onCurb: false,
    braking: false,
    wrongWay: false,

    sampleIndex: sampleIdx,
    lap: 1,
    lapProgress: 0,
    totalProgress: -backMeters / track.totalLength,
    furthestLapProgress: 0,
    lapStartTimeMs: 0,
    bestLapMs: null,
    lastLapMs: null,
    finished: false,
    finishTimeMs: null,
  };
}

export interface PhysicsStepEvents {
  barrierImpactSpeed: number;
  gearChanged: boolean;
  lapCompleted: boolean;
  newBestLap: boolean;
  raceFinished: boolean;
}

export function stepCarPhysics(
  car: RacerState,
  inputs: ControlInputs,
  track: BuiltTrack,
  dt: number,
  raceElapsedMs: number,
  canMove: boolean,
): PhysicsStepEvents {
  const events: PhysicsStepEvents = {
    barrierImpactSpeed: 0,
    gearChanged: false,
    lapCompleted: false,
    newBestLap: false,
    raceFinished: false,
  };

  if (!canMove) {
    // Allow revving engine on grid before GO
    const targetRpm = IDLE_RPM + inputs.throttle * 5200;
    car.rpm = THREE.MathUtils.damp(car.rpm, targetRpm, 9, dt);
    car.braking = inputs.brake > 0.1 || inputs.handbrake;
    return events;
  }

  const spec = car.spec;
  const maxSpeedMs = spec.topSpeedKmh / 3.6;

  // Local axes from heading (-Z is forward when heading = 0)
  _fwd.set(-Math.sin(car.heading), 0, -Math.cos(car.heading));
  _right.set(Math.cos(car.heading), 0, -Math.sin(car.heading));

  const prevFwd = car.velocity.dot(_fwd);
  const prevLat = car.velocity.dot(_right);

  // Track surface probe
  const closest = track.findClosest(car.position, car.sampleIndex);
  car.sampleIndex = closest.sampleIndex;

  const halfRoad = track.config.roadWidth * 0.5;
  const curbOuter = halfRoad + 1.15;
  const barrierLimit = halfRoad + track.config.shoulderWidth - 1.1;
  const absLat = Math.abs(closest.lateralOffset);

  car.onCurb = absLat >= halfRoad - 0.1 && absLat <= curbOuter + 0.15;
  car.offTrack = absLat > curbOuter + 0.15;

  const surfaceGrip = car.offTrack
    ? 0.56
    : car.onCurb
      ? track.config.surfaceGrip * 0.94
      : track.config.surfaceGrip;

  // Steering: speed-sensitive lock + smooth input response
  const speedRatio = THREE.MathUtils.clamp(Math.abs(prevFwd) / 72, 0, 1);
  const maxSteer = THREE.MathUtils.lerp(0.56, 0.21, Math.pow(speedRatio, 0.85));
  const targetSteer = inputs.steer * maxSteer;
  const steerSpeed = Math.abs(targetSteer) > Math.abs(car.steerAngle) ? 8.5 : 11.5;
  car.steerAngle = THREE.MathUtils.damp(car.steerAngle, targetSteer, steerSpeed, dt);

  // Longitudinal forces: engine + braking + aero drag + rolling drag
  const throttle = THREE.MathUtils.clamp(inputs.throttle, 0, 1);
  const brake = THREE.MathUtils.clamp(inputs.brake, 0, 1);
  car.braking = (brake > 0.1 && prevFwd > 0.5) || inputs.handbrake;

  // Engine torque band based on speed vs gear
  const wheelOmega = Math.max(0, prevFwd) / WHEEL_RADIUS;
  const ratio = GEAR_RATIOS[car.gear - 1] * FINAL_DRIVE;
  const calcRpm = Math.max(IDLE_RPM, (wheelOmega * ratio * 60) / (2 * Math.PI));
  const targetRpm = THREE.MathUtils.clamp(
    throttle > 0.05 ? Math.max(calcRpm, IDLE_RPM + throttle * 1600) : calcRpm,
    IDLE_RPM,
    MAX_RPM,
  );
  car.rpm = THREE.MathUtils.damp(car.rpm, targetRpm, 14, dt);

  // Automatic 6-speed gearbox shifting
  const oldGear = car.gear;
  if (car.rpm > 7450 && car.gear < 6 && prevFwd > 8) {
    car.gear++;
    car.rpm *= 0.74;
  } else if (car.rpm < 3100 && car.gear > 1) {
    car.gear--;
    car.rpm = Math.min(MAX_RPM * 0.85, car.rpm * 1.28);
  }
  if (car.gear !== oldGear) {
    events.gearChanged = true;
  }

  // Torque multiplier peaks in mid-high RPMs and tapers cleanly at top speed
  const rpmNorm = THREE.MathUtils.clamp((car.rpm - IDLE_RPM) / (MAX_RPM - IDLE_RPM), 0, 1);
  const torqueFactor = 0.78 + 0.34 * Math.sin(rpmNorm * Math.PI);
  const speedHeadroom = THREE.MathUtils.clamp(1 - Math.pow(Math.max(0, prevFwd) / maxSpeedMs, 2.4), 0, 1);
  const driveForce = throttle * spec.engineForce * torqueFactor * speedHeadroom * surfaceGrip;

  let longForce = driveForce;
  if (brake > 0.05) {
    if (prevFwd > 1.2) {
      longForce -= brake * spec.brakeForce * surfaceGrip;
    } else {
      // Reverse gear
      longForce -= brake * spec.engineForce * 0.45;
    }
  }
  if (inputs.handbrake && Math.abs(prevFwd) > 1.5) {
    longForce -= Math.sign(prevFwd) * spec.brakeForce * 0.42;
  }

  // Aerodynamic drag + rolling resistance (much heavier off-track)
  const dragCoeff = 0.46;
  const rollingCoeff = car.offTrack ? 420 : 120;
  const aeroDrag = -dragCoeff * prevFwd * Math.abs(prevFwd);
  const rollingDrag = Math.abs(prevFwd) > 0.1 ? -Math.sign(prevFwd) * rollingCoeff : 0;
  longForce += aeroDrag + rollingDrag;

  const longAccel = longForce / spec.mass;

  // Weight transfer modifies front/rear grip balance
  const weightShift = THREE.MathUtils.clamp(longAccel / 18, -0.32, 0.32);
  const frontGripFactor = 1.0 - weightShift * 0.45; // braking increases front bite
  const rearGripFactor = (1.0 + weightShift * 0.42) * (inputs.handbrake ? 0.42 : 1.0);

  // Bicycle / Pacejka-inspired yaw & lateral grip
  const absSpeed = Math.hypot(prevFwd, prevLat);
  const slipAngle = Math.atan2(prevLat, Math.max(Math.abs(prevFwd), 2.5));

  // Lateral tire restoring force saturates smoothly instead of snapping
  const lateralGripStrength =
    spec.cornerGrip * surfaceGrip * rearGripFactor * (spec.drivetrain === 'AWD' ? 1.07 : 1.0);
  const maxLatAccel = 16.5 * lateralGripStrength;
  const rawLatAccel = -Math.tanh(slipAngle * 4.2) * maxLatAccel * THREE.MathUtils.clamp(absSpeed / 6, 0.15, 1.0);

  // Yaw response from steering angle
  const wheelbase = 2.74;
  const targetYawRate =
    Math.abs(prevFwd) > 0.8
      ? ((prevFwd / wheelbase) * Math.tan(car.steerAngle)) *
        frontGripFactor *
        (inputs.handbrake ? 1.38 : 1.0) *
        THREE.MathUtils.clamp(surfaceGrip + 0.18, 0.65, 1.05)
      : 0;

  // Damped angular velocity so oversteer feels weighty and recoverable
  const yawResponse = inputs.handbrake ? 10.5 : 8.2;
  car.angularVel = THREE.MathUtils.damp(car.angularVel, targetYawRate, yawResponse, dt);

  // Slight power-oversteer kick on RWD cars under hard throttle + steering
  if (spec.drivetrain === 'RWD' && throttle > 0.75 && Math.abs(car.steerAngle) > 0.12 && prevFwd > 14) {
    car.angularVel += Math.sign(car.steerAngle) * spec.driftSlipFactor * 0.22 * dt;
  }

  car.heading += car.angularVel * dt;

  // Recompute forward/right after heading update & apply accelerations
  _fwd.set(-Math.sin(car.heading), 0, -Math.cos(car.heading));
  _right.set(Math.cos(car.heading), 0, -Math.sin(car.heading));

  let nextFwd = prevFwd + longAccel * dt;
  // Clamp reverse speed
  if (nextFwd < -16) nextFwd = -16;
  // Prevent tiny creep when stopped
  if (Math.abs(nextFwd) < 0.08 && throttle < 0.02 && brake < 0.02) {
    nextFwd = 0;
  }

  let nextLat = prevLat + rawLatAccel * dt;
  // Low-speed static lateral friction prevents sideways sliding at standstill
  if (absSpeed < 3.0) {
    nextLat = THREE.MathUtils.damp(nextLat, 0, 12, dt);
  } else {
    nextLat *= Math.exp(-0.9 * dt);
  }

  car.velocity.copy(_fwd).multiplyScalar(nextFwd).addScaledVector(_right, nextLat);

  // Advance horizontal position
  car.position.x += car.velocity.x * dt;
  car.position.z += car.velocity.z * dt;

  // Re-evaluate track position for elevation & barrier collision
  const postClosest = track.findClosest(car.position, car.sampleIndex);
  car.sampleIndex = postClosest.sampleIndex;

  // Smooth vertical road-following
  car.position.y = THREE.MathUtils.damp(car.position.y, postClosest.point.y, 24, dt);

  // Barrier collision (soft scrape + elastic pushback along track normal)
  if (Math.abs(postClosest.lateralOffset) > barrierLimit) {
    const sign = Math.sign(postClosest.lateralOffset);
    const penetration = Math.abs(postClosest.lateralOffset) - barrierLimit;
    car.position.addScaledVector(postClosest.right, -sign * penetration);

    // Reflect/dampen velocity component pushing into wall
    const intoWall = car.velocity.dot(postClosest.right) * sign;
    if (intoWall > 0) {
      events.barrierImpactSpeed = intoWall;
      car.velocity.addScaledVector(postClosest.right, -sign * intoWall * 1.28);
      car.velocity.multiplyScalar(0.92); // wall scrub energy loss
      car.angularVel *= 0.65;
    }
  }

  car.forwardSpeed = car.velocity.dot(_fwd);
  car.lateralSpeed = car.velocity.dot(_right);
  car.speedMs = Math.hypot(car.forwardSpeed, car.lateralSpeed);
  car.wheelSpin += (car.forwardSpeed / WHEEL_RADIUS) * dt;

  // Drift detection
  const slipDeg = Math.abs(THREE.MathUtils.radToDeg(Math.atan2(car.lateralSpeed, Math.max(Math.abs(car.forwardSpeed), 4))));
  car.isDrifting = car.speedMs > 12 && (slipDeg > 11 || (inputs.handbrake && slipDeg > 6));
  car.driftIntensity = car.isDrifting ? THREE.MathUtils.clamp((slipDeg - 8) / 28, 0.2, 1) : 0;

  // Suspension pitch (longitudinal accel) & roll (lateral accel) spring dynamics
  const targetPitch = THREE.MathUtils.clamp(-longAccel * 0.0028, -0.045, 0.045);
  const latG = car.angularVel * car.forwardSpeed;
  const targetRoll = THREE.MathUtils.clamp(latG * 0.0026, -0.065, 0.065);
  car.pitchAngle = THREE.MathUtils.damp(car.pitchAngle, targetPitch, 10, dt);
  car.rollAngle = THREE.MathUtils.damp(car.rollAngle, targetRoll, 10, dt);

  // Wrong-way detection
  const headingDotTangent = _fwd.dot(postClosest.tangent);
  car.wrongWay = car.speedMs > 5 && headingDotTangent < -0.35;

  // Lap & progress tracking (robust wrap-around at t = 0)
  const newT = postClosest.t;
  const deltaT = newT - car.lapProgress;

  if (car.totalProgress < 0) {
    // Still behind start line on opening launch
    if (newT < 0.25) {
      car.lapProgress = newT;
      car.totalProgress = newT;
      car.furthestLapProgress = newT;
      car.lapStartTimeMs = raceElapsedMs;
    } else {
      car.totalProgress = -(1 - newT);
    }
  } else {
    // Forward wrap across finish line: prev > 0.82 -> new < 0.18
    if (deltaT < -0.65 && car.furthestLapProgress > 0.72) {
      const lapDuration = raceElapsedMs - car.lapStartTimeMs;
      if (lapDuration > 4000) {
        car.lastLapMs = lapDuration;
        if (car.bestLapMs === null || lapDuration < car.bestLapMs) {
          car.bestLapMs = lapDuration;
          events.newBestLap = true;
        }
        events.lapCompleted = true;
      }
      car.lapStartTimeMs = raceElapsedMs;
      car.lap++;
      car.furthestLapProgress = newT;
      if (car.lap > track.config.totalLaps && !car.finished) {
        car.finished = true;
        car.finishTimeMs = raceElapsedMs;
        events.raceFinished = true;
      }
    } else if (deltaT > 0.65) {
      // Crossed start line backwards — clamp lap progress
    } else {
      if (newT > car.furthestLapProgress && newT - car.furthestLapProgress < 0.35) {
        car.furthestLapProgress = newT;
      }
    }
    car.lapProgress = newT;
    car.totalProgress = (car.lap - 1) + car.lapProgress;
  }

  return events;
}

export function resolveCarCollisions(
  cars: RacerState[],
): { carA: RacerState; carB: RacerState; impactSpeed: number; point: THREE.Vector3 }[] {
  const impacts: { carA: RacerState; carB: RacerState; impactSpeed: number; point: THREE.Vector3 }[] = [];
  const minDist = 2.35; // approximate bounding radius sum

  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      _rel.subVectors(b.position, a.position);
      _rel.y = 0;
      const dist = _rel.length();
      if (dist > 0.001 && dist < minDist) {
        _rel.divideScalar(dist); // collision normal A -> B
        const overlap = minDist - dist;

        // Separate cars equally
        a.position.addScaledVector(_rel, -overlap * 0.5);
        b.position.addScaledVector(_rel, overlap * 0.5);

        const relVelNormal = (b.velocity.x - a.velocity.x) * _rel.x + (b.velocity.z - a.velocity.z) * _rel.z;
        if (relVelNormal < 0) {
          const restitution = 0.38;
          const jImpulse = (-(1 + restitution) * relVelNormal) / (1 / a.spec.mass + 1 / b.spec.mass);

          a.velocity.x -= (jImpulse / a.spec.mass) * _rel.x;
          a.velocity.z -= (jImpulse / a.spec.mass) * _rel.z;
          b.velocity.x += (jImpulse / b.spec.mass) * _rel.x;
          b.velocity.z += (jImpulse / b.spec.mass) * _rel.z;

          const impactSpeed = Math.abs(relVelNormal);
          if (impactSpeed > 2.0) {
            impacts.push({
              carA: a,
              carB: b,
              impactSpeed,
              point: new THREE.Vector3().addVectors(a.position, b.position).multiplyScalar(0.5),
            });
          }
        }
      }
    }
  }
  return impacts;
}
