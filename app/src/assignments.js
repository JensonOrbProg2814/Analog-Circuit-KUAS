// Multi-volume library data & physics engines for KUAS Analog Electronic Circuits:
//   Vol. 1 — EX1-1: Capacitor Breakdown Networks (AEC_week1_ex.pdf)
//   Vol. 2 — EX2-1: Resistor Power Rating Networks (AEC_week2_ex.pdf)
//   Vol. 3 — EX3-1: AC Coupling Capacitor & RC High-Pass Filter (AEC_week3_ex.pdf)

export const LIBRARY_META = Object.freeze({
  brand: 'Every Farad',
  course: 'Analog Electronic Circuits',
  institution: 'Kyoto University of Advanced Science (KUAS)',
  instructors: 'T. Imai and A. Castellazzi',
});

/* -------------------------------------------------------------------------- */
/*  Formatting helpers                                                        */
/* -------------------------------------------------------------------------- */

export function formatUf(val) {
  if (Math.abs(val - Math.round(val)) < 1e-6) return `${Math.round(val)} µF`;
  if (Math.abs(val * 10 - Math.round(val * 10)) < 1e-6) return `${val.toFixed(1)} µF`;
  return `${val.toFixed(2)} µF`;
}

export function formatVolts(val) {
  if (Math.abs(val) < 1e-4) return '0 V';
  if (Math.abs(val - Math.round(val)) < 0.01) return `${Math.round(val)} V`;
  if (Math.abs(val) < 10) return `${val.toFixed(3)} V`;
  return `${val.toFixed(1)} V`;
}

export function formatEnergy(mj) {
  if (mj >= 100) return `${mj.toFixed(0)} mJ`;
  if (mj >= 10) return `${mj.toFixed(1)} mJ`;
  return `${mj.toFixed(2)} mJ`;
}

export function formatOhms(val) {
  if (Math.abs(val - Math.round(val)) < 1e-4) return `${Math.round(val)} Ω`;
  if (val >= 100) return `${val.toFixed(1)} Ω`;
  return `${val.toFixed(2)} Ω`;
}

export function formatWatts(w) {
  if (w >= 1) return `${w.toFixed(2)} W`;
  if (w >= 0.01) return `${w.toFixed(3)} W`;
  return `${(w * 1000).toFixed(1)} mW`;
}

export function formatFreq(hz) {
  if (hz >= 1000) {
    const khz = hz / 1000;
    return Math.abs(khz - Math.round(khz)) < 0.01 ? `${Math.round(khz)} kHz` : `${khz.toFixed(2)} kHz`;
  }
  return hz >= 100 ? `${hz.toFixed(0)} Hz` : `${hz.toFixed(1)} Hz`;
}

/* -------------------------------------------------------------------------- */
/*  Physics Solvers                                                           */
/* -------------------------------------------------------------------------- */

/** EX1-1: Capacitor Series-Parallel Network (unit: 2 µF, 100 V -> target: 1 µF, 400 V) */
export function computeCapNetwork(ns, np, vApplied = 400, topology = 'A') {
  const C0 = 2;
  const Vbr0 = 100;
  const seriesCount = Math.max(1, Math.min(6, Math.round(ns)));
  const parallelCount = Math.max(1, Math.min(4, Math.round(np)));
  const voltage = Math.max(0, Math.min(500, Number(vApplied) || 0));

  const cSeriesBranch = C0 / seriesCount;
  const cEq = (parallelCount / seriesCount) * C0;
  const vBreakdown = seriesCount * Vbr0;
  const vPerCap = voltage / seriesCount;
  const stressRatio = vPerCap / Vbr0;
  const isBroken = vPerCap > Vbr0 + 1e-6;
  const isAtLimit = !isBroken && stressRatio >= 0.999;
  const isWarning = !isBroken && stressRatio >= 0.8;

  const qTotalUc = cEq * voltage;
  const qPerCapUc = C0 * vPerCap;
  const energyTotalMj = 0.5 * cEq * voltage * voltage * 1e-3;
  const energyPerCapMj = 0.5 * C0 * vPerCap * vPerCap * 1e-3;
  const maxSafeEnergyMj = 0.5 * cEq * vBreakdown * vBreakdown * 1e-3;
  const totalParts = seriesCount * parallelCount;

  const matchesCapacitance = Math.abs(cEq - 1.0) < 1e-6;
  const meetsVoltage = vBreakdown >= 400;
  const exactVoltage = vBreakdown === 400;
  const isTargetSolved = matchesCapacitance && exactVoltage;

  return {
    kind: 'ex1',
    ns: seriesCount,
    np: parallelCount,
    topology,
    vApplied: voltage,
    cSeriesBranch,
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
    totalCaps: totalParts,
    totalParts,
    matchesCapacitance,
    meetsVoltage,
    exactVoltage,
    isTargetSolved,
  };
}

