// Sculpted 3D hardcover open textbook on a warm desk with arched pages
// and a real 3D animated page-turning leaf.

import * as THREE from 'three';

export const BOOK_METRICS = Object.freeze({
  pageW: 3.15,
  pageH: 4.18,
  pageArch: 0.16,
  spineGap: 0.03,
  blockHeight: 0.24,
});

/**
 * Page height curve y(u) where u in [0, 1] goes from spine (0) to outer edge (1).
 * Matches the organic arch of an open hardcover book.
 */
export function pageArchHeight(u) {
  const uc = Math.max(0, Math.min(1, u));
  return Math.sin(Math.pow(uc, 0.72) * Math.PI) * BOOK_METRICS.pageArch + 0.02 * (1 - uc);
}

function buildArchedPageGeometry(side, segX = 28, segZ = 8) {
  const { pageW, pageH, spineGap } = BOOK_METRICS;
  const geom = new THREE.PlaneGeometry(pageW, pageH, segX, segZ);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x0 = pos.getX(i); // [-pageW/2, +pageW/2]
    let u;
    let worldX;
    if (side === 'right') {
      u = Math.max(0, Math.min(1, (x0 + pageW / 2) / pageW)); // 0 at spine, 1 at outer right edge
      worldX = spineGap + u * pageW;
    } else {
      u = Math.max(0, Math.min(1, (pageW / 2 - x0) / pageW)); // 0 at spine, 1 at outer left edge
      worldX = -(spineGap + u * pageW);
    }
    const y = pageArchHeight(u);
    pos.setXYZ(i, worldX, y, pos.getZ(i));
  }
  geom.computeVertexNormals();
  return geom;
}

function createDeskTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 230, 40, 256, 256, 360);
  g.addColorStop(0, '#c8bfb0');
  g.addColorStop(0.6, '#b7ae9f');
  g.addColorStop(1, '#9c9283');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven linen/desk grain
  ctx.fillStyle = 'rgba(55, 45, 32, 0.03)';
  for (let y = 0; y < 512; y += 3) {
    ctx.fillRect(0, y, 512, 1);
  }
  ctx.fillStyle = 'rgba(255, 250, 240, 0.025)';
  for (let x = 0; x < 512; x += 4) {
    ctx.fillRect(x, 0, 1, 512);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPageEdgeTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e7ddc7';
  ctx.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 128; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(92, 74, 52, 0.16)' : 'rgba(255, 252, 244, 0.25)';
    ctx.fillRect(0, y, 64, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBookRig(leftCanvas, rightCanvas) {
  const group = new THREE.Group();

  // Desk plane receiving soft shadows
  const deskMat = new THREE.MeshStandardMaterial({
    map: createDeskTexture(),
    roughness: 0.92,
    metalness: 0.0,
  });
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(36, 26), deskMat);
  desk.rotation.x = -Math.PI / 2;
  desk.position.y = -BOOK_METRICS.blockHeight - 0.06;
  desk.receiveShadow = true;
  group.add(desk);

  // Hardcover cloth boards (deep slate-navy linen cover)
  const coverMat = new THREE.MeshStandardMaterial({
    color: 0x263143,
    roughness: 0.85,
    metalness: 0.04,
  });
  const coverW = BOOK_METRICS.pageW * 2 + 0.36;
  const coverH = BOOK_METRICS.pageH + 0.28;
  const coverBoard = new THREE.Mesh(new THREE.BoxGeometry(coverW, 0.07, coverH), coverMat);
  coverBoard.position.set(0, -BOOK_METRICS.blockHeight - 0.02, 0);
  coverBoard.castShadow = true;
  coverBoard.receiveShadow = true;
  group.add(coverBoard);

  // Gold foil corner accents on hardcover corners
  const foilMat = new THREE.MeshStandardMaterial({
    color: 0xc8961e,
    roughness: 0.35,
    metalness: 0.72,
  });
  const spineStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, coverH + 0.01), foilMat);
  spineStrip.position.set(0, -BOOK_METRICS.blockHeight - 0.018, 0);
  group.add(spineStrip);

  // Stacked paper blocks (left & right)
  const edgeTex = createPageEdgeTexture();
  const blockMat = new THREE.MeshStandardMaterial({
    map: edgeTex,
    roughness: 0.9,
  });
  const halfBlockW = BOOK_METRICS.pageW - 0.02;
  for (const dir of [-1, 1]) {
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(halfBlockW, BOOK_METRICS.blockHeight, BOOK_METRICS.pageH - 0.03),
      blockMat
    );
    block.position.set(
      dir * (BOOK_METRICS.spineGap + halfBlockW / 2),
      -BOOK_METRICS.blockHeight / 2 + 0.01,
      0
    );
    block.castShadow = true;
    block.receiveShadow = true;
    group.add(block);
  }

  // Spine gutter shadow valley
  const gutterMat = new THREE.MeshStandardMaterial({
    color: 0xc7baa0,
    roughness: 0.95,
  });
  const gutter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, BOOK_METRICS.pageH, 12, 1, false, 0, Math.PI),
    gutterMat
  );
  gutter.rotation.z = Math.PI / 2;
  gutter.rotation.y = Math.PI / 2;
  gutter.position.set(0, 0.01, 0);
  group.add(gutter);

  // Terracotta silk bookmark ribbon peeking out at the bottom of the spine
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0x9a3b2a,
    roughness: 0.7,
  });
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.72), ribbonMat);
  ribbon.position.set(0.03, -BOOK_METRICS.blockHeight + 0.02, BOOK_METRICS.pageH / 2 + 0.24);
  ribbon.rotation.y = 0.08;
  ribbon.castShadow = true;
  group.add(ribbon);

  // Left & Right arched page textures
  const leftTex = new THREE.CanvasTexture(leftCanvas);
  leftTex.colorSpace = THREE.SRGBColorSpace;
  leftTex.anisotropy = 8;

  const rightTex = new THREE.CanvasTexture(rightCanvas);
  rightTex.colorSpace = THREE.SRGBColorSpace;
  rightTex.anisotropy = 8;

  const leftMat = new THREE.MeshStandardMaterial({
    map: leftTex,
    roughness: 0.88,
    metalness: 0.0,
  });
  const rightMat = new THREE.MeshStandardMaterial({
    map: rightTex,
    roughness: 0.88,
    metalness: 0.0,
  });

  const leftPage = new THREE.Mesh(buildArchedPageGeometry('left'), leftMat);
  leftPage.receiveShadow = true;
  group.add(leftPage);

  const rightPage = new THREE.Mesh(buildArchedPageGeometry('right'), rightMat);
  rightPage.receiveShadow = true;
  group.add(rightPage);

  // Turning page leaf mesh (sweeps across the spine when switching spreads)
  const leafSegX = 24;
  const leafGeom = new THREE.PlaneGeometry(BOOK_METRICS.pageW, BOOK_METRICS.pageH, leafSegX, 4);
  leafGeom.rotateX(-Math.PI / 2);
  // Shift pivot to x = 0 (the spine)
  leafGeom.translate(BOOK_METRICS.pageW / 2, 0, 0);

  const leafBaseX = new Float32Array(leafGeom.attributes.position.count);
  for (let i = 0; i < leafBaseX.length; i++) {
    leafBaseX[i] = leafGeom.attributes.position.getX(i);
  }

  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xf7f0e0,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const leafMesh = new THREE.Mesh(leafGeom, leafMat);
  leafMesh.position.set(0, 0.035, 0);
  leafMesh.castShadow = true;
  leafMesh.visible = false;
  group.add(leafMesh);

  let turnAnim = null;

  function triggerPageTurn(direction = 1, stillMode = false) {
    if (stillMode) {
      leafMesh.visible = false;
      turnAnim = null;
      return;
    }
    leafMesh.visible = true;
    turnAnim = {
      dir: direction >= 0 ? 1 : -1,
      t: 0,
      duration: 0.56,
    };
  }

  function update(dt) {
    if (!turnAnim) return;
    turnAnim.t += dt / turnAnim.duration;
    if (turnAnim.t >= 1) {
      turnAnim = null;
      leafMesh.visible = false;
      return;
    }
    // Smooth ease-in-out
    const p = turnAnim.t;
    const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const angle = turnAnim.dir > 0 ? ease * Math.PI : (1 - ease) * Math.PI;
    const flex = Math.sin(ease * Math.PI) * 0.34;

    const pos = leafGeom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const r = leafBaseX[i];
      const u = r / BOOK_METRICS.pageW;
      const localAngle = angle - flex * Math.sin(u * Math.PI);
      const x = Math.cos(localAngle) * r;
      const y = Math.sin(localAngle) * r + pageArchHeight(u) * (1 - Math.sin(ease * Math.PI) * 0.6);
      pos.setX(i, x);
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
    leafGeom.computeVertexNormals();
  }

  function refreshTextures() {
    leftTex.needsUpdate = true;
    rightTex.needsUpdate = true;
  }

  function setTheme(coverHex, ribbonHex) {
    coverMat.color.setHex(coverHex);
    ribbonMat.color.setHex(ribbonHex);
  }

  return {
    group,
    leftPage,
    rightPage,
    triggerPageTurn,
    update,
    refreshTextures,
    setTheme,
  };
}
