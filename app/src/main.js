// Main entry point for Every Farad · Analog Electronic Circuits · Lecture 1 · EX1-1
// Replicates Every Joule's 3D open-book interactive pedagogy for capacitor breakdown networks.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './styles.css';
import {
  COURSE,
  SPREADS,
  WATCH_STEPS,
  computeNetwork,
  formatEnergy,
  formatUf,
  formatVolts,
} from './lessonData.js';
import { renderLeftPage, renderRightPage, renderSchematicSvg } from './bookPages.js';
import { createBookRig } from './bookRig.js';
import { createCapacitorScene } from './capacitorScene.js';
import { createSoundEngine } from './sound.js';

// Camera presets around the open 3D book (x=0 is the spine; right page is x in [0, 3.2])
const CAM_PRESETS = {
  READ: { pos: new THREE.Vector3(0.65, 6.45, 4.75), target: new THREE.Vector3(0.65, 0.08, 0.14) },
  HERO: { pos: new THREE.Vector3(2.15, 3.65, 3.95), target: new THREE.Vector3(2.05, 0.24, -0.04) },
  CLOSE: { pos: new THREE.Vector3(1.95, 2.05, 2.35), target: new THREE.Vector3(1.85, 0.28, -0.1) },
  ANGLE: { pos: new THREE.Vector3(3.95, 2.45, 2.75), target: new THREE.Vector3(1.85, 0.22, -0.08) },
  TOP: { pos: new THREE.Vector3(2.05, 5.2, 0.45), target: new THREE.Vector3(2.05, 0.12, -0.1) },
};

