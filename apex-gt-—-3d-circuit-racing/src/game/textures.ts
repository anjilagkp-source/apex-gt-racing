import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  curbMap: THREE.CanvasTexture;
  startLineMap: THREE.CanvasTexture;
  gantryBannerMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  brakeBoardTextures: Record<number, THREE.CanvasTexture>;
  terrainMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

export function createTrackTextures(
  maxAniso: number,
  asphaltTint: string,
  curbColorA: string,
  curbColorB: string,
  terrainBaseHex: string,
  terrainAccentHex: string,
): ProceduralTextureSet {
  const disposables: THREE.Texture[] = [];

  // 1. Asphalt Albedo (U across road width, V along road length)
  const [aspCanvas, aspCtx] = makeCanvas(512, 512);
  aspCtx.fillStyle = asphaltTint;
  aspCtx.fillRect(0, 0, 512, 512);

  // Subtle darker rubbered racing groove along center-ish bands
  const groove = aspCtx.createLinearGradient(0, 0, 512, 0);
  groove.addColorStop(0, 'rgba(0,0,0,0.22)');
  groove.addColorStop(0.14, 'rgba(0,0,0,0.03)');
  groove.addColorStop(0.3, 'rgba(0,0,0,0.16)');
  groove.addColorStop(0.5, 'rgba(0,0,0,0.05)');
  groove.addColorStop(0.7, 'rgba(0,0,0,0.16)');
  groove.addColorStop(0.86, 'rgba(0,0,0,0.03)');
  groove.addColorStop(1, 'rgba(0,0,0,0.22)');
  aspCtx.fillStyle = groove;
  aspCtx.fillRect(0, 0, 512, 512);

  // Aggregate mineral speckle
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = Math.random() > 0.5 ? 255 : 0;
    const a = 0.02 + Math.random() * 0.06;
    aspCtx.fillStyle = `rgba(${v},${v},${v},${a})`;
    aspCtx.fillRect(x, y, 2, 2);
  }

  // Crisp white edge lines
  aspCtx.fillStyle = 'rgba(244, 244, 245, 0.85)';
  aspCtx.fillRect(14, 0, 10, 512);
  aspCtx.fillRect(488, 0, 10, 512);

  // Subtle dashed centerline
  aspCtx.fillStyle = 'rgba(244, 244, 245, 0.35)';
  for (let y = 16; y < 512; y += 128) {
    aspCtx.fillRect(253, y, 6, 56);
  }

  const asphaltMap = finalizeTexture(aspCanvas, true, maxAniso, 1, 1);
  disposables.push(asphaltMap);

  // 2. Asphalt Roughness map (linear space)
  const [roughCanvas, roughCtx] = makeCanvas(256, 256);
  roughCtx.fillStyle = '#cfcfcf';
  roughCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const lum = 160 + Math.floor(Math.random() * 80);
    roughCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
    roughCtx.fillRect(x, y, 2, 2);
  }
  const asphaltRoughness = finalizeTexture(roughCanvas, false, maxAniso, 1, 1);
  disposables.push(asphaltRoughness);

  // 3. Curb Rumble Strip Texture
  const [curbCanvas, curbCtx] = makeCanvas(128, 256);
  curbCtx.fillStyle = curbColorA;
  curbCtx.fillRect(0, 0, 128, 128);
  curbCtx.fillStyle = curbColorB;
  curbCtx.fillRect(0, 128, 128, 128);
  // Subtle rubber scuffs
  for (let i = 0; i < 600; i++) {
    curbCtx.fillStyle = 'rgba(15,15,20,0.08)';
    curbCtx.fillRect(Math.random() * 128, Math.random() * 256, 8, 2);
  }
  const curbMap = finalizeTexture(curbCanvas, true, maxAniso, 1, 1);
  disposables.push(curbMap);

  // 4. Start / Finish Checkered Strip
  const [sfCanvas, sfCtx] = makeCanvas(512, 128);
  const cols = 16;
  const rows = 4;
  const cw = 512 / cols;
  const ch = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      sfCtx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#18181b';
      sfCtx.fillRect(c * cw, r * ch, cw, ch);
    }
  }
  const startLineMap = finalizeTexture(sfCanvas, true, maxAniso, 1, 1);
  startLineMap.wrapS = THREE.ClampToEdgeWrapping;
  startLineMap.wrapT = THREE.ClampToEdgeWrapping;
  disposables.push(startLineMap);

  // 5. Gantry Banner
  const [banCanvas, banCtx] = makeCanvas(1024, 192);
  banCtx.fillStyle = '#09090b';
  banCtx.fillRect(0, 0, 1024, 192);
  banCtx.fillStyle = '#f59e0b';
  banCtx.fillRect(0, 0, 1024, 14);
  banCtx.fillRect(0, 178, 1024, 14);
  banCtx.fillStyle = '#ffffff';
  banCtx.font = '700 84px sans-serif';
  banCtx.textAlign = 'center';
  banCtx.textBaseline = 'middle';
  banCtx.fillText('APEX GT  ·  GRAND PRIX', 512, 98);
  const gantryBannerMap = finalizeTexture(banCanvas, true, maxAniso, 1, 1);
  gantryBannerMap.wrapS = THREE.ClampToEdgeWrapping;
  gantryBannerMap.wrapT = THREE.ClampToEdgeWrapping;
  disposables.push(gantryBannerMap);

  // 6. Contact Shadow (radial soft drop shadow under car)
  const [shCanvas, shCtx] = makeCanvas(256, 256);
  const grad = shCtx.createRadialGradient(128, 128, 22, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 256, 256);
  const contactShadowMap = new THREE.CanvasTexture(shCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  contactShadowMap.needsUpdate = true;
  disposables.push(contactShadowMap);

  // 7. Braking Boards (150m, 100m, 50m)
  const brakeBoardTextures: Record<number, THREE.CanvasTexture> = {};
  for (const dist of [150, 100, 50]) {
    const [bCanvas, bCtx] = makeCanvas(256, 160);
    bCtx.fillStyle = '#f8fafc';
    bCtx.fillRect(0, 0, 256, 160);
    bCtx.strokeStyle = '#dc2626';
    bCtx.lineWidth = 14;
    bCtx.strokeRect(7, 7, 242, 146);
    bCtx.fillStyle = '#09090b';
    bCtx.font = '800 94px sans-serif';
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    bCtx.fillText(String(dist), 128, 84);
    const tex = finalizeTexture(bCanvas, true, maxAniso, 1, 1);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    brakeBoardTextures[dist] = tex;
    disposables.push(tex);
  }

  // 8. Terrain Natural Texture
  const [terCanvas, terCtx] = makeCanvas(512, 512);
  terCtx.fillStyle = terrainBaseHex;
  terCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 2 + Math.random() * 5;
    terCtx.fillStyle = Math.random() > 0.5 ? terrainAccentHex : 'rgba(0,0,0,0.08)';
    terCtx.globalAlpha = 0.14 + Math.random() * 0.18;
    terCtx.fillRect(x, y, s, s);
  }
  terCtx.globalAlpha = 1;
  const terrainMap = finalizeTexture(terCanvas, true, maxAniso, 28, 28);
  disposables.push(terrainMap);

  return {
    asphaltMap,
    asphaltRoughness,
    curbMap,
    startLineMap,
    gantryBannerMap,
    contactShadowMap,
    brakeBoardTextures,
    terrainMap,
    dispose: () => {
      disposables.forEach((t) => t.dispose());
    },
  };
}
