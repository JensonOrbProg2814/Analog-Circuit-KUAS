// 3D Pop-up Common-Emitter BJT Amplifier Scene for Volume 4 (EX8-1).
// Visualizes KUAS Lecture 8's iconic Blue Box (bare BJT core: Z_ie, A_ie, A_ve, Z_oe)
// inside the Orange Box (amplifier including bias R1||R2 and collector R_C), plus external load R_L,
// current-divider flow streams, and live 180°-inverted 3D input/output sine waveforms!

import * as THREE from 'three';
import { BOOK_METRICS, pageArchHeight } from './bookRig.js';
import { computeCeAmp, formatOhms } from './assignments.js';

function createBjtLabelTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e232c';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#e5dfd2';
  ctx.textAlign = 'center';
  ctx.font = '700 36px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillText('2SC1815', 128, 86);
  ctx.font = '600 28px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#7ad4e8';
  ctx.fillText('NPN · β = 99', 128, 134);
  ctx.font = '500 22px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#c5bdb0';
  ctx.fillText('r_b=400Ω  r_e=26Ω', 128, 178);
  ctx.fillText('Z_ie = 3.0 kΩ', 128, 214);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createResistorTex(bands) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e2c499';
  ctx.fillRect(0, 0, 512, 128);
  const xs = [118, 184, 250, 356];
  bands.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(xs[i], 0, i === 3 ? 30 : 34, 128);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAmpScene() {
  const root = new THREE.Group();
  const stageGroup = new THREE.Group();
  root.add(stageGroup);

  const spillLight = new THREE.PointLight(0x8a4dff, 0.85, 5.5, 1.6);
  spillLight.position.set(1.6, 1.4, -0.1);
  root.add(spillLight);

  let currentNet = computeCeAmp(4000, 4000, 2000, 'orange');
  let hitMeshes = [];
  let hoveredId = null;
  let selectedId = null;
  let liftProgress = 1;

  let viWaveLine = null;
  let voWaveLine = null;
  let viBead = null;
  let voBead = null;
  let flowBeads = [];

  const WAVE_N = 64;

  function pageSurfaceY(worldX) {
    const u = Math.max(0, Math.min(1, (worldX - BOOK_METRICS.spineGap) / BOOK_METRICS.pageW));
    return pageArchHeight(u) + 0.015;
  }

  function addTrace(x1, z1, x2, z2, mat, r = 0.014) {
    const steps = 8;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x1 + (x2 - x1) * t;
      const z = z1 + (z2 - z1) * t;
      pts.push(new THREE.Vector3(x, pageSurfaceY(x) + 0.014, z));
    }
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, r, 8, false),
      mat
    );
    mesh.castShadow = true;
    stageGroup.add(mesh);
  }

  function addAxialResistor({ x, z, vertical = true, bands, info, dim = false }) {
    const g = new THREE.Group();
    const y0 = pageSurfaceY(x);
    g.position.set(x, y0, z);

    const bodyGeom = new THREE.CylinderGeometry(0.068, 0.068, 0.34, 20, 1, true);
    if (vertical) bodyGeom.rotateX(Math.PI / 2);
    else bodyGeom.rotateZ(Math.PI / 2);

    const mat = new THREE.MeshStandardMaterial({
      map: createResistorTex(bands),
      roughness: 0.45,
      transparent: dim,
      opacity: dim ? 0.32 : 1,
    });
    const body = new THREE.Mesh(bodyGeom, mat);
    body.position.set(0, 0.20, 0);
    body.castShadow = !dim;
    body.userData.partInfo = info;
    g.add(body);
    hitMeshes.push(body);

    const leadMat = new THREE.MeshStandardMaterial({
      color: 0xc9cfd6,
      roughness: 0.25,
      metalness: 0.85,
      transparent: dim,
      opacity: dim ? 0.35 : 1,
    });
    for (const d of [-0.22, 0.22]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.20, 8), leadMat);
      leg.position.set(vertical ? 0 : d, 0.10, vertical ? d : 0);
      g.add(leg);
    }

    stageGroup.add(g);
  }

  function addSmallCap({ x, z, color = 0x28527a, info }) {
    const g = new THREE.Group();
    const y0 = pageSurfaceY(x);
    g.position.set(x, y0, z);
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.22, 20),
      new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.18 })
    );
    can.position.set(0, 0.16, 0);
    can.castShadow = true;
    can.userData.partInfo = info;
    g.add(can);
    hitMeshes.push(can);
    stageGroup.add(g);
  }

  function addWireBox({ xMin, xMax, zMin, zMax, height, colorHex, opacity = 0.85 }) {
    const cx = (xMin + xMax) / 2;
    const cz = (zMin + zMax) / 2;
    const y0 = pageSurfaceY(cx);
    const boxGeom = new THREE.BoxGeometry(xMax - xMin, height, zMax - zMin);
    const edges = new THREE.EdgesGeometry(boxGeom);
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity })
    );
    line.position.set(cx, y0 + height / 2 + 0.01, cz);
    stageGroup.add(line);
  }

  function clearStage() {
    while (stageGroup.children.length > 0) {
      const ch = stageGroup.children[0];
      stageGroup.remove(ch);
      ch.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    hitMeshes = [];
    flowBeads = [];
    viWaveLine = null;
    voWaveLine = null;
    viBead = null;
    voBead = null;
  }

  function rebuild(net, { animateLift = true } = {}) {
    currentNet = net;
    clearStage();

    const copperMat = new THREE.MeshStandardMaterial({ color: 0xb66a3c, roughness: 0.34, metalness: 0.78 });
    const gndMat = new THREE.MeshStandardMaterial({ color: 0x2b3648, roughness: 0.45, metalness: 0.5 });
    const leadMat = new THREE.MeshStandardMaterial({ color: 0xc9cfd6, roughness: 0.22, metalness: 0.88 });

    const isBlueOnly = net.viewMode === 'blue';

    const zSig = -0.18;
    const zGnd = 0.58;
    const xIn = 0.42;
    const xRb = 0.96;
    const xBjt = 1.56;
    const xRc = 2.16;
    const xRl = 2.74;

    // Main horizontal signal rail & bottom AC ground bus
    addTrace(xIn, zSig, xRl, zSig, copperMat, 0.016);
    addTrace(xIn, zGnd, xRl, zGnd, gndMat, 0.016);

    // Shunt branches to AC ground at R_B, Emitter (C_E bypass), R_C, and R_L
    addTrace(xRb, zSig, xRb, zGnd, copperMat, 0.013);
    addTrace(xBjt, zSig, xBjt, zGnd, gndMat, 0.013);
    addTrace(xRc, zSig, xRc, zGnd, copperMat, 0.013);
    addTrace(xRl, zSig, xRl, zGnd, copperMat, 0.013);

    // 1) Input Coupling Cap C1 (50 µF)
    addSmallCap({
      x: 0.68,
      z: zSig,
      color: 0x2c5c8a,
      info: {
        kind: 'ex8',
        id: 'c1',
        label: 'Input Coupling Capacitor C₁ = 50 µF',
        summary: 'Midband AC short circuit; blocks DC bias from source.',
        detail: 'Lets AC signal i′₁ reach the bias divider and base without disturbing V_BB.',
      },
    });

    // 2) Bias Resistor Network R_B = R1 || R2 (Orange Box input shunt)
    addAxialResistor({
      x: xRb,
      z: (zSig + zGnd) / 2,
      vertical: true,
      bands: ['#783f18', '#16181c', '#e67e22', '#d4a12a'], // 10k / R_B
      dim: isBlueOnly,
      info: {
        kind: 'ex8',
        id: 'rb',
        label: `Bias Network R_B = R₁ || R₂ = ${formatOhms(net.rB)}`,
        summary: `R₁ = 10 kΩ, R₂ = ${formatOhms(net.r2)} → shunts ${(100 * (1 - net.baseCurrentFrac)).toFixed(1)}% of i′₁!`,
        detail: `Lowers Z_i from Z_ie = 3.00 kΩ down to R_B || Z_ie = ${formatOhms(net.zI)}.`,
      },
    });

    // 3) Centerpiece 3D TO-92 NPN Transistor (Blue Box core!)
    const bjtGroup = new THREE.Group();
    const bjtY = pageSurfaceY(xBjt);
    bjtGroup.position.set(xBjt, bjtY, zSig);

    for (const dx of [-0.09, 0, 0.09]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 10), leadMat);
      leg.position.set(dx, 0.12, 0);
      bjtGroup.add(leg);
    }

    // TO-92 semi-cylindrical body with crisp printed specs on the front flat face
    const bjtBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.34, 0.22),
      [
        new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.4 }),
        new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.4 }),
        new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.4 }),
        new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.4 }),
        new THREE.MeshStandardMaterial({ map: createBjtLabelTexture(), roughness: 0.38 }),
        new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.4 }),
      ]
    );
    bjtBody.position.set(0, 0.38, 0);
    bjtBody.castShadow = true;
    bjtBody.userData.partInfo = {
      kind: 'ex8',
      id: 'bjt',
      label: 'NPN Transistor (Blue-Box CE Core)',
      summary: `β = α/(1−α) = 99  |  Z_ie = r_b + (1+β)r_e = 3.00 kΩ`,
      detail: `Bare core gains: A_ie = −99, Z_oe = (1−α)r_c = 50 kΩ (≈ ∞ in Slide 11 model).`,
    };
    bjtGroup.add(bjtBody);
    hitMeshes.push(bjtBody);
    stageGroup.add(bjtGroup);

    // Emitter Bypass Cap C_E (100 µF) shorting R_E to AC ground!
    addSmallCap({
      x: xBjt,
      z: (zSig + zGnd) / 2 + 0.06,
      color: 0x1e6b52,
      info: {
        kind: 'ex8',
        id: 'ce',
        label: 'Emitter Bypass C_E = 100 µF (across R_E = 1 kΩ)',
        summary: 'Shorts R_E to AC ground at midband → preserves high gain!',
        detail: 'R_E = 1 kΩ stabilizes the DC bias point (安定性) against temperature drift without killing AC gain.',
      },
    });

    // 4) Collector Load Resistor R_C (Orange Box output shunt)
    addAxialResistor({
      x: xRc,
      z: (zSig + zGnd) / 2,
      vertical: true,
      bands: ['#e8c61c', '#16181c', '#c42424', '#d4a12a'], // 4.0k
      dim: isBlueOnly,
      info: {
        kind: 'ex8',
        id: 'rc',
        label: `Collector Resistor R_C = ${formatOhms(net.rC)}`,
        summary: `Sets Z_o ≈ R_C = ${formatOhms(net.zO)} (exact w/ r_c: ${formatOhms(net.zOExact)})`,
        detail: `Combines in parallel with R_L: R′_L = R_C || R_L = ${formatOhms(net.rLPrime)}.`,
      },
    });

    // 5) Output Coupling Cap C2 (50 µF)
    addSmallCap({
      x: 2.45,
      z: zSig,
      color: 0x2c5c8a,
      info: {
        kind: 'ex8',
        id: 'c2',
        label: 'Output Coupling Capacitor C₂ = 50 µF',
        summary: 'Blocks collector DC bias while passing amplified AC signal to R_L.',
        detail: 'Midband AC short circuit connecting collector node to external load R_L.',
      },
    });

    // 6) External Load Resistor R_L (outside Orange Box)
    addAxialResistor({
      x: xRl,
      z: (zSig + zGnd) / 2,
      vertical: true,
      bands: ['#e8c61c', '#16181c', '#c42424', '#d4a12a'],
      dim: false,
      info: {
        kind: 'ex8',
        id: 'rl',
        label: `External Load Resistor R_L = ${formatOhms(net.rL)}`,
        summary: `Receives ${(100 * net.loadCurrentFrac).toFixed(1)}% of collector current i₂`,
        detail: `Output voltage gain A_v = −β R′_L / Z_ie = ${net.aV.toFixed(1)}, current gain A_i = ${net.aI.toFixed(2)}.`,
      },
    });

    // Iconic KUAS Lecture 8 Wireframe Boxes: Blue Box (bare BJT) inside Orange Box (including R_B & R_C)!
    addWireBox({
      xMin: xBjt - 0.30,
      xMax: xBjt + 0.30,
      zMin: zSig - 0.24,
      zMax: zGnd + 0.14,
      height: 0.64,
      colorHex: 0x1a8fd4,
      opacity: 0.9,
    });
    if (!isBlueOnly) {
      addWireBox({
        xMin: xRb - 0.22,
        xMax: xRc + 0.22,
        zMin: zSig - 0.32,
        zMax: zGnd + 0.22,
        height: 0.74,
        colorHex: 0xd96b1f,
        opacity: 0.88,
      });
    }

    // Current-flow beads along signal path (showing input division + β amplification + load division)
    const segments = [
      { x1: xIn, z1: zSig, x2: xRb, z2: zSig, col: 0xf29f24, count: 3 },
      { x1: xRb, z1: zSig, x2: xBjt, z2: zSig, col: 0x26b6e0, count: 3 },
      { x1: xBjt, z1: zSig, x2: xRc, z2: zSig, col: 0x22c76b, count: 4 },
      { x1: xRc, z1: zSig, x2: xRl, z2: zSig, col: 0x18c4dc, count: 3 },
    ];
    for (const seg of segments) {
      for (let i = 0; i < seg.count; i++) {
        const bead = new THREE.Mesh(
          new THREE.SphereGeometry(0.022, 10, 8),
          new THREE.MeshBasicMaterial({ color: seg.col })
        );
        stageGroup.add(bead);
        flowBeads.push({ mesh: bead, ...seg, phase: i / seg.count });
      }
    }

    // Floating 3D Input (v_i, small amber) vs Inverted Amplified Output (v_o, large emerald 180° flipped!)
    const waveY = 1.02;
    const waveZ = -0.52;
    const refMat = new THREE.LineBasicMaterial({ color: 0x1c2433, transparent: true, opacity: 0.35 });
    for (const [xs, xe] of [
      [0.38, 1.24],
      [1.92, 2.86],
    ]) {
      stageGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(xs, waveY, waveZ),
            new THREE.Vector3(xe, waveY, waveZ),
          ]),
          refMat
        )
      );
    }

    viWaveLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: WAVE_N }, () => new THREE.Vector3())),
      new THREE.LineBasicMaterial({ color: 0xc95f1e })
    );
    voWaveLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: WAVE_N }, () => new THREE.Vector3())),
      new THREE.LineBasicMaterial({ color: 0x149c68 })
    );
    stageGroup.add(viWaveLine);
    stageGroup.add(voWaveLine);

    viBead = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xe66a1e })
    );
    voBead = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0x18c77e })
    );
    stageGroup.add(viBead);
    stageGroup.add(voBead);

    liftProgress = animateLift ? 0 : 1;
    updateDynamic(0, false);
  }

  function updateDynamic(elapsed, stillMode) {
    if (!viWaveLine || !voWaveLine) return;
    const net = currentNet;
    const waveY = 1.02;
    const waveZ = -0.52;
    const scroll = stillMode ? 0 : elapsed * 3.2;

    const viPos = viWaveLine.geometry.attributes.position;
    const voPos = voWaveLine.geometry.attributes.position;

    // Input amplitude is modest (0.09); output amplitude scales with |A_v| and is INVERTED (180° phase flip!)
    const inAmp = 0.085;
    const gainNorm = Math.min(1.65, Math.abs(net.activeAv) / 66);
    const outAmp = 0.25 * gainNorm;

    for (let i = 0; i < WAVE_N; i++) {
      const u = i / (WAVE_N - 1);
      const th = u * Math.PI * 4 - scroll;
      viPos.setXYZ(i, 0.38 + u * 0.86, waveY + inAmp * Math.sin(th), waveZ);
      // Negative sign = iconic 180° common-emitter inversion!
      voPos.setXYZ(i, 1.92 + u * 0.94, waveY - outAmp * Math.sin(th), waveZ);
    }
    viPos.needsUpdate = true;
    voPos.needsUpdate = true;

    const last = WAVE_N - 1;
    viBead.position.set(viPos.getX(last), viPos.getY(last), waveZ);
    voBead.position.set(voPos.getX(last), voPos.getY(last), waveZ);

    for (const b of flowBeads) {
      const t = stillMode ? b.phase % 1 : (b.phase + elapsed * 0.45) % 1;
      const x = b.x1 + (b.x2 - b.x1) * t;
      const z = b.z1 + (b.z2 - b.z1) * t;
      b.mesh.position.set(x, pageSurfaceY(x) + 0.028, z);
    }

    const liftEase = 1 - Math.pow(1 - Math.min(1, liftProgress), 3);
    stageGroup.scale.set(1, 0.02 + 0.98 * liftEase, 1);

    const col = new THREE.Color(net.viewMode === 'blue' ? 0x1a8fd4 : 0x6f42c1);
    spillLight.color.lerp(col, 0.12);
  }

  function update(dt, elapsed, stillMode) {
    if (liftProgress < 1) {
      liftProgress = stillMode ? 1 : Math.min(1, liftProgress + dt * 2.4);
    }
    updateDynamic(elapsed, stillMode);
  }

  function getHitMeshes() {
    return hitMeshes;
  }
  function setHovered(id) {
    hoveredId = id;
  }
  function setSelected(id) {
    selectedId = id;
  }

  return { root, rebuild, update, getHitMeshes, setHovered, setSelected };
}
