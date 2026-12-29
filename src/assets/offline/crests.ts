import type { Club } from '../../types/game';

const crestCache = new Map<string, string>();

function getShapePath(shape: Club['crestShape']): string {
  switch (shape) {
    case 'circle':
      return `<circle cx="32" cy="32" r="27"/>`;
    case 'diamond':
      return `<polygon points="32,4 58,32 32,60 6,32"/>`;
    case 'hexagon':
      return `<polygon points="32,4 56,18 56,46 32,60 8,46 8,18"/>`;
    case 'banner':
      return `<path d="M10,8 H54 V38 L32,59 L10,38 Z"/>`;
    case 'modern':
      return `<path d="M12,10 Q32,4 52,10 L54,34 Q48,52 32,59 Q16,52 10,34 Z"/>`;
    case 'shield':
    default:
      return `<path d="M11,9 H53 V30 Q53,48 32,59 Q11,48 11,30 Z"/>`;
  }
}

function getPatternMarkup(
  pattern: Club['crestPattern'],
  primary: string,
  secondary: string
): string {
  switch (pattern) {
    case 'stripes':
      return `
        <rect x="0" y="0" width="64" height="64" fill="${primary}"/>
        <rect x="14" y="0" width="8" height="64" fill="${secondary}"/>
        <rect x="28" y="0" width="8" height="64" fill="${secondary}"/>
        <rect x="42" y="0" width="8" height="64" fill="${secondary}"/>
      `;
    case 'halves':
      return `
        <rect x="0" y="0" width="32" height="64" fill="${primary}"/>
        <rect x="32" y="0" width="32" height="64" fill="${secondary}"/>
      `;
    case 'quartered':
      return `
        <rect x="0" y="0" width="32" height="32" fill="${primary}"/>
        <rect x="32" y="0" width="32" height="32" fill="${secondary}"/>
        <rect x="0" y="32" width="32" height="32" fill="${secondary}"/>
        <rect x="32" y="32" width="32" height="32" fill="${primary}"/>
      `;
    case 'sash':
      return `
        <rect x="0" y="0" width="64" height="64" fill="${primary}"/>
        <polygon points="0,48 48,0 64,0 64,12 12,64 0,64" fill="${secondary}"/>
      `;
    case 'chevron':
      return `
        <rect x="0" y="0" width="64" height="64" fill="${primary}"/>
        <polygon points="0,24 32,42 64,24 64,34 32,52 0,34" fill="${secondary}"/>
      `;
    case 'solid':
    default:
      return `<rect x="0" y="0" width="64" height="64" fill="${primary}"/>`;
  }
}

export function getCrestDataUri(
  club: Pick<
    Club,
    'id' | 'shortName' | 'crestShape' | 'crestPattern' | 'primaryColor' | 'secondaryColor' | 'accentColor' | 'customLogoDataUri'
  >
): string {
  if (club.customLogoDataUri && club.customLogoDataUri.startsWith('data:')) {
    return club.customLogoDataUri;
  }
  const key = `${club.id}_${club.primaryColor}_${club.secondaryColor}_${club.crestShape}_${club.crestPattern}_${club.shortName}`;
  const cached = crestCache.get(key);
  if (cached) return cached;

  const shape = getShapePath(club.crestShape);
  const clipId = `c_${club.id.replace(/[^a-zA-Z0-9]/g, '')}`;
  const initials = club.shortName.slice(0, 3).toUpperCase();
  const textColor = isLightColor(club.primaryColor) && club.crestPattern === 'solid' ? '#0f172a' : '#ffffff';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <defs>
      <clipPath id="${clipId}">${shape}</clipPath>
      <linearGradient id="gloss_${clipId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/>
        <stop offset="50%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.22"/>
      </linearGradient>
    </defs>
    <g clip-path="url(#${clipId})">
      ${getPatternMarkup(club.crestPattern, club.primaryColor, club.secondaryColor)}
      <rect x="0" y="0" width="64" height="64" fill="url(#gloss_${clipId})"/>
    </g>
    <g fill="none" stroke="${club.accentColor || '#e2e8f0'}" stroke-width="3">${shape}</g>
    <rect x="14" y="22" width="36" height="19" rx="3" fill="rgba(11,15,20,0.72)" stroke="${club.accentColor || '#e2e8f0'}" stroke-width="1.2"/>
    <text x="32" y="35.5" font-family="system-ui, -apple-system, sans-serif" font-size="11.5" font-weight="800" letter-spacing="0.5" fill="${textColor === '#0f172a' ? '#ffffff' : '#ffffff'}" text-anchor="middle">${initials}</text>
  </svg>`;

  const uri = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  crestCache.set(key, uri);
  return uri;
}

function isLightColor(hex: string): boolean {
  const c = hex.replace('#', '');
  if (c.length !== 6) return false;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 185;
}
