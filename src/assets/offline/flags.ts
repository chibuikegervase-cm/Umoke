// 100% Offline local SVG flag pack mapped by ISO country code (zero network requests).

export const COUNTRY_NAMES: Record<string, string> = {
  'GB-ENG': 'England',
  ES: 'Spain',
  IT: 'Italy',
  DE: 'Germany',
  FR: 'France',
  NG: 'Nigeria',
  BR: 'Brazil',
  AR: 'Argentina',
  PT: 'Portugal',
  NL: 'Netherlands',
  BE: 'Belgium',
  HR: 'Croatia',
  SN: 'Senegal',
  EG: 'Egypt',
  MA: 'Morocco',
  GH: 'Ghana',
  CM: 'Cameroon',
  CI: 'Ivory Coast',
  JP: 'Japan',
  KR: 'South Korea',
  SA: 'Saudi Arabia',
  US: 'United States',
  MX: 'Mexico',
  CO: 'Colombia',
  UY: 'Uruguay',
  CL: 'Chile',
  TR: 'Turkey',
  SC: 'Scotland',
  CH: 'Switzerland',
  AT: 'Austria',
  NO: 'Norway',
  SE: 'Sweden',
  DK: 'Denmark',
  PL: 'Poland',
  ZA: 'South Africa',
  AU: 'Australia',
  GR: 'Greece',
  UA: 'Ukraine',
  RS: 'Serbia',
  CZ: 'Czech Republic',
  RO: 'Romania',
  IE: 'Ireland',
  'GB-WLS': 'Wales',
  DZ: 'Algeria',
  TN: 'Tunisia',
  ML: 'Mali',
  CD: 'DR Congo',
  CN: 'China',
  IR: 'Iran',
  QA: 'Qatar',
  NZ: 'New Zealand',
  EC: 'Ecuador',
  PE: 'Peru',
  PY: 'Paraguay',
  VE: 'Venezuela',
  CA: 'Canada',
  JM: 'Jamaica',
  CR: 'Costa Rica',
  HU: 'Hungary',
  SK: 'Slovakia',
};

