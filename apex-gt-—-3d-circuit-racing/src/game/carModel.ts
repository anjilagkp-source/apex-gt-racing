import * as THREE from 'three';

export interface CarMeshRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  frontLeftSteer: THREE.Group;
  frontRightSteer: THREE.Group;
  wheels: THREE.Group[];
  brakeLightMat: THREE.MeshStandardMaterial;
  contactShadow: THREE.Mesh;
  dispose: () => void;
}

export interface CarModelOptions {
  paintHex: number;
  accentHex: number;
  contactShadowMap: THREE.Texture;
  isSoftwareGl: boolean;
}

/**
 * Builds a 10-part composite GT race car grounded at y = 0 (bottom of tires).
 * Local coordinate convention: -Z is front nose, +Z is rear tail, +X is right, +Y is up.
 */
export function createRaceCarModel(opts: CarModelOptions): CarMeshRig {
  const { paintHex, accentHex, contactShadowMap, isSoftwareGl } = opts;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  // Materials with calibrated PBR contrast (roughness delta >= 0.25 across adjacent parts)
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: paintHex,
      metalness: 0.55,
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );

  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: accentHex,
      metalness: 0.35,
      roughness: 0.35,
    }),
  );

  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x18181b,
      metalness: 0.15,
      roughness: 0.68,
    }),
  );

  const alloyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      metalness: 0.92,
      roughness: 0.2,
    }),
  );

  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x141416,
      metalness: 0.04,
      roughness: 0.88,
    }),
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1220,
      metalness: 0.1,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.45,
      transparent: true,
      opacity: isSoftwareGl ? 0.78 : 0.92,
      ior: 1.52,
    }),
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.8,
      roughness: 0.1,
    }),
  );

  const brakeLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    }),
  );

  // 1. Primary Sculpted Aero Body Hull (Extruded side profile centered on X)
  // Shape coords: x -> Z (length, -2.25 front to +2.25 rear), y -> Y height
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.22, 0.22);
  bodyShape.lineTo(-2.15, 0.42);
  bodyShape.quadraticCurveTo(-1.8, 0.62, -1.1, 0.68);
  bodyShape.lineTo(-0.55, 0.72);
  bodyShape.quadraticCurveTo(-0.1, 1.08, 0.45, 1.08);
  bodyShape.lineTo(1.25, 0.92);
  bodyShape.lineTo(2.05, 0.84);
  bodyShape.lineTo(2.18, 0.65);
  bodyShape.lineTo(2.15, 0.26);
  bodyShape.lineTo(-2.22, 0.22);

  const bodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 1.72,
      bevelEnabled: true,
      bevelThickness: 0.11,
      bevelSize: 0.08,
      bevelSegments: 3,
      curveSegments: 12,
    }),
  );
  // Rotate so shape X maps to +Z and extrusion depth maps along X, then center on X
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.computeBoundingBox();
  const bb = bodyGeo.boundingBox!;
  bodyGeo.translate(-(bb.min.x + bb.max.x) * 0.5, 0, 0);

  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = !isSoftwareGl;
  bodyMesh.receiveShadow = !isSoftwareGl;
  chassisGroup.add(bodyMesh);

  // 2. Sculpted Optical Greenhouse / Canopy
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-0.62, 0.68);
  cabinShape.quadraticCurveTo(-0.18, 1.13, 0.35, 1.13);
  cabinShape.lineTo(1.18, 0.94);
  cabinShape.lineTo(1.22, 0.68);
  cabinShape.closePath();

  const cabinGeo = trackGeo(
    new THREE.ExtrudeGeometry(cabinShape, {
      depth: 1.24,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.05,
      bevelSegments: 2,
      curveSegments: 10,
    }),
  );
  cabinGeo.rotateY(-Math.PI / 2);
  cabinGeo.computeBoundingBox();
  const cbb = cabinGeo.boundingBox!;
  cabinGeo.translate(-(cbb.min.x + cbb.max.x) * 0.5, 0, 0);

  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  chassisGroup.add(cabinMesh);

  // 3. Center Racing Livery Stripe & Roof Intake Scoop
  const stripeGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.03, 3.1));
  const stripeMesh = new THREE.Mesh(stripeGeo, accentMat);
  stripeMesh.position.set(0, 0.72, -0.58);
  stripeMesh.rotation.x = 0.06;
  chassisGroup.add(stripeMesh);

  const scoopGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.12, 0.62));
  const scoopMesh = new THREE.Mesh(scoopGeo, carbonMat);
  scoopMesh.position.set(0, 1.16, 0.25);
  chassisGroup.add(scoopMesh);

  // 4. Front Carbon Aero Splitter & Side Skirts
  const splitterGeo = trackGeo(new THREE.BoxGeometry(2.04, 0.06, 0.58));
  const splitterMesh = new THREE.Mesh(splitterGeo, carbonMat);
  splitterMesh.position.set(0, 0.19, -2.14);
  splitterMesh.castShadow = !isSoftwareGl;
  chassisGroup.add(splitterMesh);

  const skirtGeo = trackGeo(new THREE.BoxGeometry(2.02, 0.07, 2.55));
  const skirtMesh = new THREE.Mesh(skirtGeo, carbonMat);
  skirtMesh.position.set(0, 0.19, 0.05);
  chassisGroup.add(skirtMesh);

  // 5. Rear Diffuser + Twin Titanium Exhaust Pipes
  const diffuserGeo = trackGeo(new THREE.BoxGeometry(1.76, 0.18, 0.34));
  const diffuserMesh = new THREE.Mesh(diffuserGeo, carbonMat);
  diffuserMesh.position.set(0, 0.24, 2.15);
  chassisGroup.add(diffuserMesh);

  const exhaustGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 0.24, 14));
  exhaustGeo.rotateX(Math.PI / 2);
  for (const xOff of [-0.36, 0.36]) {
    const ex = new THREE.Mesh(exhaustGeo, alloyMat);
    ex.position.set(xOff, 0.26, 2.26);
    chassisGroup.add(ex);
  }

  // 6. Swan-Neck GT Rear Wing (2 pylons + airfoil + 2 endplates)
  const pylonGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.34, 0.2));
  for (const xOff of [-0.46, 0.46]) {
    const pylon = new THREE.Mesh(pylonGeo, carbonMat);
    pylon.position.set(xOff, 1.02, 1.98);
    pylon.rotation.x = -0.18;
    chassisGroup.add(pylon);
  }
  const wingBladeGeo = trackGeo(new THREE.BoxGeometry(1.94, 0.05, 0.34));
  const wingBlade = new THREE.Mesh(wingBladeGeo, carbonMat);
  wingBlade.position.set(0, 1.2, 2.04);
  wingBlade.rotation.x = 0.12;
  wingBlade.castShadow = !isSoftwareGl;
  chassisGroup.add(wingBlade);

  const endplateGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.22, 0.42));
  for (const xOff of [-0.97, 0.97]) {
    const plate = new THREE.Mesh(endplateGeo, paintMat);
    plate.position.set(xOff, 1.18, 2.04);
    chassisGroup.add(plate);
  }

  // 7. Side Mirrors
  const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.09, 0.14));
  for (const xOff of [-0.98, 0.98]) {
    const mirror = new THREE.Mesh(mirrorGeo, carbonMat);
    mirror.position.set(xOff, 0.79, -0.45);
    chassisGroup.add(mirror);
  }

  // 8. Headlights & Dynamic Rear Taillight Bar
  const headGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.09, 0.12));
  for (const xOff of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(headGeo, headlightMat);
    hl.position.set(xOff, 0.46, -2.18);
    hl.rotation.y = xOff < 0 ? 0.16 : -0.16;
    chassisGroup.add(hl);
  }

  const tailGeo = trackGeo(new THREE.BoxGeometry(1.66, 0.08, 0.08));
  const tailBar = new THREE.Mesh(tailGeo, brakeLightMat);
  tailBar.position.set(0, 0.72, 2.18);
  chassisGroup.add(tailBar);

  // 9. Four Articulated Wheel Assemblies (tire + 5-spoke rim + brake rotor + caliper)
  const wheelRadius = 0.34;
  const wheelWidth = 0.28;
  const tireGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 24));
  tireGeo.rotateZ(Math.PI / 2);

  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, wheelWidth + 0.015, 16));
  rimGeo.rotateZ(Math.PI / 2);

  const spokeGeo = trackGeo(new THREE.BoxGeometry(wheelWidth + 0.025, 0.39, 0.045));
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, wheelWidth + 0.03, 12));
  hubGeo.rotateZ(Math.PI / 2);
  const caliperGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.16, 0.12));

  const frontLeftSteer = new THREE.Group();
  const frontRightSteer = new THREE.Group();
  frontLeftSteer.position.set(-0.92, wheelRadius, -1.38);
  frontRightSteer.position.set(0.92, wheelRadius, -1.38);
  root.add(frontLeftSteer, frontRightSteer);

  const rearLeftMount = new THREE.Group();
  const rearRightMount = new THREE.Group();
  rearLeftMount.position.set(-0.94, wheelRadius, 1.36);
  rearRightMount.position.set(0.94, wheelRadius, 1.36);
  root.add(rearLeftMount, rearRightMount);

  const wheels: THREE.Group[] = [];
  const wheelConfigs: [THREE.Group, number][] = [
    [frontLeftSteer, -1],
    [frontRightSteer, 1],
    [rearLeftMount, -1],
    [rearRightMount, 1],
  ];

  for (const [mount, sideSign] of wheelConfigs) {
    const spinGroup = new THREE.Group();
    const tireMesh = new THREE.Mesh(tireGeo, tireMat);
    tireMesh.castShadow = !isSoftwareGl;
    spinGroup.add(tireMesh);

    const rimMesh = new THREE.Mesh(rimGeo, carbonMat);
    spinGroup.add(rimMesh);

    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, alloyMat);
      spoke.rotation.x = (s / 5) * Math.PI;
      spinGroup.add(spoke);
    }

    const hub = new THREE.Mesh(hubGeo, accentMat);
    spinGroup.add(hub);

    mount.add(spinGroup);
    wheels.push(spinGroup);

    // Non-spinning brake caliper
    const caliper = new THREE.Mesh(caliperGeo, accentMat);
    caliper.position.set(-sideSign * 0.03, 0.06, 0.14);
    mount.add(caliper);
  }

  // 10. Grounded Contact Shadow directly beneath car
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(2.85, 5.25));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.set(0, 0.03, 0);
  root.add(contactShadow);

  return {
    root,
    chassisGroup,
    frontLeftSteer,
    frontRightSteer,
    wheels,
    brakeLightMat,
    contactShadow,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
