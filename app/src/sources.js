import './docs.css';
import { COURSE } from './lessonData.js';

const main = document.getElementById('main');

main.innerHTML = `
  <h1>Sources, Equations &amp; Credits</h1>
  <p class="docLead">
    Every course document, physical relation, and CC0 audio asset behind <em>Every Farad · EX1-1</em>.
  </p>

  <section id="course-sources">
    <h2>1. Course Materials</h2>
    <table class="docTable">
      <thead>
        <tr><th>Ref</th><th>Document</th><th>Key Content Used</th></tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>C1</strong></td>
          <td><code>${COURSE.sourcePdf}</code> — Analog Electronic Circuits, Lecture 1 Exercises (${COURSE.instructors}, ${COURSE.institution})</td>
          <td>Verbatim EX1-1 problem statement: target 1 µF / 400 V from 2 µF / 100 V capacitors.</td>
        </tr>
        <tr>
          <td><strong>C2</strong></td>
          <td><code>${COURSE.lecturePdf}</code> — Analog Electronic Circuits, Lecture 1 Course Overview (${COURSE.instructors}, ${COURSE.institution})</td>
          <td>Slide 6 (capacitor marking &amp; tolerance J/K/M), Slide 7 (breakdown voltage 耐圧 100 V ceramic disc), Slide 8 (electrolytic polarity 極性), Slide 9 (circuit symbols), Slide 10 (absolute maximum rating 絶対最大定格).</td>
        </tr>
        <tr>
          <td><strong>C3</strong></td>
          <td><em>Every Joule · Lesson 1: Energy stores</em> (<code>iamtechartist/every-joule-lesson1</code>)</td>
          <td>Open-book 3D aesthetic, Predict → Try → Explain → Challenge loop, ink-on-parchment palette, variable fonts, and CC0 sound sprite.</td>
        </tr>
      </tbody>
    </table>
  </section>

  <section id="equations">
    <h2>2. Governing Equations</h2>
    <table class="docTable">
      <thead>
        <tr><th>Law / Relation</th><th>Formula</th><th>Meaning in EX1-1</th></tr>
      </thead>
      <tbody>
        <tr><td>Charge–voltage relation</td><td>Q = C V</td><td>Identical series capacitors share Q, so V divides equally.</td></tr>
        <tr><td>Series capacitance</td><td>1 / C_s = Σ (1 / C_i) = N_s / C₀</td><td>4 × 2 µF in series gives C_s = 0.5 µF.</td></tr>
        <tr><td>Series breakdown voltage</td><td>V_br,s = N_s · V_br,0</td><td>4 × 100 V in series withstands 400 V (ideal identical parts).</td></tr>
        <tr><td>Parallel capacitance</td><td>C_p = Σ C_i = N_p · C_branch</td><td>2 × 0.5 µF branches in parallel give C_eq = 1.0 µF.</td></tr>
        <tr><td>Parallel breakdown voltage</td><td>V_br,p = min(V_br,branch)</td><td>Remains 400 V across both parallel branches.</td></tr>
        <tr><td>Electrostatic stored energy</td><td>E = ½ C V²</td><td>E₀ = 10 mJ per part, E_target = 80 mJ ⇒ minimum 8 parts.</td></tr>
      </tbody>
    </table>
  </section>

  <section id="audio-fonts">
    <h2>3. Audio &amp; Typography Credits</h2>
    <p>
      All sound effects in <code>audio/sfx.mp3</code> (page turns, pen drawing, flap lift, stamp, and taps) are
      CC0 1.0 Public Domain recordings originally packed in <code>every-joule-lesson1</code> (full table in
      <code>audio/CREDITS.md</code>). Typography uses <strong>Source Serif 4 Variable</strong> and
      <strong>Caveat Variable</strong> (SIL Open Font License).
    </p>
  </section>
`;
