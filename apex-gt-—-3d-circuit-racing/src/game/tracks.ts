import * as THREE from 'three';
import { createTrackTextures, type ProceduralTextureSet } from './textures';
import type { TrackConfig, TrackId, TrackSample } from './types';

export const TRACK_CONFIGS: TrackConfig[] = [
  {
    id: 'solstice_circuit',
    name: 'Solstice Circuit',
    location: 'Tuscany, Italy',
    surfaceLabel: 'High-Grip GP Asphalt',
    lengthLabel: '2.4 km Loop',
    difficulty: 'Balanced',
    description: 'Flowing high-speed sweepers, a heavy braking chicane, and golden-hour elevation changes.',
    totalLaps: 3,
    roadWidth: 16,
    shoulderWidth: 4.5,
    surfaceGrip: 1.0,
    asphaltTint: '#2b2d33',
    controlPoints: [
      [0, 0, 140],
      [0, 0, 20],
      [18, 1.5, -120],
      [95, 5.0, -215],
      [220, 8.5, -210],
      [300, 6.0, -135],
      [275, 2.0, -40],
      [195, 1.0, 10],
      [255, 3.5, 105],
      [330, 5.0, 210],
      [255, 2.5, 295],
      [120, 0.5, 280],
      [42, 0.0, 235],
    ],
    theme: {
      skyColor: 0xe6a87c,
      fogColor: 0xdfb18c,
      fogDensity: 0.00145,
      hemiSky: 0xffe4c4,
      hemiGround: 0x4b4237,
      hemiIntensity: 0.72,
      sunColor: 0xffd2a1,
      sunIntensity: 1.9,
      sunPosition: [180, 110, -140],
      rimColor: 0x93c5fd,
      rimIntensity: 0.5,
      terrainBaseHex: '#6c7a49',
      terrainAccentHex: '#8d7b52',
      curbColorA: '#dc2626',
      curbColorB: '#f8fafc',
      barrierColor: 0xcbd5e1,
      sceneryType: 'mediterranean',
      hasWater: false,
      waterLevel: -6,
      waterColor: 0x1d4ed8,
    },
  },
  {
    id: 'kitzbuhel_ridge',
    name: 'Kitzbühel Ridge',
    location: 'Tyrol, Austria',
    surfaceLabel: 'Cold Alpine Tarmac',
    lengthLabel: '2.7 km Mountain Pass',
    difficulty: 'Technical',
    description: 'Steep climbs, technical hairpins, and fast blind descents along an alpine ridge.',
    totalLaps: 3,
    roadWidth: 14,
    shoulderWidth: 4.0,
    surfaceGrip: 0.94,
    asphaltTint: '#272930',
    controlPoints: [
      [0, 0, 150],
      [0, 0, 10],
      [25, 4.0, -130],
      [120, 14.0, -230],
      [240, 24.0, -210],
      [285, 27.0, -110],
      [215, 22.0, -45],
      [150, 17.5, -85],
      [115, 13.0, -15],
      [205, 14.0, 75],
      [295, 10.0, 175],
      [230, 4.5, 285],
      [105, 1.5, 290],
      [35, 0.2, 235],
    ],
    theme: {
      skyColor: 0x9ec4db,
      fogColor: 0xb6d3e6,
      fogDensity: 0.00155,
      hemiSky: 0xdbeafe,
      hemiGround: 0x3b4d3e,
      hemiIntensity: 0.8,
      sunColor: 0xfff5e4,
      sunIntensity: 1.75,
      sunPosition: [-160, 160, 120],
      rimColor: 0xbae6fd,
      rimIntensity: 0.55,
      terrainBaseHex: '#466146',
      terrainAccentHex: '#6b7280',
      curbColorA: '#2563eb',
      curbColorB: '#f8fafc',
      barrierColor: 0x94a3b8,
      sceneryType: 'alpine',
      hasWater: false,
      waterLevel: -10,
      waterColor: 0x0284c7,
    },
  },
  {
    id: 'harbor_gp',
    name: 'Harbor Grand Prix',
    location: 'Yokohama Bay',
    surfaceLabel: 'Damp Street Tarmac',
    lengthLabel: '2.2 km Street Circuit',
    difficulty: 'Drift Friendly',
    description: 'Twilight waterfront straights, tight street corners, and an elevated bayfront overpass.',
    totalLaps: 3,
    roadWidth: 14.8,
    shoulderWidth: 3.2,
    surfaceGrip: 0.9,
    asphaltTint: '#1f2229',
    controlPoints: [
      [0, 0.5, 135],
      [0, 0.5, -10],
      [0, 0.5, -165],
      [75, 0.5, -225],
      [195, 2.5, -220],
      [265, 7.5, -155],
      [265, 8.5, -35],
      [195, 5.5, 25],
      [135, 1.5, -20],
      [95, 0.5, 55],
      [185, 0.5, 145],
      [230, 0.5, 245],
      [130, 0.5, 290],
      [35, 0.5, 245],
    ],
    theme: {
      skyColor: 0x162038,
      fogColor: 0x1a2642,
      fogDensity: 0.00175,
      hemiSky: 0x60a5fa,
      hemiGround: 0x1e293b,
      hemiIntensity: 0.68,
      sunColor: 0xfdba74,
      sunIntensity: 1.5,
      sunPosition: [-190, 85, -190],
      rimColor: 0x38bdf8,
      rimIntensity: 0.85,
      terrainBaseHex: '#2c3340',
      terrainAccentHex: '#3f4858',
      curbColorA: '#f59e0b',
      curbColorB: '#18181b',
      barrierColor: 0x475569,
      sceneryType: 'harbor',
      hasWater: true,
      waterLevel: -2.2,
      waterColor: 0x0c2442,
    },
  },
];

