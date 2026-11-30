import './docs.css';
import { COURSE } from './lessonData.js';
import { renderSchematicSvg } from './bookPages.js';

const main = document.getElementById('main');

main.innerHTML = `
  <h1>EX1-1 · Worked Solution &amp; Teaching Notes</h1>
  <p class="docLead">
    ${COURSE.institution} — Analog Electronic Circuits, Lecture 1 (${COURSE.instructors}).
    Complete derivation, drawn circuit diagrams, energy lower-bound proof, and lab precautions.
  </p>

  <section id="problem">
    <h2>1. Problem Statement (${COURSE.sourcePdf})</h2>
    <div class="callout">
      <strong>EX1-1:</strong> ${COURSE.problemStatement}
    </div>
    <table class="docTable">
      <thead>
        <tr><th>Parameter</th><th>Available Capacitor</th><th>Required Equivalent</th></tr>
      </thead>
      <tbody>
        <tr><td>Capacitance</td><td>C₀ = 2 µF</td><td>C_eq = 1 µF</td></tr>
        <tr><td>Breakdown Voltage (耐圧)</td><td>V_br,0 = 100 V</td><td>V_br,eq = 400 V</td></tr>
        <tr><td>Max Stored Energy (½CV²)</td><td>E₀ = 10 mJ</td><td>E_target = 80 mJ</td></tr>
      </tbody>
    </table>
  </section>

  <section id="derivation">
    <h2>2. Step-by-Step Derivation</h2>

    <h3>Step 1 — Raise the breakdown voltage using a series connection</h3>
    <p>
      When <strong>N_s</strong> identical capacitors are connected in <strong>series</strong>, every capacitor
      carries the same charge <em>Q</em>, so the applied voltage divides equally across them
      (<em>V_cap = V_total / N_s</em>). To keep each capacitor at or below its 100 V breakdown limit when
      400 V is applied:
    </p>
    <div class="eqBlock">
      N_s = V_br,eq / V_br,0 = 400 V / 100 V = 4 capacitors in series
    </div>
    <p>
      However, placing 4 identical 2 µF capacitors in series reduces the capacitance of the branch:
    </p>
    <div class="eqBlock">
      1 / C_series = 1/2 + 1/2 + 1/2 + 1/2 = 4 / 2 (µF)⁻¹   ⇒   C_series = 2 µF / 4 = 0.5 µF
    </div>
    <p class="handNote">
      Result after Step 1: 4 capacitors in series give 0.5 µF rated at 400 V — right voltage, half the capacitance!
    </p>

    <h3>Step 2 — Restore the capacitance using parallel branches</h3>
    <p>
      When <strong>N_p</strong> identical branches are connected in <strong>parallel</strong>, every branch
      spans the exact same two terminals — so the breakdown voltage stays <strong>400 V</strong>, while their
      capacitances add:
    </p>
    <div class="eqBlock">
      C_eq = N_p × C_series = N_p × 0.5 µF = 1 µF   ⇒   N_p = 1 µF / 0.5 µF = 2 parallel branches
    </div>

    <div class="callout answer">
      <strong>Final Answer (EX1-1):</strong> Combine <strong>8 capacitors</strong> (2 µF, 100 V each) as
      <strong>2 parallel branches of 4 capacitors in series</strong> (Topology A) — or equivalently as
      <strong>4 series stages of 2 capacitors in parallel</strong> (Topology B). Both produce an exact
      equivalent capacitance of <strong>1 µF</strong> with a breakdown voltage of <strong>400 V</strong>.
    </div>
  </section>

  <section id="diagrams">
    <h2>3. Drawn Circuit Diagrams</h2>
    <p>Either of the two 8-capacitor circuits below is a complete, correct diagram for EX1-1:</p>

    <h3>Topology A — 2 Parallel Branches × 4 Capacitors in Series</h3>
    <div class="svgWrap">${renderSchematicSvg(4, 2, 'A', 400)}</div>

    <h3>Topology B — 4 Series Stages × 2 Capacitors in Parallel (Cross-Tied)</h3>
    <div class="svgWrap">${renderSchematicSvg(4, 2, 'B', 400)}</div>
    <p>
      Check for Topology B: each parallel pair has <em>C_pair = 2 µF + 2 µF = 4 µF</em> and <em>V_br = 100 V</em>.
      Four pairs in series give <em>C_eq = 4 µF / 4 = 1 µF</em> and <em>V_br = 4 × 100 V = 400 V</em>.
    </p>
  </section>

  <section id="energy">
    <h2>4. Energy Lower-Bound Proof (Why 8 Is the Minimum)</h2>
    <p>
      In the spirit of <em>Every Joule</em>, energy conservation proves immediately that no circuit can solve
      EX1-1 with fewer than 8 capacitors:
    </p>
    <div class="eqBlock">
      E₀ = ½ C₀ V_br,0² = ½ (2 × 10⁻⁶ F)(100 V)² = 0.01 J = 10 mJ per capacitor<br/>
      E_target = ½ C_eq V_br,eq² = ½ (1 × 10⁻⁶ F)(400 V)² = 0.08 J = 80 mJ required<br/>
      N_min = E_target / E₀ = 80 mJ / 10 mJ = 8 capacitors
    </div>
    <p class="handNote">
      Every single capacitor must run right at its 100 V limit to hit 80 mJ with only 8 parts!
    </p>
  </section>

  <section id="lecture-notes">
    <h2>5. Connection to KUAS Lecture 1 Slides &amp; Real-World Lab Notes</h2>
    <ul>
      <li><strong>Breakdown voltage (耐圧, <em>taiatsu</em> — Slide 7):</strong> Never exceed the rated voltage on the capacitor body, or the dielectric arcs and fails.</li>
      <li><strong>Absolute maximum rating (絶対最大定格 — Slide 10):</strong> 100 V is a hard limit not to be exceeded even instantaneously. In real hardware design, engineers derate (e.g., use 500–600 V total rating for a 400 V bus).</li>
      <li><strong>Tolerance &amp; voltage balancing (Slide 6):</strong> Ceramic capacitors have tolerances such as J (±5%), K (±10%), and M (±20%). Under DC, unequal leakage resistance and capacitance mismatch cause one series capacitor to take more than 100 V. Real high-voltage banks wire high-value equalizing (bleeder) resistors across each series stage, and cross-tying midpoints (Topology B) helps average tolerances.</li>
      <li><strong>Polarity (極性 — Slide 8):</strong> Non-polarized ceramic or film capacitors have no polarity restriction, whereas electrolytic capacitors (電解コンデンサ) must be oriented with anode (+) toward the higher-potential node or they will blow.</li>
    </ul>
  </section>
`;
