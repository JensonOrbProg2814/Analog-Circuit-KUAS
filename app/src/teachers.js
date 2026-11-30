import './docs.css';
import { BOOKS, LIBRARY_META } from './assignments.js';
import { renderCeAmpSvg, renderCouplingSvg, renderResistorSchematicSvg, renderSchematicSvg } from './bookPages.js';

const main = document.getElementById('main');

main.innerHTML = `
  <h1>Worked Solutions &amp; Teaching Notes (EX1–EX8)</h1>
  <p class="docLead">
    ${LIBRARY_META.institution} — ${LIBRARY_META.course}, Lectures 1, 2, 3 &amp; 8 (${LIBRARY_META.instructors}).
    Complete step-by-step derivations, drawn circuit diagrams, and waveform graphs for all four bookshelf volumes.
  </p>

  <section id="ex1">
    <h2>Volume 1 · EX1-1: Capacitor Breakdown Networks (AEC_week1_ex.pdf)</h2>
    <div class="callout"><strong>EX1-1:</strong> ${BOOKS[0].problemStatement}</div>
    <p>
      <strong>Step 1 (Series — meet 400 V breakdown 耐圧):</strong> Connecting <em>N<sub>s</sub></em> = 400 V / 100 V = <strong>4</strong>
      identical 2 µF capacitors in series divides 400 V into 100 V per capacitor, reducing the branch
      capacitance to <em>C<sub>s</sub></em> = 2 µF / 4 = <strong>0.5 µF</strong>.
    </p>
    <p>
      <strong>Step 2 (Parallel — restore 1 µF):</strong> Putting <em>N<sub>p</sub></em> = 1.0 µF / 0.5 µF = <strong>2</strong>
      such strings in parallel preserves <em>V<sub>br</sub></em> = 400 V while doubling capacitance to <strong>1.0 µF</strong>
      (<strong>8 capacitors total</strong>). Energy proof: <em>E</em><sub>0</sub> = ½(2 µF)(100 V)² = 10 mJ,
      <em>E</em><sub>target</sub> = 80 mJ ⇒ <em>N</em><sub>min</sub> = 8.
    </p>
    <div class="callout answer">
      <strong>Answer (EX1-1):</strong> 8 × (2 µF, 100 V) capacitors wired as <strong>2 parallel branches of 4 in series</strong>
      (Topology A) or <strong>4 series stages of 2 in parallel</strong> (Topology B).
    </div>
    <div class="svgWrap">${renderSchematicSvg(4, 2, 'A', 400)}</div>
    <div class="svgWrap">${renderSchematicSvg(4, 2, 'B', 400)}</div>
  </section>

  <section id="ex2">
    <h2>Volume 2 · EX2-1: Resistor Power Rating Networks (AEC_week2_ex.pdf)</h2>
    <div class="callout"><strong>EX2-1:</strong> ${BOOKS[1].problemStatement}</div>
    <p>
      <strong>Why 1 or 2 resistors fail:</strong> At <em>I</em> = 0.1 A, <em>P</em> = <em>I</em>²<em>R</em> = (0.1)² × 50 = <strong>0.5 W</strong> &gt; 0.25 W
      (burns a single ¼ W resistor). Two 50 Ω resistors give either 100 Ω (series) or 25 Ω (parallel) — neither equals 50 Ω!
    </p>
    <p>
      <strong>Symmetric square grid (<em>N<sub>s</sub></em> = <em>N<sub>p</sub></em>):</strong> For an <em>N<sub>s</sub></em> × <em>N<sub>p</sub></em> array of 50 Ω resistors,
      <em>R</em><sub>eq</sub> = (<em>N<sub>s</sub></em> / <em>N<sub>p</sub></em>) <em>R</em><sub>0</sub> = 50 Ω ⇔ <em>N<sub>s</sub></em> = <em>N<sub>p</sub></em>.
      The smallest multi-resistor solution is <strong>2 × 2 = 4 resistors</strong>:
    </p>
    <div class="eqBlock">
      I_res = 0.1 A / 2 = 0.05 A per branch   ⇒   P_res = (0.05)² × 50 Ω = 0.125 W (⅛ W ≤ ¼ W!)<br/>
      Combined rating: P_max = 4 × 0.25 W = 1.0 W (2× safety margin over 0.5 W)
    </div>
    <div class="callout answer">
      <strong>Answer (EX2-1):</strong> Combine <strong>4 × (50 Ω, ¼ W)</strong> resistors in a <strong>2 × 2 network</strong> —
      either 2 parallel branches of 2 in series (100 Ω || 100 Ω = 50 Ω) or 2 series stages of 2 in parallel (25 Ω + 25 Ω = 50 Ω).
    </div>
    <div class="svgWrap">${renderResistorSchematicSvg(2, 2, 'A', 100)}</div>
    <div class="svgWrap">${renderResistorSchematicSvg(2, 2, 'B', 100)}</div>
  </section>

  <section id="ex3">
    <h2>Volume 3 · EX3-1: AC Coupling Capacitor &amp; Superposition (AEC_week3_ex.pdf)</h2>
    <div class="callout"><strong>EX3-1:</strong> ${BOOKS[2].problemStatement}</div>
    <p>
      <strong>Step 1 — DC Component (<em>V<sub>i0</sub></em>, <em>f</em> = 0 Hz):</strong> By superposition, apply the 3 V DC source alone.
      At DC, <em>X<sub>C</sub></em> = 1 / (2π<em>fC</em>) → ∞ (open circuit), so <em>I</em><sub>DC</sub> = 0 and <strong><em>V<sub>i0</sub></em> = 0 V</strong>.
    </p>
    <p>
      <strong>Step 2 — AC Component (<em>V<sub>i1</sub></em>, <em>f</em> = 1 kHz):</strong>
    </p>
    <div class="eqBlock">
      X_C = 1 / (2π · 1000 · 47 × 10⁻⁶) = 3.386 Ω<br/>
      |H(jω)| = R / √(R² + X_C²) = 220 / √(220² + 3.386²) = 0.999882<br/>
      V_i1 = 2.0 × 0.999882 = 1.99976 V ≈ 2.00 V     |     φ = arctan(X_C / R) = +0.88°     |     f_c = 15.39 Hz
    </div>
    <div class="callout answer">
      <strong>Answer (EX3-1):</strong> <strong>V<sub>i0</sub> = 0 V</strong> and <strong>V<sub>i1</sub> = 1.9998 V ≈ 2.00 V</strong>.
      The input waveform is <strong>V<sub>i</sub>(t) ≈ 2.00 sin(2π · 1000t + 0.88°) [V]</strong>.
    </div>
    <div class="svgWrap">${renderCouplingSvg(1000, 47)}</div>
  </section>

  <section id="ex8">
    <h2>Volume 4 · EX8-1: Common-Emitter Amplifier Including Resistors (AEC_week8-1_ex.pdf)</h2>
    <div class="callout"><strong>EX8-1:</strong> ${BOOKS[3].problemStatement}</div>
    <p>
      <strong>Step 1 — Transistor &amp; External Parallel Reductions (Lecture 8, Slides 4–11):</strong>
      At midband AC frequencies, <em>V<sub>CC</sub></em> is AC ground, <em>C</em><sub>1</sub> and <em>C</em><sub>2</sub> are shorts,
      and <em>C<sub>E</sub></em> = 100 µF bypasses <em>R<sub>E</sub></em> = 1 kΩ to AC ground (<em>R<sub>E</sub></em> stabilizes DC bias 安定性).
    </p>
    <div class="eqBlock">
      β = α / (1 − α) = 0.99 / 0.01 = 99   (so 1 + β = 100)<br/>
      Z_ie = r_b + (1 + β) r_e = 400 + 100 × 26 = 3000 Ω = 3.00 kΩ<br/>
      R_B = R₁ || R₂ = (10 kΩ × 2 kΩ) / (10 kΩ + 2 kΩ) = 1.667 kΩ<br/>
      R′_L = R_C || R_L = (4 kΩ × 4 kΩ) / (4 kΩ + 4 kΩ) = 2.00 kΩ
    </div>
    <p><strong>Step 2 — Four Amplifier Metrics (Orange Box, Slide 11 Formulas):</strong></p>
    <div class="eqBlock">
      Z_i ≈ R_B || Z_ie = (1666.7 × 3000) / (1666.7 + 3000) = 1071.4 Ω ≈ 1.07 kΩ<br/>
      A_v ≈ −β R′_L / {r_b + (1 + β) r_e} = −(99 × 2000) / 3000 = −66.0<br/>
      A_i ≈ −[R_C / (R_C + R_L)] · [R_B / (R_B + Z_ie)] · β = −(0.5)(5/14)(99) = −17.68 ≈ −17.7<br/>
      Z_o ≈ R_C = 4.00 kΩ   (including finite Z_oe = (1 − α) r_c = 50 kΩ gives 50k || 4k = 3.70 kΩ)
    </div>
    <div class="callout answer">
      <strong>Answers (EX8-1):</strong>
      <strong>A<sub>i</sub> = −17.7</strong> (−17.68),
      <strong>A<sub>v</sub> = −66.0</strong>,
      <strong>Z<sub>i</sub> = 1.07 kΩ</strong> (1071 Ω),
      <strong>Z<sub>o</sub> = 4.00 kΩ</strong> (3.70 kΩ with finite <em>r<sub>c</sub></em>).
      Consistency check: <em>A<sub>i</sub></em> = <em>A<sub>v</sub></em>(<em>Z<sub>i</sub></em>/<em>R<sub>L</sub></em>) = (−66)(1071.4/4000) = −17.68 ✓
    </div>
    <div class="svgWrap">${renderCeAmpSvg(4000, 4000, 2000)}</div>
  </section>
`;