/** EX2-1: Resistor Power Rating Network (unit: 50 Ω, 0.25 W -> target: 50 Ω at I = 0.1 A -> 0.5 W) */
export function computeResNetwork(ns, np, iTotalMa = 100, topology = 'A') {
  const R0 = 50;
  const Pmax0 = 0.25; // 1/4 W
  const seriesCount = Math.max(1, Math.min(4, Math.round(ns)));
  const parallelCount = Math.max(1, Math.min(4, Math.round(np)));
  const currentMa = Math.max(0, Math.min(200, Number(iTotalMa) || 0));
  const iTotal = currentMa / 1000; // A

  const rBranch = R0 * seriesCount;
  const rEq = (seriesCount / parallelCount) * R0;
  const iPerRes = iTotal / parallelCount;
  const vTotal = iTotal * rEq;
  const vPerRes = iPerRes * R0;
  const pPerRes = iPerRes * iPerRes * R0;
  const pTotal = iTotal * iTotal * rEq;
  const totalParts = seriesCount * parallelCount;
  const maxSafePowerW = totalParts * Pmax0;

  const stressRatio = pPerRes / Pmax0;
  const isBurned = pPerRes > Pmax0 + 1e-6;
  const isWarning = !isBurned && stressRatio >= 0.78;
  const matchesResistance = Math.abs(rEq - 50) < 1e-6;
  const isSafeAtTarget = !isBurned && maxSafePowerW >= 0.5;
  const isTargetSolved = matchesResistance && isSafeAtTarget && totalParts >= 4;
  const isMinSolved = isTargetSolved && totalParts === 4;

  return {
    kind: 'ex2',
    ns: seriesCount,
    np: parallelCount,
    topology,
    iTotalMa: currentMa,
    iTotal,
    rBranch,
    rEq,
    iPerRes,
    vTotal,
    vPerRes,
    pPerRes,
    pTotal,
    maxSafePowerW,
    stressRatio,
    isBroken: isBurned,
    isBurned,
    isWarning,
    totalParts,
    matchesResistance,
    isSafeAtTarget,
    isTargetSolved,
    isMinSolved,
  };
}

/** EX3-1: RC High-Pass / AC Coupling Stage (C = 47 µF, R = 220 Ω, V_o = 3 + 2 sin(2πft), f = 1 kHz) */
export function computeCoupling(freqHz = 1000, capUf = 47, mode = 'total') {
  const R = 220;
  const VdcIn = 3.0;
  const VacIn = 2.0;
  const f = Math.max(1, Math.min(10000, Number(freqHz) || 1000));
  const Cuf = Math.max(0.47, Math.min(470, Number(capUf) || 47));
  const C = Cuf * 1e-6;

  const omega = 2 * Math.PI * f;
  const xc = 1 / (omega * C);
  const zMag = Math.hypot(R, xc);
  const gainAc = R / zMag;
  const phaseRad = Math.atan2(xc, R);
  const phaseDeg = (phaseRad * 180) / Math.PI;
  const fcHz = 1 / (2 * Math.PI * R * C);

  const vi0 = 0; // DC is always blocked by series capacitor in steady state!
  const vi1 = mode === 'dc' ? 0 : VacIn * gainAc;
  const vDcShow = mode === 'ac' ? 0 : VdcIn;
  const vAcShow = mode === 'dc' ? 0 : VacIn;

  const isEx3Default = Math.abs(f - 1000) < 2 && Math.abs(Cuf - 47) < 0.2;

  return {
    kind: 'ex3',
    R,
    capUf: Cuf,
    freqHz: f,
    mode, // 'total' | 'dc' | 'ac'
    vDcIn: VdcIn,
    vAcIn: VacIn,
    vDcShow,
    vAcShow,
    omega,
    xc,
    zMag,
    gainAc,
    gainDb: 20 * Math.log10(Math.max(1e-6, gainAc)),
    phaseRad,
    phaseDeg,
    fcHz,
    vi0,
    vi1,
    isBroken: false,
    isTargetSolved: isEx3Default,
    isEx3Default,
  };
}

/* -------------------------------------------------------------------------- */
/*  Three Playable Assignment Volumes                                         */
/* -------------------------------------------------------------------------- */

