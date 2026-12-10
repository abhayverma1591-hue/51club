import React, { useEffect, useRef, useState } from 'react';
import type { WinGoColorName, WinGoSizeName } from '../shared/financeTypes';

export interface WinGoResultModalData {
  mode: 'win' | 'lose';
  intervalLabel: string;
  shortIntervalLabel: string;
  period: string;
  resultNumber: number;
  resultColors: WinGoColorName[];
  resultSize: WinGoSizeName;
  totalBetAmount: number;
  totalPayoutAmount: number;
}

interface WinGoResultModalProps {
  data: WinGoResultModalData;
  onClose: () => void;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  height: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  shape: 'rect' | 'ribbon' | 'circle' | 'star';
  gravity: number;
  drag: number;
  opacity: number;
  wobble: number;
  wobbleSpeed: number;
}

const CONFETTI_PALETTE = [
  '#FFD43B',
  '#FF5252',
  '#23E07A',
  '#38BDF8',
  '#C084FC',
  '#FF8A3D',
  '#F472B6',
  '#FFFFFF',
];

function getResultPillStyle(colors: WinGoColorName[]): React.CSSProperties {
  const hasGreen = colors.includes('Green');
  const hasRed = colors.includes('Red');
  const hasViolet = colors.includes('Violet');

  if (hasGreen && hasViolet) {
    return {
      background: 'linear-gradient(135deg, #23b260 50%, #9b4dff 50%)',
      border: '1px solid rgba(240, 255, 245, 0.85)',
    };
  }
  if (hasRed && hasViolet) {
    return {
      background: 'linear-gradient(135deg, #f9333e 50%, #9b4dff 50%)',
      border: '1px solid rgba(255, 232, 236, 0.85)',
    };
  }
  if (hasGreen) {
    return {
      backgroundColor: '#23b260',
      border: '1px solid rgba(235, 255, 242, 0.85)',
    };
  }
  if (hasViolet) {
    return {
      backgroundColor: '#9b4dff',
      border: '1px solid rgba(245, 232, 255, 0.85)',
    };
  }
  return {
    backgroundColor: '#f9333e',
    border: '1px solid rgba(255, 228, 230, 0.82)',
  };
}

function formatBonusAmount(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(2);
}

