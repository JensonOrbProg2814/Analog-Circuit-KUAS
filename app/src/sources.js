import './docs.css';
import { LIBRARY_META } from './assignments.js';

const main = document.getElementById('main');

main.innerHTML = `
  <h1>Sources, Equations &amp; Credits</h1>
  <p class="docLead">
    Course materials, governing equations, and CC0 assets behind the <em>Every Farad</em> 3D assignment library.
  </p>

  <section id="course-sources">
    <h2>1. Course Materials (${LIBRARY_META.institution})</h2>
    <table class="docTable">
      <thead>
        <tr><th>Ref</th><th>Document</th><th>Topic Covered</th></tr>
      </thead>
      <tbody>
        <tr><td><strong>W1</strong></td><td><code>AEC_week1_ex.pdf</code> &amp; <code>AEC_week1_m.pdf</code> (${LIBRARY_META.instructors})</td><td>EX1-1: 1 µF / 400 V capacitor network from 2 µF / 100 V parts; breakdown voltage (耐圧), polarity (極性), absolute max ratings.</td></tr>
        <tr><td><strong>W2</strong></td><td><code>AEC_week2_ex.pdf</code> (${LIBRARY_META.instructors})</td><td>EX2-1: 50 Ω / 0.5 W equivalent resistor network from 50 Ω / ¼ W resistors (2×2 array rated 1.0 W).</td></tr>
        <tr><td><strong>W3</strong></td><td><code>AEC_week3_ex.pdf</code> (${LIBRARY_META.instructors})</td><td>EX3-1: AC coupling capacitor (C = 47 µF, R = 220 Ω, f = 1 kHz), superposition of DC &amp; AC, and V_i(t) waveform graph.</td></tr>
        <tr><td><strong>W8</strong></td><td><code>AEC_week8-1_ex.pdf</code> &amp; <code>AEC_week8_m.pdf</code> (${LIBRARY_META.instructors})</td><td>EX8-1: Common-emitter amplifier including resistors (A_i, A_v, Z_i, Z_o), Blue Box vs. Orange Box model, and R_E thermal stability (安定性).</td></tr>
      </tbody>
    </table>
  </section>

  <section id="equations">
    <h2>2. Governing Equations Across Volumes 1–4</h2>
    <table class="docTable">
      <thead>
        <tr><th>Volume</th><th>Equation</th><th>Key Result</th></tr>
      </thead>
      <tbody>
        <tr><td>EX1-1</td><td>C_eq = (N_p / N_s) C₀,  V_br = N_s V_br,0,  E = ½CV²</td><td>N_s = 4, N_p = 2 (8 caps) → 1 µF, 400 V, 80 mJ</td></tr>
        <tr><td>EX2-1</td><td>R_eq = (N_s / N_p) R₀,  P = I²R,  P_max = N · P₀</td><td>N_s = 2, N_p = 2 (4 res) → 50 Ω, 0.125 W/res, 1.0 W rated</td></tr>
        <tr><td>EX3-1</td><td>X_C = 1/(2πfC),  |H| = R/√(R²+X_C²),  f_c = 1/(2πRC)</td><td>V_i0 = 0 V,  V_i1 = 1.9998 V ≈ 2.00 V,  φ = +0.88°,  f_c = 15.4 Hz</td></tr>
        <tr><td>EX8-1</td><td>Z_ie = r_b+(1+β)r_e, Z_i = R_B||Z_ie, A_v = −βR′_L/Z_ie, Z_o ≈ R_C</td><td>A_i = −17.7,  A_v = −66.0,  Z_i = 1.07 kΩ,  Z_o = 4.00 kΩ</td></tr>
      </tbody>
    </table>
  </section>

  <section id="audio-fonts">
    <h2>3. Audio &amp; Typography Credits</h2>
    <p>
      Sound effects in <code>audio/sfx.mp3</code> (book thud, page riffle, page turns, pen drawing, flap lift, rubber stamp)
      are CC0 1.0 Public Domain recordings originally curated by <em>Every Joule</em> (see <code>audio/CREDITS.md</code>).
      Typography uses <strong>Source Serif 4 Variable</strong> and <strong>Caveat Variable</strong>.
    </p>
  </section>
`;
