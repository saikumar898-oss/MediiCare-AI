import React, { useEffect, useRef, useState } from 'react';

/**
 * Animated Continuous ECG-to-Heart SVG Hero Line
 * 
 * Features:
 * 1. Single continuous SVG stroke that smoothly morphs between a clinical ECG heartbeat waveform
 *    and a symmetrical Love Heart outline, repeating seamlessly forever.
 * 2. Timing cycle (4.9s total):
 *    - Normal ECG line: 1.5s
 *    - Morph into Heart: 1.2s
 *    - Hold Heart shape (with gentle subtle heartbeat pulse): 1.0s
 *    - Morph back into ECG line: 1.2s
 * 3. 100% stroke-only (2.5px stroke, rounded caps/joins, cyan/teal gradient, soft glow).
 * 4. Responsive SVG viewBox, prefers-reduced-motion support, and clean requestAnimationFrame unmount.
 */

// Symmetrical Heart Path & ECG Path Precomputations (240 points each for ultra-smooth 60fps morphing)
const NUM_POINTS = 240;
const BASELINE_Y = 130;
const CENTER_X = 300;
const CENTER_Y = 130;
const HEART_SCALE = 5.2;
const TIP_Y = CENTER_Y + (17 + 2.5) * HEART_SCALE; // 231.4

const precomputeHeartPoints = () => {
  const points = [];
  // Section 1: Left baseline (46 points)
  for (let i = 0; i <= 45; i++) {
    const frac = i / 45;
    points.push({ x: 20 + frac * (210 - 20), y: BASELINE_Y });
  }
  // Section 2: Smooth lead-in to bottom tip (20 points)
  for (let i = 1; i <= 20; i++) {
    const frac = i / 20;
    const ease = frac * frac * (3 - 2 * frac);
    points.push({ x: 210 + frac * (300 - 210), y: BASELINE_Y + ease * (TIP_Y - BASELINE_Y) });
  }
  // Section 3: Symmetrical Love Heart loop (108 points)
  const loopCount = 108;
  for (let i = 0; i <= loopCount; i++) {
    const theta = Math.PI - (i / loopCount) * 2 * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const rawX = 16 * Math.pow(sinT, 3);
    const rawY = -(13 * cosT - 5 * Math.cos(2 * theta) - 2 * Math.cos(3 * theta) - Math.cos(4 * theta));
    points.push({
      x: CENTER_X + rawX * HEART_SCALE,
      y: CENTER_Y + (rawY + 2.5) * HEART_SCALE
    });
  }
  // Section 4: Smooth lead-out from bottom tip to right baseline (20 points)
  for (let i = 1; i <= 20; i++) {
    const frac = i / 20;
    const ease = 1 - (1 - frac) * (1 - frac) * (3 - 2 * (1 - frac));
    points.push({ x: 300 + frac * (390 - 300), y: TIP_Y - ease * (TIP_Y - BASELINE_Y) });
  }
  // Section 5: Right baseline (45 points)
  for (let i = 1; i <= 45; i++) {
    const frac = i / 45;
    points.push({ x: 390 + frac * (580 - 390), y: BASELINE_Y });
  }
  return points;
};

const precomputeEcgPoints = (total) => {
  const points = [];
  for (let i = 0; i < total; i++) {
    const frac = i / (total - 1);
    const x = 20 + frac * (580 - 20);
    let y = BASELINE_Y;
    const norm = (x - 20) / (580 - 20);

    if (norm >= 0.26 && norm < 0.34) {
      // P wave
      const p = (norm - 0.26) / 0.08;
      y -= Math.sin(p * Math.PI) * 14;
    } else if (norm >= 0.38 && norm < 0.42) {
      // Q wave dip
      const q = (norm - 0.38) / 0.04;
      y += Math.sin(q * Math.PI) * 12;
    } else if (norm >= 0.42 && norm < 0.47) {
      // R wave sharp spike
      const r = (norm - 0.42) / 0.05;
      if (r < 0.5) y -= (r / 0.5) * 94;
      else y -= (1 - (r - 0.5) / 0.5) * 94;
    } else if (norm >= 0.47 && norm < 0.52) {
      // S wave deep dip
      const s = (norm - 0.47) / 0.05;
      y += Math.sin(s * Math.PI) * 32;
    } else if (norm >= 0.56 && norm < 0.69) {
      // T wave
      const t = (norm - 0.56) / 0.13;
      y -= Math.sin(t * Math.PI) * 20;
    } else if (norm >= 0.72 && norm < 0.78) {
      // U wave
      const u = (norm - 0.72) / 0.06;
      y -= Math.sin(u * Math.PI) * 6;
    }
    points.push({ x, y });
  }
  return points;
};