export interface ClosestTrackResult {
  sampleIndex: number;
  t: number;
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  lateralOffset: number;
  distanceSq: number;
}

export interface BuiltTrack {
  config: TrackConfig;
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  totalLength: number;
  group: THREE.Group;
  textures: ProceduralTextureSet;
  minimapPath: { x: number; z: number }[];
  findClosest: (pos: THREE.Vector3, hintIndex?: number) => ClosestTrackResult;
  dispose: () => void;
}

const SAMPLE_COUNT = 520;

export function getTrackConfig(id: TrackId): TrackConfig {
  return TRACK_CONFIGS.find((t) => t.id === id) ?? TRACK_CONFIGS[0];
}

export function buildTrack(
  config: TrackConfig,
  maxAniso: number,
  isSoftwareGl: boolean,
): BuiltTrack {
  const vectors = config.controlPoints.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(vectors, true, 'catmullrom', 0.5);
  const totalLength = curve.getLength();

  const textures = createTrackTextures(
    maxAniso,
    config.asphaltTint,
    config.theme.curbColorA,
    config.theme.curbColorB,
    config.theme.terrainBaseHex,
    config.theme.terrainAccentHex,
  );

  // Sample spline uniformly
  const samples: TrackSample[] = [];
  const worldUp = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const t = i / SAMPLE_COUNT;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
    const up = new THREE.Vector3().crossVectors(right, tangent).normalize();
    samples.push({ t, point, tangent, right, up, curvature: 0 });
  }

  // Compute signed/unsigned curvature for AI braking & braking boards
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = samples[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const next = samples[(i + 2) % SAMPLE_COUNT];
    const dTan = new THREE.Vector3().subVectors(next.tangent, prev.tangent);
    const segLen = (4 / SAMPLE_COUNT) * totalLength;
    samples[i].curvature = dTan.length() / Math.max(segLen, 0.1);
  }

  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [textures];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const halfRoad = config.roadWidth * 0.5;
  const curbWidth = 1.15;
  const barrierOffset = halfRoad + config.shoulderWidth;

  // 1. Road Ribbon Mesh
  {
    const positions = new Float32Array((SAMPLE_COUNT + 1) * 2 * 3);
    const normals = new Float32Array((SAMPLE_COUNT + 1) * 2 * 3);
    const uvs = new Float32Array((SAMPLE_COUNT + 1) * 2 * 2);
    const indices: number[] = [];

    const vRepeat = totalLength / 18;

    for (let i = 0; i <= SAMPLE_COUNT; i++) {
      const s = samples[i % SAMPLE_COUNT];
      const vCoord = (i / SAMPLE_COUNT) * vRepeat;

      const leftPt = new THREE.Vector3().copy(s.point).addScaledVector(s.right, -halfRoad);
      const rightPt = new THREE.Vector3().copy(s.point).addScaledVector(s.right, halfRoad);

      const base = i * 6;
      positions[base] = leftPt.x;
      positions[base + 1] = leftPt.y;
      positions[base + 2] = leftPt.z;
      positions[base + 3] = rightPt.x;
      positions[base + 4] = rightPt.y;
      positions[base + 5] = rightPt.z;

      normals[base] = s.up.x;
      normals[base + 1] = s.up.y;
      normals[base + 2] = s.up.z;
      normals[base + 3] = s.up.x;
      normals[base + 4] = s.up.y;
      normals[base + 5] = s.up.z;

      const uvBase = i * 4;
      uvs[uvBase] = 0;
      uvs[uvBase + 1] = vCoord;
      uvs[uvBase + 2] = 1;
      uvs[uvBase + 3] = vCoord;

      if (i < SAMPLE_COUNT) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }

    const roadGeo = trackGeo(new THREE.BufferGeometry());
    roadGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    roadGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    roadGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);

    const roadMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.asphaltMap,
        roughnessMap: textures.asphaltRoughness,
        roughness: config.id === 'harbor_gp' ? 0.42 : 0.72,
        metalness: config.id === 'harbor_gp' ? 0.16 : 0.04,
      }),
    );

    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = !isSoftwareGl;
    group.add(roadMesh);
  }

  // 2. Shoulder Apron + Painted Rumble Curbs (Left & Right)
  const buildSideStrip = (
    innerOffset: number,
    outerOffset: number,
    yBias: number,
    mat: THREE.Material,
    vScale: number,
  ) => {
    const positions = new Float32Array((SAMPLE_COUNT + 1) * 2 * 3);
    const normals = new Float32Array((SAMPLE_COUNT + 1) * 2 * 3);
    const uvs = new Float32Array((SAMPLE_COUNT + 1) * 2 * 2);
    const indices: number[] = [];
    const vRepeat = totalLength / vScale;

    for (let i = 0; i <= SAMPLE_COUNT; i++) {
      const s = samples[i % SAMPLE_COUNT];
      const vCoord = (i / SAMPLE_COUNT) * vRepeat;

      const pA = new THREE.Vector3().copy(s.point).addScaledVector(s.right, innerOffset);
      const pB = new THREE.Vector3().copy(s.point).addScaledVector(s.right, outerOffset);
      pA.y += yBias;
      pB.y += yBias;

      const base = i * 6;
      positions[base] = pA.x;
      positions[base + 1] = pA.y;
      positions[base + 2] = pA.z;
      positions[base + 3] = pB.x;
      positions[base + 4] = pB.y;
      positions[base + 5] = pB.z;

      normals[base] = s.up.x;
      normals[base + 1] = s.up.y;
      normals[base + 2] = s.up.z;
      normals[base + 3] = s.up.x;
      normals[base + 4] = s.up.y;
      normals[base + 5] = s.up.z;

      const uvBase = i * 4;
      uvs[uvBase] = 0;
      uvs[uvBase + 1] = vCoord;
      uvs[uvBase + 2] = 1;
      uvs[uvBase + 3] = vCoord;

      if (i < SAMPLE_COUNT) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        if (outerOffset > innerOffset) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }

    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = !isSoftwareGl;
    group.add(mesh);
  };

  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.curbMap,
      roughness: 0.6,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  buildSideStrip(-halfRoad - curbWidth, -halfRoad, 0.025, curbMat, 6.0);
  buildSideStrip(halfRoad, halfRoad + curbWidth, 0.025, curbMat, 6.0);

  const shoulderMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: config.theme.sceneryType === 'harbor' ? 0x334155 : 0x4b5340,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  buildSideStrip(-barrierOffset - 0.6, -halfRoad - curbWidth, -0.02, shoulderMat, 12.0);
  buildSideStrip(halfRoad + curbWidth, barrierOffset + 0.6, -0.02, shoulderMat, 12.0);

  // 3. Outer Safety Barriers (Armco / Concrete Walls)
  const buildBarrierWall = (offset: number, height: number) => {
    const positions = new Float32Array((SAMPLE_COUNT + 1) * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i <= SAMPLE_COUNT; i++) {
      const s = samples[i % SAMPLE_COUNT];
      const basePt = new THREE.Vector3().copy(s.point).addScaledVector(s.right, offset);
      const base = i * 6;
      positions[base] = basePt.x;
      positions[base + 1] = basePt.y - 0.1;
      positions[base + 2] = basePt.z;
      positions[base + 3] = basePt.x;
      positions[base + 4] = basePt.y + height;
      positions[base + 5] = basePt.z;

      if (i < SAMPLE_COUNT) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        if (offset > 0) {
          indices.push(a, b, c, b, d, c);
        } else {
          indices.push(a, c, b, b, c, d);
        }
      }
    }
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: config.theme.barrierColor,
        roughness: 0.45,
        metalness: config.theme.sceneryType === 'harbor' ? 0.25 : 0.6,
        side: THREE.DoubleSide,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = !isSoftwareGl;
    group.add(mesh);
  };
  buildBarrierWall(-barrierOffset, 0.95);
  buildBarrierWall(barrierOffset, 0.95);

  // 4. Start / Finish Line & Gantry Arch
  {
    const s0 = samples[0];
    const sfGeo = trackGeo(new THREE.PlaneGeometry(config.roadWidth, 3.8));
    sfGeo.rotateX(-Math.PI / 2);
    const sfMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.startLineMap,
        roughness: 0.65,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const sfMesh = new THREE.Mesh(sfGeo, sfMat);
    const yaw0 = Math.atan2(-s0.tangent.x, -s0.tangent.z);
    sfMesh.position.copy(s0.point).add(new THREE.Vector3(0, 0.04, 0));
    sfMesh.rotation.y = yaw0;
    group.add(sfMesh);

    // Gantry pillars & overhead banner
    const gantryGroup = new THREE.Group();
    gantryGroup.position.copy(s0.point);
    gantryGroup.rotation.y = yaw0;

    const gantryMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.8, roughness: 0.3 }),
    );
    const pillarGeo = trackGeo(new THREE.BoxGeometry(0.8, 7.2, 0.8));
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(pillarGeo, gantryMat);
      p.position.set(side * (halfRoad + 1.4), 3.6, 0);
      p.castShadow = !isSoftwareGl;
      gantryGroup.add(p);
    }
    const beamGeo = trackGeo(new THREE.BoxGeometry(config.roadWidth + 3.6, 1.8, 0.7));
    const beam = new THREE.Mesh(beamGeo, gantryMat);
    beam.position.set(0, 6.7, 0);
    gantryGroup.add(beam);

    const bannerGeo = trackGeo(new THREE.PlaneGeometry(config.roadWidth + 1.8, 1.55));
    const bannerMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.gantryBannerMap,
        roughness: 0.35,
        emissive: 0xffffff,
        emissiveMap: textures.gantryBannerMap,
        emissiveIntensity: 0.25,
      }),
    );
    const frontBanner = new THREE.Mesh(bannerGeo, bannerMat);
    frontBanner.position.set(0, 6.7, 0.37);
    const backBanner = new THREE.Mesh(bannerGeo, bannerMat);
    backBanner.position.set(0, 6.7, -0.37);
    backBanner.rotation.y = Math.PI;
    gantryGroup.add(frontBanner, backBanner);
    group.add(gantryGroup);
  }

  // 5. Distance Braking Boards before high-curvature corners
  {
    const postGeo = trackGeo(new THREE.BoxGeometry(0.12, 2.2, 0.12));
    const boardGeo = trackGeo(new THREE.PlaneGeometry(1.8, 1.1));
    const postMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x52525b, metalness: 0.7, roughness: 0.4 }));

    let lastBoardIdx = -60;
    for (let i = 30; i < SAMPLE_COUNT - 15; i++) {
      if (samples[i].curvature > 0.022 && i - lastBoardIdx > 55) {
        lastBoardIdx = i;
        // Place 100m and 50m boards ahead of corner
        const stepMeters = totalLength / SAMPLE_COUNT;
        for (const distMeters of [100, 50]) {
          const offsetIdx = Math.round(distMeters / stepMeters);
          const bi = (i - offsetIdx + SAMPLE_COUNT) % SAMPLE_COUNT;
          const bs = samples[bi];
          const boardMat = trackMat(
            new THREE.MeshStandardMaterial({
              map: textures.brakeBoardTextures[distMeters],
              roughness: 0.45,
              side: THREE.DoubleSide,
            }),
          );
          const bGroup = new THREE.Group();
          bGroup.position.copy(bs.point).addScaledVector(bs.right, halfRoad + 2.2);
          bGroup.rotation.y = Math.atan2(-bs.tangent.x, -bs.tangent.z);

          const post = new THREE.Mesh(postGeo, postMat);
          post.position.y = 1.1;
          const board = new THREE.Mesh(boardGeo, boardMat);
          board.position.set(0, 2.0, 0);
          bGroup.add(post, board);
          group.add(bGroup);
        }
      }
    }
  }

  // 6. Continuous Sculpted Surrounding Terrain (guaranteed depressed under roadbed!)
  const terrainHeightAt = (wx: number, wz: number): number => {
    let minD2 = Infinity;
    let nearestY = 0;
    // Stride through samples for fast terrain sculpting
    for (let i = 0; i < SAMPLE_COUNT; i += 2) {
      const p = samples[i].point;
      const dx = wx - p.x;
      const dz = wz - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD2) {
        minD2 = d2;
        nearestY = p.y;
      }
    }
    const dist = Math.sqrt(minD2);
    const roadClear = barrierOffset + 3.5;

    const ridge =
      Math.sin(wx * 0.011) * Math.cos(wz * 0.013) * 14 +
      Math.sin(wx * 0.027 + wz * 0.021) * 5.5 +
      Math.cos(wx * 0.005 - wz * 0.006) * 10;

    // Far perimeter mountain rise so no world edge is ever exposed
    const radialDist = Math.hypot(wx - 140, wz - 30);
    const outerRim = Math.max(0, radialDist - 390) * 0.14;

    if (config.theme.hasWater) {
      // Harbor: road sits on seawalls/piers, outer area drops into bay water except distant skyline hills
      const targetGround = radialDist > 420 ? outerRim * 0.8 + Math.abs(ridge) * 0.4 : -3.4;
      const blend = THREE.MathUtils.smoothstep(dist, roadClear - 1.5, roadClear + 14);
      return THREE.MathUtils.lerp(nearestY - 0.55, targetGround, blend);
    }

    const hillScale = config.theme.sceneryType === 'alpine' ? 1.55 : 0.75;
    const naturalY = nearestY * 0.45 + ridge * hillScale + outerRim;
    const blend = THREE.MathUtils.smoothstep(dist, roadClear, roadClear + 26);
    return THREE.MathUtils.lerp(nearestY - 0.48, naturalY, blend);
  };

  {
    const size = 1600;
    const segs = 104;
    const tGeo = trackGeo(new THREE.PlaneGeometry(size, size, segs, segs));
    tGeo.rotateX(-Math.PI / 2);
    tGeo.translate(140, 0, 30);

    const pos = tGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, terrainHeightAt(vx, vz));
    }
    tGeo.computeVertexNormals();

    const tMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.terrainMap,
        roughness: 0.94,
        metalness: 0.02,
      }),
    );
    const terrainMesh = new THREE.Mesh(tGeo, tMat);
    terrainMesh.receiveShadow = !isSoftwareGl;
    group.add(terrainMesh);
  }

  // Optional Bay Water Plane (for Harbor GP)
  if (config.theme.hasWater) {
    const wGeo = trackGeo(new THREE.PlaneGeometry(1800, 1800));
    wGeo.rotateX(-Math.PI / 2);
    const wMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: config.theme.waterColor,
        roughness: 0.16,
        metalness: 0.72,
      }),
    );
    const waterMesh = new THREE.Mesh(wGeo, wMat);
    waterMesh.position.set(140, config.theme.waterLevel, 30);
    group.add(waterMesh);
  }

  // 7. Instanced Scenery Props (Trees / Rocks / Trackside Light Towers)
  {
    const rng = (seed: number) => {
      const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
      return x - Math.floor(x);
    };

    if (config.theme.sceneryType === 'harbor') {
      // Harbor: Trackside LED light gantries + harbor skyline blocks
      const poleCount = 42;
      const poleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 9.5, 8));
      poleGeo.translate(0, 4.75, 0);
      const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 }));
      const poles = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);

      const lampGeo = trackGeo(new THREE.BoxGeometry(1.6, 0.28, 0.55));
      const lampMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: 0xf59e0b,
          emissiveIntensity: 2.2,
        }),
      );
      const lamps = new THREE.InstancedMesh(lampGeo, lampMat, poleCount);

      const dummy = new THREE.Object3D();
      for (let i = 0; i < poleCount; i++) {
        const s = samples[Math.floor((i / poleCount) * SAMPLE_COUNT)];
        const side = i % 2 === 0 ? 1 : -1;
        const pos = new THREE.Vector3().copy(s.point).addScaledVector(s.right, side * (barrierOffset + 1.2));
        dummy.position.copy(pos);
        dummy.rotation.set(0, Math.atan2(-s.tangent.x, -s.tangent.z), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poles.setMatrixAt(i, dummy.matrix);

        dummy.position.set(pos.x, pos.y + 9.3, pos.z);
        dummy.position.addScaledVector(s.right, -side * 1.1);
        dummy.updateMatrix();
        lamps.setMatrixAt(i, dummy.matrix);
      }
      poles.computeBoundingSphere();
      lamps.computeBoundingSphere();
      group.add(poles, lamps);

      // Distant city skyline buildings along far waterfront
      const bldgCount = 65;
      const bGeo = trackGeo(new THREE.BoxGeometry(18, 1, 18));
      bGeo.translate(0, 0.5, 0);
      const bMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.35 }));
      const bldgs = new THREE.InstancedMesh(bGeo, bMat, bldgCount);
      for (let i = 0; i < bldgCount; i++) {
        const angle = (i / bldgCount) * Math.PI * 2;
        const radius = 430 + rng(i * 3) * 190;
        const bx = 140 + Math.cos(angle) * radius;
        const bz = 30 + Math.sin(angle) * radius;
        const bh = 28 + rng(i * 7) * 75;
        dummy.position.set(bx, -3, bz);
        dummy.rotation.set(0, rng(i * 11) * Math.PI, 0);
        dummy.scale.set(0.8 + rng(i * 5) * 0.8, bh, 0.8 + rng(i * 13) * 0.8);
        dummy.updateMatrix();
        bldgs.setMatrixAt(i, dummy.matrix);
        bldgs.setColorAt(i, new THREE.Color().setHSL(0.61, 0.22, 0.14 + rng(i * 17) * 0.1));
      }
      bldgs.computeBoundingSphere();
      group.add(bldgs);
    } else {
      // Mediterranean Cypress or Alpine Pines (Instanced trunks + foliage cones)
      const treeCount = 190;
      const isAlpine = config.theme.sceneryType === 'alpine';

      const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 3.2, 7));
      trunkGeo.translate(0, 1.6, 0);
      const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.92 }));

      const crownGeo = trackGeo(
        isAlpine
          ? new THREE.ConeGeometry(2.6, 9.2, 8)
          : new THREE.ConeGeometry(1.5, 10.5, 9),
      );
      crownGeo.translate(0, isAlpine ? 6.8 : 7.4, 0);
      const crownMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: isAlpine ? 0x234f32 : 0x3b5932,
          roughness: 0.86,
        }),
      );

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
      const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
      trunks.castShadow = !isSoftwareGl;
      crowns.castShadow = !isSoftwareGl;

      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();
      let placed = 0;

      for (let attempt = 0; attempt < 900 && placed < treeCount; attempt++) {
        const px = 140 + (rng(attempt * 3 + 1) - 0.5) * 950;
        const pz = 30 + (rng(attempt * 3 + 2) - 0.5) * 950;

        // Keep clear of road + barriers
        let minD2 = Infinity;
        for (let i = 0; i < SAMPLE_COUNT; i += 3) {
          const sp = samples[i].point;
          const dx = px - sp.x;
          const dz = pz - sp.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < minD2) minD2 = d2;
        }
        const clearRadius = barrierOffset + 10;
        if (minD2 < clearRadius * clearRadius) continue;

        const py = terrainHeightAt(px, pz);
        const sVal = 0.85 + rng(attempt * 5) * 0.35; // +-15%+ organic scale
        dummy.position.set(px, py - 0.15, pz);
        dummy.rotation.set(0, rng(attempt * 7) * Math.PI * 2, 0);
        dummy.scale.set(sVal, sVal * (0.9 + rng(attempt * 11) * 0.25), sVal);
        dummy.updateMatrix();

        trunks.setMatrixAt(placed, dummy.matrix);
        crowns.setMatrixAt(placed, dummy.matrix);
        tint.setHSL(isAlpine ? 0.38 : 0.26, 0.34 + rng(attempt * 13) * 0.14, 0.22 + rng(attempt * 17) * 0.1);
        crowns.setColorAt(placed, tint);
        placed++;
      }

      trunks.count = placed;
      crowns.count = placed;
      trunks.instanceMatrix.needsUpdate = true;
      crowns.instanceMatrix.needsUpdate = true;
      if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
      trunks.computeBoundingSphere();
      crowns.computeBoundingSphere();
      group.add(trunks, crowns);

      // Alpine / Canyon Rock Outcrops
      const rockCount = 55;
      const rockGeo = trackGeo(new THREE.DodecahedronGeometry(3.2, 0));
      const rockMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: isAlpine ? 0x71717a : 0x8c6d53,
          roughness: 0.92,
          flatShading: true,
        }),
      );
      const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
      let rPlaced = 0;
      for (let attempt = 0; attempt < 400 && rPlaced < rockCount; attempt++) {
        const rx = 140 + (rng(attempt * 19 + 4) - 0.5) * 860;
        const rz = 30 + (rng(attempt * 23 + 9) - 0.5) * 860;
        let minD2 = Infinity;
        for (let i = 0; i < SAMPLE_COUNT; i += 4) {
          const sp = samples[i].point;
          const dx = rx - sp.x;
          const dz = rz - sp.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < minD2) minD2 = d2;
        }
        if (minD2 < (barrierOffset + 12) ** 2) continue;
        const ry = terrainHeightAt(rx, rz);
        const sc = 0.7 + rng(attempt * 29) * 1.8;
        dummy.position.set(rx, ry + sc * 0.5, rz);
        dummy.rotation.set(rng(attempt * 31) * 2, rng(attempt * 37) * 3, 0);
        dummy.scale.set(sc * 1.3, sc * 0.85, sc);
        dummy.updateMatrix();
        rocks.setMatrixAt(rPlaced, dummy.matrix);
        rPlaced++;
      }
      rocks.count = rPlaced;
      rocks.instanceMatrix.needsUpdate = true;
      rocks.computeBoundingSphere();
      group.add(rocks);
    }
  }

  // Build normalized minimap path for HUD
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i += 4) {
    const p = samples[i].point;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const span = Math.max(maxX - minX, maxZ - minZ, 1);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const minimapPath: { x: number; z: number }[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 4) {
    const p = samples[i].point;
    minimapPath.push({
      x: (p.x - cx) / span + 0.5,
      z: (p.z - cz) / span + 0.5,
    });
  }

  const _diff = new THREE.Vector3();

  const findClosest = (pos: THREE.Vector3, hintIndex?: number): ClosestTrackResult => {
    let bestIdx = 0;
    let bestD2 = Infinity;

    if (hintIndex !== undefined && hintIndex >= 0) {
      const window = 28;
      for (let off = -window; off <= window; off++) {
        const idx = (hintIndex + off + SAMPLE_COUNT) % SAMPLE_COUNT;
        _diff.subVectors(pos, samples[idx].point);
        const d2 = _diff.x * _diff.x + _diff.z * _diff.z;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
      // Fallback full scan if car jumped far
      if (bestD2 > 1600) {
        bestD2 = Infinity;
        for (let i = 0; i < SAMPLE_COUNT; i++) {
          _diff.subVectors(pos, samples[i].point);
          const d2 = _diff.x * _diff.x + _diff.z * _diff.z;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestIdx = i;
          }
        }
      }
    } else {
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        _diff.subVectors(pos, samples[i].point);
        const d2 = _diff.x * _diff.x + _diff.z * _diff.z;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = i;
        }
      }
    }

    const s = samples[bestIdx];
    _diff.subVectors(pos, s.point);
    const along = _diff.dot(s.tangent);
    const clampedPoint = s.point.clone().addScaledVector(s.tangent, along);
    const lateralOffset = _diff.dot(s.right);

    return {
      sampleIndex: bestIdx,
      t: s.t,
      point: clampedPoint,
      tangent: s.tangent,
      right: s.right,
      up: s.up,
      lateralOffset,
      distanceSq: bestD2,
    };
  };

  return {
    config,
    curve,
    samples,
    totalLength,
    group,
    textures,
    minimapPath,
    findClosest,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
