// 3D Pop-up Axial Carbon-Film Resistor Network Scene for Volume 2 (EX2-1).
// Models 50 Ω · 1/4 W resistors (Green-Black-Black-Gold bands), copper trace wiring,
// Topology A & B routing, thermal power bars with 0.25 W limit ring, burning heat embers
// when overloaded, and raycasted click-to-inspect thermal/current readouts.

import * as THREE from 'three';
import { BOOK_METRICS, pageArchHeight } from './bookRig.js';
import { computeResNetwork } from './assignments.js';

function createResistorBodyTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');

  // Classic carbon-film beige body (Lecture 1 Slide 3 & 5)
  ctx.fillStyle = '#e2c499';
  ctx.fillRect(0, 0, 512, 128);

  // Subtle ceramic shading
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,250,240,0.22)');
  g.addColorStop(0.5, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(70,40,15,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 128);

  // 4-band color code for 50 Ω ±5%: Green (5), Black (0), Black (×1), Gold (±5%)
  const bands = [
    { x: 118, w: 34, color: '#1b8a3d' }, // Green = 5
    { x: 184, w: 34, color: '#16181c' }, // Black = 0
    { x: 250, w: 34, color: '#16181c' }, // Black = ×10^0
    { x: 356, w: 30, color: '#d4a12a' }, // Gold = ±5%
  ];
  for (const b of bands) {
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, 0, b.w, 128);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createResistorScene() {
  const root = new THREE.Group();
  const dynamicGroup = new THREE.Group();
  root.add(dynamicGroup);

  const bodyTex = createResistorBodyTexture();

  const bodyMatBase = new THREE.MeshStandardMaterial({
    map: bodyTex,
    roughness: 0.48,
    metalness: 0.04,
  });
  const endCapMatBase = new THREE.MeshStandardMaterial({
    color: 0xd9b88a,
    roughness: 0.48,
  });
  const leadMat = new THREE.MeshStandardMaterial({
    color: 0xc9cfd6,
    roughness: 0.25,
    metalness: 0.85,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb66a3c,
    roughness: 0.34,
    metalness: 0.78,
  });
  const crossTieMat = new THREE.MeshStandardMaterial({
    color: 0x234734,
    roughness: 0.36,
    metalness: 0.65,
  });
  const inPostMat = new THREE.MeshStandardMaterial({
    color: 0xc23e2d,
    roughness: 0.35,
    metalness: 0.4,
  });
  const outPostMat = new THREE.MeshStandardMaterial({
    color: 0x273463,
    roughness: 0.35,
    metalness: 0.4,
  });

  const spillLight = new THREE.PointLight(0x22b862, 0.8, 5.2, 1.7);
  spillLight.position.set(1.6, 1.2, 0.0);
  root.add(spillLight);

  let currentNet = computeResNetwork(1, 1, 100, 'A');
  let resRecords = [];
  let currentDots = [];
  let liftProgress = 1;
  let hoveredId = null;
  let selectedId = null;

  function pageSurfaceY(worldX) {
    const u = Math.max(0, Math.min(1, (worldX - BOOK_METRICS.spineGap) / BOOK_METRICS.pageW));
    return pageArchHeight(u) + 0.014;
  }

  function clearDynamic() {
    while (dynamicGroup.children.length > 0) {
      const child = dynamicGroup.children[0];
      dynamicGroup.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (
          obj.material &&
          obj.material !== bodyMatBase &&
          obj.material !== endCapMatBase &&
          obj.material !== leadMat &&
          obj.material !== copperMat &&
          obj.material !== crossTieMat &&
          obj.material !== inPostMat &&
          obj.material !== outPostMat
        ) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    resRecords = [];
    currentDots = [];
  }

  function addCopperTrace(x1, z1, x2, z2, mat = copperMat, radius = 0.015) {
    const steps = 10;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x1 + (x2 - x1) * t;
      const z = z1 + (z2 - z1) * t;
      pts.push(new THREE.Vector3(x, pageSurfaceY(x) + 0.012, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, steps, radius, 8, false), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    dynamicGroup.add(mesh);
  }

  function addTerminalPost(x, z, mat) {
    const y0 = pageSurfaceY(x);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.08, 20), mat);
    base.position.set(x, y0 + 0.04, z);
    base.castShadow = true;
    dynamicGroup.add(base);

    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.22, 16), leadMat);
    stud.position.set(x, y0 + 0.14, z);
    stud.castShadow = true;
    dynamicGroup.add(stud);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), mat);
    cap.position.set(x, y0 + 0.25, z);
    cap.castShadow = true;
    dynamicGroup.add(cap);
  }

  function buildResistorUnit({ x, z, scale, branchIndex, seriesIndex, net }) {
    const unit = new THREE.Group();
    const y0 = pageSurfaceY(x);
    unit.position.set(x, y0, z);

    const bodyLen = 0.44 * scale;
    const bodyRad = 0.092 * scale;
    const elevY = 0.24 * scale;
    const leadSpan = 0.30 * scale;

    // Vertical + horizontal bent axial leads soldered onto copper pads
    for (const dir of [-1, 1]) {
      const vLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.013 * scale, 0.013 * scale, elevY, 10),
        leadMat
      );
      vLeg.position.set(dir * leadSpan, elevY / 2, 0);
      vLeg.castShadow = true;
      unit.add(vLeg);

      const hLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.013 * scale, 0.013 * scale, leadSpan - bodyLen / 2 + 0.02, 10),
        leadMat
      );
      hLeg.rotation.z = Math.PI / 2;
      hLeg.position.set(dir * (leadSpan + bodyLen / 2) / 2, elevY, 0);
      unit.add(hLeg);

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032 * scale, 0.04 * scale, 0.018, 12),
        leadMat
      );
      pad.position.set(dir * leadSpan, 0.009, 0);
      unit.add(pad);
    }

    // Cloned material per resistor so we can glow it warmly when hot/burning
    const resMat = bodyMatBase.clone();
    const bodyGeom = new THREE.CylinderGeometry(bodyRad, bodyRad, bodyLen, 24, 1, true);
    bodyGeom.rotateZ(Math.PI / 2);
    const bodyMesh = new THREE.Mesh(bodyGeom, resMat);
    bodyMesh.position.set(0, elevY, 0);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    unit.add(bodyMesh);

    // Rounded ceramic shoulders at both ends of axial resistor
    const capMat = endCapMatBase.clone();
    for (const dir of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(bodyRad * 1.12, 16, 12), capMat);
      shoulder.scale.set(0.65, 1, 1);
      shoulder.position.set(dir * (bodyLen / 2 - 0.01), elevY, 0);
      shoulder.castShadow = true;
      unit.add(shoulder);
    }

    // Translucent thermal power column rising above resistor
    const gaugeMat = new THREE.MeshStandardMaterial({
      color: 0x22b862,
      emissive: 0x22b862,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.72,
      roughness: 0.25,
    });
    const gaugeGeom = new THREE.CylinderGeometry(0.03 * scale, 0.03 * scale, 1, 14);
    gaugeGeom.translate(0, 0.5, 0);
    const gaugeMesh = new THREE.Mesh(gaugeGeom, gaugeMat);
    gaugeMesh.position.set(0, elevY + bodyRad * 1.35, 0);
    unit.add(gaugeMesh);

    // 1/4 W (0.25 W) thermal rating limit ring
    const limitRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.048 * scale, 0.007 * scale, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0x9a3b2a })
    );
    limitRing.rotation.x = Math.PI / 2;
    limitRing.position.set(0, elevY + bodyRad * 1.35 + 0.34 * scale, 0);
    unit.add(limitRing);

    // Rising heat ember particles (visible when overheating > 0.25 W)
    const embers = [];
    for (let e = 0; e < 5; e++) {
      const emMat = new THREE.MeshBasicMaterial({
        color: e % 2 === 0 ? 0xff5a26 : 0xffbe2e,
        transparent: true,
        opacity: 0,
      });
      const em = new THREE.Mesh(new THREE.SphereGeometry(0.022 * scale, 8, 6), emMat);
      em.position.set((e - 2) * 0.06 * scale, elevY + bodyRad, 0);
      unit.add(em);
      embers.push({ mesh: em, mat: emMat, seed: e * 1.37 + branchIndex * 0.7 + seriesIndex });
    }

    const resId = `R${branchIndex + 1}_${seriesIndex + 1}`;
    const hitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.24 * scale, 12, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(0, elevY, 0);
    hitMesh.userData.partInfo = {
      kind: 'ex2',
      id: resId,
      label: `Resistor R${branchIndex + 1},${seriesIndex + 1} · 50 Ω (¼ W)`,
      branch: branchIndex + 1,
      stage: seriesIndex + 1,
      iMa: net.iPerRes * 1000,
      vDrop: net.vPerRes,
      powerW: net.pPerRes,
      isBurned: net.isBurned,
    };
    unit.add(hitMesh);

    dynamicGroup.add(unit);
    resRecords.push({
      id: resId,
      group: unit,
      resMat,
      capMat,
      hitMesh,
      gaugeMesh,
      gaugeMat,
      embers,
      baseY: y0,
      elevY,
      bodyRad,
      scale,
      info: hitMesh.userData.partInfo,
    });
  }

  function rebuild(net, { animateLift = true } = {}) {
    currentNet = net;
    clearDynamic();

    const xLeftBus = 0.58;
    const xRightBus = 2.64;
    const xTermLeft = 0.34;
    const xTermRight = 2.88;
    const zSpan = net.np === 1 ? 0 : Math.min(2.05, (net.np - 1) * 0.78);
    const zCenter = -0.14;

    const branchZs = [];
    if (net.np === 1) branchZs.push(zCenter);
    else {
      for (let p = 0; p < net.np; p++) {
        branchZs.push(zCenter - zSpan / 2 + (zSpan * p) / (net.np - 1));
      }
    }

    addCopperTrace(xTermLeft, zCenter, xLeftBus, zCenter, copperMat, 0.019);
    addCopperTrace(xRightBus, zCenter, xTermRight, zCenter, copperMat, 0.019);
    addTerminalPost(xTermLeft, zCenter, inPostMat);
    addTerminalPost(xTermRight, zCenter, outPostMat);

    if (net.np > 1) {
      addCopperTrace(xLeftBus, branchZs[0], xLeftBus, branchZs[net.np - 1], copperMat, 0.018);
      addCopperTrace(xRightBus, branchZs[0], xRightBus, branchZs[net.np - 1], copperMat, 0.018);
    }

    const stepX = (xRightBus - xLeftBus) / net.ns;
    const resScale = Math.min(1.12, Math.max(0.62, 2.2 / Math.max(net.ns * 1.05, net.np * 1.05)));

    for (let p = 0; p < net.np; p++) {
      const bz = branchZs[p];
      addCopperTrace(xLeftBus, bz, xRightBus, bz, copperMat, 0.014);

      for (let s = 0; s < net.ns; s++) {
        const rx = xLeftBus + (s + 0.5) * stepX;
        buildResistorUnit({
          x: rx,
          z: bz,
          scale: resScale,
          branchIndex: p,
          seriesIndex: s,
          net,
        });
      }

      const dotCount = 5;
      for (let d = 0; d < dotCount; d++) {
        const dotMat = new THREE.MeshBasicMaterial({
          color: net.isBurned ? 0xff4526 : 0xffb32c,
          transparent: true,
          opacity: 0.85,
        });
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 8), dotMat);
        dynamicGroup.add(dot);
        currentDots.push({
          mesh: dot,
          xStart: xLeftBus,
          xEnd: xRightBus,
          z: bz,
          phase: d / dotCount + p * 0.21,
        });
      }
    }

    if (net.topology === 'B' && net.np > 1 && net.ns > 1) {
      for (let s = 1; s < net.ns; s++) {
        const nx = xLeftBus + s * stepX;
        addCopperTrace(nx, branchZs[0], nx, branchZs[net.np - 1], crossTieMat, 0.015);
        for (const bz of branchZs) {
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), crossTieMat);
          dot.position.set(nx, pageSurfaceY(nx) + 0.02, bz);
          dynamicGroup.add(dot);
        }
      }
    }

    liftProgress = animateLift ? 0 : 1;
    updateVisuals(0, false);
  }

  function updateVisuals(elapsed, stillMode) {
    const net = currentNet;
    const ratio = net.stressRatio;

    const color = new THREE.Color();
    if (net.isBurned) {
      color.setHex(0xe82828);
    } else if (net.isTargetSolved && net.iTotalMa >= 95) {
      color.setHex(0x1f9e55);
    } else if (ratio >= 0.78) {
      color.setHex(0xf28d1a);
    } else {
      color.setHex(0x22a6b3);
    }

    spillLight.color.lerp(color, 0.14);
    const targetIntensity = net.iTotalMa <= 1 ? 0.12 : net.isBurned ? 2.0 : 0.4 + Math.min(1.0, ratio * 0.8);
    spillLight.intensity += (targetIntensity - spillLight.intensity) * 0.15;

    for (let i = 0; i < resRecords.length; i++) {
      const rec = resRecords[i];
      const isHi = rec.id === hoveredId || rec.id === selectedId;
      const liftEase = 1 - Math.pow(1 - Math.min(1, liftProgress), 3);
      rec.group.scale.setScalar(0.01 + 0.99 * liftEase);

      // Thermal glow on resistor ceramic body
      if (net.isBurned) {
        const glow = stillMode ? 0.75 : 0.65 + 0.35 * Math.sin(elapsed * 14 + i);
        rec.resMat.emissive.setHex(0xc92a14);
        rec.resMat.emissiveIntensity = glow;
        rec.capMat.emissive.setHex(0x9a1e0e);
        rec.capMat.emissiveIntensity = glow * 0.7;
      } else if (ratio > 0.65) {
        rec.resMat.emissive.setHex(0x8c3a0a);
        rec.resMat.emissiveIntensity = (ratio - 0.65) * 0.8;
        rec.capMat.emissive.setHex(0x000000);
      } else {
        rec.resMat.emissive.setHex(isHi ? 0x204838 : 0x000000);
        rec.resMat.emissiveIntensity = isHi ? 0.45 : 0;
        rec.capMat.emissive.setHex(0x000000);
      }

      // Power dissipation bar height (0.25 W = 0.34 * scale)
      const barH = Math.max(0.02, Math.min(0.82, ratio * 0.34) * rec.scale);
      rec.gaugeMesh.scale.set(isHi ? 1.35 : 1, barH, isHi ? 1.35 : 1);
      rec.gaugeMat.color.copy(color);
      rec.gaugeMat.emissive.copy(color);
      rec.gaugeMat.emissiveIntensity = isHi ? 1.3 : net.isBurned ? 1.25 : 0.6;

      // Rising heat embers when P_res > 0.25 W
      for (const em of rec.embers) {
        if (net.isBurned) {
          const cycle = stillMode ? (em.seed % 1) : ((elapsed * 1.4 + em.seed) % 1);
          em.mesh.position.y = rec.elevY + rec.bodyRad + cycle * 0.62 * rec.scale;
          em.mesh.position.x = Math.sin(cycle * 6 + em.seed) * 0.14 * rec.scale;
          em.mesh.position.z = Math.cos(cycle * 5 + em.seed) * 0.08 * rec.scale;
          em.mat.opacity = (1 - cycle) * 0.9;
        } else {
          em.mat.opacity = 0;
        }
      }
    }

    // Current flow beads (speed proportional to branch current I_res!)
    const showDots = net.iTotalMa > 2;
    const speed = 0.12 + 0.45 * (net.iPerRes / 0.1);
    for (const d of currentDots) {
      d.mesh.visible = showDots;
      if (!showDots) continue;
      const t = stillMode ? d.phase % 1 : (d.phase + elapsed * speed) % 1;
      const x = d.xStart + (d.xEnd - d.xStart) * t;
      d.mesh.position.set(x, pageSurfaceY(x) + 0.03, d.z);
    }
  }

  function update(dt, elapsed, stillMode) {
    if (liftProgress < 1) {
      liftProgress = stillMode ? 1 : Math.min(1, liftProgress + dt * 2.4);
    }
    updateVisuals(elapsed, stillMode);
  }

  function getHitMeshes() {
    return resRecords.map((r) => r.hitMesh);
  }

  function setHovered(id) {
    hoveredId = id;
  }

  function setSelected(id) {
    selectedId = id;
  }

  return { root, rebuild, update, getHitMeshes, setHovered, setSelected };
}
