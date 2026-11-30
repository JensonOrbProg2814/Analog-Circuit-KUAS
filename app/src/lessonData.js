// Core curriculum data, physics solver, and pedagogical spreads for
// KUAS Analog Electronic Circuits · Lecture 1 · Exercise EX1-1.

export const COURSE = Object.freeze({
  title: 'Every Farad',
  subtitle: 'Analog Electronic Circuits · Lecture 1 · EX1-1',
  institution: 'Kyoto University of Advanced Science (KUAS)',
  instructors: 'T. Imai and A. Castellazzi',
  sourcePdf: 'AEC_week1_ex.pdf',
  lecturePdf: 'AEC_week1_m.pdf',
  unitCap: {
    capacitanceUf: 2,
    breakdownV: 100,
    maxEnergyMj: 0.5 * 2 * 100 * 100 * 1e-3, // 10 mJ
    label: '2 µF · 100 V',
  },
  targetCap: {
    capacitanceUf: 1,
    breakdownV: 400,
    maxEnergyMj: 0.5 * 1 * 400 * 400 * 1e-3, // 80 mJ
    label: '1 µF · 400 V',
  },
  problemStatement:
    'Suppose that you need a capacitor with a capacitance of 1 µF and a breakdown voltage of 400 V, but you don’t have one. Instead, you have a lot of 2-µF capacitors with a breakdown voltage of 100 V. What will you do? By combining several of these 2-µF capacitors, it is possible to create a circuit equivalent to a 1-µF capacitor with a breakdown voltage of 400 V. Find such a circuit and draw the circuit diagram.',
});

/**
 * Compute exact electrical and safety metrics for an Ns-in-series × Np-in-parallel
 * network of identical 2 µF, 100 V capacitors.
 *
 * Topology 'A': Np parallel branches, each containing Ns capacitors in series.
 * Topology 'B': Ns series stages, each containing Np capacitors in parallel (cross-tied).
 * For ideal identical capacitors, both topologies have identical C_eq, V_br, Q, and E.
 */
export function computeNetwork(ns, np, vApplied = 400, topology = 'A') {
  const C0 = COURSE.unitCap.capacitanceUf;
  const Vbr0 = COURSE.unitCap.breakdownV;

  const seriesCount = Math.max(1, Math.min(6, Math.round(ns)));
  const parallelCount = Math.max(1, Math.min(4, Math.round(np)));
  const voltage = Math.max(0, Math.min(500, Number(vApplied) || 0));

  const cSeriesBranch = C0 / seriesCount;
  const cParallelStage = C0 * parallelCount;
  const cEq = (parallelCount / seriesCount) * C0;
  const vBreakdown = seriesCount * Vbr0;
  const vPerCap = voltage / seriesCount;
  const stressRatio = vPerCap / Vbr0;
  const isBroken = vPerCap > Vbr0 + 1e-6;
  const isAtLimit = !isBroken && stressRatio >= 0.999;
  const isWarning = !isBroken && stressRatio >= 0.8;

  const qTotalUc = cEq * voltage; // µC
  const qPerCapUc = C0 * vPerCap; // µC
  const energyTotalMj = 0.5 * cEq * voltage * voltage * 1e-3; // mJ
  const energyPerCapMj = 0.5 * C0 * vPerCap * vPerCap * 1e-3; // mJ
  const maxSafeEnergyMj = 0.5 * cEq * vBreakdown * vBreakdown * 1e-3; // mJ
  const totalCaps = seriesCount * parallelCount;

  const matchesCapacitance = Math.abs(cEq - COURSE.targetCap.capacitanceUf) < 1e-6;
  const meetsVoltage = vBreakdown >= COURSE.targetCap.breakdownV;
  const exactVoltage = vBreakdown === COURSE.targetCap.breakdownV;
  const isTargetSolved = matchesCapacitance && exactVoltage;
  const isOverbuiltValid = matchesCapacitance && meetsVoltage && !exactVoltage;

  return {
    ns: seriesCount,
    np: parallelCount,
    topology,
    vApplied: voltage,
    cSeriesBranch,
    cParallelStage,
    cEq,
    vBreakdown,
    vPerCap,
    stressRatio,
    isBroken,
    isAtLimit,
    isWarning,
    qTotalUc,
    qPerCapUc,
    energyTotalMj,
    energyPerCapMj,
    maxSafeEnergyMj,
    totalCaps,
    matchesCapacitance,
    meetsVoltage,
    exactVoltage,
    isTargetSolved,
    isOverbuiltValid,
  };
}

