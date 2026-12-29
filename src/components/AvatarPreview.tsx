import { useId } from 'react';
import type { AvatarAppearance } from '../types/game';

interface AvatarPreviewProps {
  avatar: AvatarAppearance;
  jerseyColor?: string;
  secondaryColor?: string;
  size?: number;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function shiftHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return hex;
  const rr = clampByte(r + delta).toString(16).padStart(2, '0');
  const gg = clampByte(g + delta).toString(16).padStart(2, '0');
  const bb = clampByte(b + delta).toString(16).padStart(2, '0');
  return `#${rr}${gg}${bb}`;
}

function mixHex(a: string, b: string, t: number): string {
  const parse = (h: string) => {
    const clean = h.replace('#', '');
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : clean.padEnd(6, '0').slice(0, 6);
    return [
      parseInt(full.slice(0, 2), 16) || 128,
      parseInt(full.slice(2, 4), 16) || 100,
      parseInt(full.slice(4, 6), 16) || 80,
    ];
  };
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  const rr = clampByte(r1 + (r2 - r1) * t).toString(16).padStart(2, '0');
  const gg = clampByte(g1 + (g2 - g1) * t).toString(16).padStart(2, '0');
  const bb = clampByte(b1 + (b2 - b1) * t).toString(16).padStart(2, '0');
  return `#${rr}${gg}${bb}`;
}

const HEAD_PATHS = [
  // 0: Classic oval athletic
  'M20.2,23.5 C20.2,13.2 25.5,10.2 32,10.2 C38.5,10.2 43.8,13.2 43.8,23.5 C43.8,31.2 41.2,37.8 36.4,40.8 C34.8,41.8 33.4,42.3 32,42.3 C30.6,42.3 29.2,41.8 27.6,40.8 C22.8,37.8 20.2,31.2 20.2,23.5 Z',
  // 1: Chiseled square jaw
  'M20.0,23.2 C20.0,13.2 25.2,10.4 32,10.4 C38.8,10.4 44.0,13.2 44.0,23.2 C44.0,30.6 42.3,36.8 37.8,40.2 C35.8,41.7 33.8,42.1 32,42.1 C30.2,42.1 28.2,41.7 26.2,40.2 C21.7,36.8 20.0,30.6 20.0,23.2 Z',
  // 2: Sculpted diamond
  'M20.6,23.8 C20.6,13.6 25.6,10.0 32,10.0 C38.4,10.0 43.4,13.6 43.4,23.8 C43.4,30.8 40.6,37.2 35.4,41.1 C34.1,42.1 33.0,42.5 32,42.5 C31.0,42.5 29.9,42.1 28.6,41.1 C23.4,37.2 20.6,30.8 20.6,23.8 Z',
  // 3: Slightly fuller round jaw
  'M19.6,23.8 C19.6,13.4 25.2,10.4 32,10.4 C38.8,10.4 44.4,13.4 44.4,23.8 C44.4,31.6 41.4,38.0 36.8,40.7 C35.0,41.7 33.5,42.1 32,42.1 C30.5,42.1 29.0,41.7 27.2,40.7 C22.6,38.0 19.6,31.6 19.6,23.8 Z',
  // 4: Narrow sleek athletic
  'M20.8,23.4 C20.8,13.2 25.8,10.0 32,10.0 C38.2,10.0 43.2,13.2 43.2,23.4 C43.2,31.0 40.6,37.8 36.0,41.0 C34.4,42.1 33.2,42.5 32,42.5 C30.8,42.5 29.6,42.1 28.0,41.0 C23.4,37.8 20.8,31.0 20.8,23.4 Z',
  // 5: Broad strong face
  'M19.4,23.4 C19.4,13.4 25.0,10.4 32,10.4 C39.0,10.4 44.6,13.4 44.6,23.4 C44.6,31.0 42.0,37.4 37.2,40.5 C35.4,41.7 33.7,42.1 32,42.1 C30.3,42.1 28.6,41.7 26.8,40.5 C22.0,37.4 19.4,31.0 19.4,23.4 Z',
];

const IRIS_COLORS = ['#3b2618', '#2c1e14', '#4a321f', '#38573b', '#3a556e', '#523620'];

