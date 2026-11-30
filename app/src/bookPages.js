// High-DPI editorial textbook page renderer (Canvas2D -> Three.js CanvasTexture)
// + crisp ink SVG schematic & waveform graph generators for EX1-1, EX2-1, and EX3-1.

import {
  computeCapNetwork,
  computeCeAmp,
  computeCoupling,
  computeResNetwork,
  formatEnergy,
  formatFreq,
  formatOhms,
  formatUf,
  formatVolts,
  formatWatts,
} from './assignments.js';

const PAGE_W = 1024;
const PAGE_H = 1360;

function drawPaperBase(ctx, side) {
  const grad = ctx.createLinearGradient(0, 0, PAGE_W, 0);
  if (side === 'left') {
    grad.addColorStop(0, '#f3ebda');
    grad.addColorStop(0.12, '#faf5e8');
    grad.addColorStop(0.84, '#f8f2e4');
    grad.addColorStop(0.95, '#eae0ca');
    grad.addColorStop(1, '#d7cbb2');
  } else {
    grad.addColorStop(0, '#d7cbb2');
    grad.addColorStop(0.05, '#eae0ca');
    grad.addColorStop(0.16, '#f8f2e4');
    grad.addColorStop(0.88, '#faf5e8');
    grad.addColorStop(1, '#f3ebda');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  ctx.fillStyle = 'rgba(105, 86, 60, 0.032)';
  let seed = side === 'left' ? 1337 : 4242;
  for (let i = 0; i < 650; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const x = seed % PAGE_W;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const y = seed % PAGE_H;
    ctx.fillRect(x, y, 1 + (seed % 2), 1 + (seed % 2));
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(/\s+/);
  let line = '';
  let cy = y;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = words[i];
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, cy);
    cy += lineH;
  }
  return cy;
}

function drawStamp(ctx, cx, cy, text, color, bg) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.025);
  ctx.fillStyle = bg;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  roundRect(ctx, -104, -15, 208, 28, 6);
  ctx.fill();
  ctx.stroke();
  ctx.font = '700 15px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, 0, 4);
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/*  Left-page Live Diagrams (per volume kind: ex1, ex2, ex3)                  */
/* -------------------------------------------------------------------------- */

function drawArraySchematicOnCanvas(ctx, x, y, w, h, net) {
  const isRes = net.kind === 'ex2';
  ctx.save();
  ctx.fillStyle = 'rgba(255, 252, 245, 0.75)';
  ctx.strokeStyle = 'rgba(28, 36, 51, 0.22)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();

  const padX = 56;
  const leftBusX = x + padX;
  const rightBusX = x + w - padX;
  const innerW = rightBusX - leftBusX;
  const topY = y + 60;
  const botY = y + h - 42;
  const innerH = Math.max(40, botY - topY);

  const wireColor = net.isBroken ? '#b82435' : '#1c2433';
  const accentColor = net.isBroken ? '#c62839' : net.isTargetSolved ? '#1c8549' : '#273463';

  ctx.font = '600 18.5px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#9a3b2a';
  const topoLabel =
    net.topology === 'A'
      ? `LIVE SCHEMATIC · TOPOLOGY A (${net.np} parallel × ${net.ns} series)`
      : `LIVE SCHEMATIC · TOPOLOGY B (${net.ns} series × ${net.np} parallel)`;
  ctx.fillText(topoLabel, x + 22, y + 30);

  const branchYs = [];
  if (net.np === 1) branchYs.push((topY + botY) / 2);
  else {
    for (let p = 0; p < net.np; p++) {
      branchYs.push(topY + (innerH * p) / (net.np - 1));
    }
  }
  const midY = (branchYs[0] + branchYs[branchYs.length - 1]) / 2;

  ctx.strokeStyle = wireColor;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 22, midY);
  ctx.lineTo(leftBusX, midY);
  ctx.moveTo(rightBusX, midY);
  ctx.lineTo(x + w - 22, midY);
  if (net.np > 1) {
    ctx.moveTo(leftBusX, branchYs[0]);
    ctx.lineTo(leftBusX, branchYs[branchYs.length - 1]);
    ctx.moveTo(rightBusX, branchYs[0]);
    ctx.lineTo(rightBusX, branchYs[branchYs.length - 1]);
  }
  ctx.stroke();

  for (const [tx, sym] of [
    [x + 22, isRes ? 'I →' : '+'],
    [x + w - 22, isRes ? '→' : '−'],
  ]) {
    ctx.beginPath();
    ctx.arc(tx, midY, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#faf5e8';
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.font = '700 18px "Source Serif 4 Variable", Georgia, serif';
    ctx.fillStyle = accentColor;
    ctx.textAlign = 'center';
    ctx.fillText(sym, tx, midY - 14);
  }
  ctx.textAlign = 'left';

  const stepX = innerW / net.ns;

  for (let p = 0; p < net.np; p++) {
    const by = branchYs[p];
    for (let s = 0; s < net.ns; s++) {
      const sx = leftBusX + s * stepX;
      const ex = sx + stepX;
      const cx = (sx + ex) / 2;

      if (isRes) {
        // IEC standard rectangular resistor symbol (KUAS Lecture 1 Slide 9!)
        const rw = Math.min(54, stepX * 0.44);
        const rh = net.np >= 3 ? 16 : 22;
        ctx.strokeStyle = wireColor;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(sx, by);
        ctx.lineTo(cx - rw / 2, by);
        ctx.moveTo(cx + rw / 2, by);
        ctx.lineTo(ex, by);
        ctx.stroke();

        ctx.fillStyle = net.isBroken
          ? 'rgba(198, 40, 57, 0.20)'
          : net.isTargetSolved
            ? 'rgba(28, 133, 73, 0.12)'
            : '#fbf7ee';
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 3;
        ctx.fillRect(cx - rw / 2, by - rh / 2, rw, rh);
        ctx.strokeRect(cx - rw / 2, by - rh / 2, rw, rh);

        if (net.np <= 2 || p === net.np - 1) {
          ctx.font = '500 15px "Source Serif 4 Variable", Georgia, serif';
          ctx.fillStyle = 'rgba(28, 36, 51, 0.78)';
          ctx.textAlign = 'center';
          ctx.fillText('50 Ω', cx, by + rh / 2 + 18);
        }
      } else {
        const plateGap = 11;
        const plateHalfH = net.np >= 3 ? 13 : 18;
        ctx.strokeStyle = wireColor;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(sx, by);
        ctx.lineTo(cx - plateGap / 2, by);
        ctx.moveTo(cx + plateGap / 2, by);
        ctx.lineTo(ex, by);
        ctx.stroke();

        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - plateGap / 2, by - plateHalfH);
        ctx.lineTo(cx - plateGap / 2, by + plateHalfH);
        ctx.moveTo(cx + plateGap / 2, by - plateHalfH);
        ctx.lineTo(cx + plateGap / 2, by + plateHalfH);
        ctx.stroke();

        ctx.fillStyle = net.isBroken
          ? 'rgba(198, 40, 57, 0.28)'
          : net.vApplied > 0
            ? 'rgba(21, 151, 179, 0.22)'
            : 'rgba(28, 36, 51, 0.06)';
        ctx.fillRect(cx - plateGap / 2 + 2, by - plateHalfH + 2, plateGap - 4, plateHalfH * 2 - 4);

        if (net.np <= 2 || p === net.np - 1) {
          ctx.font = '500 15px "Source Serif 4 Variable", Georgia, serif';
          ctx.fillStyle = 'rgba(28, 36, 51, 0.74)';
          ctx.textAlign = 'center';
          ctx.fillText('2 µF', cx, by + plateHalfH + 18);
        }
      }
    }
  }

  if (net.topology === 'B' && net.np > 1 && net.ns > 1) {
    ctx.strokeStyle = isRes ? '#234734' : '#9a3b2a';
    ctx.lineWidth = 2.4;
    for (let s = 1; s < net.ns; s++) {
      const nodeX = leftBusX + s * stepX;
      ctx.beginPath();
      ctx.moveTo(nodeX, branchYs[0]);
      ctx.lineTo(nodeX, branchYs[branchYs.length - 1]);
      ctx.stroke();
      for (const by of branchYs) {
        ctx.beginPath();
        ctx.arc(nodeX, by, 4, 0, Math.PI * 2);
        ctx.fillStyle = isRes ? '#234734' : '#9a3b2a';
        ctx.fill();
      }
    }
  }

  ctx.textAlign = 'left';

  if (net.isTargetSolved && !net.isBroken) {
    drawStamp(
      ctx,
      x + w - 120,
      y + 25,
      isRes ? 'SOLVED · 50 Ω · 1 W' : 'SOLVED · 1 µF 400 V',
      'rgba(28, 133, 73, 0.94)',
      'rgba(28, 133, 73, 0.10)'
    );
  } else if (net.isBroken) {
    drawStamp(
      ctx,
      x + w - 118,
      y + 25,
      isRes ? 'OVERHEAT! >0.25 W' : 'BREAKDOWN! >100 V',
      'rgba(198, 40, 57, 0.95)',
      'rgba(198, 40, 57, 0.10)'
    );
  }

  ctx.restore();
}

