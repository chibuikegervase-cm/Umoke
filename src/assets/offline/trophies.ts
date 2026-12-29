import type { AwardDefinition, TrophyDefinition, TrophyMetal, TrophySilhouette } from '../../types/game';

// Distinct, zero-duplicate Trophy Catalog across every competition and tier.
export const TROPHY_DEFINITIONS: TrophyDefinition[] = [
  { id: 'tr_eng_1', code: 'ENG_PREM_CROWN', name: 'English Premier Crown', scope: 'domesticLeague', tier: 1, silhouette: 'crown', metal: 'gold', ribbonColors: ['#3d195b', '#e90052'], engraving: 'TIER I ENGLAND' },
  { id: 'tr_eng_2', code: 'ENG_CHAMP_CUP', name: 'English Championship Amphora', scope: 'domesticLeague', tier: 2, silhouette: 'amphora', metal: 'silver', ribbonColors: ['#1e3a8a', '#f8fafc'], engraving: 'TIER II ENGLAND' },
  { id: 'tr_esp_1', code: 'ESP_PRIMERA_SHIELD', name: 'Iberian Primera Chalice', scope: 'domesticLeague', tier: 1, silhouette: 'chalice', metal: 'gold', ribbonColors: ['#dc2626', '#facc15'], engraving: 'TIER I SPAIN' },
  { id: 'tr_esp_2', code: 'ESP_SEGUNDA_OBELISK', name: 'Iberian Segunda Obelisk', scope: 'domesticLeague', tier: 2, silhouette: 'obelisks', metal: 'bronze', ribbonColors: ['#991b1b', '#f59e0b'], engraving: 'TIER II SPAIN' },
  { id: 'tr_ita_1', code: 'ITA_SCUDETTO_PLATE', name: 'Calcio Scudetto Shield', scope: 'domesticLeague', tier: 1, silhouette: 'shield', metal: 'platinum', ribbonColors: ['#009246', '#ce2b37'], engraving: 'TIER I ITALY' },
  { id: 'tr_ger_1', code: 'GER_MEISTER_DISH', name: 'Meister Salver Dish', scope: 'domesticLeague', tier: 1, silhouette: 'saladDish', metal: 'silver', ribbonColors: ['#111827', '#dc2626'], engraving: 'TIER I GERMANY' },
  { id: 'tr_fra_1', code: 'FRA_HEXAGON_CUP', name: 'Hexagon League Cup', scope: 'domesticLeague', tier: 1, silhouette: 'star', metal: 'platinum', ribbonColors: ['#1d4ed8', '#ef4444'], engraving: 'TIER I FRANCE' },
  { id: 'tr_nga_1', code: 'NGA_NPFL_EAGLE', name: 'NPFL Sovereign Cup', scope: 'domesticLeague', tier: 1, silhouette: 'chalice', metal: 'gold', ribbonColors: ['#008751', '#f8fafc'], engraving: 'TIER I NIGERIA' },
  { id: 'tr_bra_1', code: 'BRA_BRASIL_GLOBE', name: 'Brasileirão Emerald Globe', scope: 'domesticLeague', tier: 1, silhouette: 'globe', metal: 'gold', ribbonColors: ['#009c3b', '#ffdf00'], engraving: 'TIER I BRAZIL' },
  { id: 'tr_sau_1', code: 'SAU_DESERT_CRESCENT', name: 'Arabian Pro League Obelisk', scope: 'domesticLeague', tier: 1, silhouette: 'obelisks', metal: 'roseGold', ribbonColors: ['#006c35', '#f59e0b'], engraving: 'TIER I SAUDI' },
  { id: 'tr_cont_champ', code: 'CONT_CHAMP_AMPHORA', name: 'Global Champions Cup', scope: 'continental', tier: 1, silhouette: 'amphora', metal: 'platinum', ribbonColors: ['#0f172a', '#eab308'], engraving: 'CONTINENTAL CHAMPIONS' },
  { id: 'tr_ucl', code: 'UEFA_UCL_AMPHORA', name: 'UEFA Champions League Trophy', scope: 'continental', tier: 1, silhouette: 'amphora', metal: 'platinum', ribbonColors: ['#0f172a', '#2563eb'], engraving: 'CHAMPIONS LEAGUE' },
  { id: 'tr_uel', code: 'UEFA_UEL_CUP', name: 'UEFA Europa League Cup', scope: 'continental', tier: 1, silhouette: 'chalice', metal: 'silver', ribbonColors: ['#111827', '#f97316'], engraving: 'EUROPA LEAGUE' },
  { id: 'tr_uecl', code: 'UEFA_UECL_CHALICE', name: 'UEFA Conference League Trophy', scope: 'continental', tier: 2, silhouette: 'chalice', metal: 'silver', ribbonColors: ['#052e16', '#22c55e'], engraving: 'CONFERENCE LEAGUE' },
  { id: 'tr_cwc', code: 'FIFA_CWC_GLOBE', name: 'FIFA Club World Cup', scope: 'continental', tier: 1, silhouette: 'globe', metal: 'gold', ribbonColors: ['#0f172a', '#eab308'], engraving: 'CLUB WORLD CUP' },
  { id: 'tr_libertadores', code: 'CONMEBOL_LIBERTADORES', name: 'Copa Libertadores', scope: 'continental', tier: 1, silhouette: 'chalice', metal: 'silver', ribbonColors: ['#111827', '#f59e0b'], engraving: 'LIBERTADORES' },
  { id: 'tr_sudamericana', code: 'CONMEBOL_SUDAMERICANA', name: 'Copa Sudamericana', scope: 'continental', tier: 2, silhouette: 'amphora', metal: 'silver', ribbonColors: ['#0c4a6e', '#38bdf8'], engraving: 'SUDAMERICANA' },
  { id: 'tr_caf_cl', code: 'CAF_CL_TROPHY', name: 'CAF Champions League', scope: 'continental', tier: 1, silhouette: 'star', metal: 'gold', ribbonColors: ['#064e3b', '#facc15'], engraving: 'CAF CHAMPIONS' },
  { id: 'tr_afc_cl', code: 'AFC_CL_ELITE', name: 'AFC Champions League Elite', scope: 'continental', tier: 1, silhouette: 'obelisks', metal: 'platinum', ribbonColors: ['#1e1b4b', '#eab308'], engraving: 'AFC ELITE' },
  { id: 'tr_concacaf_cc', code: 'CONCACAF_CC', name: 'CONCACAF Champions Cup', scope: 'continental', tier: 1, silhouette: 'shield', metal: 'silver', ribbonColors: ['#0f172a', '#3b82f6'], engraving: 'CONCACAF CUP' },
  { id: 'tr_dom_cup', code: 'DOM_FA_CHALICE', name: 'National Challenge Cup', scope: 'domesticCup', tier: 0, silhouette: 'chalice', metal: 'silver', ribbonColors: ['#0f766e', '#e2e8f0'], engraving: 'NATIONAL CUP' },
  { id: 'tr_super_cup', code: 'DOM_SUPER_SHIELD', name: 'Champions Super Shield', scope: 'superCup', tier: 0, silhouette: 'shield', metal: 'bronze', ribbonColors: ['#334155', '#f59e0b'], engraving: 'SUPER CUP' },
  { id: 'tr_ballon_dor', code: 'IND_BALLON_DOR', name: "Ballon d'Or Sphere", scope: 'individual', tier: 1, silhouette: 'globe', metal: 'gold', ribbonColors: ['#111827', '#f59e0b'], engraving: "BALLON D'OR" },
  { id: 'tr_moty', code: 'IND_MANAGER_YEAR', name: 'Manager of the Year Baton', scope: 'individual', tier: 1, silhouette: 'clipboard', metal: 'gold', ribbonColors: ['#0f172a', '#10b981'], engraving: 'COACH OF THE YEAR' },
  { id: 'tr_golden_boot', code: 'IND_GOLDEN_BOOT', name: 'Golden Boot', scope: 'individual', tier: 1, silhouette: 'boot', metal: 'gold', ribbonColors: ['#7c2d12', '#facc15'], engraving: 'TOP SCORER' },
  { id: 'tr_golden_glove', code: 'IND_GOLDEN_GLOVE', name: 'Golden Glove', scope: 'individual', tier: 1, silhouette: 'glove', metal: 'gold', ribbonColors: ['#0c4a6e', '#eab308'], engraving: 'BEST GOALKEEPER' },
  { id: 'tr_golden_boy', code: 'IND_GOLDEN_BOY', name: 'Golden Boy', scope: 'individual', tier: 1, silhouette: 'star', metal: 'gold', ribbonColors: ['#1e3a8a', '#facc15'], engraving: 'BEST U21 TALENT' },
  { id: 'tr_best_xi', code: 'IND_BEST_XI', name: 'Best 11 of the Year', scope: 'individual', tier: 1, silhouette: 'shield', metal: 'platinum', ribbonColors: ['#0f172a', '#e2e8f0'], engraving: 'WORLD BEST XI' },
  { id: 'tr_silver_medal', code: 'IND_SILVER_HONOR', name: 'Silver Honour Medal', scope: 'individual', tier: 2, silhouette: 'medal', metal: 'silver', ribbonColors: ['#334155', '#cbd5e1'], engraving: 'SILVER AWARD' },
];

