/**
 * flowery bloom engine — Asiatic lily
 *
 * Bezier spatula tepals (not radial spikes):
 * - 6 tepals, 2×3 alternating whorls
 * - Fat belly, soft blunt tip lobe, heavy throat overlap
 * - Strong per-petal asymmetry
 *
 * Theme colors: { flower, stem, line, type }
 */
(function (global) {
  "use strict";

  function hash(n) {
    const x = Math.sin(n) * 43758.5453;
    return x - Math.floor(x);
  }

  function spr(t, k = 7.2, w = 13) {
    if (t <= 0) return 0;
    return 1 - Math.exp(-t * k) * Math.cos(t * w);
  }

  function eo(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return 1 - Math.pow(1 - t, 3);
  }

  function mix(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  /** Cubic Bezier sample. */
  function bez(p0, p1, p2, p3, t) {
    const u = 1 - t,
      uu = u * u,
      tt = t * t;
    return [
      uu * u * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + tt * t * p3[0],
      uu * u * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + tt * t * p3[1],
    ];
  }

  function sampleBez(p0, p1, p2, p3, steps) {
    const out = [];
    for (let i = 0; i <= steps; i++) out.push(bez(p0, p1, p2, p3, i / steps));
    return out;
  }

  /**
   * One spatula tepal in local space (y negative = out from throat).
   * Built from two side cubics + a tip lobe cubic — soft nose, fat mid.
   */
  function buildPetal(len, halfW, s) {
    const throat = s.throat;
    const tipY = -throat - len + s.recurve * 0.15;
    const midY = -throat - len * s.bellyAt;
    const neckY = -throat - len * 0.12;

    const base = [s.sway * 0.08, -throat * 0.15];
    const baseL = [-halfW * s.baseW, -throat * 0.35];
    const baseR = [halfW * s.baseW, -throat * 0.35];

    // belly control — push OUT so silhouette is convex spatula
    const bellyL = [
      -halfW * s.leftFat * s.belly,
      midY + s.dish,
    ];
    const bellyR = [
      halfW * s.rightFat * s.belly,
      midY + s.dish * 0.85,
    ];

    // near-tip shoulders stay wide (blunt lily tip)
    const shY = -throat - len * 0.78;
    const shoulderL = [
      -halfW * s.leftFat * s.shoulder,
      shY - s.recurve * 0.25,
    ];
    const shoulderR = [
      halfW * s.rightFat * s.shoulder,
      shY - s.recurve * 0.2,
    ];

    // tip lobe — rounded nose, NOT a point
    const tip = [s.sway, tipY - s.recurve];
    const tipL = [
      -halfW * s.tipW * s.leftFat,
      tipY + len * 0.02,
    ];
    const tipR = [
      halfW * s.tipW * s.rightFat,
      tipY + len * 0.02,
    ];
    // tip cap controls (pull past tip to round)
    const tipCapL = [
      -halfW * s.tipW * 0.35 + s.sway * 0.3,
      tipY - halfW * s.tipRound,
    ];
    const tipCapR = [
      halfW * s.tipW * 0.35 + s.sway * 0.3,
      tipY - halfW * s.tipRound,
    ];

    const steps = 12;
    // left edge: baseL → bellyL → shoulderL → tipL
    const leftA = sampleBez(baseL, [-halfW * s.baseW * 1.1, neckY], bellyL, shoulderL, steps);
    const leftB = sampleBez(shoulderL, tipL, tipCapL, tip, steps);
    // tip right half + right edge reverse
    const rightTip = sampleBez(tip, tipCapR, tipR, shoulderR, steps);
    const rightA = sampleBez(shoulderR, bellyR, [halfW * s.baseW * 1.1, neckY], baseR, steps);

    const poly = [base];
    for (let i = 0; i < leftA.length; i++) poly.push(leftA[i]);
    for (let i = 1; i < leftB.length; i++) poly.push(leftB[i]);
    for (let i = 1; i < rightTip.length; i++) poly.push(rightTip[i]);
    for (let i = 1; i < rightA.length; i++) poly.push(rightA[i]);
    return { poly, tip, midY, bellyL, bellyR, len, halfW };
  }

  function drawLily(B, o) {
    const cx = o.x,
      cy = o.y,
      R = Math.max(4, o.R),
      rot = o.rot || 0,
      e = o.e || { id: 1, ph1: 0, ph2: 0 },
      age = o.age || 2000,
      tl = o.tilt || null,
      C = o.colors || {};
    const flower = C.flower || "#E4002B",
      stem = C.stem || "#0F5132",
      line = C.line || "#FFC2C2",
      type = C.type || "#1A1A1A";

    const cr = Math.cos(rot),
      sr = Math.sin(rot);
    const tm = tl ? Math.hypot(tl[0], tl[1]) : 0,
      ux = tm ? tl[0] / tm : 0,
      uy = tm ? tl[1] / tm : 0,
      sq = -0.16 * tm;

    const T = (x, y, z = 0) => {
      let dx = x * cr - y * sr,
        dy = x * sr + y * cr;
      if (tm) {
        const k = (dx * ux + dy * uy) * sq;
        dx += k * ux + tl[0] * R * z;
        dy += k * uy + tl[1] * R * z;
      }
      return [cx + dx, cy + dy];
    };

    const lw = Math.max(0.65, R * 0.036);
    const stagger = 88;
    const seed = (e.id || 1) * 0.917 + (e.ph1 || 0);

    for (let i = 0; i < 6; i++) {
      const front = i >= 3;
      const j = i % 3;
      const grow = spr((age - (front ? 110 + j * stagger : j * stagger)) / 1000);
      if (grow <= 0.001) continue;

      const h0 = hash(seed + i * 19.17);
      const h1 = hash(seed + i * 7.31 + 2.4);
      const h2 = hash(seed + i * 3.77 + 5.1);
      const h3 = hash(seed + i * 11.9 + 0.6);
      const h4 = hash(seed + i * 23.3 + 1.1);
      const h5 = hash(seed + i * 41.7 + 0.3);

      const baseAng =
        -Math.PI / 2 +
        (j * Math.PI * 2) / 3 +
        (front ? Math.PI / 3 : 0) +
        (h0 - 0.5) * 0.38;
      const ca = Math.cos(baseAng),
        sa = Math.sin(baseAng);

      // compact lily face: shorter rays, fat blades
      const lenMul = mix(front ? 0.68 : 0.58, front ? 0.88 : 0.76, h1);
      const widMul = mix(front ? 0.48 : 0.42, front ? 0.64 : 0.56, h2);
      const len = R * lenMul * grow;
      const halfW = R * widMul * grow;

      const s = {
        throat: R * mix(0.07, 0.13, h0) * grow,
        baseW: mix(0.38, 0.55, h3),
        belly: mix(0.95, 1.2, h2), // how far belly pushes out
        bellyAt: mix(0.38, 0.52, h1),
        shoulder: mix(0.42, 0.62, h4), // width near tip — blunt
        tipW: mix(0.28, 0.45, h2),
        tipRound: mix(0.22, 0.38, h5), // tip lobe depth
        leftFat: mix(0.78, 1.22, h3),
        rightFat: mix(0.78, 1.22, h4),
        sway: (h2 - 0.5) * halfW * mix(0.35, 0.8, h5),
        dish: R * mix(0.03, 0.08, h3) * grow,
        recurve: R * mix(0.02, 0.09, h1) * grow,
      };

      const twist = (h3 - 0.5) * 0.24;
      const local = (px, py) => {
        const qx = px * Math.cos(twist) - py * Math.sin(twist) * 0.1;
        const qy = px * Math.sin(twist) * 0.1 + py;
        return T(qx * ca - qy * sa, qx * sa + qy * ca, front ? 0.14 : 0.03);
      };

      const built = buildPetal(len, halfW, s);
      const poly = built.poly.map(([x, y]) => local(x, y));
      B.fill(poly, flower);

      if (grow > 0.18) {
        B.stroke([...poly, poly[0]], type, lw * (front ? 0.92 : 0.75));
      }

      // soft midrib following sway
      if (R >= 8 && grow > 0.28) {
        const vein = [];
        for (let k = 0; k <= 14; k++) {
          const u = 0.06 + (0.86 * k) / 14;
          const y = -s.throat - u * len + Math.sin(u * Math.PI) * s.dish;
          const x = s.sway * Math.pow(u, 1.1) * 0.45;
          vein.push(local(x, y));
        }
        B.stroke(vein, line, Math.max(0.5, lw * 0.34));
      }

      // throat marks
      if (R >= 10 && grow > 0.4) {
        for (let k = 0; k < 3; k++) {
          const u0 = 0.08 + k * 0.07;
          const side = k % 2 ? 1 : -1;
          const fat = side > 0 ? s.rightFat : s.leftFat;
          B.stroke(
            [
              local(
                side * halfW * s.baseW * 0.35 * fat,
                -s.throat - u0 * len,
              ),
              local(
                side * halfW * s.belly * 0.45 * fat,
                -s.throat - (u0 + 0.22) * len + s.dish * 0.4,
              ),
            ],
            line,
            lw * 0.22,
          );
        }
      }

      // speckles
      if (R >= 11 && grow > 0.5 && h3 > 0.25) {
        const nDots = 5 + Math.floor(h0 * 8);
        for (let d = 0; d < nDots; d++) {
          const u = 0.14 + hash(seed + i * 40 + d * 3.1) * 0.42;
          const side = hash(seed + i + d * 1.7) > 0.5 ? 1 : -1;
          const fat = side > 0 ? s.rightFat : s.leftFat;
          const w = halfW * mix(0.15, 0.55, hash(seed + d * 2.2 + i)) * fat;
          const y = -s.throat - u * len + Math.sin(u * Math.PI) * s.dish * 0.5;
          const p = local(s.sway * u * 0.4 + side * w, y);
          const rr = Math.max(0.4, R * (0.008 + 0.011 * hash(d + seed)));
          const spot = [];
          for (let k = 0; k < 8; k++) {
            const th = (k / 8) * Math.PI * 2;
            spot.push([
              p[0] + Math.cos(th) * rr,
              p[1] + Math.sin(th) * rr * 0.7,
            ]);
          }
          B.fill(spot, line);
        }
      }
    }

    // stamens + pistil
    const fr = eo((age - 440) / 560);
    if (fr > 0 && R > 5) {
      const pistilH = R * (0.3 + 0.1 * hash(seed + 99)) * fr;
      B.stroke(
        [T(0, -R * 0.012 * fr), T(0, -pistilH)],
        stem,
        Math.max(0.65, lw * 0.6),
      );
      const sr2 = R * 0.03 * fr;
      const stigmaT = [];
      for (let k = 0; k < 10; k++) {
        const th = (k / 10) * Math.PI * 2;
        stigmaT.push(
          T(Math.cos(th) * sr2 * 1.1, -pistilH + Math.sin(th) * sr2 * 0.6),
        );
      }
      B.fill(stigmaT, line);

      for (let i = 0; i < 6; i++) {
        const h = hash(seed + 50 + i * 5.3);
        const ang =
          -Math.PI / 2 + (i / 6) * Math.PI * 2 + (h - 0.5) * 0.42;
        const reach = R * (0.26 + 0.13 * hash(seed + 60 + i)) * fr;
        const bow = R * (0.04 + 0.065 * h) * fr;
        const x1 = Math.cos(ang) * R * 0.03;
        const y1 = -R * 0.012;
        const x2 = Math.cos(ang) * reach * 0.75 + Math.cos(ang + 1.05) * bow;
        const y2 = -reach * 0.45 + Math.sin(ang) * reach * 0.18;
        B.stroke([T(x1, y1), T(x2, y2)], stem, Math.max(0.55, lw * 0.45));
        const arx = R * (0.034 + 0.015 * hash(seed + i)) * fr;
        const ary = arx * 0.58;
        const anther = [];
        for (let k = 0; k < 10; k++) {
          const th = (k / 10) * Math.PI * 2;
          anther.push(T(x2 + Math.cos(th) * arx, y2 + Math.sin(th) * ary));
        }
        B.fill(anther, line);
      }
    }
  }

  global.FloweryBloom = {
    drawLily,
    hash,
    spr,
    eo,
  };
})(typeof window !== "undefined" ? window : globalThis);
