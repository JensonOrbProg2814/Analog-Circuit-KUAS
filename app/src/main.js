// Main entry point for Every Farad — KUAS Analog Electronic Circuits 3D Interactive Library.
// Features a 3D wooden background bookcase where each volume is an assignment
// (EX1-1 Capacitors, EX2-1 Resistors, EX3-1 AC Coupling) that opens live onto the desk!

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './styles.css';
import {
  BOOKS,
  LIBRARY_META,
  computeForBook,
  formatEnergy,
  formatFreq,
  formatOhms,
  formatUf,
  formatVolts,
  formatWatts,
  getBookById,
} from './assignments.js';
import {
  renderCeAmpSvg,
  renderCouplingSvg,
  renderLeftPage,
  renderResistorSchematicSvg,
  renderRightPage,
  renderSchematicSvg,
} from './bookPages.js';
import { createBookRig } from './bookRig.js';
import { createBookcaseRig } from './bookcaseRig.js';
import { createCapacitorScene } from './capacitorScene.js';
import { createResistorScene } from './resistorScene.js';
import { createCouplingScene } from './couplingScene.js';
import { createAmpScene } from './ampScene.js';
import { createSoundEngine } from './sound.js';

// Camera presets (BOOKSHELF frames the wooden bookcase so users can browse & click any volume!)
const CAM_PRESETS = {
  READ: { pos: new THREE.Vector3(0.62, 6.25, 5.15), target: new THREE.Vector3(0.55, 0.15, -0.35) },
  HERO: { pos: new THREE.Vector3(2.15, 3.45, 4.15), target: new THREE.Vector3(1.95, 0.25, -0.25) },
  CLOSE: { pos: new THREE.Vector3(1.95, 2.05, 2.35), target: new THREE.Vector3(1.85, 0.28, -0.1) },
  TOP: { pos: new THREE.Vector3(2.05, 5.2, 0.45), target: new THREE.Vector3(2.05, 0.12, -0.1) },
  SHELF: { pos: new THREE.Vector3(0.85, 2.15, 2.95), target: new THREE.Vector3(0.45, 1.05, -3.45) },
};