function buildFlagSvg(code: string): string {
  switch (code) {
    case 'GB-ENG':
      return `<rect width="24" height="16" fill="#ffffff"/><rect x="10" width="4" height="16" fill="#ce1124"/><rect y="6" width="24" height="4" fill="#ce1124"/>`;
    case 'NG':
      return `<rect width="8" height="16" fill="#008751"/><rect x="8" width="8" height="16" fill="#ffffff"/><rect x="16" width="8" height="16" fill="#008751"/>`;
    case 'ES':
      return `<rect width="24" height="4" fill="#aa151b"/><rect y="4" width="24" height="8" fill="#f1bf00"/><rect y="12" width="24" height="4" fill="#aa151b"/><circle cx="6.5" cy="8" r="2" fill="#aa151b"/>`;
    case 'IT':
      return `<rect width="8" height="16" fill="#009246"/><rect x="8" width="8" height="16" fill="#ffffff"/><rect x="16" width="8" height="16" fill="#ce2b37"/>`;
    case 'DE':
      return `<rect width="24" height="5.34" fill="#111111"/><rect y="5.34" width="24" height="5.33" fill="#dd0000"/><rect y="10.67" width="24" height="5.33" fill="#ffce00"/>`;
    case 'FR':
      return `<rect width="8" height="16" fill="#002395"/><rect x="8" width="8" height="16" fill="#ffffff"/><rect x="16" width="8" height="16" fill="#ed2939"/>`;
    case 'BR':
      return `<rect width="24" height="16" fill="#009c3b"/><polygon points="12,2 22,8 12,14 2,8" fill="#ffdf00"/><circle cx="12" cy="8" r="3.4" fill="#002776"/><path d="M8.8,7.3 Q12,6.2 15.2,8.5" stroke="#fff" stroke-width="0.7" fill="none"/>`;
    case 'AR':
      return `<rect width="24" height="5.34" fill="#74acdf"/><rect y="5.34" width="24" height="5.33" fill="#ffffff"/><rect y="10.67" width="24" height="5.33" fill="#74acdf"/><circle cx="12" cy="8" r="1.9" fill="#f6b40e"/>`;
    case 'PT':
      return `<rect width="9" height="16" fill="#006600"/><rect x="9" width="15" height="16" fill="#ff0000"/><circle cx="9" cy="8" r="2.6" fill="#ffcc00"/>`;
    case 'NL':
      return `<rect width="24" height="5.34" fill="#ae1c28"/><rect y="5.34" width="24" height="5.33" fill="#ffffff"/><rect y="10.67" width="24" height="5.33" fill="#21468b"/>`;
    case 'BE':
      return `<rect width="8" height="16" fill="#111111"/><rect x="8" width="8" height="16" fill="#fdda24"/><rect x="16" width="8" height="16" fill="#ef3340"/>`;
    case 'HR':
      return `<rect width="24" height="5.34" fill="#ff0000"/><rect y="5.34" width="24" height="5.33" fill="#ffffff"/><rect y="10.67" width="24" height="5.33" fill="#171796"/><rect x="10" y="5" width="4" height="5" fill="#ff0000"/><rect x="10" y="5" width="2" height="2.5" fill="#fff"/><rect x="12" y="7.5" width="2" height="2.5" fill="#fff"/>`;
    case 'SN':
      return `<rect width="8" height="16" fill="#00853f"/><rect x="8" width="8" height="16" fill="#fdef42"/><rect x="16" width="8" height="16" fill="#e31b23"/><polygon points="12,5.6 12.7,7.6 14.8,7.6 13.1,8.8 13.7,10.8 12,9.5 10.3,10.8 10.9,8.8 9.2,7.6 11.3,7.6" fill="#00853f"/>`;
    case 'EG':
      return `<rect width="24" height="5.34" fill="#ce1126"/><rect y="5.34" width="24" height="5.33" fill="#ffffff"/><rect y="10.67" width="24" height="5.33" fill="#111111"/><circle cx="12" cy="8" r="1.5" fill="#c09300"/>`;
    case 'MA':
      return `<rect width="24" height="16" fill="#c1272d"/><polygon points="12,4 14.5,11.5 8,7 16,7 9.5,11.5" fill="none" stroke="#006233" stroke-width="1"/>`;
    case 'GH':
      return `<rect width="24" height="5.34" fill="#ce1126"/><rect y="5.34" width="24" height="5.33" fill="#fcd116"/><rect y="10.67" width="24" height="5.33" fill="#006b3f"/><polygon points="12,5.7 12.7,7.6 14.6,7.6 13,8.8 13.6,10.6 12,9.5 10.4,10.6 11,8.8 9.4,7.6 11.3,7.6" fill="#111"/>`;
    case 'CM':
      return `<rect width="8" height="16" fill="#007a5e"/><rect x="8" width="8" height="16" fill="#ce1126"/><rect x="16" width="8" height="16" fill="#fcd116"/><circle cx="12" cy="8" r="1.7" fill="#fcd116"/>`;
    case 'CI':
      return `<rect width="8" height="16" fill="#f77f00"/><rect x="8" width="8" height="16" fill="#ffffff"/><rect x="16" width="8" height="16" fill="#009e60"/>`;
    case 'JP':
      return `<rect width="24" height="16" fill="#ffffff"/><circle cx="12" cy="8" r="4.5" fill="#bc002d"/>`;
    case 'KR':
      return `<rect width="24" height="16" fill="#ffffff"/><path d="M12,4 A4,4 0 0,1 12,12 A2,2 0 0,1 12,8 A2,2 0 0,0 12,4" fill="#cd2e3a"/><path d="M12,12 A4,4 0 0,1 12,4 A2,2 0 0,0 12,8 A2,2 0 0,1 12,12" fill="#0047a0"/>`;
    case 'SA':
      return `<rect width="24" height="16" fill="#006c35"/><rect x="5" y="10.5" width="14" height="1.2" rx="0.6" fill="#ffffff"/><path d="M6,6 Q12,4 18,6.5" stroke="#fff" stroke-width="1.3" fill="none"/>`;
    case 'US':
      return `<rect width="24" height="16" fill="#b22234"/><rect y="2" width="24" height="2" fill="#fff"/><rect y="6" width="24" height="2" fill="#fff"/><rect y="10" width="24" height="2" fill="#fff"/><rect y="14" width="24" height="2" fill="#fff"/><rect width="10" height="8" fill="#3c3b6e"/>`;
    case 'MX':
      return `<rect width="8" height="16" fill="#006847"/><rect x="8" width="8" height="16" fill="#ffffff"/><rect x="16" width="8" height="16" fill="#ce1126"/><circle cx="12" cy="8" r="1.8" fill="#8b5a2b"/>`;
    case 'CO':
      return `<rect width="24" height="8" fill="#fcd116"/><rect y="8" width="24" height="4" fill="#003893"/><rect y="12" width="24" height="4" fill="#ce1126"/>`;
    case 'UY':
      return `<rect width="24" height="16" fill="#ffffff"/><rect y="2" width="24" height="2" fill="#0038a8"/><rect y="6" width="24" height="2" fill="#0038a8"/><rect y="10" width="24" height="2" fill="#0038a8"/><rect y="14" width="24" height="2" fill="#0038a8"/><rect width="8" height="8" fill="#ffffff"/><circle cx="4" cy="4" r="2.2" fill="#fcd116"/>`;
    case 'CL':
      return `<rect width="24" height="8" fill="#ffffff"/><rect y="8" width="24" height="8" fill="#d52b1e"/><rect width="8" height="8" fill="#0039a6"/><circle cx="4" cy="4" r="1.6" fill="#ffffff"/>`;
    case 'TR':
      return `<rect width="24" height="16" fill="#e30a17"/><circle cx="10" cy="8" r="4" fill="#ffffff"/><circle cx="11.2" cy="8" r="3.2" fill="#e30a17"/><polygon points="15,6.2 15.5,7.6 17,7.6 15.8,8.5 16.2,9.8 15,9 13.8,9.8 14.2,8.5 13,7.6 14.5,7.6" fill="#ffffff"/>`;
    case 'SC':
      return `<rect width="24" height="16" fill="#005eb8"/><path d="M0,0 L24,16 M24,0 L0,16" stroke="#ffffff" stroke-width="3"/>`;
    case 'CH':
      return `<rect width="24" height="16" fill="#da291c"/><rect x="10.2" y="3" width="3.6" height="10" fill="#ffffff"/><rect x="7" y="6.2" width="10" height="3.6" fill="#ffffff"/>`;
    case 'AT':
      return `<rect width="24" height="5.34" fill="#ed2939"/><rect y="5.34" width="24" height="5.33" fill="#ffffff"/><rect y="10.67" width="24" height="5.33" fill="#ed2939"/>`;
    case 'NO':
      return `<rect width="24" height="16" fill="#ba0c2f"/><rect x="6" width="4.5" height="16" fill="#fff"/><rect y="5.75" width="24" height="4.5" fill="#fff"/><rect x="7.2" width="2.1" height="16" fill="#00205b"/><rect y="6.95" width="24" height="2.1" fill="#00205b"/>`;
    case 'SE':
      return `<rect width="24" height="16" fill="#006aa7"/><rect x="7" width="3.2" height="16" fill="#fecc00"/><rect y="6.4" width="24" height="3.2" fill="#fecc00"/>`;
    case 'DK':
      return `<rect width="24" height="16" fill="#c8102e"/><rect x="7" width="3" height="16" fill="#fff"/><rect y="6.5" width="24" height="3" fill="#fff"/>`;
    case 'PL':
      return `<rect width="24" height="8" fill="#ffffff"/><rect y="8" width="24" height="8" fill="#dc143c"/>`;
    case 'ZA':
      return `<rect width="24" height="8" fill="#e03c31"/><rect y="8" width="24" height="8" fill="#001489"/><polygon points="0,0 10,8 0,16" fill="#000000"/><path d="M0,0 L10,8 L24,8 M0,16 L10,8" stroke="#007749" stroke-width="3.2" fill="none"/>`;
    case 'AU':
      return `<rect width="24" height="16" fill="#00008b"/><rect width="10" height="8" fill="#00247d"/><path d="M0,0 L10,8 M10,0 L0,8" stroke="#fff" stroke-width="1.3"/><rect x="4" width="2" height="8" fill="#cf142b"/><rect y="3" width="10" height="2" fill="#cf142b"/><circle cx="18" cy="11" r="1.4" fill="#fff"/>`;
    case 'GR':
      return `<rect width="24" height="16" fill="#0d5eaf"/><rect y="2" width="24" height="2" fill="#fff"/><rect y="6" width="24" height="2" fill="#fff"/><rect y="10" width="24" height="2" fill="#fff"/><rect y="14" width="24" height="2" fill="#fff"/><rect width="9" height="9" fill="#0d5eaf"/><rect x="3.5" width="2" height="9" fill="#fff"/><rect y="3.5" width="9" height="2" fill="#fff"/>`;
    case 'UA':
      return `<rect width="24" height="8" fill="#0057b7"/><rect y="8" width="24" height="8" fill="#ffd700"/>`;
    case 'RS':
      return `<rect width="24" height="5.34" fill="#c6363c"/><rect y="5.34" width="24" height="5.33" fill="#0c4076"/><rect y="10.67" width="24" height="5.33" fill="#ffffff"/>`;
    case 'CZ':
      return `<rect width="24" height="8" fill="#ffffff"/><rect y="8" width="24" height="8" fill="#d7141a"/><polygon points="0,0 11,8 0,16" fill="#11457e"/>`;
    case 'RO':
      return `<rect width="8" height="16" fill="#002b7f"/><rect x="8" width="8" height="16" fill="#fcd116"/><rect x="16" width="8" height="16" fill="#ce1126"/>`;
    case 'IE':
      return `<rect width="8" height="16" fill="#169b62"/><rect x="8" width="8" height="16" fill="#ffffff"/><rect x="16" width="8" height="16" fill="#ff883e"/>`;
    case 'GB-WLS':
      return `<rect width="24" height="8" fill="#ffffff"/><rect y="8" width="24" height="8" fill="#00ab39"/><circle cx="12" cy="8" r="3.4" fill="#d30731"/>`;
    case 'DZ':
      return `<rect width="12" height="16" fill="#006633"/><rect x="12" width="12" height="16" fill="#ffffff"/><circle cx="12" cy="8" r="3.4" fill="#d21034"/><circle cx="13.2" cy="8" r="2.7" fill="#ffffff"/>`;
    case 'TN':
      return `<rect width="24" height="16" fill="#e70013"/><circle cx="12" cy="8" r="4.5" fill="#ffffff"/><circle cx="12.6" cy="8" r="3" fill="#e70013"/><circle cx="13.4" cy="8" r="2.4" fill="#ffffff"/>`;
    case 'ML':
      return `<rect width="8" height="16" fill="#14b53a"/><rect x="8" width="8" height="16" fill="#fcd116"/><rect x="16" width="8" height="16" fill="#ce1126"/>`;
    case 'CD':
      return `<rect width="24" height="16" fill="#007fff"/><path d="M0,13 L24,1" stroke="#f7d618" stroke-width="4"/><path d="M0,13 L24,1" stroke="#ce1021" stroke-width="2.2"/><polygon points="4,2 4.7,4 6.5,4 5,5.1 5.5,7 4,5.9 2.5,7 3,5.1 1.5,4 3.3,4" fill="#f7d618"/>`;
    case 'CN':
      return `<rect width="24" height="16" fill="#ee1c25"/><circle cx="5.5" cy="4.8" r="2" fill="#ffff00"/><circle cx="9.2" cy="2.6" r="0.7" fill="#ffff00"/><circle cx="10.2" cy="4.8" r="0.7" fill="#ffff00"/><circle cx="9.2" cy="7" r="0.7" fill="#ffff00"/>`;
    case 'IR':
      return `<rect width="24" height="5.34" fill="#239f40"/><rect y="5.34" width="24" height="5.33" fill="#ffffff"/><rect y="10.67" width="24" height="5.33" fill="#da0000"/><circle cx="12" cy="8" r="1.4" fill="#da0000"/>`;
    case 'QA':
      return `<rect width="24" height="16" fill="#8a1538"/><polygon points="0,0 7,0 9,1.6 7,3.2 9,4.8 7,6.4 9,8 7,9.6 9,11.2 7,12.8 9,14.4 7,16 0,16" fill="#ffffff"/>`;
    case 'NZ':
      return `<rect width="24" height="16" fill="#00247d"/><rect width="10" height="8" fill="#012169"/><path d="M0,0 L10,8 M10,0 L0,8" stroke="#fff" stroke-width="1.2"/><rect x="4" width="2" height="8" fill="#c8102e"/><rect y="3" width="10" height="2" fill="#c8102e"/><circle cx="18" cy="5" r="1.1" fill="#c8102e"/><circle cx="18" cy="12" r="1.2" fill="#c8102e"/>`;
    case 'EC':
      return `<rect width="24" height="8" fill="#ffd100"/><rect y="8" width="24" height="4" fill="#0033a0"/><rect y="12" width="24" height="4" fill="#ef3340"/>`;
    case 'PE':
      return `<rect width="8" height="16" fill="#d91023"/><rect x="8" width="8" height="16" fill="#ffffff"/><rect x="16" width="8" height="16" fill="#d91023"/>`;
    case 'PY':
      return `<rect width="24" height="5.34" fill="#d52b1e"/><rect y="5.34" width="24" height="5.33" fill="#ffffff"/><rect y="10.67" width="24" height="5.33" fill="#0038a8"/><circle cx="12" cy="8" r="1.5" fill="#d52b1e"/>`;
    case 'VE':
      return `<rect width="24" height="5.34" fill="#ffcc00"/><rect y="5.34" width="24" height="5.33" fill="#00247d"/><rect y="10.67" width="24" height="5.33" fill="#cf142b"/>`;
    case 'CA':
      return `<rect width="6" height="16" fill="#ff0000"/><rect x="6" width="12" height="16" fill="#ffffff"/><rect x="18" width="6" height="16" fill="#ff0000"/><polygon points="12,4 13.4,7 16,6.5 14,9 15,11.5 12,10.2 9,11.5 10,9 8,6.5 10.6,7" fill="#ff0000"/>`;
    case 'JM':
      return `<rect width="24" height="16" fill="#009b3a"/><polygon points="0,0 10,8 0,16" fill="#111111"/><polygon points="24,0 14,8 24,16" fill="#111111"/><path d="M0,0 L24,16 M24,0 L0,16" stroke="#fed100" stroke-width="2.4"/>`;
    case 'CR':
      return `<rect width="24" height="2.6" fill="#002b7f"/><rect y="2.6" width="24" height="2.6" fill="#fff"/><rect y="5.2" width="24" height="5.6" fill="#ce1126"/><rect y="10.8" width="24" height="2.6" fill="#fff"/><rect y="13.4" width="24" height="2.6" fill="#002b7f"/>`;
    case 'HU':
      return `<rect width="24" height="5.34" fill="#ce2939"/><rect y="5.34" width="24" height="5.33" fill="#ffffff"/><rect y="10.67" width="24" height="5.33" fill="#477050"/>`;
    case 'SK':
      return `<rect width="24" height="5.34" fill="#ffffff"/><rect y="5.34" width="24" height="5.33" fill="#0b4ea2"/><rect y="10.67" width="24" height="5.33" fill="#ee1c25"/>`;
    default:
      return `<rect width="24" height="16" fill="#334155"/><circle cx="12" cy="8" r="4" fill="#94a3b8"/>`;
  }
}

const flagCache = new Map<string, string>();

export function getFlagDataUri(code: string): string {
  const key = code || 'GB-ENG';
  const cached = flagCache.get(key);
  if (cached) return cached;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 16" shape-rendering="geometricPrecision">${buildFlagSvg(key)}</svg>`;
  const uri = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  flagCache.set(key, uri);
  return uri;
}
