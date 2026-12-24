// Lightweight 60fps 3D Quaternion Renderer for Grocery Packages, Barcodes & Laser Effects
(function (global) {
  // Laser scanner target direction: facing viewer (+Z) & slightly up (+Y) toward upright bi-optic laser tower
  const TARGET_NORMAL = normalize3([0, 0.18, 0.9837]);
  const LIGHT_DIR = normalize3([-0.35, -0.55, 0.76]);

  function normalize3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }

  function dot3(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function quatNormalize(q) {
    const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
  }

  function quatMul(a, b) {
    const [aw, ax, ay, az] = a;
    const [bw, bx, by, bz] = b;
    return [
      aw * bw - ax * bx - ay * by - az * bz,
      aw * bx + ax * bw + ay * bz - az * by,
      aw * by - ax * bz + ay * bw + az * bx,
      aw * bz + ax * by - ay * bx + az * bw
    ];
  }

  function quatFromAxisAngle(axis, rad) {
    const half = rad * 0.5;
    const s = Math.sin(half);
    return [Math.cos(half), axis[0] * s, axis[1] * s, axis[2] * s];
  }

  function quatRotateVec(q, v) {
    const [w, x, y, z] = q;
    const [vx, vy, vz] = v;
    const tx = 2 * (y * vz - z * vy);
    const ty = 2 * (z * vx - x * vz);
    const tz = 2 * (x * vy - y * vx);
    return [
      vx + w * tx + (y * tz - z * ty),
      vy + w * ty + (z * tx - x * tz),
      vz + w * tz + (x * ty - y * tx)
    ];
  }

  // Face normals for box/pillow faces: 0:front(+Z), 1:back(-Z), 2:right(+X), 3:left(-X), 4:top(-Y), 5:bottom(+Y)
  // Note: Canvas +Y is downward, so top is -Y and bottom is +Y in local space
  const BOX_FACE_NORMALS = [
    [0, 0, 1],
    [0, 0, -1],
    [1, 0, 0],
    [-1, 0, 0],
    [0, -1, 0],
    [0, 1, 0]
  ];

  function getLocalBarcodeNormal(item) {
    if (item.shape === 'cylinder') {
      // Barcode centered on back-right side of cylinder (-Z)
      return [0, 0, -1];
    }
    return BOX_FACE_NORMALS[item.barcodeFace] || [0, 0, -1];
  }

  function getBarcodeAlignment(item) {
    if (item.category === 'produce' || item.category === 'divider') {
      return { worldNormal: [0, 0, 1], angleDeg: 180, dot: -1 };
    }
    const localN = getLocalBarcodeNormal(item);
    const worldN = quatRotateVec(item.quat, localN);
    const d = Math.max(-1, Math.min(1, dot3(worldN, TARGET_NORMAL)));
    const angleDeg = (Math.acos(d) * 180) / Math.PI;
    return { worldNormal: worldN, angleDeg, dot: d };
  }

  function initItemOrientation(item, rng = Math.random) {
    if (item.category === 'produce') {
      item.quat = [1, 0, 0, 0];
      return;
    }
    if (item.category === 'divider') {
      item.quat = quatNormalize(quatFromAxisAngle([1, 0, 0], 0.35));
      return;
    }
    // Guarantee initial barcode faces AWAY (82° to 165°) so player must actively rotate it
    for (let tries = 0; tries < 28; tries++) {
      const rx = (rng() - 0.5) * Math.PI * 2;
      const ry = (rng() - 0.5) * Math.PI * 2;
      const rz = (rng() - 0.5) * 0.9;
      let q = quatFromAxisAngle([0, 1, 0], ry);
      q = quatMul(quatFromAxisAngle([1, 0, 0], rx), q);
      q = quatMul(quatFromAxisAngle([0, 0, 1], rz), q);
      item.quat = quatNormalize(q);
      const { angleDeg } = getBarcodeAlignment(item);
      if (angleDeg >= 82 && angleDeg <= 165) return;
    }
    // Fallback flip
    item.quat = quatNormalize(quatFromAxisAngle([0, 1, 0], Math.PI * 0.85));
  }

  function rotateItemByDrag(item, dx, dy) {
    const sens = 0.0115;
    // Drag right -> turn around Y; drag down -> turn around X
    const qy = quatFromAxisAngle([0, 1, 0], dx * sens);
    const qx = quatFromAxisAngle([1, 0, 0], -dy * sens);
    item.quat = quatNormalize(quatMul(qx, quatMul(qy, item.quat)));
  }

  function projectPoint(v, cx, cy, scale) {
    const camZ = 4.6;
    const z = camZ - v[2];
    const f = (camZ * scale) / Math.max(1.2, z);
    return [cx + v[0] * f, cy + v[1] * f, v[2]];
  }

  function shadeColor(hex, factor) {
    const c = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.max(0, Math.round(((c >> 16) & 255) * factor)));
    const g = Math.min(255, Math.max(0, Math.round(((c >> 8) & 255) * factor)));
    const b = Math.min(255, Math.max(0, Math.round((c & 255) * factor)));
    return `rgb(${r},${g},${b})`;
  }

  function lerp3(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  function bilerp3(p0, p1, p2, p3, u, v) {
    const top = lerp3(p0, p1, u);
    const bot = lerp3(p3, p2, u);
    return lerp3(top, bot, v);
  }

  function fillQuad(ctx, pts, fill, stroke = null, lineWidth = 1) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.lineTo(pts[3][0], pts[3][1]);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  // Draw true 3D perspective-projected barcode directly on a 3D face quad (v0,v1,v2,v3 in world space)
  function drawBarcodeOn3DQuad(ctx, v0, v1, v2, v3, cx, cy, scale, item, highlightState) {
    const u0 = 0.14, u1 = 0.86, vStart = 0.22, vEnd = 0.78;
    const s0 = projectPoint(bilerp3(v0, v1, v2, v3, u0, vStart), cx, cy, scale);
    const s1 = projectPoint(bilerp3(v0, v1, v2, v3, u1, vStart), cx, cy, scale);
    const s2 = projectPoint(bilerp3(v0, v1, v2, v3, u1, vEnd), cx, cy, scale);
    const s3 = projectPoint(bilerp3(v0, v1, v2, v3, u0, vEnd), cx, cy, scale);

    // Sticker background
    let borderCol = '#1e293b';
    let borderW = 1.5;
    if (item.scanned) {
      borderCol = '#22e58b';
      borderW = 2.6;
    } else if (highlightState === 'locked') {
      borderCol = '#22e58b';
      borderW = 3;
    } else if (highlightState === 'near') {
      borderCol = '#ffb830';
      borderW = 2.4;
    }

    fillQuad(ctx, [s0, s1, s2, s3], '#ffffff', borderCol, borderW);

    // Individual perspective-projected barcode bars
    const bars = item.barcodeBars;
    const count = bars.length;
    const padU = 0.05;
    const spanU = (u1 - u0) - padU * 2;
    const step = spanU / count;

    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < count; i++) {
      const bu0 = u0 + padU + i * step;
      const bw = step * Math.min(0.76, 0.34 + bars[i] * 0.34);
      const bu1 = bu0 + bw;
      const bTop = vStart + 0.06;
      const bBot = vEnd - 0.11;
      const p0 = projectPoint(bilerp3(v0, v1, v2, v3, bu0, bTop), cx, cy, scale);
      const p1 = projectPoint(bilerp3(v0, v1, v2, v3, bu1, bTop), cx, cy, scale);
      const p2 = projectPoint(bilerp3(v0, v1, v2, v3, bu1, bBot), cx, cy, scale);
      const p3 = projectPoint(bilerp3(v0, v1, v2, v3, bu0, bBot), cx, cy, scale);
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.lineTo(p3[0], p3[1]);
      ctx.closePath();
      ctx.fill();
    }

    // Crinkled distortion overlay if item needs smoothing
    if (item.crinkled) {
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.92)';
      ctx.lineWidth = 2.2;
      for (let line = 0; line < 3; line++) {
        const vv = vStart + 0.12 + line * 0.17;
        ctx.beginPath();
        for (let k = 0; k <= 6; k++) {
          const uu = u0 + (u1 - u0) * (k / 6);
          const jitter = (k % 2 === 0 ? -0.05 : 0.05);
          const p = projectPoint(bilerp3(v0, v1, v2, v3, uu, vv + jitter), cx, cy, scale);
          if (k === 0) ctx.moveTo(p[0], p[1]);
          else ctx.lineTo(p[0], p[1]);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Sweeping laser line right across the barcode when near/locked!
    if ((highlightState === 'near' || highlightState === 'locked') && !item.scanned) {
      const sweepV = vStart + 0.12 + ((Math.sin(performance.now() * 0.022) + 1) * 0.5) * (vEnd - vStart - 0.24);
      const la = projectPoint(bilerp3(v0, v1, v2, v3, u0 - 0.05, sweepV), cx, cy, scale);
      const lb = projectPoint(bilerp3(v0, v1, v2, v3, u1 + 0.05, sweepV), cx, cy, scale);
      ctx.save();
      ctx.strokeStyle = highlightState === 'locked' ? '#22e58b' : '#ff3b4e';
      ctx.lineWidth = highlightState === 'locked' ? 3.5 : 2.5;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(la[0], la[1]);
      ctx.lineTo(lb[0], lb[1]);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBoxItem(ctx, item, cx, cy, scale, opts = {}) {
    const [w, h, d] = item.dims;
    const hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
    const vertsLocal = [
      [-hw, -hh,  hd], [ hw, -hh,  hd], [ hw,  hh,  hd], [-hw,  hh,  hd], // 0..3 front (+Z)
      [-hw, -hh, -hd], [ hw, -hh, -hd], [ hw,  hh, -hd], [-hw,  hh, -hd]  // 4..7 back (-Z)
    ];

    const worldV = vertsLocal.map((v) => quatRotateVec(item.quat, v));
    const projV = worldV.map((v) => projectPoint(v, cx, cy, scale));

    // Faces defined counter-clockwise when viewed from outside (in screen coords Y down -> signed area < 0 or > 0)
    const faceDefs = [
      { id: 0, idx: [0, 1, 2, 3], n: [0, 0, 1], color: item.colors.primary, isFront: true },
      { id: 1, idx: [5, 4, 7, 6], n: [0, 0, -1], color: item.colors.primary },
      { id: 2, idx: [1, 5, 6, 2], n: [1, 0, 0], color: item.colors.secondary },
      { id: 3, idx: [4, 0, 3, 7], n: [-1, 0, 0], color: item.colors.secondary },
      { id: 4, idx: [4, 5, 1, 0], n: [0, -1, 0], color: item.colors.accent },
      { id: 5, idx: [3, 2, 6, 7], n: [0, 1, 0], color: item.colors.accent }
    ];

    const drawable = [];
    for (const f of faceDefs) {
      const p0 = projV[f.idx[0]], p1 = projV[f.idx[1]], p2 = projV[f.idx[2]], p3 = projV[f.idx[3]];
      // Screen-space cross product (p1-p0) x (p2-p0)
      const cross = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
      if (cross <= 0) continue; // Back-face culled

      const avgZ = (worldV[f.idx[0]][2] + worldV[f.idx[1]][2] + worldV[f.idx[2]][2] + worldV[f.idx[3]][2]) * 0.25;
      const wn = quatRotateVec(item.quat, f.n);
      const lit = 0.64 + Math.max(0, dot3(wn, LIGHT_DIR)) * 0.42;
      drawable.push({ f, pts: [p0, p1, p2, p3], wpts: f.idx.map((i) => worldV[i]), avgZ, lit });
    }

    drawable.sort((a, b) => a.avgZ - b.avgZ);

    for (const dFace of drawable) {
      const { f, pts, wpts, lit } = dFace;
      const baseFill = shadeColor(f.color, lit);
      const stroke = item.scanned ? '#22e58b' : (item.fragile ? 'rgba(255,184,48,0.85)' : 'rgba(15,23,42,0.45)');
      const lw = item.scanned ? 2.4 : (item.fragile ? 1.8 : 1.2);
      fillQuad(ctx, pts, baseFill, stroke, lw);

      // Decorative brand stripe on front face (when not the barcode face)
      if (f.isFront && f.id !== item.barcodeFace) {
        const b0 = projectPoint(bilerp3(wpts[0], wpts[1], wpts[2], wpts[3], 0.08, 0.22), cx, cy, scale);
        const b1 = projectPoint(bilerp3(wpts[0], wpts[1], wpts[2], wpts[3], 0.92, 0.22), cx, cy, scale);
        const b2 = projectPoint(bilerp3(wpts[0], wpts[1], wpts[2], wpts[3], 0.92, 0.56), cx, cy, scale);
        const b3 = projectPoint(bilerp3(wpts[0], wpts[1], wpts[2], wpts[3], 0.08, 0.56), cx, cy, scale);
        fillQuad(ctx, [b0, b1, b2, b3], shadeColor(item.colors.secondary, lit), null);

        // Brand text centered on front face
        const center = projectPoint(bilerp3(wpts[0], wpts[1], wpts[2], wpts[3], 0.5, 0.4), cx, cy, scale);
        const right = projectPoint(bilerp3(wpts[0], wpts[1], wpts[2], wpts[3], 0.85, 0.4), cx, cy, scale);
        const angle = Math.atan2(right[1] - center[1], right[0] - center[0]);
        const span = Math.hypot(right[0] - center[0], right[1] - center[1]);
        if (span > 12) {
          ctx.save();
          ctx.translate(center[0], center[1]);
          ctx.rotate(angle);
          ctx.fillStyle = item.colors.accent;
          ctx.font = `900 ${Math.max(8, Math.min(15, span * 0.38))}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(item.shortLabel, 0, 0);
          ctx.restore();
        }
      }

      // Pillow bag crimped foil stripes on top/bottom edges
      if (item.shape === 'pillow' && (f.id === 0 || f.id === 1)) {
        const t0 = projectPoint(bilerp3(wpts[0], wpts[1], wpts[2], wpts[3], 0, 0), cx, cy, scale);
        const t1 = projectPoint(bilerp3(wpts[0], wpts[1], wpts[2], wpts[3], 1, 0), cx, cy, scale);
        const t2 = projectPoint(bilerp3(wpts[0], wpts[1], wpts[2], wpts[3], 1, 0.1), cx, cy, scale);
        const t3 = projectPoint(bilerp3(wpts[0], wpts[1], wpts[2], wpts[3], 0, 0.1), cx, cy, scale);
        fillQuad(ctx, [t0, t1, t2, t3], 'rgba(255,255,255,0.28)');
      }

      // Barcode sticker on designated face
      if (f.id === item.barcodeFace && item.category !== 'divider') {
        drawBarcodeOn3DQuad(ctx, wpts[0], wpts[1], wpts[2], wpts[3], cx, cy, scale, item, opts.highlightState);
      }
    }
  }

  function drawCylinderItem(ctx, item, cx, cy, scale, opts = {}) {
    const [r, h] = item.dims;
    const hh = h * 0.5;
    const segs = 14;
    const topLocal = [];
    const botLocal = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      topLocal.push([x, -hh, z]);
      botLocal.push([x, hh, z]);
    }
    const topW = topLocal.map((v) => quatRotateVec(item.quat, v));
    const botW = botLocal.map((v) => quatRotateVec(item.quat, v));
    const topP = topW.map((v) => projectPoint(v, cx, cy, scale));
    const botP = botW.map((v) => projectPoint(v, cx, cy, scale));

    const quads = [];

    // Side facets
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const p0 = topP[i], p1 = topP[j], p2 = botP[j], p3 = botP[i];
      const cross = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
      if (cross <= 0) continue;

      const midAngle = ((i + 0.5) / segs) * Math.PI * 2;
      const localN = [Math.sin(midAngle), 0, Math.cos(midAngle)];
      const wn = quatRotateVec(item.quat, localN);
      const lit = 0.6 + Math.max(0, dot3(wn, LIGHT_DIR)) * 0.45;
      const avgZ = (topW[i][2] + topW[j][2] + botW[j][2] + botW[i][2]) * 0.25;

      // Barcode spans back-side segments (near angle PI -> indices 6,7,8)
      const isBarcodeBand = i >= 6 && i <= 8;
      quads.push({
        type: 'side',
        segIndex: i,
        pts: [p0, p1, p2, p3],
        wpts: [topW[i], topW[j], botW[j], botW[i]],
        avgZ,
        lit,
        isBarcodeBand
      });
    }

    // Top & Bottom caps
    const topN = quatRotateVec(item.quat, [0, -1, 0]);
    const botN = quatRotateVec(item.quat, [0, 1, 0]);
    if (topN[2] > -0.1) {
      const avgZ = topW.reduce((s, v) => s + v[2], 0) / segs;
      quads.push({
        type: 'cap',
        pts: topP,
        avgZ: avgZ + 0.02,
        color: shadeColor(item.colors.accent, 0.75 + Math.max(0, dot3(topN, LIGHT_DIR)) * 0.3)
      });
    }
    if (botN[2] > -0.1) {
      const avgZ = botW.reduce((s, v) => s + v[2], 0) / segs;
      quads.push({
        type: 'cap',
        pts: botP,
        avgZ: avgZ + 0.02,
        color: shadeColor(item.colors.accent, 0.65 + Math.max(0, dot3(botN, LIGHT_DIR)) * 0.3)
      });
    }

    quads.sort((a, b) => a.avgZ - b.avgZ);

    let barcodePanelBounds = null;
    for (const q of quads) {
      if (q.type === 'cap') {
        ctx.beginPath();
        q.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
        ctx.closePath();
        ctx.fillStyle = q.color;
        ctx.fill();
        ctx.strokeStyle = item.scanned ? '#22e58b' : 'rgba(15,23,42,0.45)';
        ctx.lineWidth = item.scanned ? 2 : 1.2;
        ctx.stroke();
      } else {
        const col = shadeColor(item.colors.primary, q.lit);
        fillQuad(ctx, q.pts, col, item.glass ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)', 0.8);

        // Label band across middle
        const l0 = projectPoint(bilerp3(q.wpts[0], q.wpts[1], q.wpts[2], q.wpts[3], 0, 0.25), cx, cy, scale);
        const l1 = projectPoint(bilerp3(q.wpts[0], q.wpts[1], q.wpts[2], q.wpts[3], 1, 0.25), cx, cy, scale);
        const l2 = projectPoint(bilerp3(q.wpts[0], q.wpts[1], q.wpts[2], q.wpts[3], 1, 0.72), cx, cy, scale);
        const l3 = projectPoint(bilerp3(q.wpts[0], q.wpts[1], q.wpts[2], q.wpts[3], 0, 0.72), cx, cy, scale);
        fillQuad(ctx, [l0, l1, l2, l3], shadeColor(item.colors.secondary, q.lit));

        // Glass specular shimmer for fragile jars/cake dome
        if (item.glass && (q.segIndex === 1 || q.segIndex === 12)) {
          fillQuad(ctx, q.pts, 'rgba(255,255,255,0.22)');
        }
      }
    }

    // Draw curved barcode across back-side 3 segments (indices 6..8) if facing forward
    const bAlign = getBarcodeAlignment(item);
    if (bAlign.worldNormal[2] > 0.12) {
      // Composite 3D quad spanning segment 6 left -> segment 9 left
      const v0 = topW[6], v1 = topW[9], v2 = botW[9], v3 = botW[6];
      drawBarcodeOn3DQuad(ctx, v0, v1, v2, v3, cx, cy, scale, item, opts.highlightState);
    }
    return barcodePanelBounds;
  }

  function drawProduceItem(ctx, item, cx, cy, scale) {
    const r = scale * 0.78;
    ctx.save();
    ctx.translate(cx, cy);

    // Soft cast shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.62, r * 0.85, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    const kind = item.produceKind;
    if (kind === 'bananas') {
      for (let i = -1; i <= 1; i++) {
        ctx.save();
        ctx.rotate(i * 0.22 - 0.15);
        ctx.fillStyle = i === 0 ? '#fde047' : '#facc15';
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, r * 0.12, r * 0.74, Math.PI * 1.15, Math.PI * 1.92);
        ctx.quadraticCurveTo(r * 0.4, -r * 0.08, -r * 0.65, -r * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (kind === 'avocado') {
      ctx.fillStyle = '#365314';
      ctx.strokeStyle = '#1a2e05';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.64, r * 0.84, 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.ellipse(-r * 0.14, -r * 0.16, r * 0.18, r * 0.34, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'apple') {
      const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, 0, r * 0.85);
      grad.addColorStop(0, '#fca5a5');
      grad.addColorStop(0.45, '#ef4444');
      grad.addColorStop(1, '#991b1b');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(-r * 0.18, 0.05 * r, r * 0.56, 0, Math.PI * 2);
      ctx.arc(r * 0.18, 0.05 * r, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.45);
      ctx.quadraticCurveTo(r * 0.1, -r * 0.8, r * 0.22, -r * 0.82);
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(r * 0.24, -r * 0.62, r * 0.24, r * 0.12, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'orange') {
      const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 0.8);
      grad.addColorStop(0, '#fdba74');
      grad.addColorStop(0.55, '#f97316');
      grad.addColorStop(1, '#c2410c');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(r * 0.16, -r * 0.7, r * 0.24, r * 0.11, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Dragonfruit
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.66, r * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#84cc16';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.68);
        ctx.lineTo(Math.cos(a + 0.16) * r * 0.88, Math.sin(a + 0.16) * r * 0.96);
        ctx.lineTo(Math.cos(a + 0.3) * r * 0.56, Math.sin(a + 0.3) * r * 0.68);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Crisp oval produce PLU sticker right on the fruit!
    ctx.fillStyle = item.scanned ? '#dcfce7' : '#fffbeb';
    ctx.strokeStyle = item.scanned ? '#22c55e' : '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.12, Math.max(22, r * 0.42), Math.max(12, r * 0.22), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = `900 ${Math.max(10, Math.round(r * 0.24))}px JetBrains Mono, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.scanned ? '✓ OK' : item.plu, 0, r * 0.13);

    ctx.restore();
  }

  function drawItem3D(ctx, item, cx, cy, scale, opts = {}) {
    ctx.save();
    // Subtle cast shadow under held/scanner item
    if (!opts.noShadow) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + scale * 0.95, scale * 0.92, scale * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (item.shape === 'produce') {
      drawProduceItem(ctx, item, cx, cy, scale);
    } else if (item.shape === 'cylinder') {
      drawCylinderItem(ctx, item, cx, cy, scale, opts);
    } else {
      drawBoxItem(ctx, item, cx, cy, scale, opts);
    }

    // Obstacle / status micro-badges floating neatly on item
    if (opts.showBadges) {
      const badgeY = cy - scale * 1.05;
      if (item.scanned) {
        drawPill(ctx, cx, badgeY, '✓ SCANNED', '#22e58b', '#052014');
      } else if (item.needsAttendant && !item.attendantApproved) {
        drawPill(ctx, cx, badgeY, '🚨 CLERK CHECK', '#f87171', '#2b0608');
      } else if (item.fragile) {
        drawPill(ctx, cx, badgeY, '⚠ FRAGILE', '#ffb830', '#1c1102');
      } else if (item.crinkled) {
        drawPill(ctx, cx, badgeY, '✨ RUB / 2×TAP', '#f472b6', '#2a0818');
      } else if (item.category === 'produce') {
        drawPill(ctx, cx, badgeY, `⚖️ PLU ${item.plu}`, '#38bdf8', '#041c2c');
      } else if (item.category === 'coupon') {
        const secs = Math.max(0, item.couponLife || 0).toFixed(1);
        drawPill(ctx, cx, badgeY, `🎟️ COUPON ${secs}s`, '#facc15', '#1c1502');
      }
    }

    ctx.restore();
  }

  function drawPill(ctx, x, y, text, bg, fg) {
    ctx.save();
    ctx.font = '900 11px Inter, sans-serif';
    const w = ctx.measureText(text).width + 16;
    const h = 20;
    ctx.fillStyle = bg;
    roundRect(ctx, x - w / 2, y - h / 2, w, h, 999);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  global.Scan3D = {
    TARGET_NORMAL,
    quatNormalize,
    quatMul,
    quatFromAxisAngle,
    quatRotateVec,
    getBarcodeAlignment,
    initItemOrientation,
    rotateItemByDrag,
    drawItem3D,
    drawPill,
    roundRect
  };
})(window);
