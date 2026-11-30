// Sculpted 3D Wooden Desktop Bookcase behind the open textbook.
// Each cloth-bound hardcover volume represents an Analog Electronic Circuits assignment:
//   - Vol. 1: EX1-1 Capacitors (Navy) — playable!
//   - Vol. 2: EX2-1 Resistors (Forest Green) — playable!
//   - Vol. 3: EX3-1 AC Coupling (Burgundy) — playable!
//   - Vols. 4–12: Upcoming course volumes leaning neatly against a brass bookend.

import * as THREE from 'three';
import { BOOKS } from './assignments.js';

function createWoodTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Rich warm walnut wood base
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, '#5a3f2b');
  g.addColorStop(0.35, '#6d4e36');
  g.addColorStop(0.7, '#5c412c');
  g.addColorStop(1, '#4c3423');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal wood grain streaks
  for (let y = 0; y < 512; y += 2) {
    const a = 0.04 + 0.05 * Math.sin(y * 0.09) + 0.03 * Math.cos(y * 0.27);
    ctx.fillStyle = y % 4 === 0 ? `rgba(30, 16, 8, ${a})` : `rgba(210, 168, 120, ${a * 0.45})`;
    ctx.fillRect(0, y, 512, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createNameplateTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 512, 64);
  g.addColorStop(0, '#a87d22');
  g.addColorStop(0.5, '#dfc06a');
  g.addColorStop(1, '#9d721c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 64);

  ctx.strokeStyle = 'rgba(42, 28, 10, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(5, 5, 502, 54);

  ctx.fillStyle = '#251a0a';
  ctx.textAlign = 'center';
  ctx.font = '700 22px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillText('KUAS · ANALOG ELECTRONIC CIRCUITS', 256, 40);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpineTexture({ bgHex, code, label, playable }) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 160, 512);

  // Subtle cloth linen weave
  ctx.fillStyle = 'rgba(255, 250, 240, 0.05)';
  for (let y = 0; y < 512; y += 4) ctx.fillRect(0, y, 160, 1);

  // Side spine shading
  const shade = ctx.createLinearGradient(0, 0, 160, 0);
  shade.addColorStop(0, 'rgba(0,0,0,0.34)');
  shade.addColorStop(0.18, 'rgba(255,255,255,0.08)');
  shade.addColorStop(0.82, 'rgba(0,0,0,0.04)');
  shade.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 160, 512);

  // Gold foil raised spine bands
  ctx.fillStyle = playable ? '#e2bd62' : 'rgba(214, 184, 118, 0.52)';
  for (const by of [36, 52, 438, 454]) {
    ctx.fillRect(10, by, 140, 6);
  }

  // Code badge near top of spine
  ctx.fillStyle = playable ? '#f8e6b0' : 'rgba(244, 232, 204, 0.65)';
  ctx.textAlign = 'center';
  ctx.font = '700 28px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillText(code, 80, 102);

  // Vertical title along spine
  ctx.save();
  ctx.translate(80, 268);
  ctx.rotate(Math.PI / 2);
  ctx.font = playable
    ? '650 30px "Source Serif 4 Variable", Georgia, serif'
    : '500 24px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = playable ? '#fbf4df' : 'rgba(246, 237, 214, 0.65)';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 10);
  ctx.restore();

  // Bottom star/dot marker for interactive playable books
  if (playable) {
    ctx.fillStyle = '#e2bd62';
    ctx.beginPath();
    ctx.arc(80, 482, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const UPCOMING_VOLUMES = [
  { week: 4, code: 'W4', label: 'Diode Circuits', color: '#4d4c63' },
  { week: 5, code: 'W5', label: 'Rectifiers', color: '#6b5b3e' },
  { week: 6, code: 'W6', label: 'BJT Basics', color: '#395561' },
  { week: 7, code: 'W7', label: 'Biasing', color: '#5c3c52' },
  { week: 9, code: 'W9', label: 'Op-Amps', color: '#594433' },
  { week: 10, code: 'W10', label: 'Filters', color: '#364659' },
];

export function createBookcaseRig() {
  const group = new THREE.Group();
  // Positioned directly behind the open book, sitting on the desk surface (y = -0.30)
  const deskY = -0.30;
  group.position.set(0.15, deskY, -3.55);

  const woodTex = createWoodTexture();
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.72,
    metalness: 0.04,
  });
  const backPanelMat = new THREE.MeshStandardMaterial({
    color: 0x3b281b,
    roughness: 0.88,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c38,
    roughness: 0.34,
    metalness: 0.78,
  });
  const pageBlockMat = new THREE.MeshStandardMaterial({
    color: 0xeadfc8,
    roughness: 0.9,
  });

  const caseW = 7.4;
  const caseH = 2.95;
  const caseD = 1.18;
  const wall = 0.14;

  // Backboard
  const back = new THREE.Mesh(new THREE.BoxGeometry(caseW - wall, caseH, 0.08), backPanelMat);
  back.position.set(0, caseH / 2, -caseD / 2 + 0.04);
  back.receiveShadow = true;
  group.add(back);

  // Left & Right side walls
  for (const dir of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(wall, caseH, caseD), woodMat);
    side.position.set(dir * (caseW / 2 - wall / 2), caseH / 2, 0);
    side.castShadow = true;
    side.receiveShadow = true;
    group.add(side);
  }

  // Bottom plinth, middle shelf, and top crown shelf
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(caseW + 0.12, 0.16, caseD + 0.08), woodMat);
  plinth.position.set(0, 0.08, 0.02);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const midShelfY = 1.72;
  const midShelf = new THREE.Mesh(new THREE.BoxGeometry(caseW - wall * 1.5, 0.11, caseD - 0.04), woodMat);
  midShelf.position.set(0, midShelfY, 0.01);
  midShelf.castShadow = true;
  midShelf.receiveShadow = true;
  group.add(midShelf);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(caseW + 0.22, 0.16, caseD + 0.14), woodMat);
  crown.position.set(0, caseH + 0.04, 0.04);
  crown.castShadow = true;
  crown.receiveShadow = true;
  group.add(crown);

  // Engraved brass library nameplate centered on the top crown front edge
  const plateMat = new THREE.MeshStandardMaterial({
    map: createNameplateTexture(),
    roughness: 0.32,
    metalness: 0.65,
  });
  const nameplate = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, 0.03), plateMat);
  nameplate.position.set(0, caseH + 0.04, caseD / 2 + 0.11);
  group.add(nameplate);

  // Build interactive assignment volumes on the main lower shelf (y = 0.16)
  const shelfBaseY = 0.16;
  const bookSlots = []; // { id, playable, mesh, baseZ, targetZ, slotFrame, meta }

  let cursorX = -caseW / 2 + 0.44;

  // 1) Playable Volumes (EX1-1, EX2-1, EX3-1) — prominent thick hardcover volumes
  for (const book of BOOKS) {
    const bw = 0.44;
    const bh = 1.38;
    const bd = 0.92;
    const cx = cursorX + bw / 2;

    const shortSpine =
      book.id === 'ex1'
        ? 'Capacitors'
        : book.id === 'ex2'
          ? 'Resistors'
          : book.id === 'ex3'
            ? 'AC Coupling'
            : 'CE Amplifier';
    const spineTex = createSpineTexture({
      bgHex: book.accentHex,
      code: book.code,
      label: shortSpine,
      playable: true,
    });
    const coverMat = new THREE.MeshStandardMaterial({
      color: book.coverHex,
      roughness: 0.78,
      metalness: 0.05,
    });
    const spineMat = new THREE.MeshStandardMaterial({
      map: spineTex,
      roughness: 0.68,
      metalness: 0.12,
    });

    // BoxGeometry face order: [+x, -x, +y, -y, +z (spine facing camera!), -z]
    const volMesh = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      [coverMat, coverMat, pageBlockMat, pageBlockMat, spineMat, coverMat]
    );
    const baseZ = 0.06;
    volMesh.position.set(cx, shelfBaseY + bh / 2, baseZ);
    volMesh.castShadow = true;
    volMesh.receiveShadow = true;
    volMesh.userData.shelfBook = {
      id: book.id,
      code: book.code,
      title: book.title,
      subtitle: book.subtitle,
      playable: true,
    };
    group.add(volMesh);

    // Subtle brass slot marker on the shelf lip underneath each playable volume
    const marker = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.72, 0.02, 0.04), brassMat);
    marker.position.set(cx, shelfBaseY - 0.03, caseD / 2 + 0.04);
    group.add(marker);

    bookSlots.push({
      id: book.id,
      playable: true,
      mesh: volMesh,
      spineMat,
      baseY: shelfBaseY + bh / 2,
      baseZ,
      targetZ: baseZ,
      targetY: shelfBaseY + bh / 2,
      meta: volMesh.userData.shelfBook,
    });

    cursorX += bw + 0.06;
  }

  // Brass divider between interactive volumes and upcoming course volumes
  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.76), brassMat);
  divider.position.set(cursorX + 0.08, shelfBaseY + 0.36, 0.04);
  divider.castShadow = true;
  group.add(divider);
  cursorX += 0.24;

  // 2) Upcoming Weeks 4–10 volumes along the rest of the main shelf
  for (let i = 0; i < UPCOMING_VOLUMES.length; i++) {
    const up = UPCOMING_VOLUMES[i];
    const bw = 0.34;
    const bh = 1.24 + (i % 3) * 0.05;
    const bd = 0.86;
    const cx = cursorX + bw / 2;

    const spineTex = createSpineTexture({
      bgHex: up.color,
      code: up.code,
      label: up.label,
      playable: false,
    });
    const coverMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(up.color),
      roughness: 0.84,
    });
    const spineMat = new THREE.MeshStandardMaterial({
      map: spineTex,
      roughness: 0.78,
    });

    const volMesh = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      [coverMat, coverMat, pageBlockMat, pageBlockMat, spineMat, coverMat]
    );
    const baseZ = 0.02;
    volMesh.position.set(cx, shelfBaseY + bh / 2, baseZ);
    volMesh.castShadow = true;
    volMesh.receiveShadow = true;
    volMesh.userData.shelfBook = {
      id: `week${up.week}`,
      code: `AEC Week ${up.week}`,
      title: up.label,
      subtitle: 'Upcoming assignment volume in AC assign folder',
      playable: false,
    };
    group.add(volMesh);

    bookSlots.push({
      id: `week${up.week}`,
      playable: false,
      mesh: volMesh,
      spineMat,
      baseY: shelfBaseY + bh / 2,
      baseZ,
      targetZ: baseZ,
      targetY: shelfBaseY + bh / 2,
      meta: volMesh.userData.shelfBook,
    });

    cursorX += bw + 0.035;
  }

  // Brass bookend on the far right of the main shelf
  const bookendBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.72), brassMat);
  bookendBase.position.set(cursorX + 0.16, shelfBaseY + 0.02, 0.04);
  group.add(bookendBase);
  const bookendUp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.66), brassMat);
  bookendUp.position.set(cursorX + 0.04, shelfBaseY + 0.32, 0.04);
  bookendUp.castShadow = true;
  group.add(bookendUp);

  // Top shelf: horizontal reference stack & vintage brass laboratory coil/clock accent
  const topY = midShelfY + 0.055;
  const stackColors = [0x3d4856, 0x6f4e37, 0x2b453c];
  for (let s = 0; s < stackColors.length; s++) {
    const refBook = new THREE.Mesh(
      new THREE.BoxGeometry(1.45 - s * 0.08, 0.22, 0.92),
      new THREE.MeshStandardMaterial({ color: stackColors[s], roughness: 0.8 })
    );
    refBook.position.set(-2.25 + s * 0.03, topY + 0.11 + s * 0.225, 0.04);
    refBook.rotation.y = (s - 1) * 0.06;
    refBook.castShadow = true;
    refBook.receiveShadow = true;
    group.add(refBook);
  }

  // Decorative analog panel meter sitting on the right side of the upper shelf
  const meterBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.78, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.55, metalness: 0.25 })
  );
  meterBody.position.set(2.35, topY + 0.39, 0.05);
  meterBody.rotation.y = -0.18;
  meterBody.castShadow = true;
  group.add(meterBody);

  const meterFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74, 0.44),
    new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.7 })
  );
  meterFace.position.set(2.35 - 0.05, topY + 0.46, 0.335);
  meterFace.rotation.y = -0.18;
  group.add(meterFace);

  // Subtle warm shelf light grazing the gold-foil book spines
  const shelfLight = new THREE.PointLight(0xffdfb0, 0.85, 7.5, 1.5);
  shelfLight.position.set(-0.6, 2.2, 1.8);
  group.add(shelfLight);

  let activeBookId = 'ex1';
  let hoveredBookId = null;

  function setActiveBook(bookId) {
    activeBookId = bookId;
    for (const slot of bookSlots) {
      if (!slot.playable) continue;
      // The currently open book is pulled out onto the desk (recessed/hidden as empty slot!)
      const isOpen = slot.id === activeBookId;
      slot.mesh.visible = !isOpen;
    }
  }

  function setHoveredBook(bookId) {
    hoveredBookId = bookId;
    for (const slot of bookSlots) {
      if (!slot.mesh.visible) continue;
      const isHover = slot.id === hoveredBookId;
      slot.targetZ = slot.baseZ + (isHover ? (slot.playable ? 0.30 : 0.14) : 0);
      slot.targetY = slot.baseY + (isHover && slot.playable ? 0.05 : 0);
      if (slot.playable) {
        slot.spineMat.emissive.setHex(isHover ? 0x3b2a10 : 0x000000);
      }
    }
  }

  function update(dt, stillMode) {
    const k = stillMode ? 1 : Math.min(1, dt * 11);
    for (const slot of bookSlots) {
      slot.mesh.position.z += (slot.targetZ - slot.mesh.position.z) * k;
      slot.mesh.position.y += (slot.targetY - slot.mesh.position.y) * k;
    }
  }

  function getHitMeshes() {
    return bookSlots.filter((s) => s.mesh.visible).map((s) => s.mesh);
  }

  setActiveBook('ex1');

  return {
    group,
    setActiveBook,
    setHoveredBook,
    update,
    getHitMeshes,
  };
}