export const AWARD_DEFINITIONS: AwardDefinition[] = [
  { id: 'aw_ballon_dor', code: 'BALLON_DOR', name: "Ballon d'Or", cadence: 'annual', tier: 1, trophyAssetId: 'tr_ballon_dor', criteria: 'Highest annual impact rating, goals, assists & trophies', valueBoostPct: 35, metal: 'gold' },
  { id: 'aw_golden_boot', code: 'GOLDEN_BOOT', name: 'Golden Boot', cadence: 'annual', tier: 1, trophyAssetId: 'tr_golden_boot', criteria: 'Most goals scored across the season', valueBoostPct: 12, metal: 'gold' },
  { id: 'aw_golden_glove', code: 'GOLDEN_GLOVE', name: 'Golden Glove', cadence: 'annual', tier: 1, trophyAssetId: 'tr_golden_glove', criteria: 'Most goalkeeper clean sheets in the season', valueBoostPct: 10, metal: 'gold' },
  { id: 'aw_golden_boy', code: 'GOLDEN_BOY', name: 'Golden Boy', cadence: 'annual', tier: 1, trophyAssetId: 'tr_golden_boy', criteria: 'Best player aged 21 or under worldwide', valueBoostPct: 15, metal: 'gold' },
  { id: 'aw_best_xi', code: 'BEST_XI_YEAR', name: 'Best 11 of the Year', cadence: 'annual', tier: 1, trophyAssetId: 'tr_best_xi', criteria: 'Top GK, 4 DEF, 3 MID, 3 FWD across the season', valueBoostPct: 8, metal: 'platinum' },
  { id: 'aw_playmaker', code: 'PLAYMAKER_CROWN', name: 'Playmaker Crown', cadence: 'annual', tier: 1, trophyAssetId: 'tr_fra_1', criteria: 'Most assists registered in the season', valueBoostPct: 10, metal: 'platinum' },
  { id: 'aw_moty', code: 'MANAGER_OF_THE_YEAR', name: 'Manager of the Year', cadence: 'annual', tier: 1, trophyAssetId: 'tr_moty', criteria: 'Best win rate, overperformance & silverware', metal: 'gold' },
  { id: 'aw_league_scorer', code: 'LEAGUE_TOP_SCORER', name: 'League Top Scorer', cadence: 'annual', tier: 1, trophyAssetId: 'tr_golden_boot', criteria: 'Most goals scored in domestic league play', metal: 'gold' },
  { id: 'aw_league_assister', code: 'LEAGUE_TOP_ASSISTER', name: 'League Top Assister', cadence: 'annual', tier: 1, trophyAssetId: 'tr_fra_1', criteria: 'Most assists delivered in domestic league play', metal: 'platinum' },
  { id: 'aw_league_mvp', code: 'LEAGUE_MVP', name: 'League MVP', cadence: 'annual', tier: 1, trophyAssetId: 'tr_ballon_dor', criteria: 'Highest overall season impact in each league', metal: 'gold' },
  { id: 'aw_league_gk', code: 'LEAGUE_GK_TOURNAMENT', name: 'League Goalkeeper of the Tournament', cadence: 'annual', tier: 1, trophyAssetId: 'tr_golden_glove', criteria: 'Cleanest defensive & goalkeeper record in each league', metal: 'gold' },
  { id: 'aw_comp_scorer', code: 'COMP_TOP_SCORER', name: 'Competition Top Scorer', cadence: 'annual', tier: 1, trophyAssetId: 'tr_golden_boot', criteria: 'Leading goalscorer in cup, continental, or international competition', metal: 'gold' },
  { id: 'aw_comp_assister', code: 'COMP_TOP_ASSISTER', name: 'Competition Top Assister', cadence: 'annual', tier: 1, trophyAssetId: 'tr_fra_1', criteria: 'Leading creator in cup, continental, or international competition', metal: 'platinum' },
  { id: 'aw_comp_mvp', code: 'COMP_MVP', name: 'Competition MVP', cadence: 'annual', tier: 1, trophyAssetId: 'tr_ballon_dor', criteria: 'Most valuable player of the tournament', metal: 'gold' },
  { id: 'aw_comp_gk', code: 'COMP_GK_TOURNAMENT', name: 'Goalkeeper of the Tournament', cadence: 'annual', tier: 1, trophyAssetId: 'tr_golden_glove', criteria: 'Best goalkeeper of the cup, continental, or international competition', metal: 'gold' },
  { id: 'aw_potm', code: 'SILVER_POTM', name: 'Player of the Month (Silver)', cadence: 'monthly', tier: 2, trophyAssetId: 'tr_silver_medal', criteria: 'Top average match rating for the calendar month', valueBoostPct: 3, metal: 'silver' },
  { id: 'aw_potw', code: 'SILVER_POTW', name: 'Player of the Week (Silver)', cadence: 'weekly', tier: 2, trophyAssetId: 'tr_silver_medal', criteria: 'Standout matchday performance of the week', metal: 'silver' },
  { id: 'aw_mvp', code: 'SILVER_MATCH_MVP', name: 'Match MVP (Silver)', cadence: 'match', tier: 2, trophyAssetId: 'tr_silver_medal', criteria: 'Highest rated performer in an individual match', metal: 'silver' },
];