export const BOOKS = Object.freeze([
  /* ============================ VOLUME 1: EX1-1 ============================ */
  {
    id: 'ex1',
    week: 1,
    code: 'EX1-1',
    pdf: 'AEC_week1_ex.pdf',
    title: 'Capacitor Networks',
    spineTitle: 'W1 · EX1-1  Capacitors',
    subtitle: '1 µF · 400 V from 2 µF · 100 V parts',
    coverHex: 0x263143,
    accentHex: '#263143',
    ribbonHex: 0x9a3b2a,
    problemStatement:
      'Suppose that you need a capacitor with a capacitance of 1 µF and a breakdown voltage of 400 V, but you don’t have one. Instead, you have a lot of 2-µF capacitors with a breakdown voltage of 100 V. What will you do? By combining several of these 2-µF capacitors, it is possible to create a circuit equivalent to a 1-µF capacitor with a breakdown voltage of 400 V. Find such a circuit and draw the circuit diagram.',
    spreads: [
      {
        id: 'ex1_problem',
        folio: [2, 3],
        kicker: 'WEEK 1 · EX1-1 PROBLEM BRIEF',
        runningHead: 'Vol. 1 · Capacitor Breakdown Networks',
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
          lhs: 'V_cap ≤ 100 V',
          rhs: 'Target: 1 µF · 400 V',
          sub: 'Unit part: C₀ = 2 µF, V_br = 100 V   →   Need 4× voltage rating & ½× capacitance',
        },
        keywords: [
          { term: 'Breakdown voltage (耐圧)' },
          { term: 'Absolute max rating (絶対最大定格)' },
          { term: 'Capacitance C = Q / V' },
        ],
        predict: {
          question: 'What happens if you connect one 2 µF (100 V) capacitor directly across a 400 V source?',
          options: [
            'It charges smoothly to 400 V and holds 4× normal charge',
            'Its dielectric breaks down once voltage exceeds 100 V',
            'Its capacitance drops automatically to 0.5 µF to protect itself',
          ],
          answer: 1,
        },
        explain:
          'At 400 V, the electric field inside the ceramic dielectric is four times its 100 V breakdown strength — an arc punches through and destroys the capacitor. To survive 400 V, we must divide voltage across series capacitors.',
        tryHint: 'Drag Test Voltage past 100 V to see dielectric breakdown, then lower back ≤ 100 V.',
        challenge: {
          id: 'ex1_c0',
          text: 'Push voltage past 100 V to witness breakdown, then return safely ≤ 100 V.',
          done: 'Breakdown observed and returned to safe rating.',
        },
      },
      {
        id: 'ex1_series',
        folio: [4, 5],
        kicker: 'STEP 1 · SERIES CONNECTION',
        runningHead: 'Vol. 1 · Sharing Voltage',
        title: 'Raising Breakdown in Series',
        shortTitle: 'Step 1: Series',
        figure: 'Figure 1.2 · Identical capacitors in series share the applied voltage equally',
        defaultState: { ns: 2, np: 1, vApplied: 400, topology: 'A' },
        lockControls: { ns: false, np: true, topology: true, voltage: false },
        explanation: [
          'When N_s identical capacitors sit in series, the same charge Q sits on every plate. Total voltage splits evenly: each capacitor only sees V / N_s.',
          'Stacking capacitors in series multiplies the breakdown voltage by N_s — but divides capacitance by N_s.',
        ],
        equation: {
          lhs: 'C_s = C₀ / N_s',
          rhs: 'V_br,s = N_s · V_br,0',
          sub: 'N_s = 400 / 100 = 4 in series   →   V_br = 400 V,  but  C_s = 2 / 4 = 0.5 µF',
        },
        keywords: [{ term: 'Series voltage division' }, { term: 'Same charge Q' }, { term: 'C_s = 0.5 µF' }],
        predict: {
          question: 'Four identical 2 µF (100 V) capacitors are wired in series. What are V_br and C_s?',
          options: [
            '400 V and 8 µF (both multiply by 4)',
            '400 V and 0.5 µF (voltage × 4, capacitance ÷ 4)',
            '100 V and 0.5 µF (voltage unchanged, capacitance ÷ 4)',
          ],
          answer: 1,
        },
        explain:
          '1/C_s = 4/(2 µF) ⇒ C_s = 0.5 µF, while 400 V divides into 100 V across each capacitor. Voltage is solved — now we need twice the capacitance!',
        tryHint: 'Increase Series count (N_s) until all capacitors survive 400 V with no red arcs.',
        challenge: {
          id: 'ex1_c1',
          text: 'Make the series string survive 400 V without breaking down.',
          done: '4 in series survives 400 V — yielding 0.5 µF.',
        },
      },
      {
        id: 'ex1_parallel',
        folio: [6, 7],
        kicker: 'STEP 2 · PARALLEL BRANCHES',
        runningHead: 'Vol. 1 · Restoring Capacitance',
        title: 'Doubling Capacitance in Parallel',
        shortTitle: 'Step 2: Parallel',
        figure: 'Figure 1.3 · Parallel branches see the full 400 V and add their charges',
        defaultState: { ns: 4, np: 1, vApplied: 400, topology: 'A' },
        lockControls: { ns: true, np: false, topology: true, voltage: false },
        explanation: [
          'Our 4-capacitor series string handles 400 V, yet holds only 0.5 µF. Connecting identical strings in parallel keeps V_br at 400 V while adding capacitance.',
          'Each branch spans the exact same terminals, so stored charges sum: Q_total = N_p · Q_branch.',
        ],
        equation: {
          lhs: 'C_eq = N_p · C_s',
          rhs: 'V_br,eq = 400 V',
          sub: 'N_p = 1.0 / 0.5 = 2 parallel branches   →   C_eq = 2 × 0.5 µF = 1.0 µF',
        },
        keywords: [{ term: 'Parallel charge addition' }, { term: 'Shared terminal voltage' }, { term: 'N = 8 parts' }],
        predict: {
          question: 'When two 0.5 µF (400 V) strings are wired in parallel, what is the new breakdown voltage?',
          options: [
            '800 V — parallel branches double breakdown voltage',
            '400 V — each branch still spans the full supply voltage',
            '200 V — parallel branches halve breakdown voltage',
          ],
          answer: 1,
        },
        explain:
          'Every parallel branch sees the full 400 V across its ends, so V_br stays 400 V while capacitance doubles from 0.5 µF to 1.0 µF.',
        tryHint: 'Increase Parallel branches (N_p) from 1 to 2 to hit 1.0 µF at 400 V.',
        challenge: {
          id: 'ex1_c2',
          text: 'Add parallel branches to reach C_eq = 1.0 µF at 400 V.',
          done: 'EX1-1 solved: 2 parallel × 4 series = 1 µF · 400 V!',
        },
      },
      {
        id: 'ex1_solution',
        folio: [8, 9],
        kicker: 'FINAL ANSWER · EX1-1 WORKBENCH',
        runningHead: 'Vol. 1 · Two Topologies & Energy Proof',
        title: 'Eight Capacitors, Verified',
        shortTitle: 'Answer & Quiz',
        figure: 'Figure 1.4 · Verified 8-capacitor bank (Topology A or Cross-tied Topology B)',
        defaultState: { ns: 4, np: 2, vApplied: 400, topology: 'A' },
        lockControls: { ns: false, np: false, topology: false, voltage: false },
        explanation: [
          'Final Answer: Combine 8 capacitors (2 µF, 100 V) as 2 parallel branches of 4 in series (Topology A) or 4 series stages of 2 in parallel (Topology B).',
          'Energy proof: E₀ = ½(2 µF)(100 V)² = 10 mJ per part, E_target = ½(1 µF)(400 V)² = 80 mJ ⇒ at least 80 / 10 = 8 parts are physically required.',
        ],
        equation: {
          lhs: 'N_min = 80 mJ / 10 mJ = 8',
          rhs: 'C_eq = 1 µF · V_br = 400 V',
          sub: 'Topology A (2×4S) ≡ Topology B (4×2P) — click any 3D cap to inspect node voltages',
        },
        keywords: [{ term: 'E = ½ C V² proof' }, { term: 'Topology A & B' }, { term: 'Balancing resistors' }],
        predict: null,
        explain: null,
        tryHint: 'Toggle Topology A ↔ B and complete the quick mastery check.',
        challenge: {
          id: 'ex1_c3',
          text: 'Score 2 / 2 on the EX1-1 mastery check.',
          done: 'EX1-1 stamped complete!',
        },
        quiz: [
          {
            q: '1. Why is 8 the absolute minimum number of 2 µF (100 V) capacitors for EX1-1?',
            options: [
              'Each holds max 10 mJ while 1 µF at 400 V stores 80 mJ (80/10 = 8)',
              'Capacitors can only be wired in powers of two',
              'Parallel branches always require 8 parts',
            ],
            answer: 0,
            why: 'Energy conservation bounds N ≥ E_target / E₀ = 80 mJ / 10 mJ = 8.',
          },
          {
            q: '2. If you put 2 caps in parallel first (4 µF, 100 V) and chain 4 pairs in series (Topology B), what do you get?',
            options: ['2 µF · 200 V', '1 µF · 400 V (equivalent to Topology A)', '0.5 µF · 400 V'],
            answer: 1,
            why: '4 µF / 4 = 1 µF and 4 × 100 V = 400 V — both 8-cap topologies are valid answers!',
          },
        ],
      },
    ],
    watchSteps: [
      { spread: 0, state: { ns: 1, np: 1, vApplied: 160, topology: 'A' }, camera: 'CLOSE', duration: 4.0, caption: '1/4 · One 2 µF (100 V) capacitor arcs past 100 V.' },
      { spread: 1, state: { ns: 4, np: 1, vApplied: 400, topology: 'A' }, camera: 'HERO', duration: 4.2, caption: '2/4 · 4 in series survives 400 V (100 V each), but C drops to 0.5 µF.' },
      { spread: 2, state: { ns: 4, np: 2, vApplied: 400, topology: 'A' }, camera: 'HERO', duration: 4.2, caption: '3/4 · 2 parallel strings restore 1.0 µF at 400 V (8 parts total).' },
      { spread: 3, state: { ns: 4, np: 2, vApplied: 400, topology: 'B' }, camera: 'READ', duration: 3.8, caption: '4/4 · Topology B (4×2P) gives the exact same 1 µF · 400 V answer.' },
    ],
  },

  /* ============================ VOLUME 2: EX2-1 ============================ */
  {
    id: 'ex2',
    week: 2,
    code: 'EX2-1',
    pdf: 'AEC_week2_ex.pdf',
    title: 'Resistor Power Rating',
    spineTitle: 'W2 · EX2-1  Resistors',
    subtitle: '50 Ω · 0.5 W from 50 Ω · ¼ W parts',
    coverHex: 0x234734,
    accentHex: '#234734',
    ribbonHex: 0xc8961e,
    problemStatement:
      'Suppose that you have to build a circuit which includes a 50 Ω resistor. When the circuit operates, a current of 0.1 A will flow through this resistor. Therefore, the power dissipation in this resistor will be 0.5 W. Also, suppose you don’t have such a resistor, but you have a lot of 50-Ω resistors with a power rating of 1/4 W which is less than 0.5 W. Therefore, you can’t use one of these 1/4-W resistors in your circuit even if the resistance is the desired value. What will you do?',
    spreads: [
      {
        id: 'ex2_problem',
        folio: [2, 3],
        kicker: 'WEEK 2 · EX2-1 PROBLEM BRIEF',
        runningHead: 'Vol. 2 · Resistor Power Rating',
        title: 'The Burning 50 Ω Resistor',
        shortTitle: 'EX2-1: The Problem',
        figure: 'Figure 2.1 · A single 50 Ω (¼ W) carbon-film resistor carrying 0.1 A (0.5 W — overheating!)',
        defaultState: { ns: 1, np: 1, iTotalMa: 100, topology: 'A' },
        lockControls: { ns: true, np: true, topology: true, current: false },
        explanation: [
          'A single 50 Ω resistor carrying I = 0.1 A dissipates P = I²R = (0.1)² × 50 = 0.5 W as heat.',
          'Common 1/4 W (0.25 W) resistors can only handle half that heat (定格電力 · Lecture 1 Slide 4). Exceeding 0.25 W burns the resistor — even though its resistance is already 50 Ω!',
        ],
        equation: {
          lhs: 'P = I² R = 0.5 W',
          rhs: 'P_rating = ¼ W = 0.25 W',
          sub: 'At I = 0.1 A (100 mA), a single 50 Ω · ¼ W resistor runs at 200% of its thermal limit!',
        },
        keywords: [{ term: 'Power rating (定格電力)' }, { term: 'Joule heating P = I²R' }, { term: 'Color code 50 Ω' }],
        predict: {
          question: 'Since 0.5 W is 2 × (0.25 W), can you solve EX2-1 using just TWO 50 Ω (¼ W) resistors?',
          options: [
            'Yes — 2 in parallel gives 50 Ω and 0.5 W rating',
            'Yes — 2 in series gives 50 Ω and 0.5 W rating',
            'No — 2 in series gives 100 Ω and 2 in parallel gives 25 Ω; neither equals 50 Ω!',
          ],
          answer: 2,
        },
        explain:
          'Power rating alone suggests 2 resistors, but two identical 50 Ω parts can only make 100 Ω (series) or 25 Ω (parallel). To keep R_eq = 50 Ω unchanged while spreading the heat, we must combine series AND parallel symmetrically!',
        tryHint: 'Slide Current down to ≤ 70 mA to cool the single resistor below 0.25 W, then return to 100 mA.',
        challenge: {
          id: 'ex2_c0',
          text: 'Find the max safe current for a single 50 Ω · ¼ W resistor (cool it below 0.25 W).',
          done: 'Safe limit found: I_max = √(0.25 / 50) ≈ 70.7 mA!',
        },
      },
      {
        id: 'ex2_square',
        folio: [4, 5],
        kicker: 'STEP 1 · PRESERVING RESISTANCE',
        runningHead: 'Vol. 2 · Symmetric Resistance Rule',
        title: 'Why You Need a Square Grid (N_s = N_p)',
        shortTitle: 'Step 1: Series + Parallel',
        figure: 'Figure 2.2 · Combining N_s in series with N_p in parallel yields R_eq = (N_s / N_p) R₀',
        defaultState: { ns: 2, np: 1, iTotalMa: 100, topology: 'A' },
        lockControls: { ns: false, np: false, topology: true, current: false },
        explanation: [
          'Putting N_s resistors of 50 Ω in series gives R_branch = 50 N_s Ω. Putting N_p such branches in parallel gives R_eq = (N_s / N_p) × 50 Ω.',
          'Therefore, to keep R_eq = 50 Ω exactly, the number of series resistors MUST equal the number of parallel branches: N_s = N_p!',
        ],
        equation: {
          lhs: 'R_eq = (N_s / N_p) R₀',
          rhs: 'R_eq = 50 Ω  ⇔  N_s = N_p',
          sub: 'Smallest multi-resistor solution: N_s = 2, N_p = 2  →  4 resistors total (2×2 array)',
        },
        keywords: [{ term: 'R_series = N_s R₀' }, { term: 'R_parallel = R_branch / N_p' }, { term: '2×2 square array' }],
        predict: {
          question: 'In a 2 × 2 array of 50 Ω resistors carrying 0.1 A total, how much current and power go into EACH resistor?',
          options: [
            '0.1 A and 0.5 W each',
            '0.05 A and 0.125 W (⅛ W) each — safely below ¼ W!',
            '0.05 A and 0.25 W (¼ W) each — right at the limit',
          ],
          answer: 1,
        },
        explain:
          'Current splits equally across the 2 parallel branches: I_res = 0.1 A / 2 = 0.05 A. Because power scales with I², each resistor dissipates P_res = (0.05)² × 50 = 0.125 W = ⅛ W — only HALF of its 0.25 W rating! Four resistors share 0.5 W (4 × 0.125 W = 0.5 W) and have a combined 1.0 W rating.',
        tryHint: 'Adjust N_s and N_p until R_eq = 50 Ω and every resistor runs cool (≤ 0.25 W) at 100 mA.',
        challenge: {
          id: 'ex2_c1',
          text: 'Build the minimum 50 Ω network that safely handles 100 mA (0.5 W).',
          done: 'EX2-1 solved: 2×2 array (4 resistors) = 50 Ω, 0.125 W each, 1.0 W rated!',
        },
      },
      {
        id: 'ex2_solution',
        folio: [6, 7],
        kicker: 'FINAL ANSWER · EX2-1 WORKBENCH',
        runningHead: 'Vol. 2 · Two Valid 4-Resistor Circuits',
        title: 'Four Resistors, 1 W Rated',
        shortTitle: 'Answer & Quiz',
        figure: 'Figure 2.3 · Verified 4-resistor 50 Ω bank (1.0 W capacity · 0.125 W per resistor)',
        defaultState: { ns: 2, np: 2, iTotalMa: 100, topology: 'A' },
        lockControls: { ns: false, np: false, topology: false, current: false },
        explanation: [
          'Final Answer: Combine 4 resistors (50 Ω, ¼ W each) in a 2 × 2 network — either 2 parallel branches of 2 in series (Topology A: 100 Ω || 100 Ω = 50 Ω) or 2 series stages of 2 in parallel (Topology B: 25 Ω + 25 Ω = 50 Ω).',
          'Each resistor carries 0.05 A and dissipates 0.125 W (½ of its ¼ W rating), giving a total power rating of 4 × ¼ W = 1.0 W — twice the required 0.5 W (healthy thermal safety margin!).',
        ],
        equation: {
          lhs: 'R_eq = 50 Ω  (4 parts)',
          rhs: 'P_res = 0.125 W ≤ 0.25 W',
          sub: 'Total rating = 4 × ¼ W = 1.0 W   |   Voltage drop = 0.1 A × 50 Ω = 5.0 V (2.5 V per resistor)',
        },
        keywords: [{ term: '100 Ω || 100 Ω = 50 Ω' }, { term: '25 Ω + 25 Ω = 50 Ω' }, { term: '2× thermal derating' }],
        predict: null,
        explain: null,
        tryHint: 'Toggle Topology A ↔ B, click any 3D resistor to inspect its current & heat, and complete the quiz.',
        challenge: {
          id: 'ex2_c2',
          text: 'Score 2 / 2 on the EX2-1 mastery check.',
          done: 'EX2-1 stamped complete!',
        },
        quiz: [
          {
            q: '1. What is the maximum total power rating of a 2 × 2 network made of 1/4 W resistors?',
            options: ['0.25 W', '0.50 W', '1.00 W (4 × 0.25 W)'],
            answer: 2,
            why: 'Because all 4 identical resistors share power equally, the network reaches its limit only when all 4 reach 0.25 W simultaneously: 4 × 0.25 W = 1.0 W.',
          },
          {
            q: '2. If current doubles from 0.1 A to 0.2 A through the 2 × 2 (50 Ω) network, will it survive?',
            options: [
              'Yes — power only doubles to 1.0 W',
              'No — P = I²R quadruples to 2.0 W (0.5 W per resistor > 0.25 W limit!)',
              'Yes — each resistor drops to 25 Ω',
            ],
            answer: 1,
            why: 'Power scales as I²! Doubling current quadruples total heat to (0.2)² × 50 = 2.0 W, or 0.5 W per resistor — you would need a 3 × 3 array (9 resistors, 2.25 W rating).',
          },
        ],
      },
    ],
    watchSteps: [
      { spread: 0, state: { ns: 1, np: 1, iTotalMa: 100, topology: 'A' }, camera: 'CLOSE', duration: 4.0, caption: '1/4 · One 50 Ω (¼ W) resistor at 0.1 A dissipates 0.5 W — overheating!' },
      { spread: 1, state: { ns: 2, np: 1, iTotalMa: 100, topology: 'A' }, camera: 'HERO', duration: 4.0, caption: '2/4 · 2 in series doubles resistance to 100 Ω — wrong value & still hot!' },
      { spread: 1, state: { ns: 2, np: 2, iTotalMa: 100, topology: 'A' }, camera: 'HERO', duration: 4.4, caption: '3/4 · 2×2 array restores 50 Ω and drops each resistor to a cool 0.125 W.' },
      { spread: 2, state: { ns: 2, np: 2, iTotalMa: 100, topology: 'B' }, camera: 'READ', duration: 3.8, caption: '4/4 · Topology B (25 Ω + 25 Ω) is equally 50 Ω rated for 1.0 W.' },
    ],
  },

  /* ============================ VOLUME 3: EX3-1 ============================ */
  {
    id: 'ex3',
    week: 3,
    code: 'EX3-1',
    pdf: 'AEC_week3_ex.pdf',
    title: 'AC Coupling & Superposition',
    spineTitle: 'W3 · EX3-1  AC Coupling',
    subtitle: 'C = 47 µF, R = 220 Ω · Find V_i0 & V_i1',
    coverHex: 0x7d2f28,
    accentHex: '#7d2f28',
    ribbonHex: 0x273463,
    problemStatement:
      'The output of Device 1 is connected to the input of Device 2 through a series capacitor C = 47 µF. Device 2 has input impedance R = 220 Ω (real) and Device 1’s output impedance is negligible. Given V_o = 3 + 2 sin(2πft) [V] at f = 1 kHz, express the input voltage as V_i = V_i0 + V_i1 sin(2πft + φ) [V], calculate V_i0 and V_i1 numerically, and draw the graph of V_i(t).',
    spreads: [
      {
        id: 'ex3_dc',
        folio: [2, 3],
        kicker: 'WEEK 3 · EX3-1 · STEP 1 (DC)',
        runningHead: 'Vol. 3 · Superposition: DC Blocking',
        title: 'Splitting DC & AC by Superposition',
        shortTitle: 'Step 1: DC Component',
        figure: 'Figure 3.1 · Device 1 → 47 µF coupling capacitor → Device 2 (220 Ω) with live 3D waveforms',
        defaultState: { freqHz: 1000, capUf: 47, mode: 'dc' },
        lockControls: { freq: true, cap: true, mode: false },
        explanation: [
          'Because C and R are linear, Superposition lets us solve the DC term (3 V, f = 0 Hz) and the AC term (2 sin(2πft), f = 1 kHz) separately, then add the results.',
          'At DC (f = 0), capacitive reactance X_C = 1 / (2π f C) → ∞. The capacitor is an open circuit: zero DC current flows through R, so V_i0 = 0 V!',
        ],
        equation: {
          lhs: 'X_C(0 Hz) = ∞ (open)',
          rhs: 'V_i0 = I_DC · R = 0 V',
          sub: 'All 3 V of DC bias is blocked across C — Device 2 sees zero DC offset!',
        },
        keywords: [{ term: 'Superposition' }, { term: 'DC blocking' }, { term: 'V_i0 = 0 V' }],
        predict: {
          question: 'When the 3 V DC component of V_o is applied alone (f = 0 Hz), what is the steady-state DC voltage V_i0 across R = 220 Ω?',
          options: [
            'V_i0 = 3.0 V (passes straight through)',
            'V_i0 = 1.5 V (splits equally between C and R)',
            'V_i0 = 0 V (the series capacitor blocks DC completely)',
          ],
          answer: 2,
        },
        explain:
          'In steady state, a capacitor blocks constant DC current (I_DC = C dV/dt = 0). By Ohm’s law across Device 2’s input resistor, V_i0 = 0 × 220 Ω = 0 V. All 3 V sits safely across the capacitor plates.',
        tryHint: 'Switch Superposition Mode between DC Only, AC Only, and Total (DC+AC) to watch the 3D waves.',
        challenge: {
          id: 'ex3_c0',
          text: 'Inspect DC Only mode and then switch to Total (DC+AC) to see the 3 V pedestal stripped off.',
          done: 'DC blocking verified: V_i0 = 0 V!',
        },
      },
      {
        id: 'ex3_ac',
        folio: [4, 5],
        kicker: 'WEEK 3 · EX3-1 · STEP 2 (AC)',
        runningHead: 'Vol. 3 · AC Reactance & Divider',
        title: 'Calculating V_i1 at f = 1 kHz',
        shortTitle: 'Step 2: AC Component',
        figure: 'Figure 3.2 · RC voltage divider at f = 1 kHz — try sweeping f down toward cutoff f_c = 15.4 Hz!',
        defaultState: { freqHz: 1000, capUf: 47, mode: 'ac' },
        lockControls: { freq: false, cap: false, mode: false },
        explanation: [
          'At f = 1 kHz, the 47 µF capacitor’s reactance is tiny: X_C = 1 / (2π · 1000 · 47×10⁻⁶) = 3.386 Ω — much smaller than R = 220 Ω!',
          'Using the RC impedance divider, |H| = R / √(R² + X_C²) = 220 / √(220² + 3.386²) = 0.99988, so V_i1 = 2 × 0.99988 = 1.9998 V ≈ 2.00 V.',
        ],
        equation: {
          lhs: 'X_C = 1 / (2π f C) = 3.39 Ω',
          rhs: 'V_i1 = 2 × 220 / √(220² + 3.39²) ≈ 2.00 V',
          sub: 'Exact: V_i1 = 1.9998 V   |   Phase lead: φ = arctan(X_C / R) = +0.88°   |   f_c = 15.4 Hz',
        },
        keywords: [{ term: 'Reactance X_C = 1/ωC' }, { term: 'Cutoff f_c = 1/(2πRC)' }, { term: 'V_i1 ≈ 2.00 V' }],
        predict: {
          question: 'Why does nearly 100% of the 1 kHz AC signal reach Device 2 (V_i1 ≈ 1.9998 V out of 2.0 V)?',
          options: [
            'Because R = 220 Ω is huge compared to X_C = 3.39 Ω (f = 1 kHz ≫ f_c = 15.4 Hz)',
            'Because capacitors amplify 1 kHz sine waves',
            'Because the 3 V DC offset boosts the AC amplitude',
          ],
          answer: 0,
        },
        explain:
          'At 1 kHz, X_C = 3.39 Ω is 65× smaller than R = 220 Ω, so C acts nearly like a short circuit for the AC signal while acting like an open circuit for DC. Sweep the Frequency slider down to ~15 Hz to watch the high-pass cutoff attenuate V_i1 to 1.41 V!',
        tryHint: 'Sweep Frequency down near f_c ≈ 15 Hz to watch attenuation & phase shift, then snap back to 1 kHz.',
        challenge: {
          id: 'ex3_c1',
          text: 'Sweep frequency below 30 Hz to observe high-pass attenuation, then return to 1 kHz.',
          done: 'High-pass cutoff behavior explored and verified at 1 kHz!',
        },
      },
      {
        id: 'ex3_solution',
        folio: [6, 7],
        kicker: 'FINAL ANSWER · EX3-1 & GRAPH',
        runningHead: 'Vol. 3 · Complete Answer & V_i(t) Graph',
        title: 'V_i0 = 0 V,  V_i1 ≈ 2.00 V',
        shortTitle: 'Answer, Graph & Quiz',
        figure: 'Figure 3.3 · Complete EX3-1 output: 3 V DC removed, 2 V 1 kHz sine wave preserved (+0.88°)',
        defaultState: { freqHz: 1000, capUf: 47, mode: 'total' },
        lockControls: { freq: false, cap: false, mode: false },
        explanation: [
          'Final Answer: V_i0 = 0 V and V_i1 = 1.9998 V ≈ 2.00 V (with phase lead φ = +0.88°). Thus V_i(t) ≈ 2.00 sin(2π · 1000t + 0.88°) [V].',
          'Graph of V_i(t): Whereas V_o(t) swings from +1 V to +5 V around a 3 V DC center, V_i(t) swings symmetrically from −2.00 V to +2.00 V around 0 V with period T = 1 ms!',
        ],
        equation: {
          lhs: 'V_i0 = 0 V',
          rhs: 'V_i1 = 1.9998 V ≈ 2.00 V',
          sub: 'V_i(t) ≈ 2.00 sin(2π · 1000 t + 0.88°) [V]   |   Period T = 1 / f = 1.0 ms',
        },
        keywords: [{ term: 'AC coupling' }, { term: 'Period T = 1 ms' }, { term: 'Swing −2 V to +2 V' }],
        predict: null,
        explain: null,
        tryHint: 'Inspect the drawn V_o(t) vs V_i(t) graph on the left page and finish the mastery check.',
        challenge: {
          id: 'ex3_c2',
          text: 'Score 2 / 2 on the EX3-1 mastery check.',
          done: 'EX3-1 stamped complete!',
        },
        quiz: [
          {
            q: '1. What is the peak-to-peak range of V_i(t) compared to V_o(t)?',
            options: [
              'V_o swings +1 V to +5 V; V_i swings −2 V to +2 V (same 4 Vpp, centered at 0 V)',
              'Both swing from +1 V to +5 V',
              'V_i swings from 0 V to +2 V only',
            ],
            answer: 0,
            why: 'The coupling capacitor removes the +3 V DC shift without attenuating the 1 kHz AC swing.',
          },
          {
            q: '2. If C were reduced 100× from 47 µF to 0.47 µF at f = 1 kHz, what would happen to V_i1?',
            options: [
              'Nothing — V_i1 stays 2.00 V',
              'X_C jumps to 338.6 Ω (> R = 220 Ω), dropping V_i1 to ~1.09 V with +57° phase lead',
              'V_i0 rises back to 3 V',
            ],
            answer: 1,
            why: 'Smaller C raises cutoff frequency f_c to 1.54 kHz (above 1 kHz!), attenuating the AC signal heavily.',
          },
        ],
      },
    ],
    watchSteps: [
      { spread: 0, state: { freqHz: 1000, capUf: 47, mode: 'dc' }, camera: 'HERO', duration: 4.0, caption: '1/4 · DC Superposition: 3 V DC is completely blocked by C → V_i0 = 0 V.' },
      { spread: 1, state: { freqHz: 1000, capUf: 47, mode: 'ac' }, camera: 'CLOSE', duration: 4.2, caption: '2/4 · AC at 1 kHz: X_C = 3.39 Ω ≪ 220 Ω, so V_i1 = 1.9998 V ≈ 2.00 V.' },
      { spread: 1, state: { freqHz: 15, capUf: 47, mode: 'ac' }, camera: 'HERO', duration: 4.2, caption: '3/4 · Near cutoff f_c = 15.4 Hz, X_C ≈ R and output drops to 70.7% (1.41 V).' },
      { spread: 2, state: { freqHz: 1000, capUf: 47, mode: 'total' }, camera: 'READ', duration: 4.0, caption: '4/4 · Total response at 1 kHz: 3 V DC removed, 2 V sine wave passes cleanly!' },
    ],
  },
]);

export function getBookById(id) {
  return BOOKS.find((b) => b.id === id) || BOOKS[0];
}

export function computeForBook(bookId, state) {
  if (bookId === 'ex2') {
    return computeResNetwork(state.ns, state.np, state.iTotalMa, state.topology);
  }
  if (bookId === 'ex3') {
    return computeCoupling(state.freqHz, state.capUf, state.mode);
  }
  return computeCapNetwork(state.ns, state.np, state.vApplied, state.topology);
}