async function init() {
  const canvas = document.getElementById('c');
  const uiRoot = document.getElementById('ui');
  const a11yRoot = document.getElementById('a11y');
  const a11yLive = document.getElementById('a11yLive');

  // Check WebGL2 availability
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

  // Wait for fonts so Canvas2D textbook pages render with Source Serif 4 & Caveat immediately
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
    // proceed with fallback fonts if needed
  }

  // Application state
  const state = {
    spreadIndex: 0,
    ns: SPREADS[0].defaultState.ns,
    np: SPREADS[0].defaultState.np,
    vApplied: SPREADS[0].defaultState.vApplied,
    topology: SPREADS[0].defaultState.topology,
    cameraPreset: 'READ',
    stillMode:
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      safeGetStorage('ef_still') === '1',
    benchCollapsed: false,
    studyCollapsed: false,
    watching: false,
    watchStepIdx: 0,
    watchElapsed: 0,
    predicted: {}, // spreadId -> chosen option index
    quizChosen: {}, // qIndex -> chosen option index
    completed: {}, // challengeId -> true
    seenBreakdown: false,
    seenTopoA: false,
    seenTopoB: false,
    selectedCap: null,
  };

  if (state.stillMode) {
    document.body.classList.add('still');
  }

  const sound = createSoundEngine('./audio/');

  // Three.js Renderer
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

  // Scene & warm parchment studio lighting
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb9b0a2);
  scene.fog = new THREE.Fog(0xb9b0a2, 13, 24);

  const camera = new THREE.PerspectiveCamera(
    34,
    window.innerWidth / window.innerHeight,
    0.1,
    40
  );
  camera.position.copy(CAM_PRESETS.READ.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minPolarAngle = 0.14;
  controls.minDistance = 2.0;
  controls.maxDistance = 12.5;
  controls.target.copy(CAM_PRESETS.READ.target);
  controls.update();

  // Warm study lamp key light + soft fill + rim
  const hemi = new THREE.HemisphereLight(0xfff8eb, 0x8a7d6d, 1.05);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4df, 1.45);
  keyLight.position.set(3.8, 7.6, 4.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 20;
  keyLight.shadow.camera.left = -5.5;
  keyLight.shadow.camera.right = 5.5;
  keyLight.shadow.camera.top = 5.0;
  keyLight.shadow.camera.bottom = -5.0;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xd9e8f5, 0.45);
  fillLight.position.set(-5.2, 4.2, -3.5);
  scene.add(fillLight);

  // Offscreen page canvases & 3D Open Book + 3D Capacitor Scene
  const leftCanvas = document.createElement('canvas');
  const rightCanvas = document.createElement('canvas');
  const book = createBookRig(leftCanvas, rightCanvas);
  scene.add(book.group);

  const capScene = createCapacitorScene();
  scene.add(capScene.root);

  // Camera transition target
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
      camGoal = {
        pos: preset.pos.clone(),
        target: preset.target.clone(),
      };
    }
    updateTopbarActive();
  }

  controls.addEventListener('start', () => {
    camGoal = null;
    if (state.watching) stopWatch();
  });

  // Unlock audio on first gesture
  const unlockOnce = () => {
    sound.unlock();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce, { passive: true });

  // Build UI DOM inside #ui
  uiRoot.innerHTML = buildUiHtml();

  const els = {
    camBtns: [...uiRoot.querySelectorAll('.camBtn')],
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

  function currentSpread() {
    return SPREADS[state.spreadIndex];
  }

  function currentNet() {
    return computeNetwork(state.ns, state.np, state.vApplied, state.topology);
  }

  function announce(msg) {
    if (a11yLive) a11yLive.textContent = msg;
  }

  function checkChallenges(net) {
    const sp = currentSpread();
    let newlySolved = null;

    if (sp.id === 'problem') {
      if (net.isBroken) state.seenBreakdown = true;
      if (state.seenBreakdown && !net.isBroken && !state.completed.c_breakdown) {
        state.completed.c_breakdown = true;
        newlySolved = sp.challenge.done;
      }
    } else if (sp.id === 'series') {
      if (net.vApplied >= 390 && !net.isBroken && net.ns >= 4 && !state.completed.c_series) {
        state.completed.c_series = true;
        newlySolved = sp.challenge.done;
      }
    } else if (sp.id === 'parallel') {
      if (net.isTargetSolved && !net.isBroken && !state.completed.c_parallel) {
        state.completed.c_parallel = true;
        newlySolved = sp.challenge.done;
      }
    } else if (sp.id === 'workbench') {
      if (net.isTargetSolved && net.vApplied >= 390) {
        if (net.topology === 'A') state.seenTopoA = true;
        if (net.topology === 'B') state.seenTopoB = true;
        if (state.seenTopoA && state.seenTopoB && !state.completed.c_workbench) {
          state.completed.c_workbench = true;
          newlySolved = sp.challenge.done;
        }
      }
    } else if (sp.id === 'solution' && sp.quiz) {
      const allRight = sp.quiz.every((q, idx) => state.quizChosen[idx] === q.answer);
      if (allRight && !state.completed.c_quiz) {
        state.completed.c_quiz = true;
        newlySolved = sp.challenge.done;
      }
    }

    if (newlySolved) {
      sound.play('stamp', { volume: 0.72 });
      announce(newlySolved);
    }
  }

  function refreshAll({ rebuild3d = true, animateLift = false } = {}) {
    const sp = currentSpread();
    const net = currentNet();
    checkChallenges(net);

    renderLeftPage(leftCanvas, sp, net, state.completed);
    renderRightPage(rightCanvas, sp, net);
    book.refreshTextures();

    if (rebuild3d) {
      capScene.rebuild(net, sp.id, { animateLift });
    }

    if (net.isBroken) {
      sound.playSpark();
    }

    renderBenchPanel(sp, net);
    renderStudyPanel(sp, net);
    renderCapsule(sp);
    renderA11yMirror(sp, net);
    updateLensIfOpen(net);
  }

  function goToSpread(idx, { fromWatch = false } = {}) {
    const clamped = Math.max(0, Math.min(SPREADS.length - 1, idx));
    if (clamped === state.spreadIndex && !fromWatch) return;
    if (!fromWatch && state.watching) stopWatch();

    const dir = clamped >= state.spreadIndex ? 1 : -1;
    state.spreadIndex = clamped;
    const sp = SPREADS[clamped];

    if (!fromWatch) {
      state.ns = sp.defaultState.ns;
      state.np = sp.defaultState.np;
      state.vApplied = sp.defaultState.vApplied;
      state.topology = sp.defaultState.topology;
    }

    state.selectedCap = null;
    capScene.setSelected(null);
    hideLens();

    book.triggerPageTurn(dir, state.stillMode);
    sound.play('pageTurn', { volume: 0.65 });
    setTimeout(() => sound.play('pen', { volume: 0.28 }), 240);

    refreshAll({ rebuild3d: true, animateLift: true });
    announce(`Spread ${clamped + 1} of ${SPREADS.length}: ${sp.title}`);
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
    const step = WATCH_STEPS[stepIdx];
    if (!step) {
      stopWatch();
      return;
    }
    state.watchStepIdx = stepIdx;
    state.watchElapsed = 0;
    state.ns = step.state.ns;
    state.np = step.state.np;
    state.vApplied = step.state.vApplied;
    state.topology = step.state.topology;

    if (step.spread !== state.spreadIndex) {
      goToSpread(step.spread, { fromWatch: true });
    } else {
      refreshAll({ rebuild3d: true, animateLift: true });
    }
    setCameraPreset(step.camera);
    els.watchText.textContent = step.caption;
    announce(step.caption);
  }

  // Render Bench Controls & Telemetry
  function renderBenchPanel(sp, net) {
    const lock = sp.lockControls || {};
    const statusText = net.isBroken
      ? `BREAKDOWN (${formatVolts(net.vPerCap)}/cap)`
      : net.isTargetSolved
        ? 'EX1-1 SOLVED · 1 µF · 400 V'
        : `${formatUf(net.cEq)} · ${net.vBreakdown} V max`;
    els.benchBadge.textContent = statusText;
    els.benchBadge.className = `badge ${
      net.isBroken ? 'bad' : net.isTargetSolved ? 'ok' : net.isWarning ? 'warn' : ''
    }`;

    const capClass = net.matchesCapacitance ? 'ok' : '';
    const vbrClass = net.exactVoltage ? 'ok' : net.meetsVoltage ? 'warn' : 'bad';
    const stressClass = net.isBroken ? 'bad' : net.isAtLimit ? 'ok' : net.isWarning ? 'warn' : '';

    els.benchBody.innerHTML = `
      <div class="metrics">
        <div class="metric ${capClass}">
          <div class="ml">Equivalent C</div>
          <div class="mv">${formatUf(net.cEq)}</div>
          <div class="ms">Target: 1 µF</div>
        </div>
        <div class="metric ${vbrClass}">
          <div class="ml">Breakdown V_br</div>
          <div class="mv">${net.vBreakdown} V</div>
          <div class="ms">Target: 400 V</div>
        </div>
        <div class="metric ${stressClass}">
          <div class="ml">Per-Cap Voltage</div>
          <div class="mv">${formatVolts(net.vPerCap)}</div>
          <div class="ms">Limit: 100 V (耐圧)</div>
        </div>
        <div class="metric">
          <div class="ml">Parts & Energy</div>
          <div class="mv">${net.totalCaps} caps</div>
          <div class="ms">${formatEnergy(net.energyTotalMj)} / ${formatEnergy(net.maxSafeEnergyMj)}</div>
        </div>
      </div>

      <div class="ctrl ${lock.ns ? 'locked' : ''}">
        <div class="ctrlRow">
          <span>Series per branch (N_s)</span>
          <strong>${net.ns} in series → ${net.vBreakdown} V</strong>
        </div>
        <div class="stepper">
          <button type="button" data-act="ns-dec" ${net.ns <= 1 ? 'disabled' : ''} aria-label="Decrease series count">−</button>
          <div class="track">
            ${[1, 2, 3, 4, 5, 6].map((n) => `<span class="pip ${n <= net.ns ? 'on' : ''}"></span>`).join('')}
          </div>
          <button type="button" data-act="ns-inc" ${net.ns >= 6 ? 'disabled' : ''} aria-label="Increase series count">+</button>
        </div>
      </div>

      <div class="ctrl ${lock.np ? 'locked' : ''}">
        <div class="ctrlRow">
          <span>Parallel branches (N_p)</span>
          <strong>${net.np} parallel → ${formatUf(net.cEq)}</strong>
        </div>
        <div class="stepper">
          <button type="button" data-act="np-dec" ${net.np <= 1 ? 'disabled' : ''} aria-label="Decrease parallel count">−</button>
          <div class="track">
            ${[1, 2, 3, 4].map((n) => `<span class="pip ${n <= net.np ? 'on' : ''}"></span>`).join('')}
          </div>
          <button type="button" data-act="np-inc" ${net.np >= 4 ? 'disabled' : ''} aria-label="Increase parallel count">+</button>
        </div>
      </div>

      <div class="ctrl ${lock.voltage ? 'locked' : ''}">
        <div class="ctrlRow">
          <span>Test Supply Voltage (V_in)</span>
          <strong>${formatVolts(net.vApplied)}</strong>
        </div>
        <input class="vSlider" id="vSlider" type="range" min="0" max="500" step="10" value="${net.vApplied}" aria-label="Applied test voltage" />
      </div>

      <div class="ctrl ${lock.topology ? 'locked' : ''}">
        <div class="ctrlRow">
          <span>Wiring Topology</span>
          <strong>${net.topology === 'A' ? 'Parallel of Series' : 'Series of Parallel'}</strong>
        </div>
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

    // Wire bench events
    els.benchBody.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.act;
        if (act === 'ns-dec') state.ns = Math.max(1, state.ns - 1);
        if (act === 'ns-inc') state.ns = Math.min(6, state.ns + 1);
        if (act === 'np-dec') state.np = Math.max(1, state.np - 1);
        if (act === 'np-inc') state.np = Math.min(4, state.np + 1);
        sound.play('bounce', { volume: 0.32 });
        refreshAll({ rebuild3d: true, animateLift: false });
      });
    });

    const vSlider = els.benchBody.querySelector('#vSlider');
    vSlider?.addEventListener('input', (e) => {
      state.vApplied = Number(e.target.value);
      refreshAll({ rebuild3d: false });
    });

    els.benchBody.querySelectorAll('[data-topo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.topology = btn.dataset.topo;
        sound.play('flap', { volume: 0.45 });
        refreshAll({ rebuild3d: true, animateLift: false });
      });
    });

    els.benchBody.querySelector('#btnDiagram')?.addEventListener('click', () => {
      openSchematicModal();
    });

    els.benchBody.querySelector('#btnSolve')?.addEventListener('click', () => {
      state.ns = 4;
      state.np = 2;
      state.vApplied = 400;
      if (state.spreadIndex < 3) {
        goToSpread(3, { fromWatch: true });
      } else {
        sound.play('stamp', { volume: 0.7 });
        refreshAll({ rebuild3d: true, animateLift: true });
      }
      setCameraPreset('HERO');
    });
  }

  // Render Predict / Explain / Challenge OR Quiz Study Card
  function renderStudyPanel(sp, net) {
    const isDone = sp.challenge && !!state.completed[sp.challenge.id];
    els.studyBadge.textContent = isDone ? '✓ Done' : sp.quiz ? 'Mastery Check' : 'Predict & Try';
    els.studyBadge.className = `badge ${isDone ? 'ok' : ''}`;

    let html = '<div class="studyCard">';

    if (sp.predict) {
      const chosen = state.predicted[sp.id];
      const answered = chosen !== undefined;
      html += `<div class="k">Predict first</div>`;
      html += `<p class="q">${sp.predict.question}</p>`;
      html += `<div class="optList">`;
      sp.predict.options.forEach((opt, i) => {
        let cls = 'optBtn';
        if (answered) {
          if (i === sp.predict.answer) cls += ' correct';
          else if (i === chosen) cls += ' wrong';
        }
        html += `<button type="button" class="${cls}" data-pred="${i}">${opt}</button>`;
      });
      html += `</div>`;

      html += `
        <details class="explainFlap" ${answered ? 'open' : ''}>
          <summary>Lift the Explain flap</summary>
          <p>${sp.explain}</p>
        </details>
      `;
    }

    if (sp.quiz) {
      const score = sp.quiz.reduce((acc, q, i) => acc + (state.quizChosen[i] === q.answer ? 1 : 0), 0);
      html += `<div class="k">EX1-1 Mastery Check (${score} / ${sp.quiz.length})</div>`;
      sp.quiz.forEach((item, qIdx) => {
        const chosen = state.quizChosen[qIdx];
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

    // Bind Predict buttons
    els.studyBody.querySelectorAll('[data-pred]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const choice = Number(btn.dataset.pred);
        state.predicted[sp.id] = choice;
        sound.play(choice === sp.predict.answer ? 'stamp' : 'flap', { volume: 0.55 });
        renderStudyPanel(sp, net);
      });
    });

    // Bind Explain flap sound
    els.studyBody.querySelector('.explainFlap')?.addEventListener('toggle', () => {
      sound.play('flap', { volume: 0.42 });
    });

    // Bind Quiz buttons
    els.studyBody.querySelectorAll('[data-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qIdx = Number(btn.dataset.q);
        const oIdx = Number(btn.dataset.o);
        state.quizChosen[qIdx] = oIdx;
        sound.play(oIdx === sp.quiz[qIdx].answer ? 'bounce' : 'flap', { volume: 0.48 });
        checkChallenges(net);
        renderLeftPage(leftCanvas, sp, net, state.completed);
        book.refreshTextures();
        renderStudyPanel(sp, net);
        renderCapsule(sp);
      });
    });
  }

  function renderCapsule(sp) {
    els.spreadNum.textContent = `${state.spreadIndex + 1}/${SPREADS.length}`;
    els.spreadTitle.textContent = sp.shortTitle;
    els.prevBtn.disabled = state.spreadIndex <= 0;
    els.nextBtn.disabled = state.spreadIndex >= SPREADS.length - 1;
    els.soundBtn.setAttribute('aria-pressed', String(!sound.isMuted()));
    els.stillBtn.setAttribute('aria-pressed', String(state.stillMode));

    els.dots.innerHTML = SPREADS.map((s, i) => {
      const done = s.challenge && state.completed[s.challenge.id];
      const cls = `dot ${i === state.spreadIndex ? 'on' : ''} ${done ? 'done' : ''}`;
      return `<button type="button" class="${cls}" data-goto="${i}" aria-label="Go to ${s.shortTitle}" title="${s.shortTitle}"></button>`;
    }).join('');

    els.dots.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => goToSpread(Number(btn.dataset.goto)));
    });
  }

  function renderA11yMirror(sp, net) {
    if (!a11yRoot) return;
    a11yRoot.innerHTML = `
      <h1>${COURSE.title} — ${sp.title}</h1>
      <p>${COURSE.problemStatement}</p>
      ${sp.explanation.map((p) => `<p>${p}</p>`).join('')}
      <p>Current circuit: ${net.ns} in series × ${net.np} parallel (Topology ${net.topology}) = ${formatUf(net.cEq)}, breakdown ${net.vBreakdown} V. At ${formatVolts(net.vApplied)}, voltage per capacitor is ${formatVolts(net.vPerCap)} (${net.isBroken ? 'BREAKDOWN' : 'SAFE'}).</p>
    `;
  }

  function updateTopbarActive() {
    els.camBtns.forEach((b) => {
      b.classList.toggle('on', b.dataset.cam === state.cameraPreset);
    });
  }

  // Lens Inspector for clicking/hovering individual 3D capacitors
  function showLens(info) {
    state.selectedCap = info;
    capScene.setSelected(info.id);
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
      <div class="hand">Branch ${info.branch}, Stage ${info.stage} — V = Q / C = ${formatVolts(info.vDrop)}</div>
    `;
    els.lensCard.classList.add('show');
  }

  function updateLensIfOpen(net) {
    if (!state.selectedCap) return;
    const hit = capScene.getHitMeshes().find((m) => m.userData.capInfo.id === state.selectedCap.id);
    if (hit) {
      const info = hit.userData.capInfo;
      info.vLeft = net.vApplied * (1 - (info.stage - 1) / net.ns);
      info.vRight = net.vApplied * (1 - info.stage / net.ns);
      info.vDrop = net.vPerCap;
      info.qUc = net.qPerCapUc;
      info.energyMj = net.energyPerCapMj;
      info.isBroken = net.isBroken;
      showLens(info);
    } else {
      hideLens();
    }
  }

  function hideLens() {
    state.selectedCap = null;
    capScene.setSelected(null);
    els.lensCard.classList.remove('show');
  }

  // Modals: Table of Contents & Crisp SVG Circuit Diagram
  function openTocModal() {
    els.modalTitle.textContent = 'Every Farad · Contents';
    els.modalContent.innerHTML = `
      <p style="margin:0 0 12px;color:var(--ink2);font-size:14.5px">
        ${COURSE.institution} · ${COURSE.instructors}<br/>
        Problem source: <code>${COURSE.sourcePdf}</code> (EX1-1)
      </p>
      <ul class="tocList">
        ${SPREADS.map((s, i) => {
          const done = s.challenge && state.completed[s.challenge.id];
          return `
            <li>
              <button type="button" class="tocItem ${i === state.spreadIndex ? 'on' : ''}" data-toc="${i}">
                <span><strong>${i + 1}.</strong> ${s.title}</span>
                <span class="meta">${done ? '✓ ' : ''}pp. ${s.folio[0]}–${s.folio[1]}</span>
              </button>
            </li>
          `;
        }).join('')}
      </ul>
      <div class="actionRow" style="margin-top:14px">
        <a class="btnGhost" href="teachers.html" style="text-align:center;text-decoration:none">Worked Solution & Notes</a>
        <a class="btnGhost" href="sources.html" style="text-align:center;text-decoration:none">Sources & Equations</a>
      </div>
    `;
    els.modalContent.querySelectorAll('[data-toc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeModal();
        goToSpread(Number(btn.dataset.toc));
      });
    });
    els.modalBack.classList.add('open');
  }

  function openSchematicModal() {
    const net = currentNet();
    els.modalTitle.textContent = 'EX1-1 · Drawn Circuit Diagrams';
    els.modalContent.innerHTML = `
      <p style="margin:0 0 8px;font-size:14.5px;line-height:1.45">
        Below is your current bench circuit plus both complete, exam-ready <strong>EX1-1</strong> answers
        (each uses <strong>8 × 2 µF, 100 V</strong> capacitors to yield <strong>1 µF, 400 V</strong>).
      </p>
      <div class="svgWrap">${renderSchematicSvg(net.ns, net.np, net.topology, net.vApplied)}</div>
      <h3 style="margin:14px 0 6px;font-size:16px">Official Solution — Topology A (2 Parallel Branches × 4 in Series)</h3>
      <div class="svgWrap">${renderSchematicSvg(4, 2, 'A', 400)}</div>
      <h3 style="margin:14px 0 6px;font-size:16px">Equivalent Solution — Topology B (4 Series Stages × 2 in Parallel)</h3>
      <div class="svgWrap">${renderSchematicSvg(4, 2, 'B', 400)}</div>
    `;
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
  els.watchBtn.addEventListener('click', () => {
    if (state.watching) stopWatch();
    else startWatch();
  });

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

  // Keyboard shortcuts (Every Joule convention)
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
      if (state.watching) stopWatch();
      else startWatch();
    }
  });

  // Raycasting for 3D capacitor hover & click inspection
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = null;

  function pickCap(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(capScene.getHitMeshes(), false);
    return hits.length > 0 ? hits[0].object.userData.capInfo : null;
  }

  canvas.addEventListener('pointermove', (e) => {
    const hit = pickCap(e.clientX, e.clientY);
    capScene.setHovered(hit ? hit.id : null);
    canvas.style.cursor = hit ? 'pointer' : 'grab';
  });

  canvas.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!pointerDownPos) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    pointerDownPos = null;
    if (dist > 6) return; // dragged to orbit
    const hit = pickCap(e.clientX, e.clientY);
    if (hit) {
      sound.play('bounce', { volume: 0.3 });
      showLens(hit);
    }
  });

  // Resize handler
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Initial render
  refreshAll({ rebuild3d: true, animateLift: false });
  updateTopbarActive();

  // Dismiss loader smoothly once first frame is ready
  requestAnimationFrame(() => {
    renderer.render(scene, camera);
    window.__ready = true;
    setTimeout(() => {
      document.body.classList.add('ready');
    }, state.stillMode ? 80 : 1150);
  });

  // Main animation loop
  const clock = new THREE.Clock();
  let totalElapsed = 0;

  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, clock.getDelta());
    totalElapsed += dt;

    // Smooth camera preset interpolation
    if (camGoal) {
      const k = 1 - Math.exp(-5.5 * dt);
      camera.position.lerp(camGoal.pos, k);
      controls.target.lerp(camGoal.target, k);
      if (
        camera.position.distanceTo(camGoal.pos) < 0.015 &&
        controls.target.distanceTo(camGoal.target) < 0.015
      ) {
        camera.position.copy(camGoal.pos);
        controls.target.copy(camGoal.target);
        camGoal = null;
      }
    }

    // Watch guided tour timer
    if (state.watching) {
      state.watchElapsed += dt;
      const step = WATCH_STEPS[state.watchStepIdx];
      if (step && state.watchElapsed >= step.duration) {
        if (state.watchStepIdx + 1 < WATCH_STEPS.length) {
          applyWatchStep(state.watchStepIdx + 1);
        } else {
          stopWatch();
        }
      }
    }

    controls.update();
    book.update(dt);
    capScene.update(dt, totalElapsed, state.stillMode);
    renderer.render(scene, camera);
  }
  tick();

  // Expose debug / inspection API mirroring window.__ej
  window.__ef = {
    state,
    goToSpread,
    setCameraPreset,
    startWatch,
    stopWatch,
    currentNet,
    SPREADS,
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
        <button type="button" class="camBtn" data-cam="TOP">Top View</button>
      </div>
    </div>

    <aside class="dock" aria-label="Interactive circuit workbench and study prompts">
      <section class="panel glass" id="benchPanel">
        <button type="button" class="panelHead" id="benchToggle">
          <span>Circuit Bench</span>
          <span class="badge" id="benchBadge">2 µF · 100 V</span>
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

    <div class="lensCard glass" id="lensCard" role="dialog" aria-label="Capacitor inspector">
      <button type="button" class="closeBtn" id="lensClose" aria-label="Close inspector">×</button>
      <div id="lensBody"></div>
    </div>

    <nav class="capsule glass" id="capsule" aria-label="Book controls">
      <button type="button" class="ic" id="tocBtn" aria-label="Contents" title="Contents">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="15" y2="17"/></svg>
      </button>
      <button type="button" class="ic" id="prevBtn" aria-label="Previous spread" title="Previous spread (←)">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
      </button>

      <div class="mid">
        <div class="where">
          <div class="lbl"><b id="spreadNum">1/5</b><span id="spreadTitle">EX1-1: The Problem</span></div>
          <div class="dots" id="dots" role="group" aria-label="Spreads"></div>
        </div>
        <div class="watchBar">
          <span class="watchText" id="watchText"></span>
        </div>
      </div>

      <button type="button" class="ic" id="watchBtn" aria-label="Watch the 5-step demonstration" aria-pressed="false" title="Watch 5-step guided walkthrough (Space)">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="7 5 20 12 7 19 7 5"/></svg>
      </button>
      <button type="button" class="ic" id="nextBtn" aria-label="Next spread" title="Next spread (→)">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
      </button>

      <span class="sep" aria-hidden="true"></span>

      <button type="button" class="ic" id="soundBtn" aria-label="Sound" aria-pressed="true" title="Toggle sound">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>
      </button>
      <button type="button" class="ic" id="stillBtn" aria-label="Still mode (stop all motion)" aria-pressed="false" title="Still mode (reduced motion)">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>
      </button>
      <a class="ic" href="teachers.html" aria-label="Worked solution and instructor notes" title="Worked Solution & Notes">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
      </a>
    </nav>

    <div class="modalBack" id="modalBack" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <div class="modal glass">
        <div class="modalHead">
          <h2 id="modalTitle">Contents</h2>
          <button type="button" class="modalClose" id="modalClose" aria-label="Close">×</button>
        </div>
        <div id="modalContent"></div>
      </div>
    </div>
  `;
}

init();