export function formatUf(val) {
  if (Math.abs(val - Math.round(val)) < 1e-6) return `${Math.round(val)} µF`;
  if (Math.abs(val * 10 - Math.round(val * 10)) < 1e-6) return `${val.toFixed(1)} µF`;
  return `${val.toFixed(2)} µF`;
}

export function formatVolts(val) {
  if (Math.abs(val - Math.round(val)) < 0.05) return `${Math.round(val)} V`;
  return `${val.toFixed(1)} V`;
}

export function formatEnergy(mj) {
  if (mj >= 100) return `${mj.toFixed(0)} mJ`;
  if (mj >= 10) return `${mj.toFixed(1)} mJ`;
  return `${mj.toFixed(2)} mJ`;
}

export const SPREADS = Object.freeze([
  {
    id: 'problem',
    index: 0,
    folio: [2, 3],
    kicker: 'EX1-1 · PROBLEM BRIEF',
    runningHead: 'Analog Electronic Circuits · Lecture 1',
    title: 'The 400 V Dilemma',
    shortTitle: 'EX1-1: The Problem',
    figure: 'Figure 1.1 · A single 2 µF (100 V) disc facing a 400 V supply',
    defaultState: { ns: 1, np: 1, vApplied: 100, topology: 'A' },
    lockControls: { ns: true, np: true, topology: true, voltage: false },
    explanation: [
      'You need a 1 µF capacitor rated for 400 V, but your bench only holds 2 µF capacitors rated for 100 V.',
      'A capacitor’s breakdown voltage (耐圧, taiatsu) is an absolute maximum rating: exceed 100 V across its dielectric even momentarily and an electric arc punctures it.',
    ],
    equation: {
      lhs: 'V_cap',
      rhs: '≤ 100 V   (耐圧 · breakdown limit)',
      sub: 'Unit part: C₀ = 2 µF, V_br = 100 V   →   Target: C_eq = 1 µF, V_br = 400 V',
    },
    keywords: [
      { term: 'Breakdown voltage (耐圧)', def: 'Maximum voltage a dielectric can withstand before arcing and permanently failing.' },
      { term: 'Absolute max rating (絶対最大定格)', def: 'A limiting value that must not be exceeded even instantaneously (Lecture 1, Slide 10).' },
      { term: 'Capacitance (C)', def: 'Charge stored per volt: C = Q / V, measured in farads (1 µF = 10⁻⁶ F).' },
    ],
    predict: {
      question: 'What happens if you connect one 2 µF (100 V) capacitor directly across a 400 V source?',
      options: [
        'It charges slowly to 400 V and holds 4× the normal charge',
        'Its dielectric breaks down once voltage exceeds 100 V',
        'Its capacitance drops automatically to 0.5 µF to protect itself',
      ],
      answer: 1,
    },
    explain:
      'A capacitor cannot self-limit voltage. At 400 V, the electric field inside the ceramic dielectric is four times its 100 V breakdown strength — an arc punches through and destroys the component. To survive 400 V, we must divide the voltage across multiple capacitors in series.',
    tryHint: 'Drag the Test Voltage slider past 100 V to see dielectric breakdown on the 3D capacitor.',
    challenge: {
      id: 'c_breakdown',
      text: 'Test the single capacitor past 100 V to observe breakdown, then bring it safely back ≤ 100 V.',
      done: 'Breakdown observed and returned to safe voltage.',
    },
  },
  {
    id: 'series',
    index: 1,
    folio: [4, 5],
    kicker: 'STEP 1 · SERIES NETWORKS',
    runningHead: 'Sharing the Voltage',
    title: 'Raising Breakdown in Series',
    shortTitle: 'Step 1: Series',
    figure: 'Figure 1.2 · Identical capacitors in series share the applied voltage equally',
    defaultState: { ns: 2, np: 1, vApplied: 400, topology: 'A' },
    lockControls: { ns: false, np: true, topology: true, voltage: false },
    explanation: [
      'When N_s identical capacitors sit in series, the same charge Q sits on every plate. Because V = Q / C, the total voltage splits evenly: each capacitor only sees V / N_s.',
      'Stacking capacitors in series multiplies the breakdown voltage by N_s — but it also divides the equivalent capacitance by N_s.',
    ],
    equation: {
      lhs: 'C_s = C₀ / N_s',
      rhs: 'V_br,s = N_s · V_br,0',
      sub: 'With N_s = 4:   V_br,s = 4 × 100 V = 400 V,   but   C_s = 2 µF / 4 = 0.5 µF',
    },
    keywords: [
      { term: 'Series connection', def: 'Components chained end-to-end; every capacitor carries the same charge Q.' },
      { term: 'Voltage division', def: 'Identical series capacitors divide total voltage equally: V_i = V_total / N_s.' },
      { term: 'Effective plate gap', def: 'Chaining N_s capacitors acts like multiplying dielectric thickness d by N_s, so C drops by 1/N_s.' },
    ],
    predict: {
      question: 'You wire 4 identical 2 µF (100 V) capacitors in series. What are the string’s breakdown voltage and capacitance?',
      options: [
        '400 V and 8 µF (both multiply by 4)',
        '400 V and 0.5 µF (voltage multiplies by 4, capacitance divides by 4)',
        '100 V and 0.5 µF (voltage stays 100 V, capacitance divides by 4)',
      ],
      answer: 1,
    },
    explain:
      'Using 1/C_s = 1/2 + 1/2 + 1/2 + 1/2 = 4/2 = 2 (µF)⁻¹, we get C_s = 0.5 µF. Meanwhile, 400 V divides into 100 V across each of the four capacitors, so the string survives 400 V. We solved the voltage constraint — but now our capacitance is only half of 1 µF!',
    tryHint: 'Increase Series count (N_s) until all capacitors survive 400 V with no red breakdown.',
    challenge: {
      id: 'c_series',
      text: 'Configure a series string that safely handles 400 V (V_cap ≤ 100 V).',
      done: 'Solved! 4 in series survives 400 V — yielding 0.5 µF.',
    },
  },
  {
    id: 'parallel',
    index: 2,
    folio: [6, 7],
    kicker: 'STEP 2 · PARALLEL BRANCHES',
    runningHead: 'Restoring Capacitance',
    title: 'Doubling Capacitance in Parallel',
    shortTitle: 'Step 2: Parallel',
    figure: 'Figure 1.3 · Parallel branches share the full voltage and add their charges',
    defaultState: { ns: 4, np: 1, vApplied: 400, topology: 'A' },
    lockControls: { ns: true, np: false, topology: true, voltage: false },
    explanation: [
      'Our 4-capacitor series string safely withstands 400 V, yet holds only 0.5 µF. To reach 1 µF without lowering the voltage rating, connect identical strings in parallel.',
      'Parallel branches span the exact same terminals, so every branch still faces 400 V — while their stored charges add: Q_total = N_p · Q_branch.',
    ],
    equation: {
      lhs: 'C_eq = N_p · C_s',
      rhs: 'V_br,eq = V_br,s = 400 V',
      sub: 'With N_p = 2 branches of 0.5 µF:   C_eq = 2 × 0.5 µF = 1.0 µF   at   400 V',
    },
    keywords: [
      { term: 'Parallel connection', def: 'Branches wired across the same two nodes; every branch sees the full supply voltage V.' },
      { term: 'Charge addition', def: 'Total charge is the sum of branch charges, so capacitances add directly: C_eq = C₁ + C₂.' },
      { term: 'Effective plate area', def: 'Placing branches in parallel acts like doubling plate area A while keeping gap d fixed.' },
    ],
    predict: {
      question: 'When you connect two 0.5 µF (400 V) series strings in parallel, what is the new breakdown voltage?',
      options: [
        '800 V — parallel branches double the breakdown rating',
        '400 V — each branch still spans the full supply voltage',
        '200 V — parallel branches halve the breakdown rating',
      ],
      answer: 1,
    },
    explain:
      'Parallel connections never increase breakdown voltage because every branch connects directly from the positive terminal to ground. Each 4-capacitor string still divides 400 V into 100 V per part, while the two parallel branches double the total capacitance from 0.5 µF to 1.0 µF.',
    tryHint: 'Increase Parallel branches (N_p) from 1 to 2 to hit 1.0 µF at 400 V.',
    challenge: {
      id: 'c_parallel',
      text: 'Add parallel branches to reach C_eq = 1.0 µF while keeping V_br = 400 V.',
      done: 'EX1-1 achieved! 2 parallel branches × 4 in series = 1 µF · 400 V.',
    },
  },
  {
    id: 'workbench',
    index: 3,
    folio: [8, 9],
    kicker: 'STEP 3 · BUILD & PROVE',
    runningHead: 'The EX1-1 Workbench',
    title: 'Eight Capacitors, Two Topologies',
    shortTitle: 'Step 3: Workbench',
    figure: 'Figure 1.4 · Interactive 3D circuit bench (Topology A vs. Cross-tied Topology B)',
    defaultState: { ns: 4, np: 2, vApplied: 400, topology: 'A' },
    lockControls: { ns: false, np: false, topology: false, voltage: false },
    explanation: [
      'Why does EX1-1 require at least 8 capacitors — no matter how clever your wiring? Energy conservation proves it in one line: one 2 µF, 100 V capacitor stores at most 10 mJ, while a 1 µF, 400 V capacitor stores 80 mJ.',
      'You can wire those 8 parts as Topology A (2 parallel branches of 4 in series) or Topology B (4 series stages of 2 in parallel). Both equal 1 µF and 400 V!',
    ],
    equation: {
      lhs: 'N_min = E_target / E₀',
      rhs: '80 mJ / 10 mJ = 8 capacitors',
      sub: 'E = ½ C V²   →   E₀ = ½(2 µF)(100 V)² = 10 mJ,   E_target = ½(1 µF)(400 V)² = 80 mJ',
    },
    keywords: [
      { term: 'Energy lower bound', def: 'Since total max stored energy cannot exceed N · E₀, you always need N ≥ E_target / E₀ = 8.' },
      { term: 'Topology A (2×4S)', def: 'Two independent 4-capacitor series strings connected in parallel at the outer terminals.' },
      { term: 'Topology B (4×2P)', def: 'Four parallel pairs wired in series (cross-tied midpoints). Identical ideally; better tolerance sharing in practice.' },
    ],
    predict: {
      question: 'Suppose you instead wire 2 capacitors in parallel first (making 4 µF, 100 V), then put 4 of those pairs in series (Topology B). What do you get?',
      options: [
        '1 µF and 400 V — mathematically equivalent to Topology A',
        '2 µF and 200 V — order of series and parallel changes the result',
        '0.5 µF and 400 V — half the capacitance of Topology A',
      ],
      answer: 0,
    },
    explain:
      'Each parallel pair is 2 + 2 = 4 µF rated at 100 V. Putting 4 such pairs in series gives C_eq = 4 µF / 4 = 1 µF and V_br = 4 × 100 V = 400 V. Both 8-capacitor diagrams are completely valid answers to EX1-1 — and cross-tying the midpoints (Topology B) even reduces voltage imbalance when real capacitors have ±10–20% tolerance!',
    tryHint: 'Toggle Topology A ↔ B, click any 3D capacitor to inspect its node voltages, or press Watch for the 5-step guided tour.',
    challenge: {
      id: 'c_workbench',
      text: 'Inspect both Topology A and Topology B at 400 V and verify the 1 µF · 400 V solution.',
      done: 'Both equivalent 8-capacitor topologies verified!',
    },
  },
  {
    id: 'solution',
    index: 4,
    folio: [10, 11],
    kicker: 'FINAL ANSWER · EX1-1',
    runningHead: 'Complete Solution & Quiz',
    title: 'Exam-Ready Answer & Check',
    shortTitle: 'Final Answer & Quiz',
    figure: 'Figure 1.5 · Verified 1 µF · 400 V capacitor bank ready for submission',
    defaultState: { ns: 4, np: 2, vApplied: 400, topology: 'B' },
    lockControls: { ns: false, np: false, topology: false, voltage: false },
    explanation: [
      'Final Answer: Combine 8 capacitors (2 µF, 100 V each) into 2 parallel branches of 4 capacitors in series — or equivalently 4 series stages of 2 capacitors in parallel.',
      'Lab reminder from Lecture 1: Never exceed breakdown voltage (耐圧), watch polarity (極性) if using electrolytic capacitors, and in real DC circuits add high-value balancing resistors across series stages so leakage mismatch cannot over-stress one capacitor.',
    ],
    equation: {
      lhs: 'C_eq = (2 / 4) × 2 µF = 1 µF',
      rhs: 'V_br = 4 × 100 V = 400 V',
      sub: 'Total components: N = 4 × 2 = 8 capacitors   |   Max stored energy: E = 80 mJ',
    },
    keywords: [
      { term: 'Polarity (極性)', def: 'Electrolytic caps (電解コンデンサ) fail violently if reversed; ceramic/film caps are non-polarized.' },
      { term: 'Balancing resistors', def: 'Large equal resistors (e.g. 1 MΩ) placed in parallel with each series stage in real DC circuits to equalize leakage currents.' },
      { term: 'Tolerance (J/K/M)', def: 'From Lecture 1 Slide 6: J = ±5%, K = ±10%, M = ±20%. Tolerance mismatch shifts series voltages!' },
    ],
    predict: null,
    explain: null,
    tryHint: 'Answer the 3 quick mastery questions below to stamp EX1-1 complete, or open Worked Notes for the full printable derivation.',
    challenge: {
      id: 'c_quiz',
      text: 'Score 3 / 3 on the EX1-1 mastery check.',
      done: 'Mastery check passed — EX1-1 stamped complete!',
    },
    quiz: [
      {
        q: '1. To raise a 100 V capacitor rating to 400 V, how many identical capacitors must be placed in series?',
        options: ['2 in series', '4 in series', '8 in series'],
        answer: 1,
        why: 'Breakdown voltages of identical capacitors add in series: N_s = 400 V / 100 V = 4.',
      },
      {
        q: '2. If instead you needed 1 µF at 300 V using 2 µF (100 V) parts, what minimum whole-number series/parallel grid works?',
        options: [
          '3 in series (gives 0.67 µF — cannot hit exact 1 µF with uniform parallel branches)',
          '3 in series × 2 in parallel (gives 1.33 µF, 300 V)',
          '6 in series × 3 in parallel (gives 1.0 µF, 600 V — 18 parts)',
        ],
        answer: 0,
        why: 'With N_s = 3, one string is 2/3 µF; 1 branch is 0.67 µF and 2 branches are 1.33 µF. To hit an exact 1 µF from 2 µF parts with a uniform grid you need N_p / N_s = 1/2, so N_s must be even (e.g. 4 in series × 2 in parallel = 1 µF, 400 V ≥ 300 V)!',
      },
      {
        q: '3. Using the energy formula E = ½ C V², why is 8 the absolute minimum number of 2 µF (100 V) capacitors for EX1-1?',
        options: [
          'Because capacitors only come in packs of 8',
          'Each part stores at most 10 mJ, while 1 µF at 400 V stores 80 mJ (80 / 10 = 8)',
          'Because parallel circuits always require an even square',
        ],
        answer: 1,
        why: 'E₀ = ½(2×10⁻⁶)(100²) = 10 mJ and E_target = ½(1×10⁻⁶)(400²) = 80 mJ, so any valid circuit must contain at least 80 / 10 = 8 capacitors.',
      },
    ],
  },
]);