const HEART_POINTS = precomputeHeartPoints();
const ECG_POINTS = precomputeEcgPoints(HEART_POINTS.length);

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export default function SplineHeartScene() {
  const pathRef = useRef(null);
  const glowPathRef = useRef(null);
  const pulseDotRef = useRef(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const totalPts = HEART_POINTS.length;

    // Helper to render given point list into SVG path data
    const renderPath = (pts) => {
      let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
      for (let i = 1; i < totalPts; i++) {
        d += ` L ${pts[i].x.toFixed(2)} ${pts[i].y.toFixed(2)}`;
      }
      return d;
    };

    if (prefersReducedMotion) {
      // Static elegant ECG line for users with reduced motion preference
      const staticD = renderPath(ECG_POINTS);
      if (pathRef.current) pathRef.current.setAttribute('d', staticD);
      if (glowPathRef.current) glowPathRef.current.setAttribute('d', staticD);
      return;
    }

    let animationFrameId;
    let startTime = null;

    // Animation Timing Constants
    const T_ECG_HOLD = 1.5;   // 1.5s normal ECG line
    const T_MORPH_IN = 1.2;   // 1.2s morph into heart
    const T_HEART_HOLD = 1.0; // 1.0s hold heart shape
    const T_MORPH_OUT = 1.2;  // 1.2s morph back to ECG
    const TOTAL_CYCLE = T_ECG_HOLD + T_MORPH_IN + T_HEART_HOLD + T_MORPH_OUT; // 4.9s

    const animate = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const elapsed = (timestamp - startTime) / 1000;
      const cycleTime = elapsed % TOTAL_CYCLE;

      let alpha = 0;
      let heartScalePulse = 1.0;
      let pulseNorm = 0; // Normalized position for traveling light pulse (0 to 1)

      if (cycleTime < T_ECG_HOLD) {
        // Phase 1: Normal ECG waveform
        alpha = 0;
        pulseNorm = cycleTime / T_ECG_HOLD;
      } else if (cycleTime < T_ECG_HOLD + T_MORPH_IN) {
        // Phase 2: Morphing ECG -> Heart
        const progress = (cycleTime - T_ECG_HOLD) / T_MORPH_IN;
        alpha = easeInOutCubic(progress);
        pulseNorm = progress;
      } else if (cycleTime < T_ECG_HOLD + T_MORPH_IN + T_HEART_HOLD) {
        // Phase 3: Hold Heart shape with gentle heartbeat pulse
        alpha = 1.0;
        const heartProgress = (cycleTime - (T_ECG_HOLD + T_MORPH_IN)) / T_HEART_HOLD;
        // Subtle organic 'lub-dub' double heartbeat pulse
        heartScalePulse = 1.0 + Math.sin(heartProgress * Math.PI * 2) * 0.032;
        pulseNorm = heartProgress;
      } else {
        // Phase 4: Morphing Heart -> ECG
        const progress = (cycleTime - (T_ECG_HOLD + T_MORPH_IN + T_HEART_HOLD)) / T_MORPH_OUT;
        alpha = 1.0 - easeInOutCubic(progress);
        pulseNorm = 1.0 - progress;
      }

      // Compute interpolated coordinates for all points
      let d = '';
      let activeDotX = 300;
      let activeDotY = 130;
      const dotTargetIndex = Math.min(Math.floor(pulseNorm * (totalPts - 1)), totalPts - 1);

      for (let i = 0; i < totalPts; i++) {
        const pEcg = ECG_POINTS[i];
        const pHeart = HEART_POINTS[i];

        // Apply heartbeat scale expansion relative to heart center
        const hx = CENTER_X + (pHeart.x - CENTER_X) * heartScalePulse;
        const hy = CENTER_Y + (pHeart.y - CENTER_Y) * heartScalePulse;

        const x = (1 - alpha) * pEcg.x + alpha * hx;
        const y = (1 - alpha) * pEcg.y + alpha * hy;

        if (i === 0) {
          d += `M ${x.toFixed(2)} ${y.toFixed(2)}`;
        } else {
          d += ` L ${x.toFixed(2)} ${y.toFixed(2)}`;
        }

        if (i === dotTargetIndex) {
          activeDotX = x;
          activeDotY = y;
        }
      }

      // Direct DOM attribute mutation for optimal 60fps rendering without React re-renders
      if (pathRef.current) {
        pathRef.current.setAttribute('d', d);
      }
      if (glowPathRef.current) {
        glowPathRef.current.setAttribute('d', d);
      }
      if (pulseDotRef.current) {
        pulseDotRef.current.setAttribute('cx', activeDotX.toFixed(2));
        pulseDotRef.current.setAttribute('cy', activeDotY.toFixed(2));
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="relative w-full h-full max-w-[500px] flex items-center justify-center mx-auto select-none py-4 px-2">
      <svg
        viewBox="0 0 600 260"
        className="w-full h-auto overflow-visible"
        style={{
          filter: 'drop-shadow(0 0 14px rgba(6, 182, 212, 0.45))'
        }}
      >
        <defs>
          {/* Subtle horizontal gradient from teal to electric cyan to sky blue */}
          <linearGradient id="ecgHeartGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.4" />
            <stop offset="20%" stopColor="#06b6d4" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="1" />
            <stop offset="80%" stopColor="#22d3ee" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#14b8a6" stopOpacity="0.4" />
          </linearGradient>

          {/* Glowing Filter for smooth neon edge lighting */}
          <filter id="ecgGlowFilter" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Radial gradient for the traveling heartbeat spark */}
          <radialGradient id="sparkGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="40%" stopColor="#38bdf8" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ambient Soft Glow Duplicate Path (Behind) */}
        <path
          ref={glowPathRef}
          fill="none"
          stroke="#06b6d4"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.25"
          filter="url(#ecgGlowFilter)"
        />

        {/* Main Crisp Animated ECG-to-Heart Stroke (Front) */}
        <path
          ref={pathRef}
          fill="none"
          stroke="url(#ecgHeartGrad)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Leading Traveling Glow Spark on the Active Waveform */}
        <circle
          ref={pulseDotRef}
          cx="300"
          cy="130"
          r="4.5"
          fill="url(#sparkGlow)"
          className="pointer-events-none"
        />
      </svg>
    </div>
  );
}