function drawCouplingGraphOnCanvas(ctx, x, y, w, h, net) {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 252, 245, 0.78)';
  ctx.strokeStyle = 'rgba(28, 36, 51, 0.22)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();

  ctx.font = '600 18px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#9a3b2a';
  ctx.fillText(`WAVEFORM GRAPH · V_o(t) vs V_i(t)  [${net.mode.toUpperCase()} · ${formatFreq(net.freqHz)}]`, x + 20, y + 29);

  // Plot axes inside box: voltage from -3 V to +6 V
  const px = x + 64;
  const py = y + 48;
  const pw = w - 96;
  const ph = h - 82;

  const vMin = -3;
  const vMax = 6;
  const yOfV = (v) => py + ph - ((v - vMin) / (vMax - vMin)) * ph;

  // Horizontal voltage gridlines
  ctx.font = '500 14px "Source Serif 4 Variable", Georgia, serif';
  for (const gv of [-2, 0, 2, 3, 5]) {
    const gy = yOfV(gv);
    ctx.strokeStyle = gv === 0 ? 'rgba(28, 36, 51, 0.5)' : 'rgba(28, 36, 51, 0.12)';
    ctx.lineWidth = gv === 0 ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(px, gy);
    ctx.lineTo(px + pw, gy);
    ctx.stroke();

    ctx.fillStyle = 'rgba(28, 36, 51, 0.72)';
    ctx.textAlign = 'right';
    ctx.fillText(`${gv} V`, px - 8, gy + 5);
  }
  ctx.textAlign = 'left';

  // Plot 2 full cycles of V_o(t) (dashed terracotta) and V_i(t) (solid cyan-emerald)
  const samples = 140;

  // V_o(t)
  ctx.save();
  ctx.strokeStyle = '#b83a24';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const theta = u * Math.PI * 4;
    const v = net.vDcShow + net.vAcShow * Math.sin(theta);
    const sx = px + u * pw;
    const sy = yOfV(v);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();
  ctx.restore();

  // V_i(t)
  ctx.strokeStyle = '#0e8fa3';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const theta = u * Math.PI * 4;
    const v = net.vi0 + net.vi1 * Math.sin(theta + net.phaseRad);
    const sx = px + u * pw;
    const sy = yOfV(v);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  // Legend & time axis label
  const legY = y + h - 14;
  ctx.font = '600 15px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#b83a24';
  ctx.fillText('--- V_o(t) input (Device 1)', px, legY);
  ctx.fillStyle = '#0e8fa3';
  ctx.fillText('─── V_i(t) output (Device 2)', px + 230, legY);
  ctx.fillStyle = 'rgba(28, 36, 51, 0.65)';
  ctx.textAlign = 'right';
  const periodMs = (1000 / net.freqHz).toFixed(net.freqHz >= 100 ? 2 : 1);
  ctx.fillText(`2 cycles (T = ${periodMs} ms)`, px + pw, legY);
  ctx.textAlign = 'left';

  if (net.isEx3Default && net.mode === 'total') {
    drawStamp(
      ctx,
      x + w - 120,
      y + 25,
      'EX3-1 · 0 V / 2.00 V',
      'rgba(28, 133, 73, 0.94)',
      'rgba(28, 133, 73, 0.10)'
    );
  }

  ctx.restore();
}

