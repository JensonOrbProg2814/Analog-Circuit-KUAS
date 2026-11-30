# Every Farad · Analog Electronic Circuits · Lecture 1 (EX1-1)

An interactive 3D open-book lesson replicating the pedagogical design and visual craft of [*Every Joule*](https://github.com/iamtechartist/every-joule-lesson1) for **KUAS Analog Electronic Circuits — Lecture 1, Exercise EX1-1** (T. Imai & A. Castellazzi, Kyoto University of Advanced Science).

## Problem Statement (`AEC_week1_ex.pdf` · EX1-1)

> Suppose that you need a capacitor with a capacitance of **1 µF** and a breakdown voltage of **400 V**, but you don't have one. Instead, you have a lot of **2-µF** capacitors with a breakdown voltage of **100 V**. What will you do? By combining several of these 2-µF capacitors, it is possible to create a circuit equivalent to a 1-µF capacitor with a breakdown voltage of 400 V. Find such a circuit and draw the circuit diagram.

## Solution Summary

1. **Meet the 400 V breakdown voltage (耐圧) in series:**
   - $N_s = 400\ \text{V} / 100\ \text{V} = 4$ identical capacitors in series.
   - Branch capacitance becomes $C_{\text{series}} = 2\ \mu\text{F} / 4 = 0.5\ \mu\text{F}$ at $400\ \text{V}$.
2. **Restore 1 µF capacitance in parallel:**
   - $N_p = 1\ \mu\text{F} / 0.5\ \mu\text{F} = 2$ parallel branches.
   - Combined network has $C_{\text{eq}} = 2 \times 0.5\ \mu\text{F} = 1\ \mu\text{F}$ and $V_{\text{br,eq}} = 400\ \text{V}$ using **8 capacitors**.
3. **Two equivalent valid circuit topologies:**
   - **Topology A:** 2 parallel branches × 4 capacitors in series.
   - **Topology B:** 4 series stages × 2 capacitors in parallel (cross-tied midpoints).
4. **Energy lower-bound proof:**
   - Single part max energy: $E_0 = \frac{1}{2}(2\ \mu\text{F})(100\ \text{V})^2 = 10\ \text{mJ}$.
   - Target max energy: $E_{\text{target}} = \frac{1}{2}(1\ \mu\text{F})(400\ \text{V})^2 = 80\ \text{mJ} \implies N_{\min} = 80/10 = 8$ capacitors.

## Interactive 3D Textbook Features

- **5 Guided Textbook Spreads:** *The 400 V Dilemma* → *Raising Breakdown in Series* → *Doubling Capacitance in Parallel* → *Eight Capacitors, Two Topologies (Workbench)* → *Exam-Ready Answer & Mastery Quiz*.
- **3D Pop-Up Ceramic Disc Capacitors (Three.js):** Live dielectric stress gauges, animated charge flow, breakdown sparks when $V_{\text{cap}} > 100\ \text{V}$, and click-to-inspect node voltages.
- **Predict → Try → Explain → Challenge Loop:** Interactive predictions, liftable Explain flaps, live handwritten margin math (`Caveat Variable`), rubber-stamped challenge completion, and a 5-step **Watch** guided camera tour.
- **Companion Pages:** Printable worked derivation & SVG schematics (`teachers.html`) and course sources & equations (`sources.html`).

## Development & Deployment

The root `index.html`, `teachers.html`, `sources.html`, `assets/`, and `audio/` are pre-built for immediate static hosting (e.g., GitHub Pages from `main` `/`).

```bash
npm install
npm run dev    # local development server
npm run build  # rebuild static site to repository root
```
