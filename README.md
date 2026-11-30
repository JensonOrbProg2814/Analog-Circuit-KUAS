# Every Farad · KUAS Analog Electronic Circuits 3D Assignment Library

An interactive 3D textbook & bookshelf replicating [*Every Joule*](https://github.com/iamtechartist/every-joule-lesson1) for **KUAS Analog Electronic Circuits** (T. Imai & A. Castellazzi, Kyoto University of Advanced Science).

A sculpted **3D wooden bookcase** sits behind the open textbook — each cloth-bound volume on the shelf is an assignment that you can click to pull onto the study desk!

## Interactive Volumes on the Bookcase

| Volume | PDF Source | Topic | Solution Summary |
|---|---|---|---|
| **Vol. 1 · EX1-1** (Navy) | `AEC_week1_ex.pdf` | **Capacitor Breakdown Networks** | Combine **8 × (2 µF, 100 V)** caps as `2 || × 4 series` (Topology A) or `4 series × 2 ||` (Topology B) → **1 µF, 400 V** ($E = 80\text{ mJ} = 8 \times 10\text{ mJ}$). |
| **Vol. 2 · EX2-1** (Forest) | `AEC_week2_ex.pdf` | **Resistor Power Rating Networks** | Combine **4 × (50 Ω, ¼ W)** resistors in a **2 × 2 array** (`100 Ω || 100 Ω` or `25 Ω + 25 Ω`) → **50 Ω**, $0.125\text{ W}$/part, **1.0 W** total rating at $I = 0.1\text{ A}$. |
| **Vol. 3 · EX3-1** (Burgundy) | `AEC_week3_ex.pdf` | **AC Coupling & Superposition** | With $C = 47\ \mu\text{F}$, $R = 220\ \Omega$, $f = 1\text{ kHz}$: **$V_{i0} = 0\text{ V}$** (DC blocked) and **$V_{i1} = 1.9998\text{ V} \approx 2.00\text{ V}$** ($\phi = +0.88^\circ$, $f_c = 15.4\text{ Hz}$) + live $V_i(t)$ graph. |
| **Vol. 4 · EX8-1** (Plum) | `AEC_week8-1_ex.pdf` | **Common-Emitter Amplifier** | Including bias & collector resistors ($R_B = 1.67\text{ k}\Omega$, $R'_L = 2\text{ k}\Omega$, $Z_{ie} = 3\text{ k}\Omega$): **$A_i = -17.7$**, **$A_v = -66.0$**, **$Z_i = 1.07\text{ k}\Omega$**, **$Z_o = 4.00\text{ k}\Omega$** (3.70 kΩ w/ finite $r_c$). |

## Development & GitHub Pages

Root `index.html`, `teachers.html`, `sources.html`, `assets/`, and `audio/` are pre-built for direct static hosting on GitHub Pages from `main` `/`.

```bash
npm install
npm run dev    # local development server
npm run build  # rebuild static site to repository root
```