/**
 * 5-step guided camera walkthrough ("Watch" button), mirroring Every Joule's
 * 5-shot scripted demonstration with bottom-capsule captions.
 */
export const WATCH_STEPS = Object.freeze([
  {
    spread: 0,
    state: { ns: 1, np: 1, vApplied: 160, topology: 'A' },
    camera: 'CLOSE',
    duration: 4.4,
    caption: '1 / 5 · One 2 µF (100 V) capacitor cannot survive 400 V — its dielectric arcs past 100 V.',
  },
  {
    spread: 1,
    state: { ns: 4, np: 1, vApplied: 400, topology: 'A' },
    camera: 'ANGLE',
    duration: 4.8,
    caption: '2 / 5 · Place 4 in series: 400 V splits to 100 V each (safe!), but C drops to 2 / 4 = 0.5 µF.',
  },
  {
    spread: 2,
    state: { ns: 4, np: 2, vApplied: 400, topology: 'A' },
    camera: 'HERO',
    duration: 4.8,
    caption: '3 / 5 · Put 2 identical strings in parallel: voltage stays 400 V and C doubles to 1.0 µF.',
  },
  {
    spread: 3,
    state: { ns: 4, np: 2, vApplied: 400, topology: 'B' },
    camera: 'TOP',
    duration: 4.6,
    caption: '4 / 5 · Cross-tied Topology B (4 series stages of 2 in parallel) is equally 1 µF · 400 V.',
  },
  {
    spread: 3,
    state: { ns: 4, np: 2, vApplied: 400, topology: 'A' },
    camera: 'READ',
    duration: 4.0,
    caption: '5 / 5 · Your turn: adjust N_s, N_p, voltage, or tap any 3D capacitor to inspect it.',
  },
]);
