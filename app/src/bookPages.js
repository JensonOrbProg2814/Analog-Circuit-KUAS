// High-DPI editorial textbook page renderer (Canvas2D -> Three.js CanvasTexture)
// + crisp ink SVG schematic generator for EX1-1 circuit diagrams.

import { COURSE, computeNetwork, formatEnergy, formatUf, formatVolts } from './lessonData.js';

const PAGE_W = 1024;
const PAGE_H = 1360;

function drawPaperBase(ctx, side) {
  // Warm book-paper gradient with subtle gutter shading toward the spine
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

  // Subtle paper fiber speckles (deterministic pseudo-random so pages never shimmer)
  ctx.fillStyle = 'rgba(105, 86, 60, 0.032)';
  let seed = side === 'left' ? 1337 : 4242;
  for (let i = 0; i < 650; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const x = (seed % PAGE_W);
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const y = (seed % PAGE_H);
    const r = 1 + (seed % 2);
    ctx.fillRect(x, y, r, r);
  }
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

function drawInkSchematicOnCanvas(ctx, x, y, w, h, net) {
  ctx.save();
  // Frame with subtle drafting border
  ctx.fillStyle = 'rgba(255, 252, 245, 0.72)';
  ctx.strokeStyle = 'rgba(28, 36, 51, 0.22)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();

  const padX = 56;
  const padY = 44;
  const leftBusX = x + padX;
  const rightBusX = x + w - padX;
  const innerW = rightBusX - leftBusX;
  const topY = y + padY + 14;
  const botY = y + h - padY - 12;
  const innerH = Math.max(40, botY - topY);

  const wireColor = net.isBroken ? '#b82435' : '#1c2433';
  const accentColor = net.isBroken ? '#c62839' : net.isTargetSolved ? '#1c8549' : '#273463';

  // Header label inside schematic box
  ctx.font = '600 19px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#9a3b2a';
  const topoLabel =
    net.topology === 'A'
      ? `LIVE SCHEMATIC · TOPOLOGY A (${net.np} parallel × ${net.ns} series)`
      : `LIVE SCHEMATIC · TOPOLOGY B (${net.ns} series × ${net.np} parallel)`;
  ctx.fillText(topoLabel, x + 22, y + 30);

  // Branch y positions
  const branchYs = [];
  if (net.np === 1) {
    branchYs.push((topY + botY) / 2);
  } else {
    for (let p = 0; p < net.np; p++) {
      branchYs.push(topY + (innerH * p) / (net.np - 1));
    }
  }

  const midY = (branchYs[0] + branchYs[branchYs.length - 1]) / 2;

  ctx.strokeStyle = wireColor;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';

  // Outer terminal leads (+ on left, - / GND on right)
  ctx.beginPath();
  ctx.moveTo(x + 22, midY);
  ctx.lineTo(leftBusX, midY);
  ctx.moveTo(rightBusX, midY);
  ctx.lineTo(x + w - 22, midY);
  ctx.stroke();

  // Vertical outer rails if np > 1
  if (net.np > 1) {
    ctx.beginPath();
    ctx.moveTo(leftBusX, branchYs[0]);
    ctx.lineTo(leftBusX, branchYs[branchYs.length - 1]);
    ctx.moveTo(rightBusX, branchYs[0]);
    ctx.lineTo(rightBusX, branchYs[branchYs.length - 1]);
    ctx.stroke();
  }

  // Terminal circles
  for (const [tx, sym] of [
    [x + 22, '+'],
    [x + w - 22, '−'],
  ]) {
    ctx.beginPath();
    ctx.arc(tx, midY, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#faf5e8';
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.font = '700 22px "Source Serif 4 Variable", Georgia, serif';
    ctx.fillStyle = accentColor;
    ctx.textAlign = 'center';
    ctx.fillText(sym, tx, midY - 14);
  }
  ctx.textAlign = 'left';

  // Draw each branch and series capacitors
  const stepX = innerW / net.ns;
  const plateGap = 11;
  const plateHalfH = net.np >= 3 ? 13 : 18;

  for (let p = 0; p < net.np; p++) {
    const by = branchYs[p];
    for (let s = 0; s < net.ns; s++) {
      const segStart = leftBusX + s * stepX;
      const segEnd = segStart + stepX;
      const cx = (segStart + segEnd) / 2;

      // Wire up to left plate & from right plate
      ctx.strokeStyle = wireColor;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(segStart, by);
      ctx.lineTo(cx - plateGap / 2, by);
      ctx.moveTo(cx + plateGap / 2, by);
      ctx.lineTo(segEnd, by);
      ctx.stroke();

      // Capacitor plates
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - plateGap / 2, by - plateHalfH);
      ctx.lineTo(cx - plateGap / 2, by + plateHalfH);
      ctx.moveTo(cx + plateGap / 2, by - plateHalfH);
      ctx.lineTo(cx + plateGap / 2, by + plateHalfH);
      ctx.stroke();

      // Subtle dielectric glow between plates
      ctx.fillStyle = net.isBroken
        ? 'rgba(198, 40, 57, 0.30)'
        : net.vApplied > 0
          ? 'rgba(21, 151, 179, 0.24)'
          : 'rgba(28, 36, 51, 0.06)';
      ctx.fillRect(cx - plateGap / 2 + 2, by - plateHalfH + 2, plateGap - 4, plateHalfH * 2 - 4);

      // Value label below top/bottom row
      if (net.np <= 2 || p === net.np - 1) {
        ctx.font = '500 15px "Source Serif 4 Variable", Georgia, serif';
        ctx.fillStyle = 'rgba(28, 36, 51, 0.72)';
        ctx.textAlign = 'center';
        ctx.fillText('2 µF', cx, by + plateHalfH + 18);
      }
    }
  }

  // Topology B cross-ties between stages
  if (net.topology === 'B' && net.np > 1 && net.ns > 1) {
    ctx.strokeStyle = '#9a3b2a';
    ctx.lineWidth = 2.4;
    for (let s = 1; s < net.ns; s++) {
      const nodeX = leftBusX + s * stepX;
      ctx.beginPath();
      ctx.moveTo(nodeX, branchYs[0]);
      ctx.lineTo(nodeX, branchYs[branchYs.length - 1]);
      ctx.stroke();

      // Junction dots
      for (const by of branchYs) {
        ctx.beginPath();
        ctx.arc(nodeX, by, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#9a3b2a';
        ctx.fill();
      }
    }
  }

  ctx.textAlign = 'left';

  // Rubber-stamp badge cleanly positioned in top-right header strip
  if (net.isTargetSolved && !net.isBroken) {
    ctx.save();
    ctx.translate(x + w - 116, y + 25);
    ctx.rotate(-0.03);
    ctx.fillStyle = 'rgba(28, 133, 73, 0.1)';
    ctx.strokeStyle = 'rgba(28, 133, 73, 0.85)';
    ctx.lineWidth = 2.4;
    roundRect(ctx, -96, -15, 192, 28, 6);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 15.5px "Source Serif 4 Variable", Georgia, serif';
    ctx.fillStyle = 'rgba(28, 133, 73, 0.95)';
    ctx.textAlign = 'center';
    ctx.fillText('SOLVED · 1 µF 400 V', 0, 4);
    ctx.restore();
  } else if (net.isBroken) {
    ctx.save();
    ctx.translate(x + w - 110, y + 25);
    ctx.rotate(0.03);
    ctx.fillStyle = 'rgba(198, 40, 57, 0.1)';
    ctx.strokeStyle = 'rgba(198, 40, 57, 0.9)';
    ctx.lineWidth = 2.4;
    roundRect(ctx, -90, -15, 180, 28, 6);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 15.5px "Source Serif 4 Variable", Georgia, serif';
    ctx.fillStyle = 'rgba(198, 40, 57, 0.95)';
    ctx.textAlign = 'center';
    ctx.fillText('BREAKDOWN! >100 V', 0, 4);
    ctx.restore();
  }

  ctx.restore();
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

/**
 * Paint the left-hand page of the open 3D book (text, equations, live schematic, handwritten margin notes).
 */
export function renderLeftPage(canvas, spread, net, completedMap) {
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  drawPaperBase(ctx, 'left');

  const padL = 82;
  const padR = 96;
  const contentW = PAGE_W - padL - padR;

  // Running head & top rule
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

  // Kicker & Main Title
  let y = 140;
  ctx.font = '700 21px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#9a3b2a';
  ctx.fillText(spread.kicker, padL, y);
  y += 58;

  ctx.font = '650 54px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#1c2433';
  y = wrapText(ctx, spread.title, padL, y, contentW, 60);
  y += 14;

  // Body paragraphs
  ctx.font = '400 28px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#1c2433';
  for (const para of spread.explanation) {
    y = wrapText(ctx, para, padL, y, contentW, 40);
    y += 18;
  }

  // Equation box (warm tinted editorial card)
  y += 4;
  const eqH = 128;
  ctx.fillStyle = 'rgba(154, 59, 42, 0.065)';
  ctx.strokeStyle = 'rgba(154, 59, 42, 0.28)';
  ctx.lineWidth = 2;
  roundRect(ctx, padL, y, contentW, eqH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = '600 32px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#1c2433';
  ctx.fillText(`${spread.equation.lhs}    |    ${spread.equation.rhs}`, padL + 24, y + 54);
  ctx.font = 'italic 400 22px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = 'rgba(28, 36, 51, 0.78)';
  ctx.fillText(spread.equation.sub, padL + 24, y + 98);
  y += eqH + 26;

  // Live Schematic Diagram drawn in ink directly on the page!
  const schH = 266;
  drawInkSchematicOnCanvas(ctx, padL, y, contentW, schH, net);
  y += schH + 28;

  // Handwritten margin calculation notes (Caveat Variable in indigo ink — iconic Every Joule touch!)
  ctx.font = '600 34px "Caveat Variable", cursive';
  ctx.fillStyle = '#273463';
  const note1 = `Live bench:  N_s = ${net.ns} in series,  N_p = ${net.np} parallel  (${net.totalCaps} caps total)`;
  const note2 = `C_eq = (${net.np} / ${net.ns}) × 2 µF = ${formatUf(net.cEq)}    ·    V_br = ${net.ns} × 100 V = ${net.vBreakdown} V`;
  const note3 = `At ${formatVolts(net.vApplied)}:  V_cap = ${formatVolts(net.vPerCap)} each  →  ${
    net.isBroken ? 'EXCEEDS 100 V 耐圧!' : 'Safe (≤ 100 V)'
  }`;
  const note4 = `Energy stored:  E = ½ C V² = ${formatEnergy(net.energyTotalMj)}   (max safe: ${formatEnergy(net.maxSafeEnergyMj)})`;

  ctx.fillText(note1, padL + 8, y);
  y += 40;
  ctx.fillText(note2, padL + 8, y);
  y += 40;
  ctx.fillStyle = net.isBroken ? '#c62839' : net.isTargetSolved ? '#1c8549' : '#273463';
  ctx.fillText(note3, padL + 8, y);
  y += 40;
  ctx.fillStyle = '#273463';
  ctx.fillText(note4, padL + 8, y);
  y += 42;

  // Bottom key terms footer strip
  const termY = Math.max(y + 4, PAGE_H - 122);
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
  const kwLine = spread.keywords.map((k) => k.term).join('  ·  ');
  ctx.fillText(kwLine, padL + 124, termY + 8);

  if (spread.challenge && completedMap?.[spread.challenge.id]) {
    ctx.font = '600 26px "Caveat Variable", cursive';
    ctx.fillStyle = '#1c8549';
    ctx.fillText(`✓ ${spread.challenge.done}`, padL, termY + 46);
  } else {
    ctx.font = 'italic 400 19px "Source Serif 4 Variable", Georgia, serif';
    ctx.fillStyle = 'rgba(28, 36, 51, 0.6)';
    ctx.fillText('KUAS · Analog Electronic Circuits · T. Imai & A. Castellazzi', padL, termY + 44);
  }
}

/**
 * Paint the right-hand figure plate underneath the 3D pop-up capacitor circuit.
 */
export function renderRightPage(canvas, spread, net) {
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  drawPaperBase(ctx, 'right');

  const padL = 92;
  const padR = 82;
  const contentW = PAGE_W - padL - padR;

  // Running head
  ctx.font = '600 20px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = 'rgba(28, 36, 51, 0.56)';
  ctx.fillText('EVERY FARAD · 3D FIGURE PLATE', padL, 74);
  ctx.textAlign = 'right';
  ctx.fillText(`p. ${spread.folio[1]}`, PAGE_W - padR, 74);
  ctx.textAlign = 'left';

  ctx.strokeStyle = 'rgba(28, 36, 51, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padL, 90);
  ctx.lineTo(PAGE_W - padR, 90);
  ctx.stroke();

  // Drafting plate frame where the 3D circuit sits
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

  // Subtle architectural corner ticks inside the drafting plate
  ctx.strokeStyle = 'rgba(154, 59, 42, 0.35)';
  ctx.lineWidth = 2;
  const tick = 18;
  const corners = [
    [plateX + 16, plateY + 16, 1, 1],
    [plateX + plateW - 16, plateY + 16, -1, 1],
    [plateX + 16, plateY + plateH - 16, 1, -1],
    [plateX + plateW - 16, plateY + plateH - 16, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * tick);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * tick, cy);
    ctx.stroke();
  }

  // Printed terminal annotations on left/right of the figure plate
  ctx.font = '700 28px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#9a3b2a';
  ctx.fillText(`+ V_in = ${formatVolts(net.vApplied)}`, plateX + 34, plateY + 56);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#273463';
  ctx.fillText('GND (0 V)', plateX + plateW - 34, plateY + 56);
  ctx.textAlign = 'left';

  // Target spec comparison bar printed at bottom of plate
  const barY = plateY + plateH - 102;
  ctx.fillStyle = net.isBroken
    ? 'rgba(198, 40, 57, 0.08)'
    : net.isTargetSolved
      ? 'rgba(28, 133, 73, 0.09)'
      : 'rgba(28, 36, 51, 0.045)';
  roundRect(ctx, plateX + 26, barY, plateW - 52, 74, 10);
  ctx.fill();

  ctx.font = '600 22px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = '#1c2433';
  ctx.fillText(
    `C_eq = ${formatUf(net.cEq)}  (target: 1 µF)       V_br = ${net.vBreakdown} V  (target: 400 V)`,
    plateX + 46,
    barY + 32
  );
  ctx.font = '500 17.5px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = net.isBroken ? '#c62839' : net.isTargetSolved ? '#1c8549' : 'rgba(28, 36, 51, 0.72)';
  const statusLine = net.isBroken
    ? `⚠ DIELECTRIC BREAKDOWN: ${formatVolts(net.vPerCap)}/cap exceeds 100 V rating!`
    : net.isTargetSolved
      ? `✓ EXACT EX1-1 MATCH: ${net.totalCaps} caps · ${formatVolts(net.vPerCap)}/cap · ${formatEnergy(net.maxSafeEnergyMj)} max`
      : `${net.totalCaps} caps active · ${formatVolts(net.vPerCap)} per 2 µF unit · Tap any 3D cap to inspect`;
  ctx.fillText(statusLine, plateX + 42, barY + 58);

  // Figure caption below drafting plate
  ctx.font = 'italic 400 24px "Source Serif 4 Variable", Georgia, serif';
  ctx.fillStyle = 'rgba(28, 36, 51, 0.8)';
  wrapText(ctx, spread.figure, padL, plateY + plateH + 46, contentW, 34);

  // Handwritten hint at very bottom
  ctx.font = '600 28px "Caveat Variable", cursive';
  ctx.fillStyle = '#273463';
  ctx.fillText(`Tip: Drag to orbit · Scroll to zoom · Click any capacitor for node voltages`, padL, PAGE_H - 64);
}

/**
 * Generate a crisp, exam-ready standalone SVG circuit diagram for either Topology A or B.
 */
export function renderSchematicSvg(ns = 4, np = 2, topology = 'A', vApplied = 400) {
  const net = computeNetwork(ns, np, vApplied, topology);
  const W = 540;
  const H = Math.max(185, 86 + np * 68);
  const leftBus = 82;
  const rightBus = W - 82;
  const innerW = rightBus - leftBus;
  const topY = 58;
  const botY = H - 52;
  const stepX = innerW / ns;

  const branchYs = [];
  if (np === 1) {
    branchYs.push((topY + botY) / 2);
  } else {
    for (let p = 0; p < np; p++) {
      branchYs.push(topY + ((botY - topY) * p) / (np - 1));
    }
  }
  const midY = (branchYs[0] + branchYs[branchYs.length - 1]) / 2;
  const stroke = net.isBroken ? '#c62839' : '#1c2433';
  const plate = net.isBroken ? '#c62839' : '#273463';

  let els = '';

  // Outer terminal leads
  els += `<line x1="28" y1="${midY}" x2="${leftBus}" y2="${midY}" stroke="${stroke}" stroke-width="2.4"/>`;
  els += `<line x1="${rightBus}" y1="${midY}" x2="${W - 28}" y2="${midY}" stroke="${stroke}" stroke-width="2.4"/>`;

  // Vertical outer rails
  if (np > 1) {
    els += `<line x1="${leftBus}" y1="${branchYs[0]}" x2="${leftBus}" y2="${branchYs[np - 1]}" stroke="${stroke}" stroke-width="2.4"/>`;
    els += `<line x1="${rightBus}" y1="${branchYs[0]}" x2="${rightBus}" y2="${branchYs[np - 1]}" stroke="${stroke}" stroke-width="2.4"/>`;
  }

  // Branches & capacitors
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

  // Cross-ties for Topology B
  if (topology === 'B' && np > 1 && ns > 1) {
    for (let s = 1; s < ns; s++) {
      const nx = leftBus + s * stepX;
      els += `<line x1="${nx}" y1="${branchYs[0]}" x2="${nx}" y2="${branchYs[np - 1]}" stroke="#9a3b2a" stroke-width="2"/>`;
      for (const by of branchYs) {
        els += `<circle cx="${nx}" cy="${by}" r="3.4" fill="#9a3b2a"/>`;
      }
    }
  }

  // Terminals
  els += `<circle cx="28" cy="${midY}" r="5" fill="#fbf6ea" stroke="#9a3b2a" stroke-width="2.2"/>`;
  els += `<text x="28" y="${midY - 12}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="13" fill="#9a3b2a">+ ${formatVolts(vApplied)}</text>`;
  els += `<circle cx="${W - 28}" cy="${midY}" r="5" fill="#fbf6ea" stroke="#273463" stroke-width="2.2"/>`;
  els += `<text x="${W - 28}" y="${midY - 12}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="13" fill="#273463">GND</text>`;

  // Summary caption
  const title =
    topology === 'A'
      ? `Topology A: ${np} parallel branches × ${ns} in series — C_eq = ${formatUf(net.cEq)}, V_br = ${net.vBreakdown} V`
      : `Topology B: ${ns} series stages × ${np} in parallel — C_eq = ${formatUf(net.cEq)}, V_br = ${net.vBreakdown} V`;
  els += `<text x="${W / 2}" y="${H - 12}" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="12.5" fill="#1c2433">${title}</text>`;

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title}">${els}</svg>`;
}