export function AvatarPreview({
  avatar,
  jerseyColor = '#059669',
  secondaryColor = '#0f172a',
  size = 44,
}: AvatarPreviewProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const preset = Math.abs(avatar.facePreset ?? 0) % 6;

  const skin = avatar.skinTone || '#c98e65';
  const skinHighlight = shiftHex(skin, 28);
  const skinShadow = shiftHex(skin, -26);
  const skinDeep = shiftHex(skin, -48);
  const cheekWarmth = mixHex(skin, '#b84a42', 0.22);
  const lipUpper = mixHex(skin, '#6f3231', 0.42);
  const lipLower = mixHex(skin, '#9d4f4b', 0.34);

  const hair = avatar.hairColor || '#1c1816';
  const hairHighlight = shiftHex(hair, 36);
  const hairShadow = shiftHex(hair, -22);
  const jerseyShadow = shiftHex(jerseyColor, -34);
  const jerseyHighlight = shiftHex(jerseyColor, 22);
  const irisColor = IRIS_COLORS[preset];

  const beadColor =
    avatar.beads === 'goldBeads'
      ? '#eab308'
      : avatar.beads === 'whiteBeads'
      ? '#f1f5f9'
      : avatar.beads === 'clubColorBeads'
      ? jerseyColor
      : avatar.beads === 'mixedBeads'
      ? '#d97706'
      : null;

  const headPath = HEAD_PATHS[preset];
  const browTilt = preset % 2 === 0 ? 0.5 : -0.2;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="rounded-lg shrink-0 overflow-hidden ring-1 ring-black/10 dark:ring-white/10"
      aria-hidden="true"
    >
      <defs>
        {/* Studio portrait backdrop */}
        <radialGradient id={`${uid}_bg`} cx="50%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="65%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </radialGradient>

        {/* Subtle club rim glow */}
        <radialGradient id={`${uid}_rim`} cx="50%" cy="95%" r="55%">
          <stop offset="0%" stopColor={jerseyColor} stopOpacity="0.45" />
          <stop offset="100%" stopColor={jerseyColor} stopOpacity="0" />
        </radialGradient>

        {/* Realistic sculpted skin lighting */}
        <radialGradient id={`${uid}_skin`} cx="44%" cy="34%" r="68%">
          <stop offset="0%" stopColor={skinHighlight} />
          <stop offset="56%" stopColor={skin} />
          <stop offset="100%" stopColor={skinShadow} />
        </radialGradient>

        {/* Neck vertical shading */}
        <linearGradient id={`${uid}_neck`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={skinShadow} />
          <stop offset="30%" stopColor={skin} />
          <stop offset="68%" stopColor={skin} />
          <stop offset="100%" stopColor={skinShadow} />
        </linearGradient>

        {/* Hair crown volume gradient */}
        <radialGradient id={`${uid}_hair`} cx="42%" cy="24%" r="70%">
          <stop offset="0%" stopColor={hairHighlight} />
          <stop offset="55%" stopColor={hair} />
          <stop offset="100%" stopColor={hairShadow} />
        </radialGradient>

        {/* Beard fade gradient (thinner at cheeks, denser at chin) */}
        <linearGradient id={`${uid}_beard`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={hair} stopOpacity="0.32" />
          <stop offset="35%" stopColor={hair} stopOpacity="0.78" />
          <stop offset="100%" stopColor={hairShadow} stopOpacity="0.96" />
        </linearGradient>

        {/* Stubble texture fade */}
        <linearGradient id={`${uid}_stubble`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={hair} stopOpacity="0.12" />
          <stop offset="45%" stopColor={hair} stopOpacity="0.32" />
          <stop offset="100%" stopColor={hairShadow} stopOpacity="0.44" />
        </linearGradient>

        {/* Club jersey shading */}
        <linearGradient id={`${uid}_kit`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={jerseyHighlight} />
          <stop offset="50%" stopColor={jerseyColor} />
          <stop offset="100%" stopColor={jerseyShadow} />
        </linearGradient>

        {/* Head clip mask for crisp skin-fade & beard edges */}
        <clipPath id={`${uid}_headClip`}>
          <path d={headPath} />
        </clipPath>

        {/* Stipple pattern for realistic buzz & stubble */}
        <pattern id={`${uid}_stipple`} width="2.4" height="2.4" patternUnits="userSpaceOnUse">
          <circle cx="0.7" cy="0.8" r="0.42" fill={hairShadow} opacity="0.55" />
          <circle cx="1.9" cy="1.9" r="0.36" fill={hair} opacity="0.45" />
        </pattern>
      </defs>

      {/* Studio backdrop */}
      <rect width="64" height="64" fill={`url(#${uid}_bg)`} />
      <rect width="64" height="64" fill={`url(#${uid}_rim)`} />

      {/* Back hair volume (afro / dreads / braids / ponytail) */}
      {avatar.hairStyle === 'afro' && (
        <g>
          <circle cx="32" cy="21.5" r="17.8" fill={`url(#${uid}_hair)`} />
          {[
            [18.5, 22, 6.2],
            [21, 14, 6.5],
            [27, 9.5, 6.2],
            [35, 9.5, 6.4],
            [41.5, 13.5, 6.3],
            [45.2, 21.5, 6.0],
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill={i % 2 === 0 ? hair : hairHighlight} opacity={i % 2 === 0 ? 0.95 : 0.35} />
          ))}
        </g>
      )}

      {(avatar.hairStyle === 'braids' || avatar.hairStyle === 'dreads' || avatar.hairStyle === 'ponytail') && (
        <g>
          {avatar.hairStyle === 'ponytail' ? (
            <>
              <path
                d="M27,20 C24,27 25,38 28,45 L36,45 C39,38 40,27 37,20 Z"
                fill={`url(#${uid}_hair)`}
              />
              <path d="M29.5,24 C28,31 28.5,38 30,44" stroke={hairHighlight} strokeWidth="0.8" opacity="0.4" fill="none" />
              <path d="M34.5,24 C36,31 35.5,38 34,44" stroke={hairShadow} strokeWidth="0.9" opacity="0.5" fill="none" />
            </>
          ) : (
            [-14, -10.5, -7, -3.5, 0, 3.5, 7, 10.5, 14].map((ox, i) => {
              const len = avatar.hairStyle === 'dreads' ? 21 + (i % 3) * 2.2 : 19.5 + (i % 2) * 1.8;
              const w = avatar.hairStyle === 'dreads' ? 3.5 : 2.6;
              const x = 32 + ox;
              return (
                <g key={ox}>
                  <path
                    d={`M${x - w / 2},21 Q${x + (ox < 0 ? -1.4 : 1.4)},30 ${x - w / 2 + (ox < 0 ? -1 : 1)},${21 + len} L${x + w / 2 + (ox < 0 ? -1 : 1)},${21 + len} Q${x + (ox < 0 ? 0.5 : 1.5)},30 ${x + w / 2},21 Z`}
                    fill={i % 2 === 0 ? hair : hairShadow}
                  />
                  {/* Woven highlight */}
                  <line
                    x1={x}
                    y1={23}
                    x2={x + (ox < 0 ? -0.7 : 0.7)}
                    y2={21 + len - 2}
                    stroke={hairHighlight}
                    strokeWidth="0.6"
                    strokeDasharray="1.8 1.6"
                    opacity="0.45"
                  />
                  {beadColor && (i === 1 || i === 3 || i === 5 || i === 7 || avatar.hairStyle === 'braids') && (
                    <g>
                      <rect
                        x={x - 1.5 + (ox < 0 ? -0.8 : 0.8)}
                        y={21 + len - 4.2}
                        width="3"
                        height="2.6"
                        rx="0.8"
                        fill={
                          avatar.beads === 'mixedBeads'
                            ? i % 2 === 0
                              ? '#facc15'
                              : '#f8fafc'
                            : beadColor
                        }
                      />
                      <line
                        x1={x - 1 + (ox < 0 ? -0.8 : 0.8)}
                        y1={21 + len - 3.6}
                        x2={x + 0.5 + (ox < 0 ? -0.8 : 0.8)}
                        y2={21 + len - 3.6}
                        stroke="#ffffff"
                        strokeWidth="0.5"
                        opacity="0.65"
                      />
                    </g>
                  )}
                </g>
              );
            })
          )}
        </g>
      )}

      {/* Shoulders & Realistic Club Jersey */}
      <path d="M4,64 C6,50.5 14.5,45.5 24,44.2 L40,44.2 C49.5,45.5 58,50.5 60,64 Z" fill={`url(#${uid}_kit)`} />
      {/* Shoulder seam highlights */}
      <path d="M12,51 Q18,47 24,46.2" stroke="#ffffff" strokeWidth="0.7" opacity="0.22" fill="none" />
      <path d="M52,51 Q46,47 40,46.2" stroke="#ffffff" strokeWidth="0.7" opacity="0.22" fill="none" />
      {/* Subtle chest contour */}
      <path d="M14,64 L16,54 M50,64 L48,54" stroke={jerseyShadow} strokeWidth="1.2" opacity="0.35" />
      {/* Neck opening & athletic collar trim */}
      <path d="M23.5,44.5 Q32,53.2 40.5,44.5 L38.5,43.4 Q32,50.2 25.5,43.4 Z" fill={secondaryColor} />
      <path d="M25.2,44.2 Q32,51.2 38.8,44.2" fill="none" stroke="#ffffff" strokeWidth="0.65" opacity="0.35" />
      {/* Neck inside collar */}
      <path d="M25.8,37.8 L25.8,46.5 Q32,51.6 38.2,46.5 L38.2,37.8 Z" fill={`url(#${uid}_neck)`} />
      {/* Subtle clavicles / throat shading */}
      <path d="M26,41.2 Q32,44.8 38,41.2 L38,37.8 L26,37.8 Z" fill={skinDeep} opacity="0.38" />
      <path d="M29.8,45 Q32,46.4 34.2,45" stroke={skinShadow} strokeWidth="0.7" fill="none" opacity="0.55" />

      {/* Realistic Ears with inner concha */}
      <g>
        <path d="M20.6,23.8 C17.7,23.3 17.2,28.8 19.8,31.2 C20.4,31.7 21.1,31.5 21.3,30.6" fill={skin} stroke={skinShadow} strokeWidth="0.55" />
        <path d="M20.0,25.6 C18.7,25.8 18.7,28.9 20.1,29.7" stroke={skinDeep} strokeWidth="0.8" fill="none" opacity="0.5" />
        <path d="M43.4,23.8 C46.3,23.3 46.8,28.8 44.2,31.2 C43.6,31.7 42.9,31.5 42.7,30.6" fill={skin} stroke={skinShadow} strokeWidth="0.55" />
        <path d="M44.0,25.6 C45.3,25.8 45.3,28.9 43.9,29.7" stroke={skinDeep} strokeWidth="0.8" fill="none" opacity="0.5" />
      </g>

      {/* Head Base with Sculpted Lighting */}
      <path d={headPath} fill={`url(#${uid}_skin)`} />

      {/* Clipped Facial Contour, Cheekbone Warmth, Hairline Taper & Facial Hair */}
      <g clipPath={`url(#${uid}_headClip)`}>
        {/* Forehead highlight */}
        <ellipse cx="30" cy="18" rx="7.5" ry="3.8" fill={skinHighlight} opacity="0.36" />
        {/* Side jaw contour shading */}
        <path d="M18,22 Q21,34 26,41 L20,42 Z" fill={skinDeep} opacity="0.22" />
        <path d="M46,22 Q43,34 38,41 L44,42 Z" fill={skinDeep} opacity="0.28" />
        {/* Subtle natural cheek warmth */}
        <ellipse cx="25" cy="29.5" rx="3.4" ry="2.2" fill={cheekWarmth} opacity="0.26" />
        <ellipse cx="39" cy="29.5" rx="3.4" ry="2.2" fill={cheekWarmth} opacity="0.22" />
        {/* Under-eye subtle depth */}
        <path d="M24.2,26.6 Q27,27.8 29.8,26.6" stroke={skinDeep} strokeWidth="0.9" fill="none" opacity="0.24" />
        <path d="M34.2,26.6 Q37,27.8 39.8,26.6" stroke={skinDeep} strokeWidth="0.9" fill="none" opacity="0.24" />
        {/* Bald crown specular sheen */}
        {avatar.hairStyle === 'bald' && (
          <ellipse cx="29.5" cy="14.2" rx="6.2" ry="2.8" fill="#ffffff" opacity="0.16" />
        )}
        {/* Buzz cut stippled scalp fade */}
        {avatar.hairStyle === 'buzz' && (
          <path
            d="M19,23 C19,10 45,10 45,23 L43.5,24 C42.5,18.2 38.5,16.6 32,16.6 C25.5,16.6 21.5,18.2 20.5,24 Z"
            fill={`url(#${uid}_stipple)`}
          />
        )}
        {/* Sideburn fade shadows */}
        {avatar.hairStyle !== 'bald' && (
          <>
            <path d="M19.5,20 L22.2,20 L21.8,28.5 L19.5,27.5 Z" fill={hair} opacity={avatar.hairStyle === 'fade' ? 0.35 : 0.65} />
            <path d="M44.5,20 L41.8,20 L42.2,28.5 L44.5,27.5 Z" fill={hair} opacity={avatar.hairStyle === 'fade' ? 0.35 : 0.65} />
          </>
        )}

        {/* Realistic Facial Hair (Clipped cleanly to jawline!) */}
        {avatar.facialHair === 'stubble' && (
          <g>
            <path
              d="M20.0,28.8 C20.4,34.5 24.4,41.6 32,42.6 C39.6,41.6 43.6,34.5 44.0,28.8 L41.4,29.6 C40.4,32.5 38.0,33.5 35.6,33.5 L34.4,31.9 Q32,31.3 29.6,31.9 L28.4,33.5 C26.0,33.5 23.6,32.5 22.6,29.6 Z"
              fill={`url(#${uid}_stubble)`}
            />
            <path
              d="M20.0,28.8 C20.4,34.5 24.4,41.6 32,42.6 C39.6,41.6 43.6,34.5 44.0,28.8 L41.4,29.6 C40.4,32.5 38.0,33.5 35.6,33.5 L34.4,31.9 Q32,31.3 29.6,31.9 L28.4,33.5 C26.0,33.5 23.6,32.5 22.6,29.6 Z"
              fill={`url(#${uid}_stipple)`}
              opacity="0.7"
            />
          </g>
        )}

        {avatar.facialHair === 'beard' && (
          <g>
            {/* Outer cheek-fade beard wrapping cleanly up into sideburns */}
            <path
              d="M19.6,25.6 L21.7,26.2 C22.1,29.8 24.0,32.6 26.8,33.4 L28.6,32.5 C29.8,32.0 34.2,32.0 35.4,32.5 L37.2,33.4 C40.0,32.6 41.9,29.8 42.3,26.2 L44.4,25.6 L44.8,36.0 L39.8,43.0 L24.2,43.0 L19.2,36.0 Z"
              fill={`url(#${uid}_beard)`}
            />
            {/* Sculpted denser chin & jaw beard */}
            <path
              d="M20.8,31.4 C21.8,36.4 25.5,41.8 32,42.6 C38.5,41.8 42.2,36.4 43.2,31.4 C40.8,34.2 38.0,35.6 35.4,35.6 C34.4,37.1 33.4,37.7 32,37.7 C30.6,37.7 29.6,37.1 28.6,35.6 C26.0,35.6 23.2,34.2 20.8,31.4 Z"
              fill={hair}
              opacity="0.9"
            />
            {/* Fine realistic beard hair strokes */}
            {[-9, -6.5, -4, -1.5, 1, 3.5, 6, 8.5].map((ox) => (
              <line
                key={ox}
                x1={32 + ox}
                y1={35.2}
                x2={32 + ox * 0.85}
                y2={41.6}
                stroke={ox % 2 === 0 ? hairHighlight : hairShadow}
                strokeWidth="0.65"
                opacity={ox % 2 === 0 ? 0.3 : 0.45}
              />
            ))}
          </g>
        )}
      </g>

      {/* Realistic Nose (bridge light, side shade, tip & soft nostrils) */}
      <g>
        <path d="M31.0,24.4 L30.5,29.8" stroke={skinDeep} strokeWidth="0.7" opacity="0.28" fill="none" strokeLinecap="round" />
        <path d="M32.1,24.2 L32.2,29.6" stroke={skinHighlight} strokeWidth="0.85" opacity="0.52" fill="none" strokeLinecap="round" />
        <path d="M29.9,30.2 Q32,31.4 34.1,30.2" stroke={skinDeep} strokeWidth="0.75" opacity="0.48" fill="none" strokeLinecap="round" />
        <ellipse cx="30.6" cy="30.4" rx="0.85" ry="0.45" fill={skinDeep} opacity="0.62" />
        <ellipse cx="33.4" cy="30.4" rx="0.85" ry="0.45" fill={skinDeep} opacity="0.62" />
      </g>

      {/* Realistic Eyes (sclera, iris, pupil, eyelids, specular catchlights) */}
      {[27.1, 36.9].map((ex, side) => {
        const isLeft = side === 0;
        const eyePath = isLeft
          ? `M${ex - 3.0},24.8 Q${ex},22.8 ${ex + 2.9},24.7 Q${ex},26.4 ${ex - 3.0},24.8 Z`
          : `M${ex - 2.9},24.7 Q${ex},22.8 ${ex + 3.0},24.8 Q${ex},26.4 ${ex - 2.9},24.7 Z`;
        return (
          <g key={ex}>
            {/* Upper eyelid crease */}
            <path
              d={`M${ex - 2.9},23.4 Q${ex},22.0 ${ex + 2.9},23.5`}
              stroke={skinDeep}
              strokeWidth="0.65"
              opacity="0.45"
              fill="none"
              strokeLinecap="round"
            />
            {/* Sclera */}
            <path d={eyePath} fill="#f4f3ef" />
            {/* Iris */}
            <circle cx={ex} cy="24.75" r="1.42" fill={irisColor} />
            {/* Pupil */}
            <circle cx={ex} cy="24.75" r="0.76" fill="#0f172a" />
            {/* Bright life catchlight */}
            <circle cx={ex - 0.45} cy="24.25" r="0.42" fill="#ffffff" opacity="0.92" />
            {/* Crisp upper lash line */}
            <path
              d={`M${ex - 3.0},24.75 Q${ex},22.65 ${ex + 3.0},24.75`}
              stroke="#1f1714"
              strokeWidth="1.0"
              fill="none"
              strokeLinecap="round"
            />
            {/* Subtle lower lid line */}
            <path
              d={`M${ex - 2.4},25.4 Q${ex},26.35 ${ex + 2.4},25.4`}
              stroke={skinDeep}
              strokeWidth="0.45"
              opacity="0.55"
              fill="none"
            />
          </g>
        );
      })}

      {/* Realistic Contoured Eyebrows */}
      <path
        d={`M23.5,${22.1 + browTilt * 0.4} Q26.8,20.5 30.1,${21.6 - browTilt * 0.3}`}
        stroke={hair}
        strokeWidth="1.75"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d={`M33.9,${21.6 - browTilt * 0.3} Q37.2,20.5 40.5,${22.1 + browTilt * 0.4}`}
        stroke={hair}
        strokeWidth="1.75"
        fill="none"
        strokeLinecap="round"
      />

      {/* Realistic Lips & Confident Expression */}
      <g>
        {/* Upper lip */}
        <path d="M28.2,34.4 Q30.4,33.5 32,34.0 Q33.6,33.5 35.8,34.4 Q32,35.2 28.2,34.4 Z" fill={lipUpper} opacity="0.88" />
        {/* Lower lip */}
        <path d="M28.6,34.5 Q32,36.6 35.4,34.5 Q32,35.3 28.6,34.5 Z" fill={lipLower} opacity="0.92" />
        {/* Lip sheen */}
        <path d="M30.5,35.3 Q32,35.7 33.5,35.3" stroke={skinHighlight} strokeWidth="0.5" opacity="0.45" fill="none" strokeLinecap="round" />
        {/* Mouth parting shadow */}
        <path d="M28.0,34.4 Q32,35.2 36.0,34.4" stroke="#2c1614" strokeWidth="0.65" opacity="0.58" fill="none" strokeLinecap="round" />
      </g>

      {/* Connected Mustache / Goatee / Soul Patch (Layered cleanly above lips) */}
      {(avatar.facialHair === 'beard' || avatar.facialHair === 'mustache' || avatar.facialHair === 'goatee') && (
        <g>
          {/* Natural shaped mustache */}
          <path
            d="M27.3,33.8 C28.2,31.9 30.6,31.5 32,32.1 C33.4,31.5 35.8,31.9 36.7,33.8 C35.5,33.1 33.7,33.0 32,33.2 C30.3,33.0 28.5,33.1 27.3,33.8 Z"
            fill={hair}
            opacity="0.92"
          />
          <path d="M28.6,32.9 Q30.4,32.2 31.8,32.7 M32.2,32.7 Q33.6,32.2 35.4,32.9" stroke={hairHighlight} strokeWidth="0.5" opacity="0.35" fill="none" />
          {/* Soul patch under lower lip */}
          {(avatar.facialHair === 'beard' || avatar.facialHair === 'goatee') && (
            <path d="M30.8,36.2 Q32,37.8 33.2,36.2 Q32,36.6 30.8,36.2 Z" fill={hair} opacity="0.92" />
          )}
          {/* Sculpted goatee framing mouth & chin */}
          {avatar.facialHair === 'goatee' && (
            <g>
              <path
                d="M27.1,33.9 L26.3,37.2 Q28.2,42.0 32,42.4 Q35.8,42.0 37.7,37.2 L36.9,33.9 L35.6,34.4 L36.0,37.0 Q34.2,39.2 32,39.3 Q29.8,39.2 28.0,37.0 L28.4,34.4 Z"
                fill={hair}
                opacity="0.9"
              />
              <path d="M28.5,37.8 Q32,40.8 35.5,37.8 L34.8,40.9 Q32,42.2 29.2,40.9 Z" fill={hairShadow} opacity="0.88" />
            </g>
          )}
        </g>
      )}

      {/* Top Hairstyles with Layered Volume, Strands & Sheen */}
      {avatar.hairStyle === 'shortCrop' && (
        <g>
          <path
            d="M19.5,23.2 C18.8,14.2 23.8,8.8 32,8.8 C40.2,8.8 45.2,14.2 44.5,23.2 C43.2,18.2 39.8,15.8 32,15.6 C24.2,15.8 20.8,18.2 19.5,23.2 Z"
            fill={`url(#${uid}_hair)`}
          />
          <path
            d="M22.5,16.5 Q25,13.5 29,15.2 M28,15.5 Q32,12.5 36.5,15.2 M35.5,15.4 Q39,13.5 41.5,16.8"
            stroke={hairHighlight}
            strokeWidth="0.9"
            opacity="0.38"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      )}

      {avatar.hairStyle === 'fade' && (
        <g>
          {/* Tapered fade sides */}
          <path
            d="M20.1,21.5 C19.8,16.2 21.8,12.5 24.8,11.0 L24.5,18.2 C22.5,18.8 20.9,20.1 20.1,21.5 Z"
            fill={`url(#${uid}_stipple)`}
          />
          <path
            d="M43.9,21.5 C44.2,16.2 42.2,12.5 39.2,11.0 L39.5,18.2 C41.5,18.8 43.1,20.1 43.9,21.5 Z"
            fill={`url(#${uid}_stipple)`}
          />
          {/* Sharp textured top */}
          <path
            d="M22.2,17.0 C22.0,11.0 26.2,7.4 32,7.4 C37.8,7.4 42.0,11.0 41.8,17.0 C38.5,15.6 25.5,15.6 22.2,17.0 Z"
            fill={`url(#${uid}_hair)`}
          />
          <path
            d="M25,13.5 Q27.5,9.5 30.5,12.2 M30,12.2 Q33,8.8 36,12.2 M35.5,12.4 Q38,9.8 39.8,13.2"
            stroke={hairHighlight}
            strokeWidth="0.95"
            opacity="0.4"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      )}

      {avatar.hairStyle === 'curly' && (
        <g>
          {[
            [21, 18.5, 4.4],
            [22.5, 13.5, 4.8],
            [26.8, 10.2, 5.0],
            [32, 9.0, 5.2],
            [37.2, 10.2, 5.0],
            [41.5, 13.5, 4.8],
            [43, 18.5, 4.4],
            [26.5, 14.5, 4.2],
            [32, 13.4, 4.4],
            [37.5, 14.5, 4.2],
          ].map(([cx, cy, r], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r={r} fill={idx % 3 === 0 ? hairShadow : hair} />
              <path
                d={`M${cx - r * 0.45},${cy - r * 0.25} A${r * 0.55},${r * 0.55} 0 0 1 ${cx + r * 0.4},${cy - r * 0.35}`}
                stroke={hairHighlight}
                strokeWidth="0.8"
                opacity="0.4"
                fill="none"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
      )}

      {avatar.hairStyle === 'slickBack' && (
        <g>
          <path
            d="M19.4,22.8 C19.0,13.5 24.4,8.6 32,8.6 C39.6,8.6 45.0,13.5 44.6,22.8 C42.8,17.2 38.8,14.8 32,14.8 C25.2,14.8 21.2,17.2 19.4,22.8 Z"
            fill={`url(#${uid}_hair)`}
          />
          {[-9, -5.5, -2, 1.5, 5, 8.5].map((ox) => (
            <path
              key={ox}
              d={`M${32 + ox},15.2 Q${32 + ox * 0.8},11.2 ${32 + ox * 0.45},9.2`}
              stroke={hairHighlight}
              strokeWidth="0.8"
              opacity="0.42"
              fill="none"
              strokeLinecap="round"
            />
          ))}
        </g>
      )}

      {avatar.hairStyle === 'mohawk' && (
        <g>
          <path
            d="M27.2,15.5 C26.6,9.8 29.0,4.8 32,4.6 C35.0,4.8 37.4,9.8 36.8,15.5 C34.8,14.6 29.2,14.6 27.2,15.5 Z"
            fill={`url(#${uid}_hair)`}
          />
          <path d="M29.8,12.5 L30.8,6.5 M32.2,12.0 L32.2,5.6 M34.4,12.5 L33.6,6.8" stroke={hairHighlight} strokeWidth="0.85" opacity="0.48" strokeLinecap="round" />
        </g>
      )}

      {(avatar.hairStyle === 'braids' || avatar.hairStyle === 'dreads' || avatar.hairStyle === 'ponytail') && (
        <g>
          <path
            d="M19.5,22.5 C19.2,13.6 24.4,9.0 32,9.0 C39.6,9.0 44.8,13.6 44.5,22.5 C42.8,17.8 39.2,15.8 32,15.8 C24.8,15.8 21.2,17.8 19.5,22.5 Z"
            fill={`url(#${uid}_hair)`}
          />
          {/* Cornrow parting lines */}
          {[-8, -4, 0, 4, 8].map((ox) => (
            <path
              key={ox}
              d={`M${32 + ox},15.8 Q${32 + ox * 0.75},12.2 ${32 + ox * 0.45},9.6`}
              stroke={avatar.hairStyle === 'braids' ? skinShadow : hairHighlight}
              strokeWidth={avatar.hairStyle === 'braids' ? '0.65' : '0.75'}
              opacity={avatar.hairStyle === 'braids' ? '0.42' : '0.32'}
              fill="none"
            />
          ))}
        </g>
      )}

      {/* Athletic Headband Accessory */}
      {avatar.accessories.includes('headband') && (
        <g>
          <path
            d="M19.6,18.4 Q32,16.8 44.4,18.4 L44.4,21.0 Q32,19.4 19.6,21.0 Z"
            fill="#f8fafc"
          />
          <path d="M19.6,19.8 Q32,18.2 44.4,19.8" stroke={jerseyColor} strokeWidth="0.7" fill="none" opacity="0.8" />
        </g>
      )}

      {/* Tinted Sport Visor Accessory */}
      {avatar.accessories.includes('tintedVisor') && (
        <g>
          <path
            d="M21.8,22.8 Q32,21.8 42.2,22.8 L41.5,26.6 Q36.5,27.8 32.8,26.0 L31.2,26.0 Q27.5,27.8 22.5,26.6 Z"
            fill="#0f172a"
            fillOpacity="0.82"
            stroke="#64748b"
            strokeWidth="0.6"
          />
          <path d="M24,23.6 L28,23.4 L25.5,26.1 L23.2,25.9 Z" fill="#ffffff" opacity="0.28" />
        </g>
      )}
    </svg>
  );
}
