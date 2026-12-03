import React from 'react';

/**
 * GlowingEcgHeartVisual
 * 
 * Symmetrical glowing cyan/teal heart outline with a continuously moving
 * ECG heartbeat pulse traveling smoothly from left to right strictly INSIDE the heart outline.
 * 
 * Features:
 * 1. Enlarged 25-30% visual footprint (max-w around 680px) filling the right 50% hero column.
 * 2. Contained inner ECG waveform with ZERO horizontal lines extending outside the heart.
 * 3. Animated electrical pulse highlight that traverses the inner waveform from left to right.
 * 4. Subtle synchronized heartbeat rhythm on the heart outline.
 * 5. Soft ambient teal radial glow behind the heart (zero particles, zero clipping).
 */
export default function GlowingEcgHeartVisual({ 
  className = '', 
  onClick = null 
}) {
  // Pure inner ECG cardiac waveform path contained strictly within the heart boundary (X: 90 to 410, Center: 250, Y: 230)
  const innerEcgPath = "M 90 230 L 130 230 L 145 218 L 160 230 L 180 230 L 192 250 L 210 145 L 226 290 L 240 230 L 250 210 L 260 230 L 275 230 L 290 175 L 302 265 L 314 230 L 335 210 L 355 230 L 375 222 L 390 230 L 410 230";

  return (
    <div 
      onClick={onClick}
      className={`relative w-full max-w-[560px] lg:max-w-none h-[360px] sm:h-[440px] lg:h-[490px] xl:h-[540px] flex items-center justify-center select-none mx-auto cursor-pointer group transition-transform duration-300 hover:scale-[1.015] active:scale-[0.985] ${className}`}
      role="button"
      tabIndex={0}
      aria-label="MediCare AI Cardiac Visual"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (onClick) onClick();
        }
      }}
    >
      {/* Soft Ambient Radial Teal Glow behind Heart */}
      <div 
        className="absolute inset-2 sm:inset-4 rounded-full bg-gradient-to-tr from-[#0D9488]/25 via-[#22D3EE]/28 to-transparent blur-[80px] pointer-events-none transform -translate-y-2 group-hover:opacity-100 transition-opacity duration-500"
        aria-hidden="true"
      />
      <div 
        className="absolute inset-0 rounded-full bg-[#0D9488]/15 blur-[100px] pointer-events-none"
        aria-hidden="true"
      />

      <svg
        viewBox="0 0 500 440"
        className="w-full h-full drop-shadow-[0_0_28px_rgba(34,211,238,0.4)] overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Cyan to Teal Gradient for Heart Contour */}
          <linearGradient id="cyanTealGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22D3EE" stopOpacity="1" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="1" />
            <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.95" />
          </linearGradient>

          {/* Inner Dim ECG Baseline Gradient */}
          <linearGradient id="innerEcgBaseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.15" />
            <stop offset="25%" stopColor="#22D3EE" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#2DD4BF" stopOpacity="0.65" />
            <stop offset="75%" stopColor="#22D3EE" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.15" />
          </linearGradient>

          {/* Traveling Pulse Bright Gradient */}
          <linearGradient id="innerTravelPulseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#5EEAD4" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
          </linearGradient>

          {/* Crisp Restrained Glow Filter */}
          <filter id="crispGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Active Spike Bright Glow */}
          <filter id="spikeGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* 1. SYMMETRICAL GLOWING CYAN HEART OUTLINE (Enlarged to fill 85%+ of viewBox) */}
        <path
          d="M 250 400 C 250 400, 45 295, 45 170 C 45 85, 120 48, 190 80 C 228 98, 250 140, 250 140 C 250 140, 272 98, 310 80 C 380 48, 455 85, 455 170 C 455 295, 250 400, 250 400 Z"
          stroke="url(#cyanTealGrad)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#crispGlow)"
          className="animate-heartbeat-rhythm"
        />

        {/* Concentric Inner Harmonic Heart Filaments */}
        <path
          d="M 250 360 C 250 360, 85 270, 85 175 C 85 105, 145 75, 202 102 C 232 116, 250 150, 250 150 C 250 150, 268 116, 298 102 C 355 75, 415 105, 415 175 C 415 270, 250 360, 250 360 Z"
          stroke="#22D3EE"
          strokeWidth="1.3"
          strokeDasharray="5 7"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.32"
          className="animate-pulse-slow"
        />

        {/* 2. INNER ECG BASELINE WAVEFORM (STATIC TRACK INSIDE HEART) */}
        <path
          d={innerEcgPath}
          stroke="url(#innerEcgBaseGrad)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.65"
        />

        {/* 3. CONTINUOUS TRAVELING INNER ECG PULSE (ANIMATED LEFT-TO-RIGHT INSIDE HEART) */}
        <path
          d={innerEcgPath}
          stroke="url(#innerTravelPulseGrad)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#spikeGlow)"
          className="animate-inner-ecg-travel"
        />

        {/* 4. KEY SPARKS ON CARDIAC ANCHORS */}
        <circle cx="190" cy="80" r="3.2" fill="#FFFFFF" opacity="0.9" filter="url(#crispGlow)" />
        <circle cx="310" cy="80" r="3.2" fill="#FFFFFF" opacity="0.9" filter="url(#crispGlow)" />
        <circle cx="250" cy="400" r="3.8" fill="#22D3EE" opacity="1" filter="url(#crispGlow)" />
        <circle cx="210" cy="145" r="3.2" fill="#22D3EE" opacity="0.85" filter="url(#crispGlow)" />
      </svg>
    </div>
  );
}