export const WinGoResultModal: React.FC<WinGoResultModalProps> = ({ data, onClose }) => {
  const isWin = data.mode === 'win';
  const [autoCloseEnabled, setAutoCloseEnabled] = useState<boolean>(!isWin);
  const [secondsLeft, setSecondsLeft] = useState<number>(3);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Real 3-second auto-close countdown when toggled active
  useEffect(() => {
    if (!autoCloseEnabled) {
      setSecondsLeft(3);
      return;
    }

    setSecondsLeft(3);
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          onCloseRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [autoCloseEnabled, data.period, data.mode]);

  // High-FPS Canvas confetti cannon burst + celebratory rain in front of Win popup (zero emojis)
  useEffect(() => {
    if (!isWin) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: ConfettiParticle[] = [];
    const shapes: ConfettiParticle['shape'][] = ['rect', 'ribbon', 'circle', 'star'];

    const spawnBurst = (originX: number, originY: number, dirX: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle =
          dirX > 0
            ? -Math.PI * (0.24 + Math.random() * 0.28)
            : -Math.PI * (0.48 + Math.random() * 0.28);
        const speed = 7 + Math.random() * 11;
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 2.5,
          vy: Math.sin(angle) * speed - Math.random() * 3.5,
          size: 5 + Math.random() * 6,
          height: 8 + Math.random() * 10,
          color: CONFETTI_PALETTE[Math.floor(Math.random() * CONFETTI_PALETTE.length)],
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.24,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
          gravity: 0.22 + Math.random() * 0.08,
          drag: 0.985,
          opacity: 1,
          wobble: Math.random() * Math.PI * 2,
          wobbleSpeed: 0.08 + Math.random() * 0.1,
        });
      }
    };

    const spawnRain = (count: number) => {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: -20 - Math.random() * 160,
          vx: (Math.random() - 0.5) * 1.6,
          vy: 2.1 + Math.random() * 2.6,
          size: 5 + Math.random() * 5,
          height: 8 + Math.random() * 9,
          color: CONFETTI_PALETTE[Math.floor(Math.random() * CONFETTI_PALETTE.length)],
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.18,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
          gravity: 0.045,
          drag: 0.996,
          opacity: 0.95,
          wobble: Math.random() * Math.PI * 2,
          wobbleSpeed: 0.06 + Math.random() * 0.08,
        });
      }
    };

    // Dual front party-popper cannon bursts + initial celebratory rain
    const leftOriginX = Math.max(24, width / 2 - 175);
    const rightOriginX = Math.min(width - 24, width / 2 + 175);
    const cannonY = height * 0.72;
    spawnBurst(leftOriginX, cannonY, 1, 56);
    spawnBurst(rightOriginX, cannonY, -1, 56);
    spawnRain(54);

    let frameId = 0;
    let rainTicks = 0;

    const drawStar = (cx: number, cy: number, r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const outerAngle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        const innerAngle = outerAngle + Math.PI / 5;
        const ox = cx + Math.cos(outerAngle) * r;
        const oy = cy + Math.sin(outerAngle) * r;
        const ix = cx + Math.cos(innerAngle) * (r * 0.45);
        const iy = cy + Math.sin(innerAngle) * (r * 0.45);
        if (i === 0) ctx.moveTo(ox, oy);
        else ctx.lineTo(ox, oy);
        ctx.lineTo(ix, iy);
      }
      ctx.closePath();
      ctx.fill();
    };

    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      rainTicks += 1;
      if (rainTicks < 180 && rainTicks % 16 === 0) {
        spawnRain(12);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.wobble += p.wobbleSpeed;
        p.x += p.vx + Math.sin(p.wobble) * 0.85;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;

        if (p.y > height - 80) {
          p.opacity -= 0.025;
        }
        if (p.opacity <= 0.02 || p.y > height + 40) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'rect') {
          const tilt = Math.cos(p.wobble);
          ctx.fillRect(-p.size / 2, (-p.height * tilt) / 2, p.size, Math.max(2, Math.abs(p.height * tilt)));
        } else if (p.shape === 'ribbon') {
          ctx.beginPath();
          ctx.moveTo(-p.size * 0.7, -p.height * 0.5);
          ctx.quadraticCurveTo(p.size * 0.6, 0, -p.size * 0.5, p.height * 0.5);
          ctx.lineTo(p.size * 0.35, p.height * 0.5);
          ctx.quadraticCurveTo(p.size * 1.1, 0, p.size * 0.2, -p.height * 0.5);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawStar(0, 0, p.size * 0.65);
        }

        ctx.restore();
      }

      if (particles.length > 0 || rainTicks < 180) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
    };
  }, [isWin, data.period]);

  const pillStyle = getResultPillStyle(data.resultColors);
  const colorLabel =
    data.resultColors.length > 1
      ? `${data.resultColors[0]}+${data.resultColors[1].slice(0, 1)}`
      : data.resultColors[0] || 'Red';

  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center animate-backdrop-fade"
      style={{
        background:
          'radial-gradient(circle at 50% 50%, rgba(16, 20, 42, 0.84) 0%, rgba(7, 9, 20, 0.94) 100%)',
      }}
      role="dialog"
      aria-modal="true"
    >
      {/* Front Confetti Cannon Burst & Celebratory Rain Canvas (Win Only, Zero Emojis) */}
      {isWin && (
        <>
          <canvas
            ref={canvasRef}
            className="fixed inset-0 z-[140] pointer-events-none"
          />
          {/* Left & Right SVG Party Popper Cones popping in front */}
          <div className="fixed inset-0 z-[135] pointer-events-none flex items-center justify-center">
            <div className="relative w-[360px] h-[460px]">
              <svg
                width="54"
                height="54"
                viewBox="0 0 64 64"
                fill="none"
                className="absolute bottom-[56px] -left-[8px] animate-wingo-cannon drop-shadow-[0_6px_12px_rgba(0,0,0,0.4)]"
              >
                <path d="M10 54L24 22L42 40L10 54Z" fill="#FFD43B" stroke="#FFF4C2" strokeWidth="2" strokeLinejoin="round" />
                <path d="M16 40L32 32" stroke="#F95A37" strokeWidth="4" strokeLinecap="round" />
                <path d="M21 49L37 39" stroke="#23C56B" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M36 18L44 10M46 26L56 22M30 14L32 6" stroke="#FFD43B" strokeWidth="3" strokeLinecap="round" />
                <circle cx="50" cy="14" r="3" fill="#38BDF8" />
                <circle cx="40" cy="24" r="2.5" fill="#F472B6" />
              </svg>
              <svg
                width="54"
                height="54"
                viewBox="0 0 64 64"
                fill="none"
                className="absolute bottom-[56px] -right-[8px] -scale-x-100 animate-wingo-cannon drop-shadow-[0_6px_12px_rgba(0,0,0,0.4)]"
              >
                <path d="M10 54L24 22L42 40L10 54Z" fill="#FFD43B" stroke="#FFF4C2" strokeWidth="2" strokeLinejoin="round" />
                <path d="M16 40L32 32" stroke="#F95A37" strokeWidth="4" strokeLinecap="round" />
                <path d="M21 49L37 39" stroke="#23C56B" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M36 18L44 10M46 26L56 22M30 14L32 6" stroke="#FFD43B" strokeWidth="3" strokeLinecap="round" />
                <circle cx="50" cy="14" r="3" fill="#38BDF8" />
                <circle cx="40" cy="24" r="2.5" fill="#F472B6" />
              </svg>
            </div>
          </div>
        </>
      )}

      {/* Centered Popup Card + Bottom Circular (X) Close Button */}
      <div
        className={`relative z-[130] flex flex-col items-center justify-center ${
          isWin ? 'animate-wingo-win-pop' : 'animate-wingo-lose-drop'
        }`}
      >
        {/* Card + Top Protruding 3D Winged Rocket Medallion & Ribbon Wrapper */}
        <div className="relative w-[326px] h-[446px] flex flex-col items-center">
          {/* Top 3D Winged Rocket Medallion & Ribbon SVG (Exact Replica) */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[326px] h-[146px] z-30 pointer-events-none">
            {!isWin ? (
              <svg viewBox="0 0 348 160" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="wgLoseLeftTail" x1="0" y1="75" x2="62" y2="145" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#96bce3" />
                    <stop offset="45%" stopColor="#bcd9f7" />
                    <stop offset="85%" stopColor="#7ca6d2" />
                    <stop offset="100%" stopColor="#5a85b2" />
                  </linearGradient>
                  <linearGradient id="wgLoseRightTail" x1="348" y1="75" x2="286" y2="145" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#96bce3" />
                    <stop offset="45%" stopColor="#bcd9f7" />
                    <stop offset="85%" stopColor="#7ca6d2" />
                    <stop offset="100%" stopColor="#5a85b2" />
                  </linearGradient>
                  <linearGradient id="wgLoseRibbonTrim" x1="0" y1="80" x2="348" y2="155" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#d5e9ff" />
                    <stop offset="50%" stopColor="#f2f8ff" />
                    <stop offset="100%" stopColor="#d5e9ff" />
                  </linearGradient>
                  <linearGradient id="wgLoseMainRibbon" x1="32" y1="66" x2="316" y2="124" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#6b96c3" />
                    <stop offset="15%" stopColor="#98bfe6" />
                    <stop offset="32%" stopColor="#c3dffb" />
                    <stop offset="50%" stopColor="#e3f1ff" />
                    <stop offset="68%" stopColor="#c0ddfa" />
                    <stop offset="85%" stopColor="#92b9e2" />
                    <stop offset="100%" stopColor="#6590bd" />
                  </linearGradient>
                  <linearGradient id="wgLoseRibbonUnderFold" x1="0" y1="112" x2="0" y2="138" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#355a80" />
                    <stop offset="100%" stopColor="#557ea8" />
                  </linearGradient>
                  <linearGradient id="wgLoseWingLeft" x1="78" y1="5" x2="145" y2="112" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#f7fbff" />
                    <stop offset="52%" stopColor="#d4e8fc" />
                    <stop offset="100%" stopColor="#8cb4de" />
                  </linearGradient>
                  <linearGradient id="wgLoseWingRight" x1="270" y1="5" x2="203" y2="112" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#f7fbff" />
                    <stop offset="52%" stopColor="#d4e8fc" />
                    <stop offset="100%" stopColor="#8cb4de" />
                  </linearGradient>
                  <linearGradient id="wgLoseCoinOuterRim" x1="125" y1="4" x2="225" y2="125" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#e6f2ff" />
                    <stop offset="38%" stopColor="#bdd9f7" />
                    <stop offset="75%" stopColor="#82add9" />
                    <stop offset="100%" stopColor="#b4d3f5" />
                  </linearGradient>
                  <linearGradient id="wgLoseCoinBevel" x1="135" y1="15" x2="215" y2="115" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#7ba7d5" />
                    <stop offset="50%" stopColor="#9dc2e8" />
                    <stop offset="100%" stopColor="#e3f0ff" />
                  </linearGradient>
                  <linearGradient id="wgLoseCoinCenter" x1="174" y1="18" x2="174" y2="112" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#b3d3f4" />
                    <stop offset="55%" stopColor="#95bce5" />
                    <stop offset="100%" stopColor="#7ca7d6" />
                  </linearGradient>
                  <filter id="wgLoseRibbonShadow" x="-10%" y="-10%" width="120%" height="130%">
                    <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#375f88" floodOpacity="0.42" />
                  </filter>
                  <filter id="wgLoseCoinShadow" x="-20%" y="-15%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="4" stdDeviation="4.5" floodColor="#416b96" floodOpacity="0.44" />
                  </filter>
                  <filter id="wgLoseWingShadow" x="-15%" y="-15%" width="130%" height="130%">
                    <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" floodColor="#3f6994" floodOpacity="0.3" />
                  </filter>
                </defs>
                <path
                  d="M 10 88 C 6 88, 3 91, 5 95 L 18 118 C 20 123, 21 131, 18 140 C 17 144, 19 147, 21 143 C 27 132, 42 132, 56 135 C 63 136, 68 134, 66 127 L 58 98 C 42 90, 25 88, 10 88 Z"
                  fill="url(#wgLoseLeftTail)"
                  stroke="url(#wgLoseRibbonTrim)"
                  strokeWidth="1.8"
                />
                <path
                  d="M 338 88 C 342 88, 345 91, 343 95 L 330 118 C 328 123, 327 131, 330 140 C 331 144, 329 147, 327 143 C 321 132, 306 132, 292 135 C 285 136, 280 134, 282 127 L 290 98 C 306 90, 323 88, 338 88 Z"
                  fill="url(#wgLoseRightTail)"
                  stroke="url(#wgLoseRibbonTrim)"
                  strokeWidth="1.8"
                />
                <path d="M 45 126 C 45 115 74 111 94 122 C 74 125 56 129 45 126 Z" fill="url(#wgLoseRibbonUnderFold)" />
                <path d="M 303 126 C 303 115 274 111 254 122 C 274 125 292 129 303 126 Z" fill="url(#wgLoseRibbonUnderFold)" />
                <g filter="url(#wgLoseRibbonShadow)">
                  <path
                    d="M 32 67 C 29 63, 33 58, 41 56 C 82 45, 124 43, 174 43 C 224 43, 266 45, 307 56 C 315 58, 319 63, 316 67 L 303 121 C 301 126, 296 127, 289 124 C 256 109, 220 103, 174 103 C 128 103, 92 109, 59 124 C 52 127, 47 126, 45 121 Z"
                    fill="url(#wgLoseMainRibbon)"
                    stroke="#d2e7fc"
                    strokeWidth="1.4"
                  />
                </g>
                <path d="M 137 108 L 118 119 M 211 108 L 230 119" stroke="#e3f1ff" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
                <g filter="url(#wgLoseWingShadow)">
                  <path d="M 124 48 C 105 34, 94 17, 100 2 C 110 12, 120 23, 132 30 Z" fill="url(#wgLoseWingLeft)" />
                  <path d="M 120 66 C 97 57, 81 43, 82 29 C 94 35, 109 43, 123 47 Z" fill="url(#wgLoseWingLeft)" />
                  <path d="M 120 81 C 95 78, 80 68, 80 56 C 92 59, 107 63, 122 64 Z" fill="url(#wgLoseWingLeft)" />
                  <path d="M 126 95 C 104 96, 88 90, 87 80 C 99 82, 112 83, 127 81 Z" fill="url(#wgLoseWingLeft)" />
                  <path d="M 135 104 C 118 107, 106 104, 104 97 C 114 97, 125 96, 135 92 Z" fill="#86b0dc" />
                </g>
                <g filter="url(#wgLoseWingShadow)">
                  <path d="M 224 48 C 243 34, 254 17, 248 2 C 238 12, 228 23, 216 30 Z" fill="url(#wgLoseWingRight)" />
                  <path d="M 228 66 C 251 57, 267 43, 266 29 C 254 35, 239 43, 225 47 Z" fill="url(#wgLoseWingRight)" />
                  <path d="M 228 81 C 253 78, 268 68, 268 56 C 256 59, 241 63, 226 64 Z" fill="url(#wgLoseWingRight)" />
                  <path d="M 222 95 C 244 96, 260 90, 261 80 C 249 82, 236 83, 221 81 Z" fill="url(#wgLoseWingRight)" />
                  <path d="M 213 104 C 230 107, 242 104, 244 97 C 234 97, 223 96, 213 92 Z" fill="#86b0dc" />
                </g>
                <g filter="url(#wgLoseCoinShadow)">
                  <circle cx="174" cy="64" r="62" fill="url(#wgLoseCoinOuterRim)" stroke="#f2f8ff" strokeWidth="1.4" />
                  <circle cx="174" cy="64" r="53.5" fill="url(#wgLoseCoinBevel)" />
                  <circle cx="174" cy="64" r="49.5" fill="#cde3fa" />
                  <circle cx="174" cy="64" r="46" fill="url(#wgLoseCoinCenter)" />
                  <circle cx="174" cy="64" r="43" stroke="#d9ebfc" strokeWidth="1.1" opacity="0.75" />
                </g>
                <g>
                  <path
                    d="M 174 25 C 184.5 34.5, 191 49, 191 65 C 195 69, 198 75.5, 197 84 C 197 86, 195 87, 193 85 L 187.5 80 L 160.5 80 L 155 85 C 153 87, 151 86, 151 84 C 150 75.5, 153 69, 157 65 C 157 49, 163.5 34.5, 174 25 Z"
                    fill="#f7fbff"
                  />
                  <circle cx="174" cy="54.5" r="11" fill="#8ab4e1" />
                  <path d="M 175.4 47.5 L 169.2 55 L 173.8 55 L 172.2 61.5 L 178.8 53.8 L 174.2 53.8 Z" fill="#f7fbff" />
                  <path d="M 174 84 C 178.8 87.8, 180.5 92.5, 174 99 C 167.5 92.5, 169.2 87.8, 174 84 Z" fill="#f7fbff" />
                </g>
              </svg>
            ) : (
              <svg viewBox="0 0 348 160" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="wgWinLeftTail" x1="0" y1="75" x2="62" y2="145" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#f29a4b" />
                    <stop offset="45%" stopColor="#f7b36b" />
                    <stop offset="85%" stopColor="#e38234" />
                    <stop offset="100%" stopColor="#c9651c" />
                  </linearGradient>
                  <linearGradient id="wgWinRightTail" x1="348" y1="75" x2="286" y2="145" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#f29a4b" />
                    <stop offset="45%" stopColor="#f7b36b" />
                    <stop offset="85%" stopColor="#e38234" />
                    <stop offset="100%" stopColor="#c9651c" />
                  </linearGradient>
                  <linearGradient id="wgWinRibbonTrim" x1="0" y1="80" x2="348" y2="155" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#ffd599" />
                    <stop offset="50%" stopColor="#ffebd0" />
                    <stop offset="100%" stopColor="#ffd599" />
                  </linearGradient>
                  <linearGradient id="wgWinMainRibbon" x1="32" y1="66" x2="316" y2="124" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#dc7027" />
                    <stop offset="14%" stopColor="#f59a44" />
                    <stop offset="30%" stopColor="#ffb969" />
                    <stop offset="50%" stopColor="#ffcea0" />
                    <stop offset="70%" stopColor="#ffb563" />
                    <stop offset="86%" stopColor="#ee8e39" />
                    <stop offset="100%" stopColor="#cf621c" />
                  </linearGradient>
                  <linearGradient id="wgWinRibbonUnderFold" x1="0" y1="112" x2="0" y2="138" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#692305" />
                    <stop offset="100%" stopColor="#9e3e0e" />
                  </linearGradient>
                  <linearGradient id="wgWinWingLeft" x1="78" y1="5" x2="145" y2="112" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#fff8f2" />
                    <stop offset="55%" stopColor="#ffe2cf" />
                    <stop offset="100%" stopColor="#f5b389" />
                  </linearGradient>
                  <linearGradient id="wgWinWingRight" x1="270" y1="5" x2="203" y2="112" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#fff8f2" />
                    <stop offset="55%" stopColor="#ffe2cf" />
                    <stop offset="100%" stopColor="#f5b389" />
                  </linearGradient>
                  <linearGradient id="wgWinCoinOuterRim" x1="125" y1="4" x2="225" y2="125" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#ffe0a6" />
                    <stop offset="35%" stopColor="#ffd280" />
                    <stop offset="75%" stopColor="#f7ad45" />
                    <stop offset="100%" stopColor="#ffc978" />
                  </linearGradient>
                  <linearGradient id="wgWinCoinBevel" x1="135" y1="15" x2="215" y2="115" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#f59c2f" />
                    <stop offset="50%" stopColor="#fbbd4c" />
                    <stop offset="100%" stopColor="#fff0c4" />
                  </linearGradient>
                  <linearGradient id="wgWinCoinCenter" x1="174" y1="18" x2="174" y2="112" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#ffca3a" />
                    <stop offset="55%" stopColor="#ffb31f" />
                    <stop offset="100%" stopColor="#f5930c" />
                  </linearGradient>
                  <filter id="wgWinRibbonShadow" x="-10%" y="-10%" width="120%" height="130%">
                    <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#7c2407" floodOpacity="0.46" />
                  </filter>
                  <filter id="wgWinCoinShadow" x="-20%" y="-15%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="4" stdDeviation="4.5" floodColor="#9e3808" floodOpacity="0.45" />
                  </filter>
                  <filter id="wgWinWingShadow" x="-15%" y="-15%" width="130%" height="130%">
                    <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" floodColor="#8d2f07" floodOpacity="0.3" />
                  </filter>
                </defs>
                <path
                  d="M 10 88 C 6 88, 3 91, 5 95 L 18 118 C 20 123, 21 131, 18 140 C 17 144, 19 147, 21 143 C 27 132, 42 132, 56 135 C 63 136, 68 134, 66 127 L 58 98 C 42 90, 25 88, 10 88 Z"
                  fill="url(#wgWinLeftTail)"
                  stroke="url(#wgWinRibbonTrim)"
                  strokeWidth="1.8"
                />
                <path
                  d="M 338 88 C 342 88, 345 91, 343 95 L 330 118 C 328 123, 327 131, 330 140 C 331 144, 329 147, 327 143 C 321 132, 306 132, 292 135 C 285 136, 280 134, 282 127 L 290 98 C 306 90, 323 88, 338 88 Z"
                  fill="url(#wgWinRightTail)"
                  stroke="url(#wgWinRibbonTrim)"
                  strokeWidth="1.8"
                />
                <path d="M 45 126 C 45 115 74 111 94 122 C 74 125 56 129 45 126 Z" fill="url(#wgWinRibbonUnderFold)" />
                <path d="M 303 126 C 303 115 274 111 254 122 C 274 125 292 129 303 126 Z" fill="url(#wgWinRibbonUnderFold)" />
                <g filter="url(#wgWinRibbonShadow)">
                  <path
                    d="M 32 67 C 29 63, 33 58, 41 56 C 82 45, 124 43, 174 43 C 224 43, 266 45, 307 56 C 315 58, 319 63, 316 67 L 303 121 C 301 126, 296 127, 289 124 C 256 109, 220 103, 174 103 C 128 103, 92 109, 59 124 C 52 127, 47 126, 45 121 Z"
                    fill="url(#wgWinMainRibbon)"
                    stroke="#f9b56c"
                    strokeWidth="1.4"
                  />
                </g>
                <path d="M 137 108 L 118 119 M 211 108 L 230 119" stroke="#ffd2a6" strokeWidth="1.8" strokeLinecap="round" opacity="0.75" />
                <g filter="url(#wgWinWingShadow)">
                  <path d="M 124 48 C 105 34, 94 17, 100 2 C 110 12, 120 23, 132 30 Z" fill="url(#wgWinWingLeft)" />
                  <path d="M 120 66 C 97 57, 81 43, 82 29 C 94 35, 109 43, 123 47 Z" fill="url(#wgWinWingLeft)" />
                  <path d="M 120 81 C 95 78, 80 68, 80 56 C 92 59, 107 63, 122 64 Z" fill="url(#wgWinWingLeft)" />
                  <path d="M 126 95 C 104 96, 88 90, 87 80 C 99 82, 112 83, 127 81 Z" fill="url(#wgWinWingLeft)" />
                  <path d="M 135 104 C 118 107, 106 104, 104 97 C 114 97, 125 96, 135 92 Z" fill="#f3ae84" />
                </g>
                <g filter="url(#wgWinWingShadow)">
                  <path d="M 224 48 C 243 34, 254 17, 248 2 C 238 12, 228 23, 216 30 Z" fill="url(#wgWinWingRight)" />
                  <path d="M 228 66 C 251 57, 267 43, 266 29 C 254 35, 239 43, 225 47 Z" fill="url(#wgWinWingRight)" />
                  <path d="M 228 81 C 253 78, 268 68, 268 56 C 256 59, 241 63, 226 64 Z" fill="url(#wgWinWingRight)" />
                  <path d="M 222 95 C 244 96, 260 90, 261 80 C 249 82, 236 83, 221 81 Z" fill="url(#wgWinWingRight)" />
                  <path d="M 213 104 C 230 107, 242 104, 244 97 C 234 97, 223 96, 213 92 Z" fill="#f3ae84" />
                </g>
                <g filter="url(#wgWinCoinShadow)">
                  <circle cx="174" cy="64" r="62" fill="url(#wgWinCoinOuterRim)" stroke="#ffeed1" strokeWidth="1.4" />
                  <circle cx="174" cy="64" r="53.5" fill="url(#wgWinCoinBevel)" />
                  <circle cx="174" cy="64" r="49.5" fill="#ffd97d" />
                  <circle cx="174" cy="64" r="46" fill="url(#wgWinCoinCenter)" />
                  <circle cx="174" cy="64" r="43" stroke="#ffdf7a" strokeWidth="1.1" opacity="0.65" />
                </g>
                <g>
                  <path
                    d="M 174 25 C 184.5 34.5, 191 49, 191 65 C 195 69, 198 75.5, 197 84 C 197 86, 195 87, 193 85 L 187.5 80 L 160.5 80 L 155 85 C 153 87, 151 86, 151 84 C 150 75.5, 153 69, 157 65 C 157 49, 163.5 34.5, 174 25 Z"
                    fill="#fff7eb"
                  />
                  <circle cx="174" cy="54.5" r="11" fill="#f6a01a" />
                  <path d="M 175.4 47.5 L 169.2 55 L 173.8 55 L 172.2 61.5 L 178.8 53.8 L 174.2 53.8 Z" fill="#fff7eb" />
                  <path d="M 174 84 C 178.8 87.8, 180.5 92.5, 174 99 C 167.5 92.5, 169.2 87.8, 174 84 Z" fill="#fff7eb" />
                </g>
              </svg>
            )}
          </div>

          {/* Main Rounded Card Body */}
          <div
            className="absolute top-[76px] w-[292px] h-[370px] rounded-[18px] flex flex-col items-center pt-[47px] z-20 overflow-visible"
            style={{
              background: isWin
                ? 'linear-gradient(180deg, #eb7944 0%, #ef6f3d 28%, #f35e3a 58%, #f74c39 86%, #f64438 100%)'
                : 'linear-gradient(180deg, #c7dff7 0%, #bbd6f2 28%, #a8c9ec 60%, #96bce5 86%, #8cb3df 100%)',
              boxShadow: isWin
                ? '0 18px 42px rgba(0, 0, 0, 0.62), inset 0 1.5px 3px rgba(255, 215, 180, 0.32)'
                : '0 18px 42px rgba(0, 0, 0, 0.65), inset 0 1.5px 3px rgba(255, 255, 255, 0.55)',
            }}
          >
            {/* Subtle radial sheen under top medallion */}
            <div
              className="absolute top-0 left-1/2 -translate-x-1/2 w-[215px] h-[52px] pointer-events-none rounded-t-[18px]"
              style={{
                background: isWin
                  ? 'radial-gradient(ellipse at top, rgba(255, 178, 120, 0.36) 0%, rgba(255, 140, 80, 0) 75%)'
                  : 'radial-gradient(ellipse at top, rgba(235, 246, 255, 0.65) 0%, rgba(200, 226, 252, 0) 75%)',
              }}
            />

            {/* Heading */}
            <h2
              className="text-center font-bold leading-[1.2] tracking-[0.2px]"
              style={{
                color: isWin ? '#ffffff' : '#4f769e',
                fontSize: isWin ? '23px' : '22px',
                textShadow: isWin ? '0 1px 2px rgba(168, 48, 16, 0.22)' : 'none',
              }}
            >
              {isWin ? 'Congratulations' : 'Sorry'}
            </h2>

            {/* Real Lottery Results Row */}
            <div className="mt-[24px] w-full px-[16px] flex items-center justify-center gap-[6.5px]">
              <span
                className="text-[12px] font-medium whitespace-nowrap mr-[3px]"
                style={{
                  color: isWin ? 'rgba(255, 236, 224, 0.95)' : '#5d84ad',
                }}
              >
                Lottery results
              </span>
              <span
                className="inline-flex items-center justify-center h-[23px] min-w-[48px] px-2 rounded-[5px] text-white text-[11px] font-semibold shadow-sm"
                style={pillStyle}
              >
                {colorLabel}
              </span>
              <span
                className="inline-flex items-center justify-center w-[23px] h-[23px] rounded-full text-white text-[11.5px] font-semibold shadow-sm"
                style={pillStyle}
              >
                {data.resultNumber}
              </span>
              <span
                className="inline-flex items-center justify-center h-[23px] min-w-[46px] px-2 rounded-[5px] text-white text-[11px] font-semibold shadow-sm"
                style={pillStyle}
              >
                {data.resultSize}
              </span>
            </div>

            {/* Dispenser Slot + Flared 3D White Receipt Ticket */}
            <div className="relative mt-[19px] w-[262px] h-[144px] flex flex-col items-center">
              <div
                className="w-[262px] h-[25px] rounded-full flex items-center justify-center z-[1]"
                style={{
                  background: isWin
                    ? 'linear-gradient(180deg, #f38858 0%, #f57d4f 100%)'
                    : 'linear-gradient(180deg, #bad7f3 0%, #c4def7 100%)',
                  boxShadow: isWin
                    ? '0 2px 4px rgba(172, 40, 18, 0.28), inset 0 1px 1px rgba(255, 210, 182, 0.48)'
                    : '0 2px 4px rgba(55, 95, 140, 0.18), inset 0 1px 1.5px rgba(255, 255, 255, 0.72)',
                }}
              >
                <div
                  className="w-[248px] h-[15px] rounded-full"
                  style={{
                    background: isWin
                      ? 'linear-gradient(180deg, #701008 0%, #991c11 65%, #ad2417 100%)'
                      : 'linear-gradient(180deg, #476f97 0%, #5882ac 65%, #6590ba 100%)',
                    boxShadow: isWin
                      ? 'inset 0 2.5px 4px rgba(42, 4, 0, 0.78)'
                      : 'inset 0 2.5px 4px rgba(28, 52, 78, 0.65)',
                  }}
                />
              </div>

              {/* Sliding Receipt Ticket */}
              <div className="absolute top-[11px] left-1/2 w-[260px] h-[130px] z-[5] origin-top animate-wingo-ticket-print">
                <svg viewBox="0 0 310 155" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <linearGradient id="wgLosePaperGrad" x1="155" y1="0" x2="155" y2="132" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#9cbce0" />
                      <stop offset="10%" stopColor="#c8ddf4" />
                      <stop offset="28%" stopColor="#eaf3fc" />
                      <stop offset="65%" stopColor="#ffffff" />
                      <stop offset="100%" stopColor="#ffffff" />
                    </linearGradient>
                    <linearGradient id="wgWinPaperGrad" x1="155" y1="0" x2="155" y2="132" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#f5aeb0" />
                      <stop offset="9%" stopColor="#fbd2d4" />
                      <stop offset="32%" stopColor="#fdeaea" />
                      <stop offset="68%" stopColor="#ffffff" />
                      <stop offset="100%" stopColor="#ffffff" />
                    </linearGradient>
                    <radialGradient id="wgLosePaperShadow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#3c6694" stopOpacity="0.72" />
                      <stop offset="65%" stopColor="#5884b4" stopOpacity="0.42" />
                      <stop offset="100%" stopColor="#8eb6e1" stopOpacity="0" />
                    </radialGradient>
                    <radialGradient id="wgWinPaperShadow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#9e0e08" stopOpacity="0.88" />
                      <stop offset="65%" stopColor="#b81710" stopOpacity="0.52" />
                      <stop offset="100%" stopColor="#f64b39" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <ellipse
                    cx="155"
                    cy="138"
                    rx="146"
                    ry="13"
                    fill={isWin ? 'url(#wgWinPaperShadow)' : 'url(#wgLosePaperShadow)'}
                  />
                  <path
                    d="M 5 129 L 305 129 L 303 134.5 L 7 134.5 Z"
                    fill={isWin ? '#e8e8e8' : '#d9e6f4'}
                  />
                  <path
                    d="M 31 0 L 279 0 C 279 42, 291 88, 305 129 L 5 129 C 19 88, 31 42, 31 0 Z"
                    fill={isWin ? 'url(#wgWinPaperGrad)' : 'url(#wgLosePaperGrad)'}
                  />
                </svg>

                {isWin ? (
                  <div className="absolute inset-0 flex flex-col items-center pt-[12px] z-10 px-4">
                    <div className="text-[#e26466] text-[14px] font-bold leading-[1.2] tracking-[0.15px]">
                      Bonus
                    </div>
                    <div className="mt-[4px] text-[#df4a4a] text-[23px] font-bold leading-[1.15] tracking-[0.35px]">
                      ₹{formatBonusAmount(data.totalPayoutAmount)}
                    </div>
                    <div className="mt-[10px] text-[#9b9fa8] text-[10.5px] font-medium tracking-[0.1px] text-center leading-tight">
                      Period:{data.shortIntervalLabel} {data.period}
                    </div>
                  </div>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center pt-[14px] z-10 px-4">
                    <div className="text-[#6e7b8b] text-[24px] font-bold leading-[1.15] tracking-[0.2px]">
                      Lose
                    </div>
                    <div className="mt-[8px] text-[#8f9cab] text-[11px] font-medium leading-[1.35] text-center">
                      Period: {data.intervalLabel}
                      <br />
                      {data.period}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Left "3 seconds auto close" Toggle */}
            <button
              type="button"
              onClick={() => setAutoCloseEnabled((prev) => !prev)}
              className="mt-auto mb-[22px] w-full pl-[19px] flex items-center gap-[8.5px] focus:outline-none text-left"
            >
              <span
                className="w-[22px] h-[22px] rounded-full flex items-center justify-center transition-all"
                style={{
                  border: isWin
                    ? autoCloseEnabled
                      ? '1.4px solid #ffffff'
                      : '1.4px solid rgba(255, 214, 206, 0.72)'
                    : autoCloseEnabled
                    ? '1.3px solid rgba(240, 248, 255, 0.92)'
                    : '1.3px solid rgba(235, 245, 255, 0.85)',
                  background: isWin
                    ? autoCloseEnabled
                      ? 'rgba(255, 255, 255, 0.22)'
                      : 'rgba(255, 255, 255, 0.04)'
                    : autoCloseEnabled
                    ? 'rgba(225, 240, 255, 0.34)'
                    : 'rgba(215, 234, 252, 0.16)',
                }}
              >
                {autoCloseEnabled && (
                  <svg width="11" height="9" viewBox="0 0 11 9" fill="none">
                    <path
                      d="M1.5 4.6L4.2 7.3L9.6 1.5"
                      stroke="#FFFFFF"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </span>
              <span
                className="text-[12.2px] font-medium tracking-[0.1px]"
                style={{ color: isWin ? '#ffdcd6' : '#eef6ff' }}
              >
                {autoCloseEnabled ? `${secondsLeft} seconds auto close` : '3 seconds auto close'}
              </span>
            </button>
          </div>
        </div>

        {/* Bottom Circular Close (X) Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close result popup"
          className="mt-[15px] w-[32px] h-[32px] rounded-full border-2 border-white bg-[#14181e]/55 flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.48)] active:scale-90 transition-transform focus:outline-none"
        >
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
            <path
              d="M1.8 1.8L12.2 12.2M12.2 1.8L1.8 12.2"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
};
