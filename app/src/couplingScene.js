// 3D Pop-up AC Coupling & RC High-Pass Filter Scene for Volume 3 (EX3-1).
// Shows Device 1 (V_o = 3 + 2 sin(2πft)) -> 47 µF coupling capacitor (with glowing DC blocking barrier)
// -> Device 2 (R = 220 Ω input impedance) + live animated 3D floating oscilloscope waveform ribbons!

import * as THREE from 'three';
import { BOOK_METRICS, pageArchHeight } from './bookRig.js';
import { computeCoupling, formatFreq, formatOhms, formatUf, formatVolts } from './assignments.js';

function createDeviceFaceTexture(title, subtitle, accentHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#252c38';
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 18);

  ctx.fillStyle = '#f6efe0';
  ctx.textAlign = 'center';
  ctx.font = '700 34px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillText(title, 128, 82);
  ctx.font = '500 22px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#d4cbb8';
  ctx.fillText(subtitle, 128, 122);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createElectroCapTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Deep slate-blue electrolytic sleeve (inspired by KUAS Lecture 1 Slide 8!)
  ctx.fillStyle = '#254266';
  ctx.fillRect(0, 0, 512, 256);

  // Cathode silver stripe
  ctx.fillStyle = '#cfd6de';
  ctx.fillRect(390, 0, 58, 256);
  ctx.fillStyle = '#254266';
  ctx.font = '700 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('−', 419, 96);
  ctx.fillText('−', 419, 182);

  ctx.fillStyle = '#f2ede2';
  ctx.font = '700 48px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillText('47 µF', 180, 114);
  ctx.font = '600 32px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#b9d4f2';
  ctx.fillText('AC COUPLING', 180, 170);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function create220ResistorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e2c499';
  ctx.fillRect(0, 0, 512, 128);
  // 220 Ω ±5%: Red (2), Red (2), Brown (×10), Gold (±5%)
  const bands = [
    { x: 118, w: 34, color: '#c42424' },
    { x: 184, w: 34, color: '#c42424' },
    { x: 250, w: 34, color: '#783f18' },
    { x: 356, w: 30, color: '#d4a12a' },
  ];
  for (const b of bands) {
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, 0, b.w, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCouplingScene() {
  const root = new THREE.Group();
  const stageGroup = new THREE.Group();
  root.add(stageGroup);

  const spillLight = new THREE.PointLight(0x18c4dc, 0.85, 5.5, 1.6);
  spillLight.position.set(1.6, 1.4, 0.0);
  root.add(spillLight);

  let currentNet = computeCoupling(1000, 47, 'total');
  let hitMeshes = [];
  let hoveredId = null;
  let selectedId = null;
  let liftProgress = 1;

  // Dynamic waveform objects updated every frame
  let voLine = null;
  let viLine = null;
  let voBead = null;
  let viBead = null;
  let dcBarrier = null;
  let dcBarrierMat = null;
  let capGlowRing = null;

  const WAVE_SAMPLES = 72;

  function pageSurfaceY(worldX) {
    const u = Math.max(0, Math.min(1, (worldX - BOOK_METRICS.spineGap) / BOOK_METRICS.pageW));
    return pageArchHeight(u) + 0.015;
  }

  function addCopperTrace(x1, z1, x2, z2, mat, r = 0.016) {
    const steps = 10;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x1 + (x2 - x1) * t;
      const z = z1 + (z2 - z1) * t;
      pts.push(new THREE.Vector3(x, pageSurfaceY(x) + 0.012, z));
    }
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, r, 8, false),
      mat
    );
    mesh.castShadow = true;
    stageGroup.add(mesh);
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
    voLine = null;
    viLine = null;
    voBead = null;
    viBead = null;
    dcBarrier = null;
    dcBarrierMat = null;
    capGlowRing = null;
  }

  function rebuild(net, { animateLift = true } = {}) {
    currentNet = net;
    clearStage();

    const copperMat = new THREE.MeshStandardMaterial({ color: 0xb66a3c, roughness: 0.34, metalness: 0.78 });
    const gndWireMat = new THREE.MeshStandardMaterial({ color: 0x2b3648, roughness: 0.45, metalness: 0.5 });
    const leadMat = new THREE.MeshStandardMaterial({ color: 0xc9cfd6, roughness: 0.22, metalness: 0.88 });
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x2a3240, roughness: 0.55, metalness: 0.22 });

    const zTop = -0.34;
    const zBot = 0.44;
    const xDev1 = 0.72;
    const xCap = 1.62;
    const xDev2 = 2.48;

    // Signal wire (top) and return GND wire (bottom)
    addCopperTrace(xDev1 + 0.24, zTop, xCap - 0.14, zTop, copperMat, 0.017);
    addCopperTrace(xCap + 0.14, zTop, xDev2 - 0.18, zTop, copperMat, 0.017);
    addCopperTrace(xDev1 + 0.24, zBot, xDev2 - 0.18, zBot, gndWireMat, 0.017);

    // 1) DEVICE 1 — Signal Source Block
    const d1Face = new THREE.MeshStandardMaterial({
      map: createDeviceFaceTexture('Device 1', 'V_o = 3 + 2 sin(ωt)', '#9a3b2a'),
      roughness: 0.45,
    });
    const d1Y = pageSurfaceY(xDev1);
    const dev1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.46, 0.96),
      [chassisMat, chassisMat, d1Face, chassisMat, chassisMat, chassisMat]
    );
    dev1.position.set(xDev1, d1Y + 0.23, (zTop + zBot) / 2);
    dev1.castShadow = true;
    dev1.receiveShadow = true;
    dev1.userData.partInfo = {
      kind: 'ex3',
      id: 'dev1',
      label: 'Device 1 (Output Source)',
      summary: `V_o = ${net.vDcShow} V DC + ${net.vAcShow} sin(2π·${formatFreq(net.freqHz)}·t) V`,
      detail: 'Output impedance ≈ 0 Ω (ideal voltage source).',
    };
    stageGroup.add(dev1);
    hitMeshes.push(dev1);

    // 2) SERIES COUPLING CAPACITOR (47 µF Electrolytic Cylinder)
    const capY = pageSurfaceY(xCap);
    const capGroup = new THREE.Group();
    capGroup.position.set(xCap, capY, zTop);

    for (const dx of [-0.14, 0.14]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 10), leadMat);
      leg.position.set(dx, 0.12, 0);
      capGroup.add(leg);
    }

    const capCan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.42, 28),
      [
        new THREE.MeshStandardMaterial({ map: createElectroCapTexture(), roughness: 0.36, metalness: 0.15 }),
        new THREE.MeshStandardMaterial({ color: 0xd8dee6, roughness: 0.25, metalness: 0.85 }),
        new THREE.MeshStandardMaterial({ color: 0x1e2633, roughness: 0.7 }),
      ]
    );
    capCan.rotation.z = Math.PI / 2;
    capCan.rotation.x = -Math.PI * 0.35;
    capCan.position.set(0, 0.28, 0);
    capCan.castShadow = true;
    capCan.userData.partInfo = {
      kind: 'ex3',
      id: 'cap',
      label: `Coupling Capacitor C = ${formatUf(net.capUf)}`,
      summary: `X_C(${formatFreq(net.freqHz)}) = ${formatOhms(net.xc)}  |  X_C(DC) = ∞`,
      detail: `Blocks the 3 V DC offset completely while passing ${formatFreq(net.freqHz)} AC (cutoff f_c = ${formatFreq(net.fcHz)}).`,
    };
    capGroup.add(capCan);
    hitMeshes.push(capCan);

    // Luminous DC-blocking dielectric barrier plane inside/around capacitor
    dcBarrierMat = new THREE.MeshBasicMaterial({
      color: 0xff9d2e,
      transparent: true,
      opacity: net.vDcShow > 0 ? 0.38 : 0.04,
      side: THREE.DoubleSide,
    });
    dcBarrier = new THREE.Mesh(new THREE.CircleGeometry(0.24, 28), dcBarrierMat);
    dcBarrier.rotation.y = Math.PI / 2;
    dcBarrier.position.set(0, 0.28, 0);
    capGroup.add(dcBarrier);

    capGlowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.012, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xffa73b, transparent: true, opacity: net.vDcShow > 0 ? 0.8 : 0.1 })
    );
    capGlowRing.rotation.y = Math.PI / 2;
    capGlowRing.position.set(0, 0.28, 0);
    capGroup.add(capGlowRing);

    stageGroup.add(capGroup);

    // 3) DEVICE 2 — Raised input stage housing matching Device 1 so its faceplate clears the curved page arch cleanly
    const d2Y = pageSurfaceY(xDev2);
    const d2Base = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.36, 0.96),
      [
        chassisMat,
        chassisMat,
        new THREE.MeshStandardMaterial({
          map: createDeviceFaceTexture('Device 2', 'R_in = 220 Ω', '#1597b3'),
          roughness: 0.45,
        }),
        chassisMat,
        chassisMat,
        chassisMat,
      ]
    );
    d2Base.position.set(xDev2 + 0.08, d2Y + 0.18, (zTop + zBot) / 2);
    d2Base.castShadow = true;
    d2Base.receiveShadow = true;
    stageGroup.add(d2Base);

    // 220 Ω resistor standing clearly across the input terminals just left of Device 2's face
    const xRes = xDev2 - 0.34;
    addCopperTrace(xCap + 0.14, zTop, xRes, zTop, copperMat, 0.017);
    addCopperTrace(xRes, zTop, xDev2 - 0.22, zTop, copperMat, 0.017);
    addCopperTrace(xRes, zBot, xDev2 - 0.22, zBot, gndWireMat, 0.017);

    const rBodyGeom = new THREE.CylinderGeometry(0.082, 0.082, 0.44, 24, 1, true);
    rBodyGeom.rotateX(Math.PI / 2);
    const rMesh = new THREE.Mesh(
      rBodyGeom,
      new THREE.MeshStandardMaterial({ map: create220ResistorTexture(), roughness: 0.44 })
    );
    rMesh.position.set(xRes, pageSurfaceY(xRes) + 0.24, (zTop + zBot) / 2);
    rMesh.castShadow = true;
    rMesh.userData.partInfo = {
      kind: 'ex3',
      id: 'dev2',
      label: 'Device 2 Input Impedance (R = 220 Ω)',
      summary: `V_i0 = 0 V DC  |  V_i1 = ${net.vi1.toFixed(4)} V AC (φ = +${net.phaseDeg.toFixed(2)}°)`,
      detail: `Transfer gain |H| = ${(net.gainAc * 100).toFixed(2)}% (${net.gainDb.toFixed(2)} dB).`,
    };
    stageGroup.add(rMesh);
    hitMeshes.push(rMesh);

    for (const tz of [zTop, zBot]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 10), leadMat);
      leg.position.set(xRes, pageSurfaceY(xRes) + 0.13, tz);
      stageGroup.add(leg);
    }

    // 4) FLOATING 3D DUAL-TRACE OSCILLOSCOPE RIBBONS above Device 1 (V_o) and Device 2 (V_i)
    const waveYBase = 0.78;
    const waveZ = -0.35;

    // 0 V baseline reference bars above Device 1 and Device 2
    const refMat = new THREE.LineBasicMaterial({ color: 0x1c2433, transparent: true, opacity: 0.35 });
    for (const [xs, xe] of [
      [0.36, 1.38],
      [1.86, 2.88],
    ]) {
      const refGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(xs, waveYBase, waveZ),
        new THREE.Vector3(xe, waveYBase, waveZ),
      ]);
      stageGroup.add(new THREE.Line(refGeom, refMat));
    }

    const voPts = Array.from({ length: WAVE_SAMPLES }, () => new THREE.Vector3());
    const viPts = Array.from({ length: WAVE_SAMPLES }, () => new THREE.Vector3());
    voLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(voPts),
      new THREE.LineBasicMaterial({ color: 0xb83a24 })
    );
    viLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(viPts),
      new THREE.LineBasicMaterial({ color: 0x0e9fb5 })
    );
    stageGroup.add(voLine);
    stageGroup.add(viLine);

    // Thick glowing beads riding the front of each 3D wave
    voBead = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xd94228 })
    );
    viBead = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0x14c9e3 })
    );
    stageGroup.add(voBead);
    stageGroup.add(viBead);

    liftProgress = animateLift ? 0 : 1;
    updateWaves(0, false);
  }

  function updateWaves(elapsed, stillMode) {
    if (!voLine || !viLine) return;
    const net = currentNet;
    const waveYBase = 0.78;
    const waveZ = -0.35;
    const vScale = 0.135; // world units per Volt
    const phaseScroll = stillMode ? 0 : elapsed * 3.4;

    const voPos = voLine.geometry.attributes.position;
    const viPos = viLine.geometry.attributes.position;

    for (let i = 0; i < WAVE_SAMPLES; i++) {
      const u = i / (WAVE_SAMPLES - 1);
      const theta = u * Math.PI * 4 - phaseScroll;

      const xIn = 0.36 + u * 1.02;
      const vIn = net.vDcShow + net.vAcShow * Math.sin(theta);
      voPos.setXYZ(i, xIn, waveYBase + vIn * vScale, waveZ);

      const xOut = 1.86 + u * 1.02;
      const vOut = net.vi0 + net.vi1 * Math.sin(theta + net.phaseRad);
      viPos.setXYZ(i, xOut, waveYBase + vOut * vScale, waveZ);
    }
    voPos.needsUpdate = true;
    viPos.needsUpdate = true;

    // Sync tracer beads at the right end of each ribbon
    const lastIdx = WAVE_SAMPLES - 1;
    voBead.position.set(voPos.getX(lastIdx), voPos.getY(lastIdx), waveZ);
    viBead.position.set(viPos.getX(lastIdx), viPos.getY(lastIdx), waveZ);

    // Subtle pulse on DC blocking barrier
    if (dcBarrierMat) {
      dcBarrierMat.opacity = net.vDcShow > 0 ? (stillMode ? 0.38 : 0.28 + 0.14 * Math.sin(elapsed * 3.0)) : 0.04;
    }

    // Spill light tint shifts from amber (DC blocked) to bright cyan (AC passed cleanly)
    const targetCol = new THREE.Color(net.mode === 'dc' ? 0xf29f24 : net.gainAc > 0.9 ? 0x18c4dc : 0x8a4dff);
    spillLight.color.lerp(targetCol, 0.12);

    // Lift easing
    const liftEase = 1 - Math.pow(1 - Math.min(1, liftProgress), 3);
    stageGroup.scale.set(1, 0.02 + 0.98 * liftEase, 1);
  }

  function update(dt, elapsed, stillMode) {
    if (liftProgress < 1) {
      liftProgress = stillMode ? 1 : Math.min(1, liftProgress + dt * 2.4);
    }
    updateWaves(elapsed, stillMode);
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