function drawCeAmpSchematicOnCanvas(ctx, x, y, w, h, net) {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 252, 245, 0.78)';
  ctx.strokeStyle = 'rgba(28, 36, 51, 0.22)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();

  ctx.font = '600 18px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#9a3b2a';
  ctx.fillText('AC SMALL-SIGNAL EQUIVALENT · BLUE BOX (BJT) INSIDE ORANGE BOX', x + 20, y + 29);

  const topY = y + 84;
  const botY = y + h - 42;
  const xIn = x + 46;
  const xRb = x + 150;
  const xBlueL = x + 245;
  const xBlueR = x + 485;
  const xRc = x + 585;
  const xRl = x + w - 70;

  // Orange Box (amplifier including R_B and R_C)
  if (net.viewMode !== 'blue') {
    ctx.save();
    ctx.strokeStyle = '#d96b1f';
    ctx.fillStyle = 'rgba(217, 107, 31, 0.055)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 5]);
    roundRect(ctx, xRb - 52, y + 48, xRc - xRb + 104, h - 72, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Blue Box (bare BJT CE core)
  ctx.save();
  ctx.strokeStyle = '#1a8fd4';
  ctx.fillStyle = 'rgba(26, 143, 212, 0.08)';
  ctx.lineWidth = 2.8;
  roundRect(ctx, xBlueL, y + 66, xBlueR - xBlueL, botY - y - 54, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Horizontal signal & ground rails
  ctx.strokeStyle = '#1c2433';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(xIn, topY);
  ctx.lineTo(xBlueL, topY);
  ctx.moveTo(xBlueR, topY);
  ctx.lineTo(xRl, topY);
  ctx.moveTo(xIn, botY);
  ctx.lineTo(xRl, botY);
  ctx.stroke();

  // Shunt resistor helper
  const drawShuntR = (rx, label, sub, strokeCol) => {
    const midY = (topY + botY) / 2;
    const rh = 58;
    const rw = 24;
    ctx.strokeStyle = '#1c2433';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(rx, topY);
    ctx.lineTo(rx, midY - rh / 2);
    ctx.moveTo(rx, midY + rh / 2);
    ctx.lineTo(rx, botY);
    ctx.stroke();
    ctx.fillStyle = '#fbf7ee';
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.8;
    ctx.fillRect(rx - rw / 2, midY - rh / 2, rw, rh);
    ctx.strokeRect(rx - rw / 2, midY - rh / 2, rw, rh);

    ctx.font = '650 15.5px "Source Serif 4 Variable", Georgia, serif';
    ctx.fillStyle = strokeCol;
    ctx.textAlign = 'center';
    ctx.fillText(label, rx, midY - rh / 2 - 8);
    ctx.font = '500 13.5px "Source Serif 4 Variable", Georgia, serif';
    ctx.fillStyle = 'rgba(28, 36, 51, 0.78)';
    ctx.fillText(sub, rx, botY + 19);
  };

  drawShuntR(xRb, 'R_B', formatOhms(net.rB), net.viewMode === 'blue' ? 'rgba(28,36,51,0.3)' : '#9a3b2a');
  drawShuntR(xRc, 'R_C', formatOhms(net.rC), net.viewMode === 'blue' ? 'rgba(28,36,51,0.3)' : '#9a3b2a');
  drawShuntR(xRl, 'R_L', formatOhms(net.rL), '#273463');

  // Blue Box interior labels
  const bx = (xBlueL + xBlueR) / 2;
  ctx.textAlign = 'center';
  ctx.font = '700 20px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#126ca3';
  ctx.fillText('BJT Core (Blue Box)', bx, y + 106);
  ctx.font = '600 17px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#1c2433';
  ctx.fillText(`β = 99  ·  Z_ie = 3.00 kΩ`, bx, y + 138);
  ctx.fillText(`A_ie = −99  ·  Z_oe ≈ ∞`, bx, y + 168);

  // Input / Output terminal labels
  ctx.font = '700 16px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#c95f1e';
  ctx.fillText('v′_i  i′_1→', xIn + 14, topY - 12);
  ctx.fillStyle = '#149c68';
  ctx.fillText('→i′_2  v′_o', xRl - 10, topY - 12);
  ctx.textAlign = 'left';

  if (net.isEx8Default && net.viewMode === 'orange') {
    drawStamp(
      ctx,
      x + w - 120,
      y + 25,
      'EX8-1 · A_v = −66.0',
      'rgba(28, 133, 73, 0.94)',
      'rgba(28, 133, 73, 0.10)'
    );
  }

  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/*  Main Left & Right Textbook Page Painters                                  */
/* -------------------------------------------------------------------------- */

export function renderLeftPage(canvas, book, spread, net, completedMap) {
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  drawPaperBase(ctx, 'left');

  const padL = 82;
  const padR = 96;
  const contentW = PAGE_W - padL - padR;

  // Running head
  ctx.font = '600 20px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = 'rgba(28, 36, 51, 0.56)';
  ctx.fillText(spread.runningHead.toUpperCase(), padL, 74);
  ctx.textAlign = 'right';
  ctx.fillText(`p. ${spread.folio[0]}`, PAGE_W - padR, 74);
  ctx.textAlign = 'left';

  ctx.strokeStyle = 'rgba(28, 36, 51, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padL, 90);
  ctx.lineTo(PAGE_W - padR, 90);
  ctx.stroke();

  let y = 138;
  ctx.font = '700 21px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#9a3b2a';
  ctx.fillText(spread.kicker, padL, y);
  y += 56;

  ctx.font = '650 50px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#1c2433';
  y = wrapText(ctx, spread.title, padL, y, contentW, 56);
  y += 14;

  ctx.font = '400 27px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#1c2433';
  for (const para of spread.explanation) {
    y = wrapText(ctx, para, padL, y, contentW, 38);
    y += 16;
  }

  // Equation highlight card
  y += 4;
  const eqH = 122;
  ctx.fillStyle = 'rgba(154, 59, 42, 0.065)';
  ctx.strokeStyle = 'rgba(154, 59, 42, 0.28)';
  ctx.lineWidth = 2;
  roundRect(ctx, padL, y, contentW, eqH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = '600 29px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#1c2433';
  ctx.fillText(`${spread.equation.lhs}    |    ${spread.equation.rhs}`, padL + 22, y + 50);
  ctx.font = 'italic 400 21px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = 'rgba(28, 36, 51, 0.8)';
  ctx.fillText(spread.equation.sub, padL + 22, y + 92);
  y += eqH + 24;

  // Live diagram box
  const diagH = 264;
  if (net.kind === 'ex3') {
    drawCouplingGraphOnCanvas(ctx, padL, y, contentW, diagH, net);
  } else if (net.kind === 'ex8') {
    drawCeAmpSchematicOnCanvas(ctx, padL, y, contentW, diagH, net);
  } else {
    drawArraySchematicOnCanvas(ctx, padL, y, contentW, diagH, net);
  }
  y += diagH + 26;

  // Live handwritten indigo margin notes (Caveat Variable)
  ctx.font = '600 33px "Caveat Variable", cursive';
  let notes = [];
  if (net.kind === 'ex1') {
    notes = [
      { text: `Live bench:  N_s = ${net.ns} series,  N_p = ${net.np} parallel  (${net.totalParts} caps)`, col: '#273463' },
      { text: `C_eq = (${net.np}/${net.ns}) × 2 µF = ${formatUf(net.cEq)}   ·   V_br = ${net.vBreakdown} V`, col: '#273463' },
      {
        text: `At ${formatVolts(net.vApplied)}:  V_cap = ${formatVolts(net.vPerCap)} each  →  ${net.isBroken ? 'EXCEEDS 100 V 耐圧!' : 'Safe (≤ 100 V)'}`,
        col: net.isBroken ? '#c62839' : net.isTargetSolved ? '#1c8549' : '#273463',
      },
      { text: `Energy:  E = ½CV² = ${formatEnergy(net.energyTotalMj)}   (max safe: ${formatEnergy(net.maxSafeEnergyMj)})`, col: '#273463' },
    ];
  } else if (net.kind === 'ex2') {
    notes = [
      { text: `Live bench:  N_s = ${net.ns} series,  N_p = ${net.np} parallel  (${net.totalParts} resistors)`, col: '#273463' },
      { text: `R_eq = (${net.ns}/${net.np}) × 50 Ω = ${formatOhms(net.rEq)}   ·   Total rating = ${formatWatts(net.maxSafePowerW)}`, col: '#273463' },
      {
        text: `At I = ${net.iTotalMa} mA:  I_res = ${(net.iPerRes * 1000).toFixed(1)} mA  →  P_res = ${formatWatts(net.pPerRes)}  ${net.isBurned ? '(BURNED! >0.25 W)' : '(Cool ≤ ¼ W)'}`,
        col: net.isBurned ? '#c62839' : net.isTargetSolved ? '#1c8549' : '#273463',
      },
      { text: `Total heat P_tot = I²R_eq = ${formatWatts(net.pTotal)}   |   V_total = ${formatVolts(net.vTotal)}`, col: '#273463' },
    ];
  } else if (net.kind === 'ex3') {
    notes = [
      { text: `Superposition at f = ${formatFreq(net.freqHz)}, C = ${formatUf(net.capUf)}, R = 220 Ω:`, col: '#273463' },
      { text: `DC (f=0):  X_C = ∞ (open)  ⇒  V_i0 = 0 V   (3 V DC blocked!)`, col: '#1c8549' },
      { text: `AC:  X_C = 1/(2πfC) = ${formatOhms(net.xc)}  ⇒  |H| = ${(net.gainAc * 100).toFixed(2)}%`, col: '#273463' },
      { text: `V_i1 = 2 × |H| = ${net.vi1.toFixed(4)} V   ·   Phase φ = +${net.phaseDeg.toFixed(2)}°   ·   f_c = ${formatFreq(net.fcHz)}`, col: '#0e7c8f' },
    ];
  } else {
    notes = [
      { text: `R_B = 10k || ${formatOhms(net.r2)} = ${formatOhms(net.rB)}   ·   R′_L = ${formatOhms(net.rC)} || ${formatOhms(net.rL)} = ${formatOhms(net.rLPrime)}`, col: '#273463' },
      { text: `Z_i = R_B || 3.00 kΩ = ${formatOhms(net.zI)}   ·   A_v = −99 × R′_L / 3k = ${net.aV.toFixed(1)}`, col: '#1c8549' },
      { text: `A_i = −(${(net.loadCurrentFrac * 100).toFixed(0)}%)(${(net.baseCurrentFrac * 100).toFixed(1)}%)(99) = ${net.aI.toFixed(2)}`, col: '#563252' },
      { text: `Z_o ≈ R_C = ${formatOhms(net.zO)}   (with finite r_c = 5 MΩ: ${formatOhms(net.zOExact)})`, col: '#273463' },
    ];
  }

  for (const n of notes) {
    ctx.fillStyle = n.col;
    ctx.fillText(n.text, padL + 8, y);
    y += 39;
  }

  // Footer strip
  const termY = Math.max(y + 4, PAGE_H - 118);
  ctx.strokeStyle = 'rgba(28, 36, 51, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padL, termY - 18);
  ctx.lineTo(PAGE_W - padR, termY - 18);
  ctx.stroke();

  ctx.font = '600 18px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#9a3b2a';
  ctx.fillText('KEY TERMS:', padL, termY + 8);
  ctx.font = '400 19px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = 'rgba(28, 36, 51, 0.78)';
  ctx.fillText(spread.keywords.map((k) => k.term).join('  ·  '), padL + 124, termY + 8);

  if (spread.challenge && completedMap?.[spread.challenge.id]) {
    ctx.font = '600 26px "Caveat Variable", cursive';
    ctx.fillStyle = '#1c8549';
    ctx.fillText(`✓ ${spread.challenge.done}`, padL, termY + 46);
  } else {
    ctx.font = 'italic 400 18.5px "Source Serif 4 Variable", Georgia, serif';
    ctx.fillStyle = 'rgba(28, 36, 51, 0.6)';
    ctx.fillText(`KUAS · Analog Electronic Circuits · ${book.code} (${book.pdf})`, padL, termY + 44);
  }
}

export function renderRightPage(canvas, book, spread, net) {
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  drawPaperBase(ctx, 'right');

  const padL = 92;
  const padR = 82;
  const contentW = PAGE_W - padL - padR;

  ctx.font = '600 20px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = 'rgba(28, 36, 51, 0.56)';
  ctx.fillText(`${book.code} · 3D FIGURE PLATE`, padL, 74);
  ctx.textAlign = 'right';
  ctx.fillText(`p. ${spread.folio[1]}`, PAGE_W - padR, 74);
  ctx.textAlign = 'left';

  ctx.strokeStyle = 'rgba(28, 36, 51, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padL, 90);
  ctx.lineTo(PAGE_W - padR, 90);
  ctx.stroke();

  const plateX = padL;
  const plateY = 132;
  const plateW = contentW;
  const plateH = 980;

  ctx.fillStyle = 'rgba(255, 251, 241, 0.45)';
  ctx.strokeStyle = 'rgba(28, 36, 51, 0.22)';
  ctx.lineWidth = 2;
  roundRect(ctx, plateX, plateY, plateW, plateH, 16);
  ctx.fill();
  ctx.stroke();

  // Corner drafting ticks
  ctx.strokeStyle = 'rgba(154, 59, 42, 0.35)';
  ctx.lineWidth = 2;
  const tick = 18;
  for (const [cx, cy, dx, dy] of [
    [plateX + 16, plateY + 16, 1, 1],
    [plateX + plateW - 16, plateY + 16, -1, 1],
    [plateX + 16, plateY + plateH - 16, 1, -1],
    [plateX + plateW - 16, plateY + plateH - 16, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * tick);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * tick, cy);
    ctx.stroke();
  }

  // Top plate annotations
  ctx.font = '700 26px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#9a3b2a';
  if (net.kind === 'ex1') {
    ctx.fillText(`+ V_in = ${formatVolts(net.vApplied)}`, plateX + 34, plateY + 54);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#273463';
    ctx.fillText('GND (0 V)', plateX + plateW - 34, plateY + 54);
  } else if (net.kind === 'ex2') {
    ctx.fillText(`I_in = ${net.iTotalMa} mA →`, plateX + 34, plateY + 54);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#273463';
    ctx.fillText(`V_drop = ${formatVolts(net.vTotal)}`, plateX + plateW - 34, plateY + 54);
  } else if (net.kind === 'ex3') {
    ctx.fillText(`Device 1 · V_o(t)`, plateX + 34, plateY + 54);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0e7c8f';
    ctx.fillText(`Device 2 · V_i(t)`, plateX + plateW - 34, plateY + 54);
  } else {
    ctx.fillText(`Input · v′_i (Amber)`, plateX + 34, plateY + 54);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#149c68';
    ctx.fillText(`Output · v′_o (180° Inverted)`, plateX + plateW - 34, plateY + 54);
  }
  ctx.textAlign = 'left';

  // Bottom status bar inside drafting plate
  const barY = plateY + plateH - 102;
  ctx.fillStyle = net.isBroken
    ? 'rgba(198, 40, 57, 0.08)'
    : net.isTargetSolved
      ? 'rgba(28, 133, 73, 0.09)'
      : 'rgba(28, 36, 51, 0.045)';
  roundRect(ctx, plateX + 26, barY, plateW - 52, 74, 10);
  ctx.fill();

  let topLine = '';
  let subLine = '';
  if (net.kind === 'ex1') {
    topLine = `C_eq = ${formatUf(net.cEq)}  (target: 1 µF)     V_br = ${net.vBreakdown} V  (target: 400 V)`;
    subLine = net.isBroken
      ? `⚠ DIELECTRIC BREAKDOWN: ${formatVolts(net.vPerCap)}/cap exceeds 100 V rating!`
      : net.isTargetSolved
        ? `✓ EXACT EX1-1 MATCH: ${net.totalParts} caps · ${formatVolts(net.vPerCap)}/cap · ${formatEnergy(net.maxSafeEnergyMj)} max`
        : `${net.totalParts} caps active · ${formatVolts(net.vPerCap)} per 2 µF unit · Click any 3D cap`;
  } else if (net.kind === 'ex2') {
    topLine = `R_eq = ${formatOhms(net.rEq)}  (target: 50 Ω)     Rating = ${formatWatts(net.maxSafePowerW)}  (need ≥ 0.5 W)`;
    subLine = net.isBurned
      ? `⚠ OVERHEATING: ${formatWatts(net.pPerRes)} per resistor exceeds ¼ W (0.25 W) limit!`
      : net.isTargetSolved
        ? `✓ EX2-1 SOLVED: ${net.totalParts} resistors · ${formatWatts(net.pPerRes)} each (safe ≤ 0.25 W)`
        : `${net.totalParts} resistors · ${(net.iPerRes * 1000).toFixed(1)} mA each · Click any 3D resistor`;
  } else if (net.kind === 'ex3') {
    topLine = `V_i0 = 0 V (DC blocked)     V_i1 = ${net.vi1.toFixed(4)} V (AC @ ${formatFreq(net.freqHz)})`;
    subLine = `X_C = ${formatOhms(net.xc)} vs R = 220 Ω · Phase φ = +${net.phaseDeg.toFixed(2)}° · Cutoff f_c = ${formatFreq(net.fcHz)}`;
  } else {
    topLine = `A_i = ${net.activeAi.toFixed(2)}   |   A_v = ${net.activeAv.toFixed(1)}   |   Z_i = ${formatOhms(net.activeZi)}   |   Z_o = ${formatOhms(net.activeZo)}`;
    subLine =
      net.viewMode === 'blue'
        ? `Blue Box (Bare BJT): β = 99 · Z_ie = 3.00 kΩ · Toggle Orange Box to include R_B & R_C`
        : `Orange Box (With Resistors): R_B = ${formatOhms(net.rB)} · R′_L = ${formatOhms(net.rLPrime)} · Click any 3D part`;
  }

  ctx.font = '600 21px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#1c2433';
  ctx.fillText(topLine, plateX + 42, barY + 31);
  ctx.font = '500 17.5px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = net.isBroken ? '#c62839' : net.isTargetSolved ? '#1c8549' : 'rgba(28, 36, 51, 0.74)';
  ctx.fillText(subLine, plateX + 42, barY + 58);

  // Figure caption
  ctx.font = 'italic 400 23.5px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = 'rgba(28, 36, 51, 0.8)';
  wrapText(ctx, spread.figure, padL, plateY + plateH + 44, contentW, 33);

  ctx.font = '600 27px "Caveat Variable", cursive';
  ctx.fillStyle = '#273463';
  ctx.fillText('Tip: Click any book on the wooden shelf behind to switch assignments!', padL, PAGE_H - 64);
}

/* -------------------------------------------------------------------------- */
/*  Standalone SVG Generators for Modal & Worked Solutions Page               */
/* -------------------------------------------------------------------------- */

export function renderSchematicSvg(ns = 4, np = 2, topology = 'A', vApplied = 400) {
  const net = computeCapNetwork(ns, np, vApplied, topology);
  const W = 540;
  const H = Math.max(185, 86 + np * 68);
  const leftBus = 82;
  const rightBus = W - 82;
  const innerW = rightBus - leftBus;
  const topY = 58;
  const botY = H - 52;
  const stepX = innerW / ns;

  const branchYs = np === 1 ? [(topY + botY) / 2] : Array.from({ length: np }, (_, p) => topY + ((botY - topY) * p) / (np - 1));
  const midY = (branchYs[0] + branchYs[branchYs.length - 1]) / 2;
  const stroke = net.isBroken ? '#c62839' : '#1c2433';
  const plate = net.isBroken ? '#c62839' : '#273463';

  let els = `<line x1="28" y1="${midY}" x2="${leftBus}" y2="${midY}" stroke="${stroke}" stroke-width="2.4"/>`;
  els += `<line x1="${rightBus}" y1="${midY}" x2="${W - 28}" y2="${midY}" stroke="${stroke}" stroke-width="2.4"/>`;
  if (np > 1) {
    els += `<line x1="${leftBus}" y1="${branchYs[0]}" x2="${leftBus}" y2="${branchYs[np - 1]}" stroke="${stroke}" stroke-width="2.4"/>`;
    els += `<line x1="${rightBus}" y1="${branchYs[0]}" x2="${rightBus}" y2="${branchYs[np - 1]}" stroke="${stroke}" stroke-width="2.4"/>`;
  }
  const gap = 8;
  const ph = 14;
  for (let p = 0; p < np; p++) {
    const by = branchYs[p];
    for (let s = 0; s < ns; s++) {
      const sx = leftBus + s * stepX;
      const ex = sx + stepX;
      const cx = (sx + ex) / 2;
      els += `<line x1="${sx}" y1="${by}" x2="${cx - gap / 2}" y2="${by}" stroke="${stroke}" stroke-width="2.2"/>`;
      els += `<line x1="${cx + gap / 2}" y1="${by}" x2="${ex}" y2="${by}" stroke="${stroke}" stroke-width="2.2"/>`;
      els += `<line x1="${cx - gap / 2}" y1="${by - ph}" x2="${cx - gap / 2}" y2="${by + ph}" stroke="${plate}" stroke-width="3.2"/>`;
      els += `<line x1="${cx + gap / 2}" y1="${by - ph}" x2="${cx + gap / 2}" y2="${by + ph}" stroke="${plate}" stroke-width="3.2"/>`;
      els += `<text x="${cx}" y="${by + ph + 15}" text-anchor="middle" font-family="Georgia,serif" font-size="11.5" fill="#1c2433">2 µF</text>`;
      els += `<text x="${cx}" y="${by - ph - 6}" text-anchor="middle" font-family="Georgia,serif" font-size="10.5" fill="#9a3b2a">${formatVolts(net.vPerCap)}</text>`;
    }
  }
  if (topology === 'B' && np > 1 && ns > 1) {
    for (let s = 1; s < ns; s++) {
      const nx = leftBus + s * stepX;
      els += `<line x1="${nx}" y1="${branchYs[0]}" x2="${nx}" y2="${branchYs[np - 1]}" stroke="#9a3b2a" stroke-width="2"/>`;
      for (const by of branchYs) els += `<circle cx="${nx}" cy="${by}" r="3.4" fill="#9a3b2a"/>`;
    }
  }
  els += `<circle cx="28" cy="${midY}" r="5" fill="#fbf6ea" stroke="#9a3b2a" stroke-width="2.2"/>`;
  els += `<text x="28" y="${midY - 12}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="13" fill="#9a3b2a">+ ${formatVolts(vApplied)}</text>`;
  els += `<circle cx="${W - 28}" cy="${midY}" r="5" fill="#fbf6ea" stroke="#273463" stroke-width="2.2"/>`;
  els += `<text x="${W - 28}" y="${midY - 12}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="13" fill="#273463">GND</text>`;

  const title =
    topology === 'A'
      ? `EX1-1 Topology A: ${np} parallel × ${ns} series — C_eq = ${formatUf(net.cEq)}, V_br = ${net.vBreakdown} V`
      : `EX1-1 Topology B: ${ns} series × ${np} parallel — C_eq = ${formatUf(net.cEq)}, V_br = ${net.vBreakdown} V`;
  els += `<text x="${W / 2}" y="${H - 12}" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="12.5" fill="#1c2433">${title}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title}">${els}</svg>`;
}

export function renderResistorSchematicSvg(ns = 2, np = 2, topology = 'A', iTotalMa = 100) {
  const net = computeResNetwork(ns, np, iTotalMa, topology);
  const W = 540;
  const H = Math.max(185, 86 + np * 68);
  const leftBus = 88;
  const rightBus = W - 88;
  const innerW = rightBus - leftBus;
  const topY = 58;
  const botY = H - 52;
  const stepX = innerW / ns;

  const branchYs = np === 1 ? [(topY + botY) / 2] : Array.from({ length: np }, (_, p) => topY + ((botY - topY) * p) / (np - 1));
  const midY = (branchYs[0] + branchYs[branchYs.length - 1]) / 2;
  const stroke = net.isBurned ? '#c62839' : '#1c2433';
  const boxStroke = net.isBurned ? '#c62839' : '#234734';

  let els = `<line x1="28" y1="${midY}" x2="${leftBus}" y2="${midY}" stroke="${stroke}" stroke-width="2.4"/>`;
  els += `<line x1="${rightBus}" y1="${midY}" x2="${W - 28}" y2="${midY}" stroke="${stroke}" stroke-width="2.4"/>`;
  if (np > 1) {
    els += `<line x1="${leftBus}" y1="${branchYs[0]}" x2="${leftBus}" y2="${branchYs[np - 1]}" stroke="${stroke}" stroke-width="2.4"/>`;
    els += `<line x1="${rightBus}" y1="${branchYs[0]}" x2="${rightBus}" y2="${branchYs[np - 1]}" stroke="${stroke}" stroke-width="2.4"/>`;
  }
  for (let p = 0; p < np; p++) {
    const by = branchYs[p];
    for (let s = 0; s < ns; s++) {
      const sx = leftBus + s * stepX;
      const ex = sx + stepX;
      const cx = (sx + ex) / 2;
      const rw = Math.min(48, stepX * 0.44);
      const rh = 18;
      els += `<line x1="${sx}" y1="${by}" x2="${cx - rw / 2}" y2="${by}" stroke="${stroke}" stroke-width="2.2"/>`;
      els += `<line x1="${cx + rw / 2}" y1="${by}" x2="${ex}" y2="${by}" stroke="${stroke}" stroke-width="2.2"/>`;
      els += `<rect x="${cx - rw / 2}" y="${by - rh / 2}" width="${rw}" height="${rh}" fill="#fbf6ea" stroke="${boxStroke}" stroke-width="2.5"/>`;
      els += `<text x="${cx}" y="${by + rh / 2 + 14}" text-anchor="middle" font-family="Georgia,serif" font-size="11" fill="#1c2433">50 Ω (¼ W)</text>`;
      els += `<text x="${cx}" y="${by - rh / 2 - 6}" text-anchor="middle" font-family="Georgia,serif" font-size="10.5" fill="${net.isBurned ? '#c62839' : '#1c8549'}">${formatWatts(net.pPerRes)}</text>`;
    }
  }
  if (topology === 'B' && np > 1 && ns > 1) {
    for (let s = 1; s < ns; s++) {
      const nx = leftBus + s * stepX;
      els += `<line x1="${nx}" y1="${branchYs[0]}" x2="${nx}" y2="${branchYs[np - 1]}" stroke="#234734" stroke-width="2"/>`;
      for (const by of branchYs) els += `<circle cx="${nx}" cy="${by}" r="3.4" fill="#234734"/>`;
    }
  }
  els += `<text x="48" y="${midY - 11}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="12" fill="#9a3b2a">I = ${(iTotalMa / 1000).toFixed(2)} A →</text>`;
  const title =
    topology === 'A'
      ? `EX2-1 Topology A (${np}×${ns}S): R_eq = ${formatOhms(net.rEq)}, P_res = ${formatWatts(net.pPerRes)}, Rated ${formatWatts(net.maxSafePowerW)}`
      : `EX2-1 Topology B (${ns}×${np}P): R_eq = ${formatOhms(net.rEq)}, P_res = ${formatWatts(net.pPerRes)}, Rated ${formatWatts(net.maxSafePowerW)}`;
  els += `<text x="${W / 2}" y="${H - 12}" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="12" fill="#1c2433">${title}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title}">${els}</svg>`;
}

export function renderCouplingSvg(freqHz = 1000, capUf = 47) {
  const net = computeCoupling(freqHz, capUf, 'total');
  const W = 540;
  const H = 220;
  let els = '';

  // Top half: Equivalent RC circuit (Device 1 -> C -> R -> GND)
  els += `<rect x="24" y="24" width="110" height="74" rx="6" fill="#faf5e8" stroke="#1c2433" stroke-width="2"/>`;
  els += `<text x="79" y="56" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="13" fill="#1c2433">Device 1</text>`;
  els += `<text x="79" y="75" text-anchor="middle" font-family="Georgia,serif" font-size="11" fill="#9a3b2a">V_o = 3+2sin(ωt)</text>`;

  // Wires & Capacitor C
  els += `<line x1="134" y1="42" x2="238" y2="42" stroke="#1c2433" stroke-width="2.2"/>`;
  els += `<line x1="238" y1="26" x2="238" y2="58" stroke="#273463" stroke-width="3.2"/>`;
  els += `<line x1="248" y1="26" x2="248" y2="58" stroke="#273463" stroke-width="3.2"/>`;
  els += `<text x="243" y="20" text-anchor="middle" font-family="Georgia,serif" font-weight="600" font-size="12" fill="#273463">C = ${formatUf(capUf)}</text>`;
  els += `<line x1="248" y1="42" x2="365" y2="42" stroke="#1c2433" stroke-width="2.2"/>`;
  els += `<line x1="134" y1="84" x2="365" y2="84" stroke="#1c2433" stroke-width="2.2"/>`;

  // Device 2 box + Resistor R = 220 Ω
  els += `<rect x="336" y="20" width="176" height="84" rx="6" fill="rgba(21,151,179,0.06)" stroke="#1597b3" stroke-width="1.8" stroke-dasharray="5 3"/>`;
  els += `<line x1="365" y1="42" x2="365" y2="47" stroke="#1c2433" stroke-width="2.2"/>`;
  els += `<rect x="355" y="47" width="20" height="32" fill="#fbf6ea" stroke="#1597b3" stroke-width="2.4"/>`;
  els += `<line x1="365" y1="79" x2="365" y2="84" stroke="#1c2433" stroke-width="2.2"/>`;
  els += `<text x="444" y="54" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="13" fill="#1c2433">Device 2</text>`;
  els += `<text x="444" y="72" text-anchor="middle" font-family="Georgia,serif" font-size="11.5" fill="#0e7c8f">R = 220 Ω</text>`;
  els += `<text x="444" y="89" text-anchor="middle" font-family="Georgia,serif" font-size="11" fill="#1c8549">V_i ≈ ${formatVolts(net.vi1)} sin(ωt+φ)</text>`;

  // Bottom half: Clean V_o(t) vs V_i(t) plot
  const px = 64;
  const py = 122;
  const pw = W - 96;
  const ph = 74;
  const yOfV = (v) => py + ph - ((v + 3) / 9) * ph;
  els += `<line x1="${px}" y1="${yOfV(0)}" x2="${px + pw}" y2="${yOfV(0)}" stroke="rgba(28,36,51,0.45)" stroke-width="1.3"/>`;
  els += `<text x="${px - 8}" y="${yOfV(0) + 4}" text-anchor="end" font-family="Georgia,serif" font-size="10.5" fill="#1c2433">0 V</text>`;
  els += `<text x="${px - 8}" y="${yOfV(5) + 4}" text-anchor="end" font-family="Georgia,serif" font-size="10.5" fill="#9a3b2a">+5 V</text>`;
  els += `<text x="${px - 8}" y="${yOfV(-2) + 4}" text-anchor="end" font-family="Georgia,serif" font-size="10.5" fill="#0e7c8f">−2 V</text>`;

  let dVo = '';
  let dVi = '';
  for (let i = 0; i <= 100; i++) {
    const u = i / 100;
    const th = u * Math.PI * 4;
    const x = px + u * pw;
    dVo += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${yOfV(3 + 2 * Math.sin(th)).toFixed(1)} `;
    dVi += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${yOfV(net.vi1 * Math.sin(th + net.phaseRad)).toFixed(1)} `;
  }
  els += `<path d="${dVo}" fill="none" stroke="#b83a24" stroke-width="1.8" stroke-dasharray="5 3"/>`;
  els += `<path d="${dVi}" fill="none" stroke="#0e8fa3" stroke-width="2.4"/>`;
  els += `<text x="${W / 2}" y="${H - 6}" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="11.5" fill="#1c2433">EX3-1 at ${formatFreq(freqHz)}: V_i0 = 0 V, V_i1 = ${net.vi1.toFixed(4)} V, φ = +${net.phaseDeg.toFixed(2)}° (dashed = V_o, solid = V_i)</text>`;

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="EX3-1 RC coupling circuit and waveform graph">${els}</svg>`;
}

export function renderCeAmpSvg(rL = 4000, rC = 4000, r2 = 2000) {
  const net = computeCeAmp(rL, rC, r2, 'orange');
  const W = 540;
  const H = 215;
  let els = '';

  // Orange Box (Amplifier including R_B & R_C)
  els += `<rect x="86" y="24" width="328" height="148" rx="8" fill="rgba(217,107,31,0.06)" stroke="#d96b1f" stroke-width="2" stroke-dasharray="6 4"/>`;
  els += `<text x="250" y="17" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="11.5" fill="#d96b1f">Orange Box: A_i = ${net.aI.toFixed(2)}, A_v = ${net.aV.toFixed(1)}, Z_i = ${formatOhms(net.zI)}, Z_o = ${formatOhms(net.zO)}</text>`;

  // Blue Box (Bare BJT core)
  els += `<rect x="174" y="42" width="152" height="114" rx="6" fill="rgba(26,143,212,0.08)" stroke="#1a8fd4" stroke-width="2.2"/>`;
  els += `<text x="250" y="76" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="12.5" fill="#126ca3">Blue Box (BJT)</text>`;
  els += `<text x="250" y="96" text-anchor="middle" font-family="Georgia,serif" font-size="11" fill="#1c2433">β = 99 · Z_ie = 3.0 kΩ</text>`;
  els += `<text x="250" y="114" text-anchor="middle" font-family="Georgia,serif" font-size="11" fill="#1c2433">A_ie = −99 · Z_oe ≈ ∞</text>`;
  els += `<text x="250" y="136" text-anchor="middle" font-family="Georgia,serif" font-size="10.5" fill="#563252">(C_E shorts R_E to AC GND)</text>`;

  // Top signal rail & bottom ground rail
  els += `<line x1="34" y1="62" x2="174" y2="62" stroke="#1c2433" stroke-width="2.2"/>`;
  els += `<line x1="326" y1="62" x2="478" y2="62" stroke="#1c2433" stroke-width="2.2"/>`;
  els += `<line x1="34" y1="146" x2="478" y2="146" stroke="#1c2433" stroke-width="2.2"/>`;

  // Shunt resistors R_B, R_C, R_L
  const shunt = (rx, label, val, col) => {
    let s = `<line x1="${rx}" y1="62" x2="${rx}" y2="82" stroke="#1c2433" stroke-width="2"/>`;
    s += `<rect x="${rx - 10}" y="82" width="20" height="44" fill="#fbf6ea" stroke="${col}" stroke-width="2.2"/>`;
    s += `<line x1="${rx}" y1="126" x2="${rx}" y2="146" stroke="#1c2433" stroke-width="2"/>`;
    s += `<text x="${rx}" y="52" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="11.5" fill="${col}">${label}</text>`;
    s += `<text x="${rx}" y="162" text-anchor="middle" font-family="Georgia,serif" font-size="10.5" fill="#1c2433">${val}</text>`;
    return s;
  };
  els += shunt(126, 'R_B', formatOhms(net.rB), '#9a3b2a');
  els += shunt(374, 'R_C', formatOhms(net.rC), '#9a3b2a');
  els += shunt(478, 'R_L', formatOhms(net.rL), '#273463');

  // Input/Output port markers
  els += `<circle cx="34" cy="62" r="4.5" fill="#fbf6ea" stroke="#c95f1e" stroke-width="2"/>`;
  els += `<text x="50" y="54" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="11" fill="#c95f1e">v′_i</text>`;
  els += `<text x="434" y="54" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="11" fill="#149c68">v′_o (${net.aV.toFixed(0)}×)</text>`;

  els += `<text x="${W / 2}" y="${H - 8}" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="11.5" fill="#1c2433">EX8-1 Midband Equivalent: R_B = R₁||R₂ = ${formatOhms(net.rB)}, R′_L = R_C||R_L = ${formatOhms(net.rLPrime)}, Z_i = ${formatOhms(net.zI)}, Z_o ≈ ${formatOhms(net.zO)}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="EX8-1 common-emitter small-signal equivalent circuit">${els}</svg>`;
}
