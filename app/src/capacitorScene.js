// 3D Pop-up Capacitor Circuit Scene lifting off the right-hand textbook page.
// Models KUAS Lecture 1 ceramic disc capacitors (2 µF · 100 V), copper trace wiring,
// Topology A & B routing, glowing electrostatic charge carriers, voltage stress bars,
// dielectric breakdown arcs, and interactive raycast inspection.

import * as THREE from 'three';
import { BOOK_METRICS, pageArchHeight } from './bookRig.js';
import { computeCapNetwork } from './assignments.js';

function createDiscLabelTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Warm ceramic disc epoxy ochre (directly inspired by KUAS Lecture 1 Slide 6–7 photo!)
  const g = ctx.createRadialGradient(108, 96, 18, 128, 128, 128);
  g.addColorStop(0, '#e8a263');
  g.addColorStop(0.65, '#d48142');
  g.addColorStop(1, '#ad5f28');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle glossy highlight ring
  ctx.strokeStyle = 'rgba(255, 240, 215, 0.25)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.stroke();

  // Printed markings (mirroring Slide 6–7 style), oriented upright on CylinderGeometry cap
  ctx.save();
  ctx.translate(128, 128);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#2d1c12';
  ctx.textAlign = 'center';
  ctx.font = '700 44px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillText('2 µF', 0, -10);
  ctx.font = '700 34px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillText('100 V', 0, 34);
  ctx.font = '600 20px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = 'rgba(45, 28, 18, 0.74)';
  ctx.fillText('耐圧 100V', 0, 68);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCapacitorScene() {
  const root = new THREE.Group();
  const dynamicGroup = new THREE.Group();
  root.add(dynamicGroup);

  const discTex = createDiscLabelTexture();

  // Shared materials
  const ceramicBodyMat = new THREE.MeshStandardMaterial({
    color: 0xd48142,
    roughness: 0.42,
    metalness: 0.04,
  });
  const ceramicFaceMat = new THREE.MeshStandardMaterial({
    map: discTex,
    roughness: 0.4,
    metalness: 0.04,
  });
  const leadMat = new THREE.MeshStandardMaterial({
    color: 0xc9cfd6,
    roughness: 0.24,
    metalness: 0.86,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb66a3c,
    roughness: 0.34,
    metalness: 0.78,
  });
  const crossTieMat = new THREE.MeshStandardMaterial({
    color: 0x9a3b2a,
    roughness: 0.36,
    metalness: 0.65,
  });
  const posPostMat = new THREE.MeshStandardMaterial({
    color: 0xc23e2d,
    roughness: 0.35,
    metalness: 0.4,
  });
  const gndPostMat = new THREE.MeshStandardMaterial({
    color: 0x273463,
    roughness: 0.35,
    metalness: 0.4,
  });
  const ghostMat = new THREE.MeshStandardMaterial({
    color: 0x18c4dc,
    emissive: 0x107a91,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.24,
    wireframe: false,
    roughness: 0.2,
  });

  // Dynamic glowing spill light casting energy color onto the book page
  const spillLight = new THREE.PointLight(0x18c4dc, 0.8, 5.2, 1.7);
  spillLight.position.set(1.6, 1.2, 0.0);
  root.add(spillLight);

  let currentNet = computeCapNetwork(1, 1, 100, 'A');
  let currentSpreadId = 'problem';
  let capRecords = []; // { group, hitMesh, gaugeMesh, gaugeMat, ringMesh, ringMat, sparkLine, sparkMat, basePos, info }
  let chargeBeads = []; // { mesh, start, end, phase, speed }
  let ghostTarget = null;
  let liftProgress = 1;
  let hoveredCapId = null;
  let selectedCapId = null;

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
        if (obj.material && obj.material !== ceramicBodyMat && obj.material !== ceramicFaceMat &&
            obj.material !== leadMat && obj.material !== copperMat && obj.material !== crossTieMat &&
            obj.material !== posPostMat && obj.material !== gndPostMat && obj.material !== ghostMat) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    capRecords = [];
    chargeBeads = [];
    ghostTarget = null;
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
    const geom = new THREE.TubeGeometry(curve, steps, radius, 8, false);
    const mesh = new THREE.Mesh(geom, mat);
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

  function buildCapacitorUnit({ x, z, scale, branchIndex, seriesIndex, net }) {
    const unit = new THREE.Group();
    const y0 = pageSurfaceY(x);
    unit.position.set(x, y0, z);

    const discRadius = 0.21 * scale;
    const discThick = 0.075 * scale;
    const legH = 0.24 * scale;
    const legSpacing = 0.14 * scale;

    // Two metallic wire leads rising from the copper trace into the ceramic disc
    for (const dx of [-legSpacing / 2, legSpacing / 2]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014 * scale, 0.014 * scale, legH, 10),
        leadMat
      );
      leg.position.set(dx, legH / 2, 0);
      leg.castShadow = true;
      unit.add(leg);

      // Solder fillet dot on page
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034 * scale, 0.042 * scale, 0.018, 12),
        leadMat
      );
      pad.position.set(dx, 0.009, 0);
      unit.add(pad);
    }

    // Ceramic disc body (oriented facing camera slightly angled for readability)
    const discGeom = new THREE.CylinderGeometry(discRadius, discRadius, discThick, 28);
    // Cylinder material indices: [side, top, bottom]
    const disc = new THREE.Mesh(discGeom, [ceramicBodyMat, ceramicFaceMat, ceramicFaceMat]);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, legH + discRadius * 0.78, 0);
    disc.castShadow = true;
    disc.receiveShadow = true;
    unit.add(disc);

    // Glowing electrostatic dielectric halo ring around the disc
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x18c4dc,
      emissive: 0x18c4dc,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.65,
      roughness: 0.2,
    });
    const ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(discRadius * 1.07, 0.015 * scale, 10, 32),
      ringMat
    );
    ringMesh.position.copy(disc.position);
    unit.add(ringMesh);

    // Vertical translucent voltage-stress bar rising behind/above each disc
    const gaugeMat = new THREE.MeshStandardMaterial({
      color: 0x18c4dc,
      emissive: 0x18c4dc,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.72,
      roughness: 0.25,
    });
    const gaugeGeom = new THREE.CylinderGeometry(0.032 * scale, 0.032 * scale, 1, 14);
    gaugeGeom.translate(0, 0.5, 0);
    const gaugeMesh = new THREE.Mesh(gaugeGeom, gaugeMat);
    gaugeMesh.position.set(0, legH + discRadius * 1.85, -0.02);
    unit.add(gaugeMesh);

    // 100 V limit tick ring on the voltage bar
    const limitRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.048 * scale, 0.007 * scale, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0x9a3b2a })
    );
    limitRing.rotation.x = Math.PI / 2;
    limitRing.position.set(0, legH + discRadius * 1.85 + 0.38 * scale, -0.02);
    unit.add(limitRing);

    // Jagged dielectric breakdown spark line (visible only when V_cap > 100 V)
    const sparkPts = [];
    for (let i = 0; i < 9; i++) {
      sparkPts.push(new THREE.Vector3(0, 0, 0));
    }
    const sparkGeom = new THREE.BufferGeometry().setFromPoints(sparkPts);
    const sparkMat = new THREE.LineBasicMaterial({ color: 0xffeff0, transparent: true, opacity: 0 });
    const sparkLine = new THREE.Line(sparkGeom, sparkMat);
    sparkLine.position.copy(disc.position);
    sparkLine.position.z += discThick * 0.65;
    unit.add(sparkLine);

    // Invisible generous hit sphere for smooth hover/click raycasting
    const capId = `C${branchIndex + 1}_${seriesIndex + 1}`;
    const vLeft = net.vApplied * (1 - seriesIndex / net.ns);
    const vRight = net.vApplied * (1 - (seriesIndex + 1) / net.ns);

    const hitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(discRadius * 1.45, 12, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.copy(disc.position);
    hitMesh.userData.capInfo = {
      id: capId,
      label: `Capacitor C${branchIndex + 1},${seriesIndex + 1}`,
      branch: branchIndex + 1,
      stage: seriesIndex + 1,
      vLeft,
      vRight,
      vDrop: net.vPerCap,
      qUc: net.qPerCapUc,
      energyMj: net.energyPerCapMj,
      isBroken: net.isBroken,
    };
    unit.add(hitMesh);

    dynamicGroup.add(unit);

    capRecords.push({
      id: capId,
      group: unit,
      disc,
      hitMesh,
      gaugeMesh,
      gaugeMat,
      ringMesh,
      ringMat,
      sparkLine,
      sparkMat,
      baseY: y0,
      scale,
      discRadius,
      info: hitMesh.userData.capInfo,
    });
  }

  function rebuild(net, spreadId, { animateLift = true } = {}) {
    currentNet = net;
    currentSpreadId = spreadId;
    clearDynamic();

    // Right page usable circuit zone in world coordinates
    const xLeftBus = 0.56;
    const xRightBus = 2.66;
    const xTermLeft = 0.34;
    const xTermRight = 2.88;
    const zSpan = net.np === 1 ? 0 : Math.min(2.15, (net.np - 1) * 0.74);
    const zCenter = -0.14;

    const branchZs = [];
    if (net.np === 1) {
      branchZs.push(zCenter);
    } else {
      for (let p = 0; p < net.np; p++) {
        branchZs.push(zCenter - zSpan / 2 + (zSpan * p) / (net.np - 1));
      }
    }

    // Outer terminals (+ V_in on spine-side left of plate, GND on outer right of plate)
    addCopperTrace(xTermLeft, zCenter, xLeftBus, zCenter, copperMat, 0.019);
    addCopperTrace(xRightBus, zCenter, xTermRight, zCenter, copperMat, 0.019);
    addTerminalPost(xTermLeft, zCenter, posPostMat);
    addTerminalPost(xTermRight, zCenter, gndPostMat);

    // Parallel manifold vertical copper rails
    if (net.np > 1) {
      addCopperTrace(xLeftBus, branchZs[0], xLeftBus, branchZs[net.np - 1], copperMat, 0.018);
      addCopperTrace(xRightBus, branchZs[0], xRightBus, branchZs[net.np - 1], copperMat, 0.018);
    }

    const stepX = (xRightBus - xLeftBus) / net.ns;
    const capScale = Math.min(1.08, Math.max(0.58, 2.35 / Math.max(net.ns, net.np * 1.15)));

    // Build branches and capacitors
    for (let p = 0; p < net.np; p++) {
      const bz = branchZs[p];
      addCopperTrace(xLeftBus, bz, xRightBus, bz, copperMat, 0.014);

      for (let s = 0; s < net.ns; s++) {
        const cx = xLeftBus + (s + 0.5) * stepX;
        buildCapacitorUnit({
          x: cx,
          z: bz,
          scale: capScale,
          branchIndex: p,
          seriesIndex: s,
          net,
        });
      }

      // Animated electrostatic charge carrier beads flowing along each branch
      const beadCount = Math.min(6, net.ns + 2);
      for (let b = 0; b < beadCount; b++) {
        const beadMat = new THREE.MeshBasicMaterial({
          color: net.isBroken ? 0xff4858 : 0x26d6f0,
          transparent: true,
          opacity: 0.85,
        });
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), beadMat);
        dynamicGroup.add(bead);
        chargeBeads.push({
          mesh: bead,
          xStart: xLeftBus,
          xEnd: xRightBus,
          z: bz,
          phase: b / beadCount + p * 0.17,
          speed: 0.24,
        });
      }
    }

    // Topology B cross-tie busbars connecting intermediate series nodes across parallel branches
    if (net.topology === 'B' && net.np > 1 && net.ns > 1) {
      for (let s = 1; s < net.ns; s++) {
        const nodeX = xLeftBus + s * stepX;
        addCopperTrace(nodeX, branchZs[0], nodeX, branchZs[net.np - 1], crossTieMat, 0.015);

        for (const bz of branchZs) {
          const nodeDot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), crossTieMat);
          nodeDot.position.set(nodeX, pageSurfaceY(nodeX) + 0.02, bz);
          dynamicGroup.add(nodeDot);
        }
      }
    }

    // On Spread 0 (Problem Brief), show a subtle floating translucent "Target 1 µF · 400 V" ghost cylinder
    if (spreadId === 'problem' && net.ns === 1 && net.np === 1) {
      const ghostGroup = new THREE.Group();
      const gx = 1.61;
      const gz = 0.72;
      const gy = pageSurfaceY(gx) + 0.34;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.44, 28), ghostMat);
      ghostGroup.add(body);
      const wireRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.01, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0x18c4dc, transparent: true, opacity: 0.55 })
      );
      wireRing.rotation.x = Math.PI / 2;
      ghostGroup.add(wireRing);
      ghostGroup.position.set(gx, gy, gz);
      dynamicGroup.add(ghostGroup);
      ghostTarget = ghostGroup;
    }

    liftProgress = animateLift ? 0 : 1;
    updateVisualStates(0, false);
  }

  function updateVisualStates(elapsed, stillMode) {
    const net = currentNet;
    const ratio = net.stressRatio;

    // Color interpolation for electrostatic field / stress / breakdown
    const color = new THREE.Color();
    if (net.isBroken) {
      color.setHex(0xe8233a);
    } else if (net.isTargetSolved && net.vApplied >= 380) {
      color.setHex(0x22b862);
    } else if (ratio >= 0.85) {
      color.setHex(0xf29f24);
    } else {
      color.setHex(0x18c4dc);
    }

    // Spill light smoothly tints the book paper with circuit state
    spillLight.color.lerp(color, 0.14);
    const targetIntensity = net.vApplied <= 1 ? 0.12 : net.isBroken ? 1.85 : 0.4 + Math.min(1.1, ratio * 0.9);
    spillLight.intensity += (targetIntensity - spillLight.intensity) * 0.15;

    for (let i = 0; i < capRecords.length; i++) {
      const rec = capRecords[i];
      const isHighlighted = rec.id === hoveredCapId || rec.id === selectedCapId;

      // Lift animation off the book page
      const liftEase = 1 - Math.pow(1 - Math.min(1, liftProgress), 3);
      rec.group.scale.setScalar(0.01 + 0.99 * liftEase);

      // Tremor if undergoing dielectric breakdown
      if (net.isBroken && !stillMode) {
        const shake = 0.012 * Math.min(2, ratio - 1 + 0.4);
        rec.group.position.y = rec.baseY + Math.sin(elapsed * 58 + i * 2.1) * shake;
      } else {
        rec.group.position.y = rec.baseY;
      }

      // Voltage stress bar height (100 V corresponds to 0.38 * scale height)
      const barH = Math.max(0.02, Math.min(0.85, ratio * 0.38) * rec.scale);
      rec.gaugeMesh.scale.set(isHighlighted ? 1.35 : 1, barH, isHighlighted ? 1.35 : 1);
      rec.gaugeMat.color.copy(color);
      rec.gaugeMat.emissive.copy(color);
      rec.gaugeMat.emissiveIntensity = isHighlighted ? 1.35 : net.isBroken ? 1.2 : 0.65;

      // Halo ring
      rec.ringMat.color.copy(isHighlighted ? new THREE.Color(0xffffff) : color);
      rec.ringMat.emissive.copy(color);
      rec.ringMat.opacity = net.vApplied > 0 || isHighlighted ? (isHighlighted ? 0.95 : 0.55) : 0.12;
      const pulse = stillMode ? 1 : 1 + Math.sin(elapsed * 3.2 + i) * 0.03;
      rec.ringMesh.scale.setScalar(isHighlighted ? 1.12 : pulse);

      // Dielectric breakdown lightning arc across disc face
      if (net.isBroken) {
        rec.sparkMat.opacity = stillMode ? 0.9 : 0.5 + 0.5 * Math.abs(Math.sin(elapsed * 42 + i * 3.7));
        const pos = rec.sparkLine.geometry.attributes.position;
        const r = rec.discRadius * 0.85;
        for (let k = 0; k < pos.count; k++) {
          const u = k / (pos.count - 1);
          const lx = -r + 2 * r * u;
          const jitter =
            k === 0 || k === pos.count - 1
              ? 0
              : (stillMode ? (k % 2 === 0 ? 1 : -1) * 0.06 : (Math.random() - 0.5) * 0.16) * rec.scale;
          pos.setXYZ(k, lx, jitter, 0.01);
        }
        pos.needsUpdate = true;
      } else {
        rec.sparkMat.opacity = 0;
      }
    }

    // Charge carrier beads traveling along copper traces
    const showBeads = net.vApplied > 5;
    for (const b of chargeBeads) {
      b.mesh.visible = showBeads;
      if (!showBeads) continue;
      const t = stillMode ? b.phase % 1 : (b.phase + elapsed * b.speed * (0.4 + 0.8 * Math.min(1.5, ratio))) % 1;
      const x = b.xStart + (b.xEnd - b.xStart) * t;
      b.mesh.position.set(x, pageSurfaceY(x) + 0.03, b.z);
    }

    // Gently bob the missing target capacitor ghost on Spread 0
    if (ghostTarget && !stillMode) {
      ghostTarget.rotation.y = elapsed * 0.6;
      ghostTarget.position.y = pageSurfaceY(ghostTarget.position.x) + 0.34 + Math.sin(elapsed * 2.1) * 0.04;
    }
  }

  function update(dt, elapsed, stillMode) {
    if (liftProgress < 1) {
      liftProgress = stillMode ? 1 : Math.min(1, liftProgress + dt * 2.4);
    }
    updateVisualStates(elapsed, stillMode);
  }

  function getHitMeshes() {
    return capRecords.map((r) => r.hitMesh);
  }

  function setHovered(capId) {
    hoveredCapId = capId;
  }

  function setSelected(capId) {
    selectedCapId = capId;
  }

  return {
    root,
    rebuild,
    update,
    getHitMeshes,
    setHovered,
    setSelected,
  };
}