export const TROPHY_MAP = Object.fromEntries(TROPHY_DEFINITIONS.map((t) => [t.id, t]));
export const AWARD_MAP = Object.fromEntries(AWARD_DEFINITIONS.map((a) => [a.id, a]));

function getMetalGradientStops(metal: TrophyMetal): [string, string, string] {
  switch (metal) {
    case 'silver':
      return ['#f8fafc', '#94a3b8', '#475569'];
    case 'platinum':
      return ['#f1f5f9', '#cbd5e1', '#64748b'];
    case 'roseGold':
      return ['#fed7aa', '#d97757', '#7c2d12'];
    case 'bronze':
      return ['#fcd34d', '#b45309', '#451a03'];
    case 'gold':
    default:
      return ['#fef08a', '#eab308', '#854d0e'];
  }
}

function getSilhouettePath(silhouette: TrophySilhouette, gradId: string): string {
  switch (silhouette) {
    case 'globe':
      return `
        <circle cx="32" cy="24" r="14" fill="url(#${gradId})"/>
        <ellipse cx="32" cy="24" rx="14" ry="5" fill="none" stroke="rgba(0,0,0,0.22)" stroke-width="1.2"/>
        <path d="M32,10 Q24,24 32,38 M32,10 Q40,24 32,38" fill="none" stroke="rgba(0,0,0,0.22)" stroke-width="1.2"/>
        <polygon points="24,40 40,40 44,54 20,54" fill="#1e293b"/>
        <rect x="18" y="54" width="28" height="4" rx="1" fill="url(#${gradId})"/>
      `;
    case 'amphora':
      return `
        <path d="M19,16 C10,16 10,30 21,30 M45,16 C54,16 54,30 43,30" fill="none" stroke="url(#${gradId})" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M21,12 H43 L40,34 Q38,41 32,42 Q26,41 24,34 Z" fill="url(#${gradId})"/>
        <rect x="28" y="42" width="8" height="8" fill="url(#${gradId})"/>
        <rect x="20" y="50" width="24" height="6" rx="1.5" fill="#1e293b"/>
      `;
    case 'shield':
      return `
        <path d="M15,10 H49 V31 Q49,47 32,56 Q15,47 15,31 Z" fill="url(#${gradId})" stroke="#0f172a" stroke-width="1.5"/>
        <path d="M21,16 H43 V30 Q43,41 32,48 Q21,41 21,30 Z" fill="rgba(15,23,42,0.25)"/>
        <polygon points="32,22 34.5,28 41,28 35.8,32 37.8,38 32,34.2 26.2,38 28.2,32 23,28 29.5,28" fill="#ffffff"/>
      `;
    case 'saladDish':
      return `
        <circle cx="32" cy="30" r="22" fill="url(#${gradId})" stroke="#334155" stroke-width="1.5"/>
        <circle cx="32" cy="30" r="15" fill="none" stroke="rgba(0,0,0,0.25)" stroke-width="1.5"/>
        <circle cx="32" cy="30" r="7" fill="rgba(255,255,255,0.45)"/>
        <rect x="22" y="52" width="20" height="4" rx="1" fill="#1e293b"/>
      `;
    case 'obelisks':
      return `
        <polygon points="32,6 40,46 24,46" fill="url(#${gradId})"/>
        <polygon points="32,6 32,46 24,46" fill="rgba(0,0,0,0.16)"/>
        <rect x="19" y="46" width="26" height="5" fill="#1e293b"/>
        <rect x="15" y="51" width="34" height="5" rx="1" fill="url(#${gradId})"/>
      `;
    case 'crown':
      return `
        <path d="M12,38 L16,18 L25,28 L32,12 L39,28 L48,18 L52,38 Z" fill="url(#${gradId})"/>
        <rect x="12" y="38" width="40" height="7" rx="1.5" fill="url(#${gradId})"/>
        <rect x="18" y="46" width="28" height="9" rx="1.5" fill="#1e293b"/>
        <circle cx="16" cy="17" r="2.2" fill="#f8fafc"/><circle cx="32" cy="11" r="2.5" fill="#f8fafc"/><circle cx="48" cy="17" r="2.2" fill="#f8fafc"/>
      `;
    case 'star':
      return `
        <polygon points="32,8 37.5,21 51.5,22 41,31.5 44,45.5 32,38 20,45.5 23,31.5 12.5,22 26.5,21" fill="url(#${gradId})"/>
        <rect x="22" y="48" width="20" height="8" rx="1.5" fill="#1e293b"/>
      `;
    case 'glove':
      return `
        <path d="M21,36 V20 A2.5,2.5 0 0,1 26,20 V26 M26,26 V16 A2.5,2.5 0 0,1 31,16 V25 M31,25 V15 A2.5,2.5 0 0,1 36,15 V25 M36,25 V18 A2.5,2.5 0 0,1 41,18 V35 C41,42 36,46 31,46 H26 C22,46 16,38 14,32 C13,29 17,27 21,32" fill="url(#${gradId})" stroke="#0f172a" stroke-width="1"/>
        <rect x="21" y="48" width="22" height="7" rx="1.5" fill="#1e293b"/>
      `;
    case 'boot':
      return `
        <path d="M16,22 L28,22 L32,35 L50,39 Q53,40 52,44 H14 V31 Z" fill="url(#${gradId})"/>
        <rect x="16" y="45" width="4" height="3" fill="#0f172a"/>
        <rect x="27" y="45" width="4" height="3" fill="#0f172a"/>
        <rect x="40" y="45" width="4" height="3" fill="#0f172a"/>
        <rect x="12" y="50" width="42" height="6" rx="1.5" fill="#1e293b"/>
      `;
    case 'clipboard':
      return `
        <rect x="16" y="13" width="32" height="38" rx="3" fill="#1e293b" stroke="url(#${gradId})" stroke-width="2.5"/>
        <rect x="25" y="9" width="14" height="7" rx="1.5" fill="url(#${gradId})"/>
        <line x1="22" y1="25" x2="42" y2="25" stroke="url(#${gradId})" stroke-width="2.2"/>
        <line x1="22" y1="33" x2="38" y2="33" stroke="url(#${gradId})" stroke-width="2.2"/>
        <circle cx="25" cy="42" r="2.2" fill="url(#${gradId})"/>
        <circle cx="38" cy="42" r="2.2" fill="url(#${gradId})"/>
      `;
    case 'medal':
      return `
        <polygon points="20,6 28,6 32,20 24,20" fill="#64748b"/>
        <polygon points="44,6 36,6 32,20 40,20" fill="#334155"/>
        <circle cx="32" cy="36" r="16" fill="url(#${gradId})" stroke="#0f172a" stroke-width="1.2"/>
        <circle cx="32" cy="36" r="11.5" fill="none" stroke="rgba(0,0,0,0.22)" stroke-width="1"/>
        <polygon points="32,27 34.4,32.6 40.5,33 35.8,36.8 37.3,42.8 32,39.5 26.7,42.8 28.2,36.8 23.5,33 29.6,32.6" fill="rgba(255,255,255,0.65)"/>
      `;
    case 'chalice':
    default:
      return `
        <path d="M18,12 H46 L42,30 Q40,39 32,40 Q24,39 22,30 Z" fill="url(#${gradId})"/>
        <rect x="29" y="40" width="6" height="9" fill="url(#${gradId})"/>
        <rect x="20" y="49" width="24" height="7" rx="1.5" fill="#1e293b"/>
      `;
  }
}

const trophyCache = new Map<string, string>();

export function getTrophyDataUri(trophyId: string): string {
  const cached = trophyCache.get(trophyId);
  if (cached) return cached;
  const def = TROPHY_MAP[trophyId] ?? TROPHY_DEFINITIONS[0];
  const [s1, s2, s3] = getMetalGradientStops(def.metal);
  const gradId = `tg_${def.id}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <defs>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${s1}"/>
        <stop offset="48%" stop-color="${s2}"/>
        <stop offset="100%" stop-color="${s3}"/>
      </linearGradient>
    </defs>
    <path d="M12,56 H52" stroke="${def.ribbonColors[0]}" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
    ${getSilhouettePath(def.silhouette, gradId)}
  </svg>`;
  const uri = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  trophyCache.set(trophyId, uri);
  return uri;
}

export function getCompetitionLogoUri(comp: { trophyId: string; customLogoDataUri?: string }): string {
  if (comp.customLogoDataUri && comp.customLogoDataUri.startsWith('data:')) {
    return comp.customLogoDataUri;
  }
  return getTrophyDataUri(comp.trophyId);
}