async function init() {
  const canvas = document.getElementById('c');
  const uiRoot = document.getElementById('ui');
  const a11yRoot = document.getElementById('a11y');
  const a11yLive = document.getElementById('a11yLive');

  let glOk = false;
  try {
    glOk = !!document.createElement('canvas').getContext('webgl2');
  } catch {
    glOk = false;
  }
  if (!glOk) {
    document.body.classList.add('nogl');
    return;
  }

  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('400 24px "Source Serif 4 Variable"'),
        document.fonts.load('600 24px "Source Serif 4 Variable"'),
        document.fonts.load('italic 400 24px "Source Serif 4 Variable"'),
        document.fonts.load('600 28px "Caveat Variable"'),
      ]),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch {
    // continue with fallback
  }

  const initialBook = BOOKS[0];
  const initialSpread = initialBook.spreads[0];

  const state = {
    bookId: initialBook.id,
    spreadIndex: 0,
    // Circuit parameters across all 4 volumes
    ns: initialSpread.defaultState.ns,
    np: initialSpread.defaultState.np,
    vApplied: initialSpread.defaultState.vApplied,
    iTotalMa: 100,
    topology: initialSpread.defaultState.topology,
    freqHz: 1000,
    capUf: 47,
    mode: 'total',
    rL: 4000,
    rC: 4000,
    r2: 2000,
    viewMode: 'orange',
    cameraPreset: 'READ',
    stillMode:
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      safeGetStorage('ef_still') === '1',
    benchCollapsed: false,
    studyCollapsed: false,
    watching: false,
    watchStepIdx: 0,
    watchElapsed: 0,
    predicted: {},
    quizChosen: {},
    completed: {},
    seenBreakdown: false,
    seenDcMode: false,
    seenCutoffLow: false,
    seenBlueBox: false,
    seenHighAv: false,
    seenRcVary: false,
    selectedPart: null,
  };

  if (state.stillMode) document.body.classList.add('still');

  const sound = createSoundEngine('./audio/');

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb9b0a2);
  scene.fog = new THREE.Fog(0xb9b0a2, 14, 28);

  const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 45);
  camera.position.copy(CAM_PRESETS.READ.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.minPolarAngle = 0.14;
  controls.minDistance = 2.0;
  controls.maxDistance = 13.5;
  controls.target.copy(CAM_PRESETS.READ.target);
  controls.update();

  // Warm library lighting
  scene.add(new THREE.HemisphereLight(0xfff8eb, 0x8a7d6d, 1.08));

  const keyLight = new THREE.DirectionalLight(0xfff4df, 1.45);
  keyLight.position.set(3.8, 7.6, 4.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 22;
  keyLight.shadow.camera.left = -6.5;
  keyLight.shadow.camera.right = 6.5;
  keyLight.shadow.camera.top = 6.0;
  keyLight.shadow.camera.bottom = -6.0;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xd9e8f5, 0.45);
  fillLight.position.set(-5.2, 4.2, -3.5);
  scene.add(fillLight);

  // 1) Open Desk Textbook Rig
  const leftCanvas = document.createElement('canvas');
  const rightCanvas = document.createElement('canvas');
  const bookRig = createBookRig(leftCanvas, rightCanvas);
  scene.add(bookRig.group);

  // 2) Background Wooden Bookcase with Clickable Assignment Volumes!
  const bookcase = createBookcaseRig();
  scene.add(bookcase.group);

  // 3) Four 3D Pop-up Interactive Circuit Scenes (swapped cleanly per volume)
  const scenesByBook = {
    ex1: createCapacitorScene(),
    ex2: createResistorScene(),
    ex3: createCouplingScene(),
    ex8: createAmpScene(),
  };
  for (const [id, sc] of Object.entries(scenesByBook)) {
    sc.root.visible = id === state.bookId;
    scene.add(sc.root);
  }

  let camGoal = null;
  function setCameraPreset(presetName, { immediate = false } = {}) {
    const preset = CAM_PRESETS[presetName];
    if (!preset) return;
    state.cameraPreset = presetName;
    if (immediate || state.stillMode) {
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      controls.update();
      camGoal = null;
    } else {
      camGoal = { pos: preset.pos.clone(), target: preset.target.clone() };
    }
    updateTopbarActive();
  }

  controls.addEventListener('start', () => {
    camGoal = null;
    if (state.watching) stopWatch();
  });

  const unlockOnce = () => {
    sound.unlock();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce, { passive: true });

  // Build UI Chrome
  uiRoot.innerHTML = buildUiHtml();

  const els = {
    camBtns: [...uiRoot.querySelectorAll('.camBtn')],
    volBtns: [...uiRoot.querySelectorAll('.volBtn')],
    shelfTip: uiRoot.querySelector('#shelfTip'),
    benchPanel: uiRoot.querySelector('#benchPanel'),
    benchToggle: uiRoot.querySelector('#benchToggle'),
    benchBadge: uiRoot.querySelector('#benchBadge'),
    benchBody: uiRoot.querySelector('#benchBody'),
    studyPanel: uiRoot.querySelector('#studyPanel'),
    studyToggle: uiRoot.querySelector('#studyToggle'),
    studyBadge: uiRoot.querySelector('#studyBadge'),
    studyBody: uiRoot.querySelector('#studyBody'),
    capsule: uiRoot.querySelector('#capsule'),
    tocBtn: uiRoot.querySelector('#tocBtn'),
    prevBtn: uiRoot.querySelector('#prevBtn'),
    nextBtn: uiRoot.querySelector('#nextBtn'),
    watchBtn: uiRoot.querySelector('#watchBtn'),
    soundBtn: uiRoot.querySelector('#soundBtn'),
    stillBtn: uiRoot.querySelector('#stillBtn'),
    spreadNum: uiRoot.querySelector('#spreadNum'),
    spreadTitle: uiRoot.querySelector('#spreadTitle'),
    dots: uiRoot.querySelector('#dots'),
    watchText: uiRoot.querySelector('#watchText'),
    lensCard: uiRoot.querySelector('#lensCard'),
    lensBody: uiRoot.querySelector('#lensBody'),
    lensClose: uiRoot.querySelector('#lensClose'),
    modalBack: uiRoot.querySelector('#modalBack'),
    modalTitle: uiRoot.querySelector('#modalTitle'),
    modalContent: uiRoot.querySelector('#modalContent'),
    modalClose: uiRoot.querySelector('#modalClose'),
  };

  function activeBook() {
    return getBookById(state.bookId);
  }
  function activeSpread() {
    const b = activeBook();
    return b.spreads[Math.min(state.spreadIndex, b.spreads.length - 1)];
  }
  function activeScene() {
    return scenesByBook[state.bookId];
  }
  function activeNet() {
    return computeForBook(state.bookId, state);
  }

  function announce(msg) {
    if (a11yLive) a11yLive.textContent = msg;
  }

  function applySpreadDefaults(sp) {
    const d = sp.defaultState || {};
    if (d.ns !== undefined) state.ns = d.ns;
    if (d.np !== undefined) state.np = d.np;
    if (d.vApplied !== undefined) state.vApplied = d.vApplied;
    if (d.iTotalMa !== undefined) state.iTotalMa = d.iTotalMa;
    if (d.topology !== undefined) state.topology = d.topology;
    if (d.freqHz !== undefined) state.freqHz = d.freqHz;
    if (d.capUf !== undefined) state.capUf = d.capUf;
    if (d.mode !== undefined) state.mode = d.mode;
    if (d.rL !== undefined) state.rL = d.rL;
    if (d.rC !== undefined) state.rC = d.rC;
    if (d.r2 !== undefined) state.r2 = d.r2;
    if (d.viewMode !== undefined) state.viewMode = d.viewMode;
  }

  function checkChallenges(net) {
    const sp = activeSpread();
    let solvedMsg = null;

    if (sp.id === 'ex1_problem') {
      if (net.isBroken) state.seenBreakdown = true;
      if (state.seenBreakdown && !net.isBroken && !state.completed.ex1_c0) {
        state.completed.ex1_c0 = true;
        solvedMsg = sp.challenge.done;
      }
    } else if (sp.id === 'ex1_series') {
      if (net.vApplied >= 390 && !net.isBroken && net.ns >= 4 && !state.completed.ex1_c1) {
        state.completed.ex1_c1 = true;
        solvedMsg = sp.challenge.done;
      }
    } else if (sp.id === 'ex1_parallel') {
      if (net.isTargetSolved && !net.isBroken && !state.completed.ex1_c2) {
        state.completed.ex1_c2 = true;
        solvedMsg = sp.challenge.done;
      }
    } else if (sp.id === 'ex2_problem') {
      if (!net.isBurned && net.iTotalMa > 0 && !state.completed.ex2_c0) {
        state.completed.ex2_c0 = true;
        solvedMsg = sp.challenge.done;
      }
    } else if (sp.id === 'ex2_square') {
      if (net.isTargetSolved && net.iTotalMa >= 95 && !state.completed.ex2_c1) {
        state.completed.ex2_c1 = true;
        solvedMsg = sp.challenge.done;
      }
    } else if (sp.id === 'ex3_dc') {
      if (net.mode === 'dc') state.seenDcMode = true;
      if (state.seenDcMode && net.mode === 'total' && !state.completed.ex3_c0) {
        state.completed.ex3_c0 = true;
        solvedMsg = sp.challenge.done;
      }
    } else if (sp.id === 'ex3_ac') {
      if (net.freqHz <= 30) state.seenCutoffLow = true;
      if (state.seenCutoffLow && Math.abs(net.freqHz - 1000) < 40 && !state.completed.ex3_c1) {
        state.completed.ex3_c1 = true;
        solvedMsg = sp.challenge.done;
      }
    } else if (sp.id === 'ex8_model') {
      if (net.viewMode === 'blue') state.seenBlueBox = true;
      if (state.seenBlueBox && net.viewMode === 'orange' && !state.completed.ex8_c0) {
        state.completed.ex8_c0 = true;
        solvedMsg = sp.challenge.done;
      }
    } else if (sp.id === 'ex8_zi_av') {
      if (Math.abs(net.aV) >= 80) state.seenHighAv = true;
      if (state.seenHighAv && net.isEx8Default && !state.completed.ex8_c1) {
        state.completed.ex8_c1 = true;
        solvedMsg = sp.challenge.done;
      }
    } else if (sp.id === 'ex8_ai_zo') {
      if (Math.abs(net.rC - 4000) >= 1000) state.seenRcVary = true;
      if (state.seenRcVary && net.isEx8Default && !state.completed.ex8_c2) {
        state.completed.ex8_c2 = true;
        solvedMsg = sp.challenge.done;
      }
    } else if (sp.quiz) {
      const allRight = sp.quiz.every((q, i) => state.quizChosen[`${sp.id}_${i}`] === q.answer);
      if (allRight && !state.completed[sp.challenge.id]) {
        state.completed[sp.challenge.id] = true;
        solvedMsg = sp.challenge.done;
      }
    }

    if (solvedMsg) {
      sound.play('stamp', { volume: 0.72 });
      announce(solvedMsg);
    }
  }

  function refreshAll({ rebuild3d = true, animateLift = false } = {}) {
    const book = activeBook();
    const sp = activeSpread();
    const net = activeNet();
    checkChallenges(net);

    renderLeftPage(leftCanvas, book, sp, net, state.completed);
    renderRightPage(rightCanvas, book, sp, net);
    bookRig.refreshTextures();

    if (rebuild3d) {
      if (state.bookId === 'ex1') {
        scenesByBook.ex1.rebuild(net, sp.id === 'ex1_problem' ? 'problem' : sp.id, { animateLift });
      } else if (state.bookId === 'ex2') {
        scenesByBook.ex2.rebuild(net, { animateLift });
      } else if (state.bookId === 'ex3') {
        scenesByBook.ex3.rebuild(net, { animateLift });
      } else {
        scenesByBook.ex8.rebuild(net, { animateLift });
      }
    }

    if (net.isBroken) sound.playSpark();

    renderBenchPanel(book, sp, net);
    renderStudyPanel(sp, net);
    renderCapsule(book, sp);
    renderA11yMirror(book, sp, net);
    updateTopbarActive();
  }

  /** Pull a different assignment volume off the 3D wooden bookcase and open it on the desk! */
  function openBook(bookId, { spreadIdx = 0, switchCam = true } = {}) {
    const target = getBookById(bookId);
    if (!target) return;
    if (state.watching) stopWatch();

    state.bookId = target.id;
    state.spreadIndex = Math.max(0, Math.min(target.spreads.length - 1, spreadIdx));
    applySpreadDefaults(target.spreads[state.spreadIndex]);

    for (const [id, sc] of Object.entries(scenesByBook)) {
      sc.root.visible = id === target.id;
    }

    bookRig.setTheme(target.coverHex, target.ribbonHex);
    bookcase.setActiveBook(target.id);
    hideLens();

    sound.play('bookThud', { volume: 0.65 });
    setTimeout(() => sound.play('riffle', { volume: 0.55 }), 160);

    if (switchCam && state.cameraPreset === 'SHELF') {
      setCameraPreset('READ');
    }

    const copyEl = document.getElementById('copy');
    if (copyEl) copyEl.textContent = `KUAS · Analog Electronic Circuits · ${target.code}`;

    refreshAll({ rebuild3d: true, animateLift: true });
    announce(`Opened ${target.code}: ${target.title}`);
  }

  function goToSpread(idx, { fromWatch = false } = {}) {
    const book = activeBook();
    const clamped = Math.max(0, Math.min(book.spreads.length - 1, idx));
    if (clamped === state.spreadIndex && !fromWatch) return;
    if (!fromWatch && state.watching) stopWatch();

    const dir = clamped >= state.spreadIndex ? 1 : -1;
    state.spreadIndex = clamped;
    if (!fromWatch) applySpreadDefaults(book.spreads[clamped]);

    hideLens();
    bookRig.triggerPageTurn(dir, state.stillMode);
    sound.play('pageTurn', { volume: 0.65 });
    setTimeout(() => sound.play('pen', { volume: 0.25 }), 230);

    refreshAll({ rebuild3d: true, animateLift: true });
    announce(`Spread ${clamped + 1} of ${book.spreads.length}: ${book.spreads[clamped].title}`);
  }

  function startWatch() {
    state.watching = true;
    state.watchStepIdx = 0;
    state.watchElapsed = 0;
    els.capsule.classList.add('watching');
    els.watchBtn.setAttribute('aria-pressed', 'true');
    applyWatchStep(0);
  }

  function stopWatch() {
    state.watching = false;
    els.capsule.classList.remove('watching');
    els.watchBtn.setAttribute('aria-pressed', 'false');
  }

  function applyWatchStep(stepIdx) {
    const steps = activeBook().watchSteps;
    const step = steps[stepIdx];
    if (!step) {
      stopWatch();
      return;
    }
    state.watchStepIdx = stepIdx;
    state.watchElapsed = 0;
    applySpreadDefaults({ defaultState: step.state });

    if (step.spread !== state.spreadIndex) {
      goToSpread(step.spread, { fromWatch: true });
    } else {
      refreshAll({ rebuild3d: true, animateLift: true });
    }
    setCameraPreset(step.camera);
    els.watchText.textContent = step.caption;
    announce(step.caption);
  }

  /* ------------------------------------------------------------------------ */
  /*  Dynamic Bench Controls (tailored to EX1-1, EX2-1, or EX3-1)             */
  /* ------------------------------------------------------------------------ */

  function renderBenchPanel(book, sp, net) {
    const lock = sp.lockControls || {};

    if (net.kind === 'ex1') {
      els.benchBadge.textContent = net.isBroken
        ? `BREAKDOWN (${formatVolts(net.vPerCap)}/cap)`
        : net.isTargetSolved
          ? 'EX1-1 SOLVED · 1 µF · 400 V'
          : `${formatUf(net.cEq)} · ${net.vBreakdown} V max`;
      els.benchBadge.className = `badge ${net.isBroken ? 'bad' : net.isTargetSolved ? 'ok' : net.isWarning ? 'warn' : ''}`;

      els.benchBody.innerHTML = `
        <div class="metrics">
          <div class="metric ${net.matchesCapacitance ? 'ok' : ''}">
            <div class="ml">Equivalent C</div><div class="mv">${formatUf(net.cEq)}</div><div class="ms">Target: 1 µF</div>
          </div>
          <div class="metric ${net.exactVoltage ? 'ok' : net.meetsVoltage ? 'warn' : 'bad'}">
            <div class="ml">Breakdown V_br</div><div class="mv">${net.vBreakdown} V</div><div class="ms">Target: 400 V</div>
          </div>
          <div class="metric ${net.isBroken ? 'bad' : net.isAtLimit ? 'ok' : net.isWarning ? 'warn' : ''}">
            <div class="ml">Per-Cap Voltage</div><div class="mv">${formatVolts(net.vPerCap)}</div><div class="ms">Limit: 100 V (耐圧)</div>
          </div>
          <div class="metric">
            <div class="ml">Parts & Energy</div><div class="mv">${net.totalParts} caps</div><div class="ms">${formatEnergy(net.energyTotalMj)} / ${formatEnergy(net.maxSafeEnergyMj)}</div>
          </div>
        </div>
        ${stepperHtml('Series per branch (N_s)', `${net.ns} → ${net.vBreakdown} V`, net.ns, 1, 6, 'ns', lock.ns)}
        ${stepperHtml('Parallel branches (N_p)', `${net.np} → ${formatUf(net.cEq)}`, net.np, 1, 4, 'np', lock.np)}
        <div class="ctrl ${lock.voltage ? 'locked' : ''}">
          <div class="ctrlRow"><span>Test Supply Voltage (V_in)</span><strong>${formatVolts(net.vApplied)}</strong></div>
          <input class="vSlider" id="vSlider" type="range" min="0" max="500" step="10" value="${net.vApplied}" />
        </div>
        <div class="ctrl ${lock.topology ? 'locked' : ''}">
          <div class="ctrlRow"><span>Wiring Topology</span><strong>${net.topology === 'A' ? 'Parallel of Series' : 'Series of Parallel'}</strong></div>
          <div class="seg">
            <button type="button" data-topo="A" class="${net.topology === 'A' ? 'on' : ''}">Topology A (2×4S)</button>
            <button type="button" data-topo="B" class="${net.topology === 'B' ? 'on' : ''}">Topology B (4×2P)</button>
          </div>
        </div>
        <div class="actionRow">
          <button type="button" class="btnGhost" id="btnDiagram">Circuit Diagram</button>
          <button type="button" class="btnPrimary" id="btnSolve">Snap EX1-1 Answer</button>
        </div>
      `;
    } else if (net.kind === 'ex2') {
      els.benchBadge.textContent = net.isBurned
        ? `OVERHEAT (${formatWatts(net.pPerRes)}/res)`
        : net.isTargetSolved
          ? 'EX2-1 SOLVED · 50 Ω · 1 W'
          : `${formatOhms(net.rEq)} · ${formatWatts(net.maxSafePowerW)}`;
      els.benchBadge.className = `badge ${net.isBurned ? 'bad' : net.isTargetSolved ? 'ok' : net.isWarning ? 'warn' : ''}`;

      els.benchBody.innerHTML = `
        <div class="metrics">
          <div class="metric ${net.matchesResistance ? 'ok' : 'bad'}">
            <div class="ml">Equivalent R</div><div class="mv">${formatOhms(net.rEq)}</div><div class="ms">Target: 50 Ω</div>
          </div>
          <div class="metric ${net.isBurned ? 'bad' : net.isTargetSolved ? 'ok' : ''}">
            <div class="ml">Per-Resistor Heat</div><div class="mv">${formatWatts(net.pPerRes)}</div><div class="ms">Limit: 0.25 W (¼ W)</div>
          </div>
          <div class="metric ${net.maxSafePowerW >= 0.5 ? 'ok' : 'bad'}">
            <div class="ml">Bank Rating</div><div class="mv">${formatWatts(net.maxSafePowerW)}</div><div class="ms">Need ≥ 0.50 W</div>
          </div>
          <div class="metric">
            <div class="ml">Parts & Current</div><div class="mv">${net.totalParts} res</div><div class="ms">${(net.iPerRes * 1000).toFixed(0)} mA/branch</div>
          </div>
        </div>
        ${stepperHtml('Series per branch (N_s)', `${net.ns} → ${formatOhms(net.rBranch)}/branch`, net.ns, 1, 4, 'ns', lock.ns)}
        ${stepperHtml('Parallel branches (N_p)', `${net.np} → ${formatOhms(net.rEq)} eq.`, net.np, 1, 4, 'np', lock.np)}
        <div class="ctrl ${lock.current ? 'locked' : ''}">
          <div class="ctrlRow"><span>Circuit Current (I)</span><strong>${net.iTotalMa} mA (${(net.iTotalMa / 1000).toFixed(2)} A)</strong></div>
          <input class="vSlider" id="iSlider" type="range" min="0" max="200" step="5" value="${net.iTotalMa}" />
        </div>
        <div class="ctrl ${lock.topology ? 'locked' : ''}">
          <div class="ctrlRow"><span>Wiring Topology</span><strong>${net.topology === 'A' ? '100 Ω || 100 Ω' : '25 Ω + 25 Ω'}</strong></div>
          <div class="seg">
            <button type="button" data-topo="A" class="${net.topology === 'A' ? 'on' : ''}">Topology A (2×2S)</button>
            <button type="button" data-topo="B" class="${net.topology === 'B' ? 'on' : ''}">Topology B (2×2P)</button>
          </div>
        </div>
        <div class="actionRow">
          <button type="button" class="btnGhost" id="btnDiagram">Circuit Diagram</button>
          <button type="button" class="btnPrimary" id="btnSolve">Snap EX2-1 Answer</button>
        </div>
      `;
    } else if (net.kind === 'ex3') {
      // EX3-1 Coupling Bench
      els.benchBadge.textContent = net.isEx3Default ? 'EX3-1 · 0 V / 2.00 V' : `${formatFreq(net.freqHz)} · ${formatVolts(net.vi1)}`;
      els.benchBadge.className = `badge ${net.isEx3Default ? 'ok' : ''}`;

      // Map frequency [1 Hz .. 10 kHz] onto log slider [0 .. 400]
      const logPos = Math.round(Math.log10(net.freqHz) * 100);

      els.benchBody.innerHTML = `
        <div class="metrics">
          <div class="metric ok">
            <div class="ml">DC Output V_i0</div><div class="mv">0 V</div><div class="ms">3 V DC blocked!</div>
          </div>
          <div class="metric ${net.gainAc > 0.99 ? 'ok' : 'warn'}">
            <div class="ml">AC Amp V_i1</div><div class="mv">${net.vi1 > 0 ? `${net.vi1.toFixed(4)} V` : '0 V'}</div><div class="ms">Gain: ${(net.gainAc * 100).toFixed(2)}%</div>
          </div>
          <div class="metric">
            <div class="ml">Reactance X_C</div><div class="mv">${formatOhms(net.xc)}</div><div class="ms">vs R = 220 Ω</div>
          </div>
          <div class="metric">
            <div class="ml">Phase & Cutoff</div><div class="mv">+${net.phaseDeg.toFixed(1)}°</div><div class="ms">f_c = ${formatFreq(net.fcHz)}</div>
          </div>
        </div>
        <div class="ctrl ${lock.mode ? 'locked' : ''}">
          <div class="ctrlRow"><span>Superposition Mode</span><strong>${net.mode.toUpperCase()}</strong></div>
          <div class="seg" style="grid-template-columns:repeat(3,1fr)">
            <button type="button" data-mode="dc" class="${net.mode === 'dc' ? 'on' : ''}">DC Only</button>
            <button type="button" data-mode="ac" class="${net.mode === 'ac' ? 'on' : ''}">AC Only</button>
            <button type="button" data-mode="total" class="${net.mode === 'total' ? 'on' : ''}">Total</button>
          </div>
        </div>
        <div class="ctrl ${lock.freq ? 'locked' : ''}">
          <div class="ctrlRow"><span>Signal Frequency (f)</span><strong>${formatFreq(net.freqHz)}</strong></div>
          <input class="vSlider" id="fSlider" type="range" min="0" max="400" step="2" value="${logPos}" />
        </div>
        <div class="ctrl ${lock.cap ? 'locked' : ''}">
          <div class="ctrlRow"><span>Coupling Capacitor (C)</span><strong>${formatUf(net.capUf)}</strong></div>
          <div class="seg" style="grid-template-columns:repeat(3,1fr)">
            <button type="button" data-cap="0.47" class="${Math.abs(net.capUf - 0.47) < 0.05 ? 'on' : ''}">0.47 µF</button>
            <button type="button" data-cap="4.7" class="${Math.abs(net.capUf - 4.7) < 0.2 ? 'on' : ''}">4.7 µF</button>
            <button type="button" data-cap="47" class="${Math.abs(net.capUf - 47) < 1 ? 'on' : ''}">47 µF</button>
          </div>
        </div>
        <div class="actionRow">
          <button type="button" class="btnGhost" id="btnDiagram">Circuit & Graph</button>
          <button type="button" class="btnPrimary" id="btnSolve">Snap EX3-1 (1 kHz)</button>
        </div>
      `;
    } else {
      // EX8-1 Common-Emitter Amplifier Bench
      els.benchBadge.textContent =
        net.isEx8Default && net.viewMode === 'orange'
          ? 'EX8-1 · A_v = −66.0'
          : `${net.viewMode === 'blue' ? 'Blue Box' : 'Orange Box'} · A_v = ${net.activeAv.toFixed(1)}`;
      els.benchBadge.className = `badge ${net.isEx8Default && net.viewMode === 'orange' ? 'ok' : ''}`;

      els.benchBody.innerHTML = `
        <div class="metrics">
          <div class="metric ${net.isEx8Default && net.viewMode === 'orange' ? 'ok' : ''}">
            <div class="ml">Current Gain A_i</div><div class="mv">${net.activeAi.toFixed(2)}</div><div class="ms">Bare β = −99</div>
          </div>
          <div class="metric ${net.isEx8Default && net.viewMode === 'orange' ? 'ok' : ''}">
            <div class="ml">Voltage Gain A_v</div><div class="mv">${net.activeAv.toFixed(1)}</div><div class="ms">180° inverted</div>
          </div>
          <div class="metric">
            <div class="ml">Input Z_i</div><div class="mv">${formatOhms(net.activeZi)}</div><div class="ms">R_B = ${formatOhms(net.rB)}</div>
          </div>
          <div class="metric">
            <div class="ml">Output Z_o</div><div class="mv">${formatOhms(net.activeZo)}</div><div class="ms">${net.viewMode === 'blue' ? '(1−α)r_c' : `w/ r_c: ${formatOhms(net.zOExact)}`}</div>
          </div>
        </div>
        <div class="ctrl ${lock.viewMode ? 'locked' : ''}">
          <div class="ctrlRow"><span>Amplifier Boundary</span><strong>${net.viewMode === 'blue' ? 'Blue Box (Bare BJT)' : 'Orange Box (+Resistors)'}</strong></div>
          <div class="seg">
            <button type="button" data-view="blue" class="${net.viewMode === 'blue' ? 'on' : ''}">Blue Box (BJT)</button>
            <button type="button" data-view="orange" class="${net.viewMode === 'orange' ? 'on' : ''}">Orange Box (+R)</button>
          </div>
        </div>
        <div class="ctrl ${lock.rL ? 'locked' : ''}">
          <div class="ctrlRow"><span>Load Resistor (R_L)</span><strong>${formatOhms(net.rL)} → R′_L = ${formatOhms(net.rLPrime)}</strong></div>
          <input class="vSlider" id="rlSlider" type="range" min="1000" max="20000" step="500" value="${net.rL}" />
        </div>
        <div class="ctrl ${lock.rC ? 'locked' : ''}">
          <div class="ctrlRow"><span>Collector Resistor (R_C)</span><strong>${formatOhms(net.rC)}</strong></div>
          <input class="vSlider" id="rcSlider" type="range" min="1000" max="10000" step="500" value="${net.rC}" />
        </div>
        <div class="ctrl ${lock.r2 ? 'locked' : ''}">
          <div class="ctrlRow"><span>Lower Bias Resistor (R₂)</span><strong>${formatOhms(net.r2)} (R₁=10 kΩ)</strong></div>
          <input class="vSlider" id="r2Slider" type="range" min="500" max="10000" step="500" value="${net.r2}" />
        </div>
        <div class="actionRow">
          <button type="button" class="btnGhost" id="btnDiagram">AC Equivalent SVG</button>
          <button type="button" class="btnPrimary" id="btnSolve">Snap EX8-1 Values</button>
        </div>
      `;
    }

    // Bind dynamic bench controls
    els.benchBody.querySelectorAll('[data-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [prop, dir] = btn.dataset.step.split(':');
        const maxVal = prop === 'ns' ? (state.bookId === 'ex1' ? 6 : 4) : 4;
        state[prop] = Math.max(1, Math.min(maxVal, state[prop] + Number(dir)));
        sound.play('bounce', { volume: 0.32 });
        refreshAll({ rebuild3d: true, animateLift: false });
      });
    });

    els.benchBody.querySelector('#vSlider')?.addEventListener('input', (e) => {
      state.vApplied = Number(e.target.value);
      refreshAll({ rebuild3d: false });
    });

    els.benchBody.querySelector('#iSlider')?.addEventListener('input', (e) => {
      state.iTotalMa = Number(e.target.value);
      refreshAll({ rebuild3d: false });
    });

    els.benchBody.querySelector('#fSlider')?.addEventListener('input', (e) => {
      const hz = Math.pow(10, Number(e.target.value) / 100);
      state.freqHz = Math.abs(hz - 1000) < 35 ? 1000 : Math.round(hz * 10) / 10;
      refreshAll({ rebuild3d: true, animateLift: false });
    });

    els.benchBody.querySelector('#rlSlider')?.addEventListener('input', (e) => {
      state.rL = Number(e.target.value);
      refreshAll({ rebuild3d: true, animateLift: false });
    });
    els.benchBody.querySelector('#rcSlider')?.addEventListener('input', (e) => {
      state.rC = Number(e.target.value);
      refreshAll({ rebuild3d: true, animateLift: false });
    });
    els.benchBody.querySelector('#r2Slider')?.addEventListener('input', (e) => {
      state.r2 = Number(e.target.value);
      refreshAll({ rebuild3d: true, animateLift: false });
    });

    els.benchBody.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.viewMode = btn.dataset.view;
        sound.play('flap', { volume: 0.42 });
        refreshAll({ rebuild3d: true, animateLift: false });
      });
    });

    els.benchBody.querySelectorAll('[data-topo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.topology = btn.dataset.topo;
        sound.play('flap', { volume: 0.45 });
        refreshAll({ rebuild3d: true, animateLift: false });
      });
    });

    els.benchBody.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mode = btn.dataset.mode;
        sound.play('flap', { volume: 0.42 });
        refreshAll({ rebuild3d: true, animateLift: false });
      });
    });

    els.benchBody.querySelectorAll('[data-cap]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.capUf = Number(btn.dataset.cap);
        sound.play('bounce', { volume: 0.35 });
        refreshAll({ rebuild3d: true, animateLift: false });
      });
    });

    els.benchBody.querySelector('#btnDiagram')?.addEventListener('click', openSchematicModal);

    els.benchBody.querySelector('#btnSolve')?.addEventListener('click', () => {
      if (state.bookId === 'ex1') {
        state.ns = 4;
        state.np = 2;
        state.vApplied = 400;
      } else if (state.bookId === 'ex2') {
        state.ns = 2;
        state.np = 2;
        state.iTotalMa = 100;
      } else if (state.bookId === 'ex3') {
        state.freqHz = 1000;
        state.capUf = 47;
        state.mode = 'total';
      } else {
        state.rL = 4000;
        state.rC = 4000;
        state.r2 = 2000;
        state.viewMode = 'orange';
      }
      sound.play('stamp', { volume: 0.7 });
      refreshAll({ rebuild3d: true, animateLift: true });
      setCameraPreset('HERO');
    });
  }

  function stepperHtml(label, readout, val, min, max, key, locked) {
    return `
      <div class="ctrl ${locked ? 'locked' : ''}">
        <div class="ctrlRow"><span>${label}</span><strong>${readout}</strong></div>
        <div class="stepper">
          <button type="button" data-step="${key}:-1" ${val <= min ? 'disabled' : ''}>−</button>
          <div class="track">
            ${Array.from({ length: max }, (_, i) => `<span class="pip ${i + 1 <= val ? 'on' : ''}"></span>`).join('')}
          </div>
          <button type="button" data-step="${key}:1" ${val >= max ? 'disabled' : ''}>+</button>
        </div>
      </div>
    `;
  }

  function renderStudyPanel(sp, net) {
    const isDone = sp.challenge && !!state.completed[sp.challenge.id];
    els.studyBadge.textContent = isDone ? '✓ Done' : sp.quiz ? 'Mastery Check' : 'Predict & Try';
    els.studyBadge.className = `badge ${isDone ? 'ok' : ''}`;

    let html = '<div class="studyCard">';
    if (sp.predict) {
      const chosen = state.predicted[sp.id];
      const answered = chosen !== undefined;
      html += `<div class="k">Predict first</div><p class="q">${sp.predict.question}</p><div class="optList">`;
      sp.predict.options.forEach((opt, i) => {
        let cls = 'optBtn';
        if (answered) {
          if (i === sp.predict.answer) cls += ' correct';
          else if (i === chosen) cls += ' wrong';
        }
        html += `<button type="button" class="${cls}" data-pred="${i}">${opt}</button>`;
      });
      html += `</div><details class="explainFlap" ${answered ? 'open' : ''}><summary>Lift the Explain flap</summary><p>${sp.explain}</p></details>`;
    }

    if (sp.quiz) {
      const score = sp.quiz.reduce((acc, q, i) => acc + (state.quizChosen[`${sp.id}_${i}`] === q.answer ? 1 : 0), 0);
      html += `<div class="k">${activeBook().code} Mastery Check (${score} / ${sp.quiz.length})</div>`;
      sp.quiz.forEach((item, qIdx) => {
        const chosen = state.quizChosen[`${sp.id}_${qIdx}`];
        html += `<p class="q" style="margin-top:8px">${item.q}</p><div class="optList">`;
        item.options.forEach((opt, oIdx) => {
          let cls = 'optBtn';
          if (chosen !== undefined) {
            if (oIdx === item.answer) cls += ' correct';
            else if (oIdx === chosen) cls += ' wrong';
          }
          html += `<button type="button" class="${cls}" data-q="${qIdx}" data-o="${oIdx}">${opt}</button>`;
        });
        html += `</div>`;
        if (chosen !== undefined) {
          html += `<p style="margin:2px 0 8px;font-size:12.5px;color:var(--ink2)">${item.why}</p>`;
        }
      });
    }

    if (sp.challenge) {
      html += `
        <div class="challengeBox ${isDone ? 'done' : ''}">
          <span class="hand">${isDone ? '✓ Challenge Stamped!' : 'Try it on the 3D bench:'}</span>
          <div>${isDone ? sp.challenge.done : sp.challenge.text}</div>
          ${!isDone && sp.tryHint ? `<div style="margin-top:4px;color:var(--ink2);font-size:12px">${sp.tryHint}</div>` : ''}
        </div>
      `;
    }
    html += '</div>';
    els.studyBody.innerHTML = html;

    els.studyBody.querySelectorAll('[data-pred]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const choice = Number(btn.dataset.pred);
        state.predicted[sp.id] = choice;
        sound.play(choice === sp.predict.answer ? 'stamp' : 'flap', { volume: 0.55 });
        renderStudyPanel(sp, net);
      });
    });

    els.studyBody.querySelector('.explainFlap')?.addEventListener('toggle', () => {
      sound.play('flap', { volume: 0.42 });
    });

    els.studyBody.querySelectorAll('[data-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qIdx = Number(btn.dataset.q);
        const oIdx = Number(btn.dataset.o);
        state.quizChosen[`${sp.id}_${qIdx}`] = oIdx;
        sound.play(oIdx === sp.quiz[qIdx].answer ? 'bounce' : 'flap', { volume: 0.48 });
        checkChallenges(net);
        renderLeftPage(leftCanvas, activeBook(), sp, net, state.completed);
        bookRig.refreshTextures();
        renderStudyPanel(sp, net);
        renderCapsule(activeBook(), sp);
      });
    });
  }

  function renderCapsule(book, sp) {
    els.spreadNum.textContent = `${book.code} · ${state.spreadIndex + 1}/${book.spreads.length}`;
    els.spreadTitle.textContent = sp.shortTitle;
    els.prevBtn.disabled = state.spreadIndex <= 0;
    els.nextBtn.disabled = state.spreadIndex >= book.spreads.length - 1;
    els.soundBtn.setAttribute('aria-pressed', String(!sound.isMuted()));
    els.stillBtn.setAttribute('aria-pressed', String(state.stillMode));

    els.dots.innerHTML = book.spreads
      .map((s, i) => {
        const done = s.challenge && state.completed[s.challenge.id];
        return `<button type="button" class="dot ${i === state.spreadIndex ? 'on' : ''} ${done ? 'done' : ''}" data-goto="${i}" title="${s.shortTitle}"></button>`;
      })
      .join('');

    els.dots.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => goToSpread(Number(btn.dataset.goto)));
    });
  }

  function renderA11yMirror(book, sp) {
    if (!a11yRoot) return;
    a11yRoot.innerHTML = `<h1>${book.code}: ${sp.title}</h1><p>${book.problemStatement}</p>${sp.explanation.map((p) => `<p>${p}</p>`).join('')}`;
  }

  function updateTopbarActive() {
    els.camBtns.forEach((b) => b.classList.toggle('on', b.dataset.cam === state.cameraPreset));
    els.volBtns.forEach((b) => b.classList.toggle('on', b.dataset.vol === state.bookId));
  }

  function showLens(info) {
    state.selectedPart = info;
    activeScene().setSelected(info.id);
    if (info.kind === 'ex2') {
      els.lensBody.innerHTML = `
        <div class="k">${info.isBurned ? '⚠ THERMAL OVERLOAD' : '3D RESISTOR INSPECTOR'}</div>
        <h3>${info.label}</h3>
        <div class="grid">
          <div><strong>Branch current:</strong> ${info.iMa.toFixed(1)} mA</div>
          <div><strong>Voltage drop:</strong> ${formatVolts(info.vDrop)}</div>
          <div><strong>Power (I²R):</strong> ${formatWatts(info.powerW)}</div>
          <div><strong>Rating (定格):</strong> ${info.isBurned ? 'EXCEEDED >¼ W!' : 'Safe ≤ 0.25 W'}</div>
        </div>
        <div class="hand">Branch ${info.branch}, Stage ${info.stage} — P = I²R = ${formatWatts(info.powerW)}</div>
      `;
    } else if (info.kind === 'ex3' || info.kind === 'ex8') {
      els.lensBody.innerHTML = `
        <div class="k">${info.kind === 'ex8' ? 'EX8-1 AMPLIFIER INSPECTOR' : 'EX3-1 STAGE INSPECTOR'}</div>
        <h3>${info.label}</h3>
        <p style="margin:0 0 6px;font-size:13.5px"><strong>${info.summary}</strong></p>
        <p style="margin:0;font-size:12.5px;color:var(--ink2)">${info.detail}</p>
      `;
    } else {
      els.lensBody.innerHTML = `
        <div class="k">${info.isBroken ? '⚠ DIELECTRIC BREAKDOWN' : '3D CAPACITOR INSPECTOR'}</div>
        <h3>${info.label} · 2 µF / 100 V</h3>
        <div class="grid">
          <div><strong>Left node:</strong> ${formatVolts(info.vLeft)}</div>
          <div><strong>Right node:</strong> ${formatVolts(info.vRight)}</div>
          <div><strong>ΔV across cap:</strong> ${formatVolts(info.vDrop)}</div>
          <div><strong>Charge Q:</strong> ${info.qUc.toFixed(0)} µC</div>
          <div><strong>Energy E:</strong> ${formatEnergy(info.energyMj)}</div>
          <div><strong>Rating (耐圧):</strong> ${info.isBroken ? 'EXCEEDED!' : 'Safe ≤ 100 V'}</div>
        </div>
        <div class="hand">Branch ${info.branch}, Stage ${info.stage} — V = ${formatVolts(info.vDrop)}</div>
      `;
    }
    els.lensCard.classList.add('show');
  }

  function hideLens() {
    state.selectedPart = null;
    activeScene().setSelected(null);
    els.lensCard.classList.remove('show');
  }

  function openTocModal() {
    const book = activeBook();
    els.modalTitle.textContent = 'Analog Electronic Circuits · Library';
    els.modalContent.innerHTML = `
      <p style="margin:0 0 10px;color:var(--ink2);font-size:14px">
        ${LIBRARY_META.institution} · ${LIBRARY_META.instructors} — Choose an assignment volume from the bookcase or jump to a spread:
      </p>
      <div class="seg" style="grid-template-columns:repeat(2,1fr);margin-bottom:14px">
        ${BOOKS.map((b) => `<button type="button" data-pickbook="${b.id}" class="${b.id === state.bookId ? 'on' : ''}">${b.code} · ${b.title}</button>`).join('')}
      </div>
      <ul class="tocList">
        ${book.spreads
          .map((s, i) => {
            const done = s.challenge && state.completed[s.challenge.id];
            return `<li><button type="button" class="tocItem ${i === state.spreadIndex ? 'on' : ''}" data-toc="${i}">
              <span><strong>${i + 1}.</strong> ${s.title}</span>
              <span class="meta">${done ? '✓ ' : ''}pp. ${s.folio[0]}–${s.folio[1]}</span>
            </button></li>`;
          })
          .join('')}
      </ul>
      <div class="actionRow" style="margin-top:14px">
        <a class="btnGhost" href="teachers.html" style="text-align:center;text-decoration:none">All Worked Solutions (EX1–EX8)</a>
        <a class="btnGhost" href="sources.html" style="text-align:center;text-decoration:none">Sources & Equations</a>
      </div>
    `;
    els.modalContent.querySelectorAll('[data-pickbook]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openBook(btn.dataset.pickbook);
        openTocModal();
      });
    });
    els.modalContent.querySelectorAll('[data-toc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeModal();
        goToSpread(Number(btn.dataset.toc));
      });
    });
    els.modalBack.classList.add('open');
  }

  function openSchematicModal() {
    const net = activeNet();
    if (net.kind === 'ex1') {
      els.modalTitle.textContent = 'EX1-1 · Capacitor Circuit Diagrams';
      els.modalContent.innerHTML = `
        <div class="svgWrap">${renderSchematicSvg(net.ns, net.np, net.topology, net.vApplied)}</div>
        <h3 style="margin:12px 0 6px;font-size:15.5px">Official Solution — Topology A (2 × 4 in Series)</h3>
        <div class="svgWrap">${renderSchematicSvg(4, 2, 'A', 400)}</div>
        <h3 style="margin:12px 0 6px;font-size:15.5px">Equivalent Solution — Topology B (4 × 2 in Parallel)</h3>
        <div class="svgWrap">${renderSchematicSvg(4, 2, 'B', 400)}</div>
      `;
    } else if (net.kind === 'ex2') {
      els.modalTitle.textContent = 'EX2-1 · Resistor Power Network Diagrams';
      els.modalContent.innerHTML = `
        <div class="svgWrap">${renderResistorSchematicSvg(net.ns, net.np, net.topology, net.iTotalMa)}</div>
        <h3 style="margin:12px 0 6px;font-size:15.5px">Official Solution — Topology A (100 Ω || 100 Ω = 50 Ω, 1 W rated)</h3>
        <div class="svgWrap">${renderResistorSchematicSvg(2, 2, 'A', 100)}</div>
        <h3 style="margin:12px 0 6px;font-size:15.5px">Equivalent Solution — Topology B (25 Ω + 25 Ω = 50 Ω, 1 W rated)</h3>
        <div class="svgWrap">${renderResistorSchematicSvg(2, 2, 'B', 100)}</div>
      `;
    } else if (net.kind === 'ex3') {
      els.modalTitle.textContent = 'EX3-1 · AC Coupling Circuit & V_i(t) Graph';
      els.modalContent.innerHTML = `
        <div class="svgWrap">${renderCouplingSvg(net.freqHz, net.capUf)}</div>
        <p style="font-size:14.5px;line-height:1.5;margin:8px 0 0">
          At <strong>f = 1 kHz</strong> and <strong>C = 47 µF</strong>: <strong>V_i0 = 0 V</strong> (DC blocked) and
          <strong>V_i1 = 1.9998 V ≈ 2.00 V</strong> (phase lead <strong>φ = +0.88°</strong>).
        </p>
      `;
    } else {
      els.modalTitle.textContent = 'EX8-1 · Common-Emitter AC Small-Signal Equivalent';
      els.modalContent.innerHTML = `
        <div class="svgWrap">${renderCeAmpSvg(net.rL, net.rC, net.r2)}</div>
        <p style="font-size:14.5px;line-height:1.5;margin:8px 0 0">
          <strong>EX8-1 Official Answers (Lecture 8 Slide 11):</strong>
          <strong>A_i = −17.7</strong> (−17.68), <strong>A_v = −66.0</strong>,
          <strong>Z_i = 1.07 kΩ</strong> (1071 Ω), and <strong>Z_o ≈ 4.00 kΩ</strong>
          (3.70 kΩ if finite (1−α)r_c = 50 kΩ is included).
        </p>
      `;
    }
    els.modalBack.classList.add('open');
  }

  function closeModal() {
    els.modalBack.classList.remove('open');
  }

  // Bind UI Chrome Events
  els.camBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.watching) stopWatch();
      setCameraPreset(btn.dataset.cam);
    });
  });

  els.volBtns.forEach((btn) => {
    btn.addEventListener('click', () => openBook(btn.dataset.vol));
  });

  els.benchToggle.addEventListener('click', () => {
    state.benchCollapsed = !state.benchCollapsed;
    els.benchPanel.classList.toggle('collapsed', state.benchCollapsed);
  });
  els.studyToggle.addEventListener('click', () => {
    state.studyCollapsed = !state.studyCollapsed;
    els.studyPanel.classList.toggle('collapsed', state.studyCollapsed);
  });

  els.tocBtn.addEventListener('click', openTocModal);
  els.prevBtn.addEventListener('click', () => goToSpread(state.spreadIndex - 1));
  els.nextBtn.addEventListener('click', () => goToSpread(state.spreadIndex + 1));
  els.watchBtn.addEventListener('click', () => (state.watching ? stopWatch() : startWatch()));
  els.soundBtn.addEventListener('click', () => {
    sound.setMuted(!sound.isMuted());
    els.soundBtn.setAttribute('aria-pressed', String(!sound.isMuted()));
    if (!sound.isMuted()) sound.play('flap', { volume: 0.4 });
  });
  els.stillBtn.addEventListener('click', () => {
    state.stillMode = !state.stillMode;
    document.body.classList.toggle('still', state.stillMode);
    safeSetStorage('ef_still', state.stillMode ? '1' : '0');
    els.stillBtn.setAttribute('aria-pressed', String(state.stillMode));
  });
  els.lensClose.addEventListener('click', hideLens);
  els.modalClose.addEventListener('click', closeModal);
  els.modalBack.addEventListener('click', (e) => {
    if (e.target === els.modalBack) closeModal();
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.key === 'Escape') {
      closeModal();
      hideLens();
      if (state.watching) stopWatch();
    } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      e.preventDefault();
      goToSpread(state.spreadIndex + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      goToSpread(state.spreadIndex - 1);
    } else if (e.key === ' ') {
      e.preventDefault();
      state.watching ? stopWatch() : startWatch();
    }
  });

  // Dual Raycasting: 3D Circuit Parts on Desk + Clickable Assignment Volumes on Background Bookcase!
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = null;

  function pickAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    // Check active desk circuit parts first
    const partHits = raycaster.intersectObjects(activeScene().getHitMeshes(), false);
    if (partHits.length > 0) {
      const info = partHits[0].object.userData.partInfo || partHits[0].object.userData.capInfo;
      return { type: 'part', info };
    }

    // Check wooden bookcase volumes behind the desk!
    const shelfHits = raycaster.intersectObjects(bookcase.getHitMeshes(), false);
    if (shelfHits.length > 0) {
      return { type: 'book', meta: shelfHits[0].object.userData.shelfBook };
    }
    return null;
  }

  canvas.addEventListener('pointermove', (e) => {
    const hit = pickAt(e.clientX, e.clientY);
    if (hit?.type === 'part') {
      activeScene().setHovered(hit.info.id);
      bookcase.setHoveredBook(null);
      els.shelfTip.classList.remove('show');
      canvas.style.cursor = 'pointer';
    } else if (hit?.type === 'book') {
      activeScene().setHovered(null);
      bookcase.setHoveredBook(hit.meta.id);
      els.shelfTip.innerHTML = hit.meta.playable
        ? `<strong>Open ${hit.meta.code} · ${hit.meta.title}</strong><span>${hit.meta.subtitle} — Click to pull from bookcase</span>`
        : `<strong>${hit.meta.code} · ${hit.meta.title}</strong><span>${hit.meta.subtitle}</span>`;
      els.shelfTip.style.left = `${Math.min(window.innerWidth - 280, Math.max(16, e.clientX + 14))}px`;
      els.shelfTip.style.top = `${Math.max(58, e.clientY - 12)}px`;
      els.shelfTip.classList.add('show');
      canvas.style.cursor = hit.meta.playable ? 'pointer' : 'default';
    } else {
      activeScene().setHovered(null);
      bookcase.setHoveredBook(null);
      els.shelfTip.classList.remove('show');
      canvas.style.cursor = 'grab';
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!pointerDownPos) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    pointerDownPos = null;
    if (dist > 6) return;
    const hit = pickAt(e.clientX, e.clientY);
    if (hit?.type === 'part') {
      sound.play('bounce', { volume: 0.3 });
      showLens(hit.info);
    } else if (hit?.type === 'book' && hit.meta.playable) {
      els.shelfTip.classList.remove('show');
      openBook(hit.meta.id);
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Initial render
  bookRig.setTheme(initialBook.coverHex, initialBook.ribbonHex);
  bookcase.setActiveBook(initialBook.id);
  refreshAll({ rebuild3d: true, animateLift: false });

  requestAnimationFrame(() => {
    renderer.render(scene, camera);
    window.__ready = true;
    setTimeout(() => document.body.classList.add('ready'), state.stillMode ? 80 : 1050);
  });

  const clock = new THREE.Clock();
  let totalElapsed = 0;

  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, clock.getDelta());
    totalElapsed += dt;

    if (camGoal) {
      const k = 1 - Math.exp(-5.5 * dt);
      camera.position.lerp(camGoal.pos, k);
      controls.target.lerp(camGoal.target, k);
      if (camera.position.distanceTo(camGoal.pos) < 0.015 && controls.target.distanceTo(camGoal.target) < 0.015) {
        camera.position.copy(camGoal.pos);
        controls.target.copy(camGoal.target);
        camGoal = null;
      }
    }

    if (state.watching) {
      state.watchElapsed += dt;
      const steps = activeBook().watchSteps;
      const step = steps[state.watchStepIdx];
      if (step && state.watchElapsed >= step.duration) {
        if (state.watchStepIdx + 1 < steps.length) applyWatchStep(state.watchStepIdx + 1);
        else stopWatch();
      }
    }

    controls.update();
    bookRig.update(dt);
    bookcase.update(dt, state.stillMode);
    activeScene().update(dt, totalElapsed, state.stillMode);
    renderer.render(scene, camera);
  }
  tick();

  window.__ef = {
    state,
    openBook,
    goToSpread,
    setCameraPreset,
    startWatch,
    stopWatch,
    activeNet,
    BOOKS,
  };
}

function safeGetStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key, val) {
  try {
    localStorage.setItem(key, val);
  } catch {
    // ignore
  }
}

function buildUiHtml() {
  return `
    <div class="topbar">
      <div class="camStrip glass" role="group" aria-label="Camera views">
        <button type="button" class="camBtn" data-cam="READ">Read</button>
        <button type="button" class="camBtn" data-cam="HERO">3D Bench</button>
        <button type="button" class="camBtn" data-cam="CLOSE">Close-Up</button>
        <button type="button" class="camBtn" data-cam="SHELF">Bookshelf</button>
      </div>
      <div class="camStrip glass volStrip" role="group" aria-label="Assignment volumes">
        ${BOOKS.map(
          (b) => `<button type="button" class="volBtn" data-vol="${b.id}" title="${b.code}: ${b.title} (${b.subtitle})">
            <span class="swatch" style="background:${b.accentHex}"></span>${b.code}
          </button>`
        ).join('')}
      </div>
    </div>

    <div class="shelfTip glass" id="shelfTip" role="tooltip"></div>

    <aside class="dock" aria-label="Interactive circuit workbench and study prompts">
      <section class="panel glass" id="benchPanel">
        <button type="button" class="panelHead" id="benchToggle">
          <span>Circuit Bench</span>
          <span class="badge" id="benchBadge">Ready</span>
        </button>
        <div class="panelBody" id="benchBody"></div>
      </section>

      <section class="panel glass" id="studyPanel">
        <button type="button" class="panelHead" id="studyToggle">
          <span>Study Guide</span>
          <span class="badge" id="studyBadge">Predict & Try</span>
        </button>
        <div class="panelBody" id="studyBody"></div>
      </section>
    </aside>

    <div class="lensCard glass" id="lensCard" role="dialog" aria-label="Component inspector">
      <button type="button" class="closeBtn" id="lensClose" aria-label="Close inspector">×</button>
      <div id="lensBody"></div>
    </div>

    <nav class="capsule glass" id="capsule" aria-label="Book controls">
      <button type="button" class="ic" id="tocBtn" aria-label="Library and contents" title="Library & Contents">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="15" y2="17"/></svg>
      </button>
      <button type="button" class="ic" id="prevBtn" aria-label="Previous spread" title="Previous spread (←)">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
      </button>

      <div class="mid">
        <div class="where">
          <div class="lbl"><b id="spreadNum">EX1-1 · 1/4</b><span id="spreadTitle">The Problem</span></div>
          <div class="dots" id="dots" role="group" aria-label="Spreads"></div>
        </div>
        <div class="watchBar"><span class="watchText" id="watchText"></span></div>
      </div>

      <button type="button" class="ic" id="watchBtn" aria-label="Watch guided demonstration" aria-pressed="false" title="Watch guided tour (Space)">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="7 5 20 12 7 19 7 5"/></svg>
      </button>
      <button type="button" class="ic" id="nextBtn" aria-label="Next spread" title="Next spread (→)">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
      </button>

      <span class="sep" aria-hidden="true"></span>

      <button type="button" class="ic" id="soundBtn" aria-label="Sound" aria-pressed="true" title="Toggle sound">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>
      </button>
      <button type="button" class="ic" id="stillBtn" aria-label="Still mode" aria-pressed="false" title="Still mode (reduced motion)">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>
      </button>
      <a class="ic" href="teachers.html" aria-label="Worked solutions for all assignments" title="All Worked Solutions (EX1–EX3)">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
      </a>
    </nav>

    <div class="modalBack" id="modalBack" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <div class="modal glass">
        <div class="modalHead">
          <h2 id="modalTitle">Library</h2>
          <button type="button" class="modalClose" id="modalClose" aria-label="Close">×</button>
        </div>
        <div id="modalContent"></div>
      </div>
    </div>
  `;
}

init();
