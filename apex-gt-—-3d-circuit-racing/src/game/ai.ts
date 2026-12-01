import * as THREE from 'three';
import type { RacerState } from './physics';
import type { BuiltTrack } from './tracks';
import type { ControlInputs } from './types';

const _toTarget = new THREE.Vector3();
const _carFwd = new THREE.Vector3();
const _carRight = new THREE.Vector3();

/**
 * Pure-pursuit spline AI controller with curvature-based corner braking,
 * racing-line apex targeting, and dynamic overtaking lane selection.
 */
export function computeAiInputs(
  car: RacerState,
  allCars: RacerState[],
  track: BuiltTrack,
  playerProgress: number,
  dt: number,
): ControlInputs {
  const N = track.samples.length;
  const stepMeters = track.totalLength / N;

  // Dynamic overtaking check: if a slower car is right ahead in our lane, shift lane smoothly
  let blockedAhead = false;
  let blockerSide = 0;
  _carFwd.set(-Math.sin(car.heading), 0, -Math.cos(car.heading));
  _carRight.set(Math.cos(car.heading), 0, -Math.sin(car.heading));

  for (const other of allCars) {
    if (other.id === car.id) continue;
    _toTarget.subVectors(other.position, car.position);
    const dist = _toTarget.length();
    if (dist < 18 && dist > 1) {
      const fwdProj = _toTarget.dot(_carFwd);
      const latProj = _toTarget.dot(_carRight);
      if (fwdProj > 0 && fwdProj < 16 && Math.abs(latProj) < 2.6) {
        blockedAhead = true;
        blockerSide = latProj >= 0 ? -1 : 1;
        break;
      }
    }
  }

  const maxLane = track.config.roadWidth * 0.34;
  if (blockedAhead) {
    car.aiTargetLaneOffset = THREE.MathUtils.clamp(blockerSide * maxLane, -maxLane, maxLane);
  } else {
    // Gently drift back toward natural staggered line
    const preferred = ((car.id.charCodeAt(0) % 5) - 2) * 1.1;
    car.aiTargetLaneOffset = THREE.MathUtils.damp(car.aiTargetLaneOffset, preferred, 0.8, dt);
  }
  car.aiLaneOffset = THREE.MathUtils.damp(car.aiLaneOffset, car.aiTargetLaneOffset, 2.5, dt);

  // Look-ahead distance scales with speed
  const lookAheadMeters = THREE.MathUtils.clamp(14 + car.speedMs * 0.48, 14, 42);
  const lookAheadSteps = Math.round(lookAheadMeters / stepMeters);
  const targetSample = track.samples[(car.sampleIndex + lookAheadSteps) % N];

  const targetPos = new THREE.Vector3()
    .copy(targetSample.point)
    .addScaledVector(targetSample.right, car.aiLaneOffset);

  _toTarget.subVectors(targetPos, car.position);
  _toTarget.y = 0;

  const angleToTarget = Math.atan2(-_toTarget.x, -_toTarget.z);
  let headingError = angleToTarget - car.heading;
  while (headingError > Math.PI) headingError -= Math.PI * 2;
  while (headingError < -Math.PI) headingError += Math.PI * 2;

  const steer = THREE.MathUtils.clamp(headingError * 2.4, -1, 1);

  // Scan upcoming curvature 20m..85m ahead to determine corner entry speed
  let peakCurvature = 0;
  const scanStart = Math.round(14 / stepMeters);
  const scanEnd = Math.round(85 / stepMeters);
  for (let s = scanStart; s <= scanEnd; s += 2) {
    const c = track.samples[(car.sampleIndex + s) % N].curvature;
    if (c > peakCurvature) peakCurvature = c;
  }

  // Max cornering speed v = sqrt(mu * g / curvature)
  const gLat = 13.8 * track.config.surfaceGrip * car.aiSkill;
  const maxSafeCornerSpeed =
    peakCurvature > 0.004
      ? Math.sqrt(gLat / peakCurvature)
      : car.spec.topSpeedKmh / 3.6;

  // Subtle rubber-banding (+-4%) so pack racing stays competitive
  const progressGap = playerProgress - car.totalProgress;
  const paceMod = THREE.MathUtils.clamp(1 + progressGap * 0.08, 0.96, 1.04);
  const desiredSpeed = Math.min((car.spec.topSpeedKmh / 3.6) * car.aiSkill * paceMod, maxSafeCornerSpeed);

  let throttle = 1.0;
  let brake = 0.0;

  if (car.forwardSpeed > desiredSpeed + 3.5) {
    throttle = 0;
    brake = THREE.MathUtils.clamp((car.forwardSpeed - desiredSpeed) / 14, 0.15, 0.95);
  } else if (car.forwardSpeed > desiredSpeed) {
    throttle = 0.25;
  } else if (Math.abs(headingError) > 0.45 && car.forwardSpeed > 22) {
    throttle = 0.55;
  }

  return {
    throttle,
    brake,
    steer,
    handbrake: false,
  };
}
