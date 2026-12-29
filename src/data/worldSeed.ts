import type {
  AvatarAppearance,
  AwardRecord,
  BeadStyle,
  Club,
  Coach,
  CompetitionLeader,
  CompetitionLeaders,
  CompetitionMatchDetail,
  CompetitionRecord,
  CompletedDeal,
  FacialHair,
  FormationId,
  GameState,
  HairStyle,
  InternationalCallUpRecord,
  League,
  Match,
  NationalTeamProfile,
  Player,
  PlayerMind,
  PlayerPersonality,
  PlayerSeasonStats,
  Position,
  ScoutFilterOptions,
  SocialPost,
  TrophyRecord,
  YouthScoutBatch,
} from '../types/game';
import { DEFAULT_EXCHANGE_RATES } from '../engine/currency';
import { FORMATION_LIST } from '../engine/formations';
import { TROPHY_MAP } from '../assets/offline/trophies';
import { COUNTRY_NAMES } from '../assets/offline/flags';
import {
  createCompetitionsSeed,
  createHistoricalAwards,
  NATIONAL_TEAMS_BY_CONFED,
  pickRandomFinalStadium,
  REAL_WORLD_MANAGERS,
} from './competitionsSeed';

class SeededRng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  next(): number {
    this.s = (this.s * 1664525 + 1013904223) >>> 0;
    return this.s / 4294967296;
  }
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

const FIRST_NAMES: Record<string, string[]> = {
  'GB-ENG': ['Harry', 'Jude', 'Bukayo', 'Phil', 'Cole', 'Declan', 'Marcus', 'Trent', 'Jack', 'Ollie', 'Ben', 'Mason', 'Jordan', 'Aaron', 'Luke', 'Callum', 'Jadon', 'Morgan'],
  ES: ['Pedri', 'Lamine', 'Gavi', 'Rodri', 'Dani', 'Alvaro', 'Mikel', 'Ferran', 'Nico', 'Pau', 'Isco', 'Marco', 'Carlos', 'Diego', 'Sergio', 'Hugo'],
  IT: ['Nicolo', 'Alessandro', 'Federico', 'Lorenzo', 'Matteo', 'Davide', 'Gianluca', 'Sandro', 'Riccardo', 'Andrea', 'Marco', 'Luca', 'Stefano', 'Fabio'],
  DE: ['Jamal', 'Florian', 'Joshua', 'Kai', 'Leroy', 'Antonio', 'Julian', 'Serge', 'Leon', 'Nico', 'Thomas', 'Felix', 'Jonas', 'Timo'],
  FR: ['Kylian', 'Antoine', 'Ousmane', 'Aurelien', 'Eduardo', 'Theo', 'Jules', 'Bradley', 'William', 'Mike', 'Olivier', 'Ibrahima', 'Randal', 'Kingsley'],
  NG: ['Victor', 'Ademola', 'Wilfred', 'Alex', 'Samuel', 'Taiwo', 'Ola', 'Chukwudi', 'Kelechi', 'Moses', 'Stanley', 'Raphael', 'Terem', 'Emeka', 'Chibuike', 'Tolu', 'Ibrahim'],
  BR: ['Vinicius', 'Rodrygo', 'Gabriel', 'Bruno', 'Lucas', 'Marquinhos', 'Alisson', 'Ederson', 'Endrick', 'Raphinha', 'Richarlison', 'Casemiro', 'Joao', 'Matheus'],
  AR: ['Lionel', 'Lautaro', 'Julian', 'Enzo', 'Alexis', 'Rodrigo', 'Emiliano', 'Cristian', 'Nicolas', 'Alejandro', 'Paulo', 'Lisandro', 'Nahuel'],
  PT: ['Rafael', 'Bruno', 'Bernardo', 'Ruben', 'Joao', 'Diogo', 'Vitinha', 'Nuno', 'Pedro', 'Goncalo', 'Francisco', 'Matheus'],
  NL: ['Virgil', 'Frenkie', 'Cody', 'Xavi', 'Matthijs', 'Denzel', 'Memphis', 'Tijjani', 'Nathan', 'Jurrien', 'Teun', 'Brian'],
  SA: ['Salem', 'Firas', 'Hassan', 'Saud', 'Mohammed', 'Abdulrahman', 'Nasser', 'Yasser', 'Sultan', 'Khalid'],
  DEFAULT: ['Luka', 'Sadio', 'Mohamed', 'Achraf', 'Takefusa', 'Heung-min', 'Christian', 'Alphonso', 'Serhou', 'Viktor', 'Martin', 'Erling', 'Kevin', 'Dusan'],
};

const LAST_NAMES: Record<string, string[]> = {
  'GB-ENG': ['Kane', 'Bellingham', 'Saka', 'Foden', 'Palmer', 'Rice', 'Rashford', 'Alexander', 'Grealish', 'Watkins', 'White', 'Mount', 'Pickford', 'Ramsdale', 'Shaw', 'Bowen', 'Sancho', 'Rogers'],
  ES: ['Gonzalez', 'Yamal', 'Torres', 'Hernandez', 'Olmo', 'Morata', 'Oyarzabal', 'Williams', 'Cubarsi', 'Ruiz', 'Soler', 'Navarro', 'Ramos', 'Alonso', 'Silva'],
  IT: ['Barella', 'Bastoni', 'Chiesa', 'Pellegrini', 'Politano', 'Frattesi', 'Scamacca', 'Tonali', 'Calafiori', 'Dimarco', 'Donnarumma', 'Zaccagni', 'Bianchi', 'Conti'],
  DE: ['Musiala', 'Wirtz', 'Kimmich', 'Havertz', 'Sane', 'Rudiger', 'Brandt', 'Gnabry', 'Goretzka', 'Schlotterbeck', 'Muller', 'Nmecha', 'Tah', 'Werner'],
  FR: ['Mbappe', 'Griezmann', 'Dembele', 'Tchouameni', 'Camavinga', 'Hernandez', 'Kounde', 'Barcola', 'Saliba', 'Maignan', 'Giroud', 'Konate', 'Kolo', 'Coman'],
  NG: ['Osimhen', 'Lookman', 'Ndidi', 'Iwobi', 'Chukwueze', 'Boniface', 'Awoniyi', 'Aina', 'Onyeka', 'Iheanacho', 'Simon', 'Nwabali', 'Onyedika', 'Moffi', 'Okoye', 'Eze', 'Bassey', 'Sadiq'],
  BR: ['Junior', 'Silva', 'Jesus', 'Guimaraes', 'Paqueta', 'Magalhaes', 'Becker', 'Moraes', 'Felipe', 'Dias', 'Andrade', 'Santos', 'Costa', 'Oliveira'],
  AR: ['Messi', 'Martinez', 'Alvarez', 'Fernandez', 'MacAllister', 'DePaul', 'Romero', 'Tagliafico', 'Garnacho', 'Dybala', 'Molina', 'Otamendi', 'Simeone'],
  PT: ['Leao', 'Fernandes', 'Silva', 'Dias', 'Cancelo', 'Jota', 'Mendes', 'Neto', 'Ramos', 'Neves', 'Inacio', 'Costa'],
  NL: ['VanDijk', 'DeJong', 'Gakpo', 'Simons', 'DeLigt', 'Dumfries', 'Depay', 'Reijnders', 'Ake', 'Timber', 'Koopmeiners', 'Brobbey'],
  SA: ['AlDawsari', 'AlBuraikan', 'AlTambakti', 'Abdulhamid', 'Kanno', 'AlGhannam', 'AlOwais', 'AlShehri', 'AlNajei', 'AlAmri'],
  DEFAULT: ['Modric', 'Mane', 'Salah', 'Hakimi', 'Kubo', 'Son', 'Pulisic', 'Davies', 'Guirassy', 'Gyokeres', 'Odegaard', 'Haaland', 'DeBruyne', 'Vlahovic'],
};

// Real Star Players injected into iconic clubs for authentic feel
const REAL_STAR_PLAYERS: Record<string, { name: string; pos: Position; ovr: number; age: number; nat: string }[]> = {
  ars: [
    { name: 'David Raya', pos: 'GK', ovr: 86, age: 30, nat: 'ES' },
    { name: 'William Saliba', pos: 'DEF', ovr: 89, age: 25, nat: 'FR' },
    { name: 'Gabriel Magalhães', pos: 'DEF', ovr: 88, age: 28, nat: 'BR' },
    { name: 'Declan Rice', pos: 'MID', ovr: 89, age: 27, nat: 'GB-ENG' },
    { name: 'Martin Ødegaard', pos: 'MID', ovr: 90, age: 27, nat: 'NO' },
    { name: 'Bukayo Saka', pos: 'FWD', ovr: 91, age: 24, nat: 'GB-ENG' },
    { name: 'Gabriel Martinelli', pos: 'FWD', ovr: 85, age: 25, nat: 'BR' },
    { name: 'Kai Havertz', pos: 'FWD', ovr: 85, age: 27, nat: 'DE' },
  ],
  mci: [
    { name: 'Ederson Moraes', pos: 'GK', ovr: 88, age: 32, nat: 'BR' },
    { name: 'Rúben Dias', pos: 'DEF', ovr: 89, age: 29, nat: 'PT' },
    { name: 'Rodri Hernández', pos: 'MID', ovr: 92, age: 30, nat: 'ES' },
    { name: 'Kevin De Bruyne', pos: 'MID', ovr: 89, age: 34, nat: 'BE' },
    { name: 'Phil Foden', pos: 'MID', ovr: 89, age: 26, nat: 'GB-ENG' },
    { name: 'Erling Haaland', pos: 'FWD', ovr: 93, age: 26, nat: 'NO' },
    { name: 'Bernardo Silva', pos: 'MID', ovr: 87, age: 32, nat: 'PT' },
  ],
  liv: [
    { name: 'Alisson Becker', pos: 'GK', ovr: 90, age: 33, nat: 'BR' },
    { name: 'Virgil van Dijk', pos: 'DEF', ovr: 89, age: 34, nat: 'NL' },
    { name: 'Trent Alexander-Arnold', pos: 'DEF', ovr: 88, age: 27, nat: 'GB-ENG' },
    { name: 'Alexis Mac Allister', pos: 'MID', ovr: 87, age: 27, nat: 'AR' },
    { name: 'Mohamed Salah', pos: 'FWD', ovr: 90, age: 34, nat: 'EG' },
    { name: 'Cody Gakpo', pos: 'FWD', ovr: 85, age: 27, nat: 'NL' },
  ],
  che: [
    { name: 'Cole Palmer', pos: 'MID', ovr: 88, age: 24, nat: 'GB-ENG' },
    { name: 'Enzo Fernández', pos: 'MID', ovr: 85, age: 25, nat: 'AR' },
    { name: 'Moisés Caicedo', pos: 'MID', ovr: 86, age: 24, nat: 'CO' },
    { name: 'Reece James', pos: 'DEF', ovr: 84, age: 26, nat: 'GB-ENG' },
  ],
  mun: [
    { name: 'Bruno Fernandes', pos: 'MID', ovr: 88, age: 31, nat: 'PT' },
    { name: 'Marcus Rashford', pos: 'FWD', ovr: 84, age: 28, nat: 'GB-ENG' },
    { name: 'Lisandro Martínez', pos: 'DEF', ovr: 85, age: 28, nat: 'AR' },
    { name: 'Kobbie Mainoo', pos: 'MID', ovr: 81, age: 21, nat: 'GB-ENG' },
  ],
  rma: [
    { name: 'Thibaut Courtois', pos: 'GK', ovr: 90, age: 34, nat: 'BE' },
    { name: 'Antonio Rüdiger', pos: 'DEF', ovr: 88, age: 33, nat: 'DE' },
    { name: 'Jude Bellingham', pos: 'MID', ovr: 92, age: 23, nat: 'GB-ENG' },
    { name: 'Federico Valverde', pos: 'MID', ovr: 89, age: 28, nat: 'UY' },
    { name: 'Vinícius Júnior', pos: 'FWD', ovr: 92, age: 26, nat: 'BR' },
    { name: 'Kylian Mbappé', pos: 'FWD', ovr: 93, age: 27, nat: 'FR' },
    { name: 'Rodrygo Goes', pos: 'FWD', ovr: 87, age: 25, nat: 'BR' },
  ],
  fcb: [
    { name: 'Marc-André ter Stegen', pos: 'GK', ovr: 88, age: 34, nat: 'DE' },
    { name: 'Pau Cubarsí', pos: 'DEF', ovr: 83, age: 19, nat: 'ES' },
    { name: 'Pedri González', pos: 'MID', ovr: 89, age: 23, nat: 'ES' },
    { name: 'Gavi Páez', pos: 'MID', ovr: 85, age: 22, nat: 'ES' },
    { name: 'Lamine Yamal', pos: 'FWD', ovr: 89, age: 19, nat: 'ES' },
    { name: 'Raphinha Belloli', pos: 'FWD', ovr: 87, age: 29, nat: 'BR' },
    { name: 'Robert Lewandowski', pos: 'FWD', ovr: 88, age: 35, nat: 'PL' },
  ],
  int: [
    { name: 'Alessandro Bastoni', pos: 'DEF', ovr: 88, age: 27, nat: 'IT' },
    { name: 'Nicolò Barella', pos: 'MID', ovr: 88, age: 29, nat: 'IT' },
    { name: 'Lautaro Martínez', pos: 'FWD', ovr: 90, age: 29, nat: 'AR' },
  ],
  nap: [
    { name: 'Victor Osimhen', pos: 'FWD', ovr: 89, age: 27, nat: 'NG' },
    { name: 'Khvicha Kvaratskhelia', pos: 'FWD', ovr: 87, age: 25, nat: 'GR' },
  ],
  ata: [
    { name: 'Ademola Lookman', pos: 'FWD', ovr: 87, age: 28, nat: 'NG' },
  ],
  fcb_de: [
    { name: 'Manuel Neuer', pos: 'GK', ovr: 85, age: 35, nat: 'DE' },
    { name: 'Joshua Kimmich', pos: 'MID', ovr: 88, age: 31, nat: 'DE' },
    { name: 'Jamal Musiala', pos: 'MID', ovr: 90, age: 23, nat: 'DE' },
    { name: 'Harry Kane', pos: 'FWD', ovr: 91, age: 33, nat: 'GB-ENG' },
  ],
  b04: [
    { name: 'Florian Wirtz', pos: 'MID', ovr: 90, age: 23, nat: 'DE' },
    { name: 'Victor Boniface', pos: 'FWD', ovr: 84, age: 25, nat: 'NG' },
  ],
  psg: [
    { name: 'Achraf Hakimi', pos: 'DEF', ovr: 87, age: 27, nat: 'MA' },
    { name: 'Ousmane Dembélé', pos: 'FWD', ovr: 87, age: 29, nat: 'FR' },
    { name: 'Vitinha Ferreira', pos: 'MID', ovr: 86, age: 26, nat: 'PT' },
    { name: 'Bradley Barcola', pos: 'FWD', ovr: 84, age: 24, nat: 'FR' },
  ],
  acm: [
    { name: 'Mike Maignan', pos: 'GK', ovr: 88, age: 31, nat: 'FR' },
    { name: 'Rafael Leão', pos: 'FWD', ovr: 88, age: 27, nat: 'PT' },
    { name: 'Samuel Chukwueze', pos: 'FWD', ovr: 82, age: 27, nat: 'NG' },
  ],
  eny: [
    { name: 'Stanley Nwabali', pos: 'GK', ovr: 78, age: 29, nat: 'NG' },
    { name: 'Chibuike Eze', pos: 'MID', ovr: 76, age: 23, nat: 'NG' },
  ],
  hil: [
    { name: 'Salem Al-Dawsari', pos: 'FWD', ovr: 83, age: 34, nat: 'SA' },
    { name: 'Aleksandar Mitrović', pos: 'FWD', ovr: 84, age: 31, nat: 'HR' },
  ],
  mia: [
    { name: 'Lionel Messi', pos: 'FWD', ovr: 88, age: 35, nat: 'AR' },
  ],
};

const SKIN_TONES = ['#f5d0b5', '#e8b992', '#d2996c', '#b07246', '#8d5524', '#5c3818', '#3e240e'];
const HAIR_STYLES: HairStyle[] = ['shortCrop', 'buzz', 'afro', 'fade', 'braids', 'dreads', 'ponytail', 'mohawk', 'curly', 'slickBack', 'bald'];
const HAIR_COLORS = ['#111111', '#23170f', '#3b2416', '#5c3c24', '#92623a', '#c9a24b', '#d9480f', '#cbd5e1'];
const BEAD_STYLES: BeadStyle[] = ['none', 'none', 'none', 'goldBeads', 'whiteBeads', 'clubColorBeads', 'mixedBeads'];
const FACIAL_HAIR: FacialHair[] = ['none', 'none', 'stubble', 'beard', 'goatee', 'mustache'];
const PERSONALITIES: PlayerPersonality[] = ['Loyal', 'Ambitious', 'Mercenary', 'TrophyHunter', 'ClubLegend', 'Rebellious'];
const SPONSORS = ['ApexAir', 'VoltaPay', 'Kinetix', 'Aureus Bank', 'Helios Energy', 'NovaTel', 'Crestline', 'Meridian', 'Zenith Motors', 'KoraBet', 'Sterling Cloud', 'Atlas Logistics'];
const OWNERS = ['Crown Capital Group', 'Northern Heritage Trust', 'Sterling Global Ventures', 'Iberia Sports Holdings', 'Lagos Civic Consortium', 'Alpine Football Partners', 'Pacific Horizon Fund', 'Desert Sovereign Sports', 'Supporters Trust Board'];
const TACTICAL_STYLES: Coach['tacticalStyle'][] = ['Gegenpress', 'Tiki-Taka', 'Counter-Attack', 'Direct', 'Wing Play', 'Catenaccio'];

interface ClubBlueprint {
  id: string;
  name: string;
  shortName: string;
  primary: string;
  secondary: string;
  accent: string;
  shape: Club['crestShape'];
  pattern: Club['crestPattern'];
  rep: number;
  stadiumName: string;
  capacity: number;
}

interface LeagueBlueprint {
  id: string;
  name: string;
  shortName: string;
  countryCode: string;
  confederation: League['confederation'];
  tier: 1 | 2;
  promotionSpots: number;
  championsLeagueSpots: number;
  continentalSpots: number;
  playoffSpots: number;
  relegationSpots: number;
  coefficient: number;
  trophyId: string;
  clubs: ClubBlueprint[];
}

function makeClub(
  id: string,
  name: string,
  shortName: string,
  primary: string,
  secondary: string,
  accent: string,
  shape: Club['crestShape'],
  pattern: Club['crestPattern'],
  rep: number,
  stadiumName: string,
  capacity: number
): ClubBlueprint {
  return { id, name, shortName, primary, secondary, accent, shape, pattern, rep, stadiumName, capacity };
}

function makeQuickLeague(
  id: string,
  name: string,
  shortName: string,
  countryCode: string,
  confederation: League['confederation'],
  tier: 1 | 2,
  championsLeagueSpots: number,
  relegationSpots: number,
  trophyId: string,
  baseRep: number,
  clubNames: [string, string, string, string][] // [name, short, primary, secondary]
): LeagueBlueprint {
  const shapes: Club['crestShape'][] = ['shield', 'circle', 'modern', 'banner', 'diamond', 'hexagon'];
  const patterns: Club['crestPattern'][] = ['stripes', 'halves', 'solid', 'sash', 'chevron', 'quartered'];
  return {
    id,
    name,
    shortName,
    countryCode,
    confederation,
    tier,
    promotionSpots: tier === 2 ? 2 : 0,
    championsLeagueSpots,
    continentalSpots: tier === 1 ? (confederation === 'UEFA' ? Math.max(championsLeagueSpots + 2, 4) : 3) : 0,
    playoffSpots: tier === 2 ? 2 : 0,
    relegationSpots,
    coefficient: tier === 1 ? baseRep : Math.max(35, baseRep - 20),
    trophyId,
    clubs: clubNames.map(([cn, sh, p, s], idx) =>
      makeClub(
        `${id}_${idx}_${sh.toLowerCase()}`,
        cn,
        sh,
        p,
        s,
        '#facc15',
        shapes[idx % shapes.length],
        patterns[idx % patterns.length],
        Math.max(52, baseRep - idx * 1.4),
        `${cn.split(' ')[0]} Arena`,
        14000 + Math.max(0, 10 - idx) * 3200
      )
    ),
  };
}

// COMPLETE GLOBAL PYRAMIDS: Tier 1 + Tier 2 across EVERY major country & ALL European Champions League slots!
const LEAGUE_BLUEPRINTS: LeagueBlueprint[] = [
  // ENGLAND (20 T1 + 20 T2)
  {
    id: 'eng_1', name: 'English Premier League', shortName: 'Premier League', countryCode: 'GB-ENG', confederation: 'UEFA', tier: 1,
    promotionSpots: 0, championsLeagueSpots: 4, continentalSpots: 6, playoffSpots: 0, relegationSpots: 3, coefficient: 98.5, trophyId: 'tr_eng_1',
    clubs: [
      makeClub('mci', 'Manchester City', 'MCI', '#6cabdd', '#1c2c5b', '#facc15', 'circle', 'solid', 95, 'Etihad Stadium', 55000),
      makeClub('ars', 'Arsenal FC', 'ARS', '#ef0107', '#ffffff', '#facc15', 'shield', 'halves', 93, 'Emirates Stadium', 60700),
      makeClub('liv', 'Liverpool FC', 'LIV', '#c8102e', '#00b2a9', '#f6eb61', 'banner', 'solid', 94, 'Anfield', 61200),
      makeClub('che', 'Chelsea FC', 'CHE', '#034694', '#dba111', '#ffffff', 'circle', 'solid', 90, 'Stamford Bridge', 41800),
      makeClub('mun', 'Manchester United', 'MUN', '#da291c', '#fbe122', '#111111', 'shield', 'halves', 91, 'Old Trafford', 74300),
      makeClub('tot', 'Tottenham Hotspur', 'TOT', '#ffffff', '#132257', '#132257', 'modern', 'solid', 88, 'Tottenham Stadium', 62800),
      makeClub('new', 'Newcastle United', 'NEW', '#111111', '#ffffff', '#00b6f0', 'shield', 'stripes', 87, "St James' Park", 52300),
      makeClub('avl', 'Aston Villa', 'AVL', '#670e36', '#95bfe5', '#fee505', 'shield', 'halves', 86, 'Villa Park', 42600),
      makeClub('bha', 'Brighton & Hove', 'BHA', '#0057b8', '#ffffff', '#ffcd00', 'circle', 'stripes', 81, 'Amex Stadium', 31800),
      makeClub('whu', 'West Ham United', 'WHU', '#7a263a', '#1bb1e7', '#f3d459', 'shield', 'chevron', 82, 'London Stadium', 62500),
      makeClub('ful', 'Fulham FC', 'FUL', '#ffffff', '#111111', '#cc0000', 'modern', 'halves', 78, 'Craven Cottage', 25700),
      makeClub('bre', 'Brentford FC', 'BRE', '#e30613', '#ffffff', '#111111', 'circle', 'stripes', 77, 'Gtech Stadium', 17250),
      makeClub('cry', 'Crystal Palace', 'CRY', '#1b458f', '#c4122e', '#a7a5a6', 'banner', 'stripes', 78, 'Selhurst Park', 25400),
      makeClub('wol', 'Wolverhampton', 'WOL', '#fdb913', '#231f20', '#231f20', 'hexagon', 'solid', 77, 'Molineux', 31750),
      makeClub('eve', 'Everton FC', 'EVE', '#003399', '#ffffff', '#facc15', 'shield', 'solid', 79, 'Goodison Park', 52800),
      makeClub('nfo', 'Nottingham Forest', 'NFO', '#dd0000', '#ffffff', '#111111', 'modern', 'solid', 79, 'City Ground', 30400),
      makeClub('bou', 'AFC Bournemouth', 'BOU', '#da291c', '#111111', '#eab308', 'shield', 'stripes', 76, 'Vitality Stadium', 11300),
      makeClub('lei', 'Leicester City', 'LEI', '#003090', '#fdbe11', '#ffffff', 'circle', 'solid', 76, 'King Power', 32200),
      makeClub('sou', 'Southampton FC', 'SOU', '#d71920', '#ffffff', '#111111', 'banner', 'stripes', 74, "St Mary's", 32300),
      makeClub('ips', 'Ipswich Town', 'IPS', '#0033a0', '#ffffff', '#e4002b', 'shield', 'sash', 72, 'Portman Road', 29800),
    ],
  },
  {
    id: 'eng_2', name: 'English Championship', shortName: 'Championship', countryCode: 'GB-ENG', confederation: 'UEFA', tier: 2,
    promotionSpots: 3, championsLeagueSpots: 0, continentalSpots: 0, playoffSpots: 4, relegationSpots: 3, coefficient: 66.0, trophyId: 'tr_eng_2',
    clubs: [
      makeClub('lee', 'Leeds United', 'LEE', '#ffffff', '#1d428a', '#ffcd00', 'shield', 'solid', 75, 'Elland Road', 37800),
      makeClub('bur', 'Burnley FC', 'BUR', '#6c1d45', '#99d6ea', '#facc15', 'shield', 'halves', 74, 'Turf Moor', 21900),
      makeClub('shu', 'Sheffield United', 'SHU', '#ee2737', '#ffffff', '#111111', 'circle', 'stripes', 73, 'Bramall Lane', 32000),
      makeClub('sun', 'Sunderland AFC', 'SUN', '#eb172b', '#ffffff', '#111111', 'banner', 'stripes', 72, 'Stadium of Light', 49000),
      makeClub('mid', 'Middlesbrough FC', 'MID', '#e11b22', '#ffffff', '#1d4ed8', 'shield', 'sash', 71, 'Riverside', 34700),
      makeClub('nor', 'Norwich City', 'NOR', '#00a650', '#fff200', '#111111', 'modern', 'halves', 71, 'Carrow Road', 27300),
      makeClub('wba', 'West Bromwich', 'WBA', '#122f67', '#ffffff', '#facc15', 'shield', 'stripes', 71, 'The Hawthorns', 26800),
      makeClub('cov', 'Coventry City', 'COV', '#27a9e1', '#111111', '#ffffff', 'shield', 'sash', 70, 'CBS Arena', 32600),
      makeClub('wat', 'Watford FC', 'WAT', '#fbee23', '#111111', '#ed2127', 'shield', 'solid', 70, 'Vicarage Road', 22200),
      makeClub('swa', 'Swansea City', 'SWA', '#ffffff', '#111111', '#b45309', 'modern', 'solid', 69, 'Liberty Arena', 21000),
      makeClub('stk', 'Stoke City', 'STK', '#e03a3e', '#ffffff', '#1b449c', 'banner', 'stripes', 69, 'bet365 Ground', 30000),
      makeClub('hul', 'Hull City', 'HUL', '#f5a12d', '#111111', '#111111', 'shield', 'stripes', 69, 'MKM Arena', 25500),
      makeClub('brs', 'Bristol City', 'BRC', '#e21836', '#ffffff', '#111111', 'circle', 'chevron', 68, 'Ashton Gate', 27000),
      makeClub('pre', 'Preston North End', 'PNE', '#ffffff', '#1d428a', '#facc15', 'shield', 'solid', 68, 'Deepdale', 23400),
      makeClub('bla', 'Blackburn Rovers', 'BLB', '#009ee0', '#ffffff', '#e30613', 'circle', 'quartered', 68, 'Ewood Park', 31300),
      makeClub('car', 'Cardiff City', 'CAR', '#0070b5', '#ffffff', '#d11820', 'shield', 'solid', 67, 'Cardiff Arena', 33200),
      makeClub('qpr', 'QPR', 'QPR', '#1d5ba4', '#ffffff', '#111111', 'circle', 'stripes', 67, 'Loftus Road', 18400),
      makeClub('mil', 'Millwall FC', 'MIL', '#00194a', '#ffffff', '#94a3b8', 'diamond', 'solid', 67, 'The Den', 20100),
      makeClub('der', 'Derby County', 'DER', '#ffffff', '#111111', '#cbd5e1', 'modern', 'solid', 66, 'Pride Park', 33500),
      makeClub('ply', 'Plymouth Argyle', 'PLY', '#00573f', '#ffffff', '#111111', 'shield', 'solid', 64, 'Home Park', 17900),
    ],
  },
  // SPAIN (20 T1 + 20 T2)
  {
    id: 'esp_1', name: 'Spanish La Liga', shortName: 'La Liga', countryCode: 'ES', confederation: 'UEFA', tier: 1,
    promotionSpots: 0, championsLeagueSpots: 4, continentalSpots: 6, playoffSpots: 0, relegationSpots: 3, coefficient: 92.0, trophyId: 'tr_esp_1',
    clubs: [
      makeClub('rma', 'Real Madrid', 'RMA', '#ffffff', '#00529f', '#febe10', 'circle', 'sash', 97, 'Santiago Bernabéu', 81000),
      makeClub('fcb', 'FC Barcelona', 'FCB', '#a50044', '#004d98', '#edbb00', 'shield', 'stripes', 95, 'Spotify Camp Nou', 99000),
      makeClub('atm', 'Atlético Madrid', 'ATM', '#cb3524', '#ffffff', '#272e61', 'banner', 'stripes', 90, 'Metropolitano', 70400),
      makeClub('ath', 'Athletic Bilbao', 'ATH', '#ee2523', '#ffffff', '#111111', 'shield', 'stripes', 84, 'San Mamés', 53200),
      makeClub('rso', 'Real Sociedad', 'RSO', '#0067b1', '#ffffff', '#facc15', 'circle', 'stripes', 83, 'Reale Arena', 39300),
      makeClub('vil', 'Villarreal CF', 'VIL', '#ffe114', '#005187', '#c8102e', 'shield', 'solid', 83, 'La Cerámica', 23500),
      makeClub('bet', 'Real Betis', 'BET', '#00954c', '#ffffff', '#facc15', 'diamond', 'stripes', 82, 'Benito Villamarín', 60700),
      makeClub('sev', 'Sevilla FC', 'SEV', '#ffffff', '#d4021d', '#facc15', 'shield', 'sash', 82, 'Sánchez-Pizjuán', 43800),
      makeClub('gir', 'Girona FC', 'GIR', '#cd2534', '#ffffff', '#facc15', 'circle', 'stripes', 82, 'Montilivi', 14600),
      makeClub('val', 'Valencia CF', 'VAL', '#ffffff', '#111111', '#f97316', 'shield', 'solid', 80, 'Mestalla', 49400),
      makeClub('cel', 'Celta Vigo', 'CEL', '#8ac3ee', '#ffffff', '#c8102e', 'modern', 'solid', 77, 'Balaídos', 29000),
      makeClub('osa', 'CA Osasuna', 'OSA', '#0a346f', '#d91a21', '#facc15', 'shield', 'halves', 77, 'El Sadar', 23500),
      makeClub('mll', 'RCD Mallorca', 'MLL', '#e20613', '#111111', '#facc15', 'banner', 'solid', 76, 'Son Moix', 23100),
      makeClub('ray', 'Rayo Vallecano', 'RAY', '#ffffff', '#e53027', '#111111', 'shield', 'sash', 76, 'Vallecas', 14700),
      makeClub('get', 'Getafe CF', 'GET', '#005999', '#e53027', '#facc15', 'circle', 'solid', 76, 'Coliseum', 16500),
      makeClub('ala', 'Deportivo Alavés', 'ALA', '#00529f', '#ffffff', '#111111', 'banner', 'stripes', 74, 'Mendizorrotza', 19800),
      makeClub('lpa', 'UD Las Palmas', 'LPA', '#ffe400', '#00529f', '#ffffff', 'shield', 'solid', 74, 'Gran Canaria', 32400),
      makeClub('esp', 'RCD Espanyol', 'ESP', '#007fc8', '#ffffff', '#facc15', 'circle', 'stripes', 74, 'RCDE Stadium', 40000),
      makeClub('leg', 'CD Leganés', 'LEG', '#00529f', '#ffffff', '#16a34a', 'shield', 'stripes', 72, 'Butarque', 12450),
      makeClub('vll', 'Real Valladolid', 'VLL', '#5a2d81', '#ffffff', '#facc15', 'shield', 'stripes', 72, 'José Zorrilla', 27600),
    ],
  },
  makeQuickLeague('esp_2', 'Spanish Segunda División', 'Segunda', 'ES', 'UEFA', 2, 0, 3, 'tr_esp_2', 71, [
    ['UD Almería', 'ALM', '#e30613', '#ffffff'], ['Granada CF', 'GRA', '#a61b2b', '#ffffff'],
    ['Cádiz CF', 'CAD', '#facc15', '#00529f'], ['Elche CF', 'ELC', '#ffffff', '#00843d'],
    ['Levante UD', 'LEV', '#003a70', '#a50034'], ['Real Oviedo', 'OVI', '#00529f', '#ffffff'],
    ['Sporting Gijón', 'SPG', '#e30613', '#ffffff'], ['Racing Santander', 'RAC', '#00843d', '#ffffff'],
    ['Real Zaragoza', 'ZAR', '#00529f', '#ffffff'], ['Málaga CF', 'MAL', '#007fc8', '#ffffff'],
  ]),
  // ITALY (Tier 1 + Tier 2)
  {
    id: 'ita_1', name: 'Italian Serie A', shortName: 'Serie A', countryCode: 'IT', confederation: 'UEFA', tier: 1,
    promotionSpots: 0, championsLeagueSpots: 4, continentalSpots: 6, playoffSpots: 0, relegationSpots: 3, coefficient: 89.0, trophyId: 'tr_ita_1',
    clubs: [
      makeClub('int', 'Inter Milan', 'INT', '#0068a8', '#111111', '#facc15', 'circle', 'stripes', 93, 'San Siro', 75800),
      makeClub('acm', 'AC Milan', 'ACM', '#fb090b', '#111111', '#facc15', 'modern', 'stripes', 90, 'Giuseppe Meazza', 75800),
      makeClub('juv', 'Juventus FC', 'JUV', '#111111', '#ffffff', '#facc15', 'modern', 'stripes', 90, 'Allianz Stadium', 41500),
      makeClub('nap', 'SSC Napoli', 'NAP', '#12a0d7', '#ffffff', '#003c82', 'circle', 'solid', 89, 'Maradona Stadium', 54700),
      makeClub('ata', 'Atalanta BC', 'ATA', '#1e71b8', '#111111', '#facc15', 'circle', 'stripes', 87, 'Gewiss Stadium', 24900),
      makeClub('rom', 'AS Roma', 'ROM', '#8e1f2f', '#f0bc42', '#111111', 'shield', 'solid', 85, 'Stadio Olimpico', 70600),
      makeClub('laz', 'SS Lazio', 'LAZ', '#87d8f7', '#ffffff', '#facc15', 'banner', 'solid', 84, 'Olimpico North', 70600),
      makeClub('fio', 'ACF Fiorentina', 'FIO', '#4b2e83', '#ffffff', '#dc2626', 'diamond', 'solid', 83, 'Artemio Franchi', 43100),
      makeClub('bol', 'Bologna FC', 'BOL', '#1a2f48', '#a21c26', '#facc15', 'modern', 'stripes', 82, 'Dall’Ara', 36400),
      makeClub('tor', 'Torino FC', 'TOR', '#8a1e03', '#ffffff', '#facc15', 'shield', 'solid', 78, 'Grande Torino', 28100),
      makeClub('udi', 'Udinese Calcio', 'UDI', '#111111', '#ffffff', '#facc15', 'circle', 'stripes', 77, 'Friuli Arena', 25100),
      makeClub('gen', 'Genoa CFC', 'GEN', '#a61b2b', '#003366', '#facc15', 'shield', 'halves', 76, 'Luigi Ferraris', 33200),
    ],
  },
  makeQuickLeague('ita_2', 'Italian Serie B', 'Serie B', 'IT', 'UEFA', 2, 0, 3, 'tr_dom_cup', 70, [
    ['Sassuolo Calcio', 'SAS', '#00843d', '#111111'], ['Palermo FC', 'PAL', '#ec4899', '#111111'],
    ['UC Sampdoria', 'SAM', '#00529f', '#dc2626'], ['Pisa SC', 'PIS', '#00529f', '#111111'],
    ['Spezia Calcio', 'SPE', '#ffffff', '#111111'], ['Brescia Calcio', 'BRE', '#00529f', '#ffffff'],
    ['US Cremonese', 'CRE', '#dc2626', '#64748b'], ['FC Bari 1908', 'BAR', '#dc2626', '#ffffff'],
    ['Frosinone Calcio', 'FRO', '#facc15', '#00529f'], ['US Salernitana', 'SAL', '#7f1d1d', '#ffffff'],
  ]),
  // GERMANY (Tier 1 + Tier 2)
  {
    id: 'ger_1', name: 'German Bundesliga', shortName: 'Bundesliga', countryCode: 'DE', confederation: 'UEFA', tier: 1,
    promotionSpots: 0, championsLeagueSpots: 4, continentalSpots: 6, playoffSpots: 0, relegationSpots: 3, coefficient: 86.0, trophyId: 'tr_ger_1',
    clubs: [
      makeClub('fcb_de', 'Bayern Munich', 'BAY', '#dc052d', '#0066b2', '#ffffff', 'circle', 'quartered', 95, 'Allianz Arena', 75000),
      makeClub('b04', 'Bayer Leverkusen', 'B04', '#e32221', '#111111', '#facc15', 'shield', 'sash', 91, 'BayArena', 30200),
      makeClub('bvb', 'Borussia Dortmund', 'BVB', '#fde100', '#111111', '#111111', 'circle', 'solid', 90, 'Signal Iduna Park', 81300),
      makeClub('rbl', 'RB Leipzig', 'RBL', '#dd0741', '#ffffff', '#001f4d', 'modern', 'sash', 87, 'Red Bull Arena', 47000),
      makeClub('vfb', 'VfB Stuttgart', 'VFB', '#ffffff', '#e32219', '#111111', 'shield', 'chevron', 84, 'MHP Arena', 60000),
      makeClub('sge', 'Eintracht Frankfurt', 'SGE', '#e1000f', '#111111', '#ffffff', 'circle', 'solid', 83, 'Deutsche Bank Park', 58000),
      makeClub('wob', 'VfL Wolfsburg', 'WOB', '#65b32e', '#ffffff', '#111111', 'circle', 'solid', 80, 'Volkswagen Arena', 28900),
      makeClub('scf', 'SC Freiburg', 'SCF', '#e30613', '#111111', '#ffffff', 'shield', 'halves', 80, 'Europa-Park', 34700),
      makeClub('bmg', 'Borussia M’gladbach', 'BMG', '#111111', '#00843d', '#ffffff', 'diamond', 'solid', 79, 'Borussia-Park', 54000),
      makeClub('svw', 'Werder Bremen', 'SVW', '#1d9053', '#ffffff', '#111111', 'diamond', 'solid', 78, 'Weserstadion', 42100),
    ],
  },
  makeQuickLeague('ger_2', '2. Bundesliga', '2. Bundesliga', 'DE', 'UEFA', 2, 0, 3, 'tr_super_cup', 71, [
    ['Hamburger SV', 'HSV', '#00529f', '#ffffff'], ['1. FC Köln', 'KOE', '#dc2626', '#ffffff'],
    ['FC Schalke 04', 'S04', '#004d9d', '#ffffff'], ['Hertha BSC', 'BSC', '#00529f', '#ffffff'],
    ['Fortuna Düsseldorf', 'F95', '#dc2626', '#ffffff'], ['Hannover 96', 'H96', '#16a34a', '#111111'],
    ['1. FC Nürnberg', 'FCN', '#7f1d1d', '#ffffff'], ['Karlsruher SC', 'KSC', '#00529f', '#ffffff'],
  ]),
  // FRANCE (Tier 1 + Tier 2)
  {
    id: 'fra_1', name: 'French Ligue 1', shortName: 'Ligue 1', countryCode: 'FR', confederation: 'UEFA', tier: 1,
    promotionSpots: 0, championsLeagueSpots: 3, continentalSpots: 5, playoffSpots: 0, relegationSpots: 3, coefficient: 78.0, trophyId: 'tr_fra_1',
    clubs: [
      makeClub('psg', 'Paris Saint-Germain', 'PSG', '#004170', '#da291c', '#ffffff', 'circle', 'stripes', 94, 'Parc des Princes', 48200),
      makeClub('asm', 'AS Monaco', 'ASM', '#e51b22', '#ffffff', '#facc15', 'shield', 'sash', 85, 'Stade Louis II', 16360),
      makeClub('om', 'Olympique Marseille', 'OM', '#2faee0', '#ffffff', '#facc15', 'modern', 'solid', 84, 'Vélodrome', 67300),
      makeClub('los', 'Lille OSC', 'LOS', '#e01e13', '#00285e', '#ffffff', 'hexagon', 'chevron', 83, 'Pierre-Mauroy', 50100),
      makeClub('ol', 'Olympique Lyon', 'OL', '#14387f', '#da291c', '#facc15', 'shield', 'halves', 83, 'Groupama Stadium', 59100),
      makeClub('ogc', 'OGC Nice', 'OGC', '#c8102e', '#111111', '#facc15', 'shield', 'stripes', 81, 'Allianz Riviera', 36100),
      makeClub('rcl', 'RC Lens', 'RCL', '#facc15', '#e30613', '#111111', 'banner', 'halves', 80, 'Bollaert-Delelis', 38200),
      makeClub('sr', 'Stade Rennais', 'REN', '#e30613', '#111111', '#ffffff', 'shield', 'halves', 80, 'Roazhon Park', 29700),
      makeClub('fcn', 'FC Nantes', 'FCN', '#ffea00', '#00843d', '#111111', 'shield', 'solid', 75, 'La Beaujoire', 35300),
      makeClub('asse', 'AS Saint-Étienne', 'STE', '#008744', '#ffffff', '#facc15', 'banner', 'solid', 74, 'Geoffroy-Guichard', 41900),
    ],
  },
  makeQuickLeague('fra_2', 'French Ligue 2', 'Ligue 2', 'FR', 'UEFA', 2, 0, 2, 'tr_dom_cup', 67, [
    ['FC Lorient', 'LOR', '#f97316', '#111111'], ['FC Metz', 'MTZ', '#7f1d1d', '#ffffff'],
    ['Paris FC', 'PFC', '#1e3a8a', '#ffffff'], ['Girondins Bordeaux', 'FCG', '#0f172a', '#ffffff'],
    ['SM Caen', 'CAE', '#1d4ed8', '#dc2626'], ['EA Guingamp', 'EAG', '#dc2626', '#111111'],
  ]),
  // PORTUGAL (UEFA UCL + T2)
  makeQuickLeague('prt_1', 'Primeira Liga', 'Liga Portugal', 'PT', 'UEFA', 1, 2, 2, 'tr_eng_2', 84, [
    ['SL Benfica', 'SLB', '#dc2626', '#ffffff'], ['Sporting CP', 'SCP', '#00843d', '#ffffff'],
    ['FC Porto', 'FCP', '#00529f', '#ffffff'], ['SC Braga', 'SCB', '#dc2626', '#ffffff'],
    ['Vitória Guimarães', 'VSC', '#ffffff', '#111111'], ['Boavista FC', 'BOA', '#111111', '#ffffff'],
  ]),
  makeQuickLeague('prt_2', 'Liga Portugal 2', 'Liga 2 PT', 'PT', 'UEFA', 2, 0, 2, 'tr_super_cup', 65, [
    ['GD Chaves', 'CHA', '#dc2626', '#1d4ed8'], ['FC Vizela', 'VIZ', '#0ea5e9', '#ffffff'],
    ['Académico Viseu', 'ACV', '#111111', '#facc15'], ['CD Feirense', 'FEI', '#1d4ed8', '#ffffff'],
  ]),
  // NETHERLANDS (UEFA UCL + T2)
  makeQuickLeague('ned_1', 'Eredivisie', 'Eredivisie', 'NL', 'UEFA', 1, 2, 2, 'tr_ger_1', 83, [
    ['AFC Ajax', 'AJX', '#dc2626', '#ffffff'], ['PSV Eindhoven', 'PSV', '#dc2626', '#ffffff'],
    ['Feyenoord', 'FEY', '#dc2626', '#ffffff'], ['AZ Alkmaar', 'AZ', '#dc2626', '#111111'],
    ['FC Twente', 'TWE', '#dc2626', '#ffffff'], ['FC Utrecht', 'UTR', '#dc2626', '#ffffff'],
  ]),
  makeQuickLeague('ned_2', 'Eerste Divisie', 'Eerste Div.', 'NL', 'UEFA', 2, 0, 2, 'tr_dom_cup', 64, [
    ['Vitesse Arnhem', 'VIT', '#facc15', '#111111'], ['FC Volendam', 'VOL', '#f97316', '#111111'],
    ['Excelsior', 'EXC', '#dc2626', '#111111'], ['De Graafschap', 'GRA', '#1d4ed8', '#ffffff'],
  ]),
  // BELGIUM, TURKEY, SCOTLAND, AUSTRIA, SWITZERLAND, GREECE, NORWAY, SWEDEN, DENMARK, POLAND (ALL UEFA UCL + T2!)
  makeQuickLeague('bel_1', 'Belgian Pro League', 'Pro League', 'BE', 'UEFA', 1, 2, 2, 'tr_ita_1', 79, [
    ['Club Brugge', 'CLB', '#1d4ed8', '#111111'], ['RSC Anderlecht', 'AND', '#581c87', '#ffffff'],
    ['Union Saint-Gilloise', 'USG', '#facc15', '#1e3a8a'], ['KRC Genk', 'GNK', '#00529f', '#ffffff'],
  ]),
  makeQuickLeague('bel_2', 'Challenger Pro League', 'Belgium T2', 'BE', 'UEFA', 2, 0, 2, 'tr_super_cup', 62, [
    ['RWDM Brussels', 'RWD', '#dc2626', '#111111'], ['KAS Eupen', 'EUP', '#111111', '#ffffff'],
    ['Zulte Waregem', 'ZWA', '#7f1d1d', '#16a34a'], ['Lommel SK', 'LOM', '#16a34a', '#ffffff'],
  ]),
  makeQuickLeague('tur_1', 'Turkish Süper Lig', 'Süper Lig', 'TR', 'UEFA', 1, 2, 2, 'tr_esp_1', 80, [
    ['Galatasaray SK', 'GAL', '#dc2626', '#facc15'], ['Fenerbahçe SK', 'FEN', '#1e3a8a', '#facc15'],
    ['Beşiktaş JK', 'BES', '#111111', '#ffffff'], ['Trabzonspor', 'TRA', '#7f1d1d', '#38bdf8'],
  ]),
  makeQuickLeague('tur_2', 'Turkish 1. Lig', 'TFF 1. Lig', 'TR', 'UEFA', 2, 0, 2, 'tr_esp_2', 64, [
    ['Ankaragücü', 'ANK', '#1e3a8a', '#facc15'], ['Kocaelispor', 'KOC', '#16a34a', '#111111'],
    ['Sakaryaspor', 'SAK', '#16a34a', '#111111'], ['Erzurumspor', 'ERZ', '#0ea5e9', '#ffffff'],
  ]),
  makeQuickLeague('sco_1', 'Scottish Premiership', 'Premiership', 'SC', 'UEFA', 1, 2, 2, 'tr_eng_1', 76, [
    ['Celtic FC', 'CEL', '#00843d', '#ffffff'], ['Rangers FC', 'RAN', '#00529f', '#ffffff'],
    ['Heart of Midlothian', 'HEA', '#7f1d1d', '#ffffff'], ['Aberdeen FC', 'ABE', '#dc2626', '#ffffff'],
  ]),
  makeQuickLeague('sco_2', 'Scottish Championship', 'Scot Champ', 'SC', 'UEFA', 2, 0, 2, 'tr_eng_2', 60, [
    ['Livingston FC', 'LIV', '#facc15', '#111111'], ['Partick Thistle', 'PAR', '#dc2626', '#facc15'],
    ['Ayr United', 'AYR', '#111111', '#ffffff'], ['Raith Rovers', 'RAI', '#1e3a8a', '#ffffff'],
  ]),
  makeQuickLeague('aut_1', 'Austrian Bundesliga', 'AT Bundesliga', 'AT', 'UEFA', 1, 2, 2, 'tr_ger_1', 74, [
    ['RB Salzburg', 'RBS', '#dc2626', '#ffffff'], ['Sturm Graz', 'STU', '#111111', '#ffffff'],
    ['Rapid Wien', 'RAP', '#16a34a', '#ffffff'], ['LASK Linz', 'LAS', '#111111', '#ffffff'],
  ]),
  makeQuickLeague('aut_2', 'Austrian 2. Liga', 'AT 2. Liga', 'AT', 'UEFA', 2, 0, 2, 'tr_super_cup', 58, [
    ['SV Ried', 'RIE', '#16a34a', '#111111'], ['Admira Wacker', 'ADM', '#111111', '#dc2626'],
    ['SKN St. Pölten', 'SKN', '#1e3a8a', '#facc15'], ['First Vienna', 'FVI', '#1e3a8a', '#facc15'],
  ]),
  makeQuickLeague('sui_1', 'Swiss Super League', 'Swiss SL', 'CH', 'UEFA', 1, 2, 2, 'tr_fra_1', 73, [
    ['BSC Young Boys', 'YB', '#facc15', '#111111'], ['FC Basel', 'BAS', '#dc2626', '#1e3a8a'],
    ['FC Zürich', 'FCZ', '#00529f', '#ffffff'], ['Servette FC', 'SER', '#7f1d1d', '#ffffff'],
  ]),
  makeQuickLeague('sui_2', 'Swiss Challenge League', 'Swiss T2', 'CH', 'UEFA', 2, 0, 2, 'tr_dom_cup', 58, [
    ['FC Thun', 'THU', '#dc2626', '#ffffff'], ['FC Aarau', 'AAR', '#111111', '#dc2626'],
    ['FC Vaduz', 'VAD', '#dc2626', '#ffffff'], ['Neuchâtel Xamax', 'XAM', '#dc2626', '#111111'],
  ]),
  makeQuickLeague('gre_1', 'Greek Super League', 'Super League GR', 'GR', 'UEFA', 1, 2, 2, 'tr_ita_1', 75, [
    ['Olympiacos', 'OLY', '#dc2626', '#ffffff'], ['PAOK', 'PAO', '#111111', '#ffffff'],
    ['AEK Athens', 'AEK', '#facc15', '#111111'], ['Panathinaikos', 'PNA', '#16a34a', '#ffffff'],
  ]),
  makeQuickLeague('gre_2', 'Super League 2 GR', 'Greece T2', 'GR', 'UEFA', 2, 0, 2, 'tr_super_cup', 58, [
    ['AE Larissa', 'AEL', '#7f1d1d', '#ffffff'], ['Iraklis', 'IRA', '#0ea5e9', '#ffffff'],
    ['PAS Giannina', 'PAS', '#1d4ed8', '#ffffff'], ['Kalamata', 'KAL', '#111111', '#ffffff'],
  ]),
  makeQuickLeague('nor_1', 'Norwegian Eliteserien', 'Eliteserien', 'NO', 'UEFA', 1, 2, 2, 'tr_ger_1', 72, [
    ['Bodø/Glimt', 'BOD', '#facc15', '#111111'], ['Molde FK', 'MOL', '#00529f', '#ffffff'],
    ['Rosenborg BK', 'RBK', '#111111', '#ffffff'], ['SK Brann', 'BRN', '#dc2626', '#ffffff'],
  ]),
  makeQuickLeague('nor_2', 'Norwegian OBOS-ligaen', 'Norway T2', 'NO', 'UEFA', 2, 0, 2, 'tr_dom_cup', 56, [
    ['Vålerenga', 'VIF', '#1e3a8a', '#dc2626'], ['Stabæk', 'STB', '#1e3a8a', '#111111'],
    ['Start IK', 'STA', '#facc15', '#111111'], ['Kongsvinger', 'KON', '#dc2626', '#ffffff'],
  ]),
  makeQuickLeague('swe_1', 'Swedish Allsvenskan', 'Allsvenskan', 'SE', 'UEFA', 1, 1, 2, 'tr_eng_2', 71, [
    ['Malmö FF', 'MFF', '#38bdf8', '#ffffff'], ['AIK Stockholm', 'AIK', '#111111', '#facc15'],
    ['Djurgårdens IF', 'DIF', '#1e3a8a', '#38bdf8'], ['IFK Göteborg', 'IFK', '#00529f', '#ffffff'],
  ]),
  makeQuickLeague('swe_2', 'Swedish Superettan', 'Sweden T2', 'SE', 'UEFA', 2, 0, 2, 'tr_super_cup', 55, [
    ['Degerfors IF', 'DEG', '#dc2626', '#ffffff'], ['Helsingborgs IF', 'HIF', '#dc2626', '#1e3a8a'],
    ['Örebro SK', 'OSK', '#111111', '#ffffff'], ['Landskrona BoIS', 'LAN', '#111111', '#ffffff'],
  ]),
  makeQuickLeague('dnk_1', 'Danish Superliga', 'Superliga DK', 'DK', 'UEFA', 1, 2, 2, 'tr_fra_1', 73, [
    ['FC Copenhagen', 'FCK', '#ffffff', '#1e3a8a'], ['FC Midtjylland', 'FCM', '#111111', '#dc2626'],
    ['Brøndby IF', 'BIF', '#facc15', '#1e3a8a'], ['AGF Aarhus', 'AGF', '#ffffff', '#1e3a8a'],
  ]),
  makeQuickLeague('dnk_2', 'Danish 1st Division', 'Denmark T2', 'DK', 'UEFA', 2, 0, 2, 'tr_dom_cup', 57, [
    ['OB Odense', 'OB', '#00529f', '#ffffff'], ['AC Horsens', 'ACH', '#facc15', '#111111'],
    ['Esbjerg fB', 'EFB', '#00529f', '#ffffff'], ['HB Køge', 'HBK', '#0ea5e9', '#111111'],
  ]),
  makeQuickLeague('pol_1', 'Polish Ekstraklasa', 'Ekstraklasa', 'PL', 'UEFA', 1, 1, 2, 'tr_esp_2', 71, [
    ['Legia Warsaw', 'LEG', '#16a34a', '#ffffff'], ['Lech Poznań', 'LPO', '#00529f', '#ffffff'],
    ['Raków Częstochowa', 'RAK', '#dc2626', '#1e3a8a'], ['Jagiellonia', 'JAG', '#facc15', '#dc2626'],
  ]),
  makeQuickLeague('pol_2', 'Polish I Liga', 'Poland T2', 'PL', 'UEFA', 2, 0, 2, 'tr_super_cup', 56, [
    ['Wisła Kraków', 'WIS', '#dc2626', '#00529f'], ['Arka Gdynia', 'ARK', '#facc15', '#1e3a8a'],
    ['ŁKS Łódź', 'LKS', '#dc2626', '#ffffff'], ['Ruch Chorzów', 'RUC', '#0ea5e9', '#ffffff'],
  ]),
  // NIGERIA (NPFL T1 + NNL T2)
  {
    id: 'nga_1', name: 'Nigeria Premier Football League', shortName: 'NPFL', countryCode: 'NG', confederation: 'CAF', tier: 1,
    promotionSpots: 0, championsLeagueSpots: 0, continentalSpots: 4, playoffSpots: 0, relegationSpots: 4, coefficient: 64.0, trophyId: 'tr_nga_1',
    clubs: [
      makeClub('eny', 'Enyimba International', 'ENY', '#0057b8', '#ffffff', '#facc15', 'circle', 'stripes', 76, 'Enyimba Int’l', 25000),
      makeClub('ran', 'Rangers International', 'RAN', '#dc2626', '#ffffff', '#111111', 'shield', 'solid', 75, 'Nnamdi Azikiwe', 22000),
      makeClub('rem', 'Remo Stars', 'REM', '#1e3a8a', '#facc15', '#ffffff', 'modern', 'chevron', 74, 'Remo Arena', 18000),
      makeClub('riv', 'Rivers United', 'RIV', '#0057b8', '#facc15', '#ffffff', 'shield', 'halves', 74, 'Adokiye Amiesimaka', 38000),
      makeClub('kan', 'Kano Pillars', 'KAN', '#facc15', '#111111', '#008751', 'circle', 'stripes', 73, 'Sani Abacha', 25000),
      makeClub('3sc', 'Shooting Stars (3SC)', '3SC', '#1d4ed8', '#ffffff', '#eab308', 'shield', 'sash', 72, 'Lekan Salami', 15000),
      makeClub('pla', 'Plateau United', 'PLA', '#008751', '#ffffff', '#111111', 'banner', 'stripes', 71, 'New Jos Stadium', 44000),
      makeClub('ben', 'Bendel Insurance', 'BEN', '#b91c1c', '#111111', '#facc15', 'shield', 'halves', 70, 'Ogbemudia', 12000),
      makeClub('aku', 'Akwa United', 'AKU', '#f97316', '#008751', '#ffffff', 'circle', 'solid', 70, 'Godswill Akpabio', 30000),
      makeClub('kwu', 'Kwara United', 'KWU', '#008751', '#ffffff', '#facc15', 'shield', 'solid', 69, 'Ilorin Township', 18000),
    ],
  },
  makeQuickLeague('nga_2', 'Nigeria National League (NNL)', 'NNL', 'NG', 'CAF', 2, 0, 2, 'tr_dom_cup', 60, [
    ['Sporting Lagos', 'SPL', '#1e3a8a', '#f97316'], ['Warri Wolves', 'WAR', '#1d4ed8', '#facc15'],
    ['Doma United', 'DOM', '#16a34a', '#ffffff'], ['Gombe United', 'GOM', '#16a34a', '#facc15'],
    ['Crown FC', 'CRN', '#008751', '#facc15'], ['Wikki Tourists', 'WIK', '#facc15', '#111111'],
  ]),
  // EGYPT, SOUTH AFRICA, MOROCCO, GHANA (CAF T1 + T2)
  makeQuickLeague('egy_1', 'Egyptian Premier League', 'Egypt PL', 'EG', 'CAF', 1, 0, 2, 'tr_nga_1', 73, [
    ['Al Ahly SC', 'AHL', '#dc2626', '#ffffff'], ['Zamalek SC', 'ZAM', '#ffffff', '#dc2626'],
    ['Pyramids FC', 'PYR', '#0ea5e9', '#1e3a8a'], ['Al Masry', 'MAS', '#16a34a', '#ffffff'],
  ]),
  makeQuickLeague('egy_2', 'Egyptian Second Division', 'Egypt T2', 'EG', 'CAF', 2, 0, 2, 'tr_dom_cup', 57, [
    ['Wadi Degla', 'WAD', '#facc15', '#111111'], ['Tersana SC', 'TER', '#0ea5e9', '#1e3a8a'],
    ['El Dakhleya', 'DAK', '#dc2626', '#111111'], ['Aswan SC', 'ASW', '#1d4ed8', '#ffffff'],
  ]),
  makeQuickLeague('zaf_1', 'South African PSL', 'SA PSL', 'ZA', 'CAF', 1, 0, 2, 'tr_nga_1', 72, [
    ['Mamelodi Sundowns', 'MSU', '#facc15', '#16a34a'], ['Orlando Pirates', 'PIR', '#111111', '#ffffff'],
    ['Kaizer Chiefs', 'KAI', '#facc15', '#111111'], ['Stellenbosch FC', 'STE', '#7f1d1d', '#ffffff'],
  ]),
  makeQuickLeague('zaf_2', 'Motsepe Foundation Champ.', 'SA T2', 'ZA', 'CAF', 2, 0, 2, 'tr_super_cup', 56, [
    ['University of Pretoria', 'TUK', '#1e3a8a', '#dc2626'], ['Black Leopards', 'BLP', '#111111', '#facc15'],
    ['JDR Stars', 'JDR', '#dc2626', '#111111'], ['Baroka FC', 'BAR', '#16a34a', '#facc15'],
  ]),
  makeQuickLeague('mar_1', 'Botola Pro', 'Botola Pro', 'MA', 'CAF', 1, 0, 2, 'tr_nga_1', 71, [
    ['Wydad AC', 'WAC', '#dc2626', '#ffffff'], ['Raja CA', 'RCA', '#16a34a', '#ffffff'],
    ['AS FAR Rabat', 'FAR', '#dc2626', '#16a34a'], ['RS Berkane', 'RSB', '#f97316', '#111111'],
  ]),
  makeQuickLeague('mar_2', 'Botola 2', 'Morocco T2', 'MA', 'CAF', 2, 0, 2, 'tr_dom_cup', 55, [
    ['Kawkab Marrakech', 'KAC', '#dc2626', '#ffffff'], ['Difaâ El Jadida', 'DHJ', '#16a34a', '#ffffff'],
    ['Youssoufia Berrechid', 'CAY', '#16a34a', '#111111'], ['MC Oujda', 'MCO', '#16a34a', '#ffffff'],
  ]),
  makeQuickLeague('gha_1', 'Ghana Premier League', 'Ghana PL', 'GH', 'CAF', 1, 0, 2, 'tr_nga_1', 68, [
    ['Asante Kotoko', 'KOT', '#dc2626', '#ffffff'], ['Hearts of Oak', 'HEO', '#facc15', '#1d4ed8'],
    ['Medeama SC', 'MED', '#7c2d12', '#facc15'], ['Aduana Stars', 'ADU', '#16a34a', '#facc15'],
  ]),
  makeQuickLeague('gha_2', 'Ghana Division One', 'Ghana T2', 'GH', 'CAF', 2, 0, 2, 'tr_super_cup', 54, [
    ['Great Olympics', 'OLI', '#1d4ed8', '#ffffff'], ['Techiman Eleven', 'ELV', '#16a34a', '#facc15'],
    ['King Faisal', 'KIF', '#16a34a', '#ffffff'], ['Ebusua Dwarfs', 'DWA', '#dc2626', '#16a34a'],
  ]),
  // BRAZIL, ARGENTINA, COLOMBIA (CONMEBOL T1 + T2)
  makeQuickLeague('bra_1', 'Brasileirão Série A', 'Brasileirão', 'BR', 'CONMEBOL', 1, 0, 2, 'tr_bra_1', 85, [
    ['CR Flamengo', 'FLA', '#c8102e', '#111111'], ['SE Palmeiras', 'PAL', '#006437', '#ffffff'],
    ['Botafogo FR', 'BOT', '#111111', '#ffffff'], ['São Paulo FC', 'SAO', '#dc2626', '#111111'],
    ['Atlético Mineiro', 'CAM', '#111111', '#ffffff'], ['Fluminense FC', 'FLU', '#8a1538', '#006341'],
    ['SC Corinthians', 'SCC', '#111111', '#ffffff'], ['Grêmio FBPA', 'GRE', '#0081c6', '#111111'],
  ]),
  makeQuickLeague('bra_2', 'Brasileirão Série B', 'Série B BR', 'BR', 'CONMEBOL', 2, 0, 2, 'tr_dom_cup', 69, [
    ['Santos FC', 'SAN', '#111111', '#ffffff'], ['Sport Recife', 'SPT', '#dc2626', '#111111'],
    ['Ceará SC', 'CEA', '#111111', '#ffffff'], ['Coritiba FBC', 'COR', '#006437', '#ffffff'],
  ]),
  makeQuickLeague('arg_1', 'Argentine Primera División', 'Primera AR', 'AR', 'CONMEBOL', 1, 0, 2, 'tr_bra_1', 82, [
    ['River Plate', 'RIV', '#ffffff', '#dc2626'], ['Boca Juniors', 'BOC', '#003a70', '#facc15'],
    ['Racing Club', 'RAC', '#38bdf8', '#ffffff'], ['Independiente', 'IND', '#dc2626', '#ffffff'],
    ['San Lorenzo', 'SLR', '#1e3a8a', '#dc2626'], ['Estudiantes LP', 'EST', '#dc2626', '#ffffff'],
  ]),
  makeQuickLeague('arg_2', 'Primera Nacional', 'Argentina T2', 'AR', 'CONMEBOL', 2, 0, 2, 'tr_super_cup', 65, [
    ['Colón Santa Fe', 'COL', '#dc2626', '#111111'], ['Chacarita Jrs', 'CHA', '#dc2626', '#111111'],
    ['Quilmes AC', 'QUI', '#1e3a8a', '#ffffff'], ['Ferro Carril', 'FER', '#16a34a', '#ffffff'],
  ]),
  makeQuickLeague('col_1', 'Categoría Primera A', 'Colombia T1', 'CO', 'CONMEBOL', 1, 0, 2, 'tr_bra_1', 74, [
    ['Atlético Nacional', 'ATN', '#16a34a', '#ffffff'], ['Millonarios FC', 'MIL', '#1d4ed8', '#ffffff'],
    ['América de Cali', 'AMC', '#dc2626', '#ffffff'], ['Junior FC', 'JUN', '#dc2626', '#1e3a8a'],
  ]),
  makeQuickLeague('col_2', 'Categoría Primera B', 'Colombia T2', 'CO', 'CONMEBOL', 2, 0, 2, 'tr_dom_cup', 59, [
    ['Cúcuta Deportivo', 'CUC', '#dc2626', '#111111'], ['Deportes Quindío', 'QUI', '#16a34a', '#facc15'],
    ['Unión Magdalena', 'UNI', '#1d4ed8', '#dc2626'], ['Real Cartagena', 'RCA', '#facc15', '#16a34a'],
  ]),
  // USA & MEXICO (CONCACAF T1 + T2)
  {
    id: 'usa_1', name: 'Major League Soccer', shortName: 'MLS', countryCode: 'US', confederation: 'CONCACAF', tier: 1,
    promotionSpots: 0, championsLeagueSpots: 0, continentalSpots: 4, playoffSpots: 0, relegationSpots: 2, coefficient: 74, trophyId: 'tr_cont_champ',
    clubs: [
      makeClub('mia', 'Inter Miami CF', 'MIA', '#f472b6', '#111111', '#facc15', 'circle', 'solid', 82, 'Chase Stadium', 21500),
      makeClub('lafc', 'Los Angeles FC', 'LAF', '#111111', '#d97706', '#ffffff', 'shield', 'solid', 79, 'BMO Stadium', 22000),
      makeClub('lag', 'LA Galaxy', 'LAG', '#ffffff', '#1e3a8a', '#facc15', 'shield', 'sash', 78, 'Dignity Health', 27000),
      makeClub('clb', 'Columbus Crew', 'CLB', '#facc15', '#111111', '#ffffff', 'modern', 'solid', 78, 'Lower.com Field', 20300),
      makeClub('atl', 'Atlanta United', 'ATL', '#dc2626', '#111111', '#facc15', 'circle', 'stripes', 76, 'Mercedes-Benz', 42500),
      makeClub('nyc', 'New York City FC', 'NYC', '#6cabdd', '#1e3a8a', '#ffffff', 'circle', 'solid', 76, 'Citi Field', 30000),
    ],
  },
  makeQuickLeague('usa_2', 'USL Championship', 'USL Champ', 'US', 'CONCACAF', 2, 0, 2, 'tr_super_cup', 60, [
    ['Louisville City', 'LOU', '#581c87', '#ffffff'], ['Sacramento Republic', 'SAC', '#7f1d1d', '#ffffff'],
    ['Phoenix Rising', 'PHX', '#dc2626', '#111111'], ['Tampa Bay Rowdies', 'TBR', '#16a34a', '#facc15'],
  ]),
  makeQuickLeague('mex_1', 'Liga MX', 'Liga MX', 'MX', 'CONCACAF', 1, 0, 2, 'tr_bra_1', 77, [
    ['Club América', 'AME', '#facc15', '#1e3a8a'], ['Tigres UANL', 'TIG', '#facc15', '#1d4ed8'],
    ['CF Monterrey', 'MTY', '#1e3a8a', '#ffffff'], ['Chivas Guadalajara', 'CHI', '#dc2626', '#1e3a8a'],
  ]),
  makeQuickLeague('mex_2', 'Liga de Expansión MX', 'Mexico T2', 'MX', 'CONCACAF', 2, 0, 2, 'tr_dom_cup', 61, [
    ['Atlante FC', 'ATL', '#7f1d1d', '#1e3a8a'], ['Leones Negros', 'UAG', '#111111', '#facc15'],
    ['Celaya FC', 'CEL', '#1e3a8a', '#ffffff'], ['Mineros Zacatecas', 'MIN', '#dc2626', '#111111'],
  ]),
  // SAUDI, JAPAN, SOUTH KOREA, AUSTRALIA (AFC T1 + T2)
  {
    id: 'sau_1', name: 'Saudi Pro League', shortName: 'Saudi Pro', countryCode: 'SA', confederation: 'AFC', tier: 1,
    promotionSpots: 0, championsLeagueSpots: 0, continentalSpots: 3, playoffSpots: 0, relegationSpots: 2, coefficient: 75.0, trophyId: 'tr_sau_1',
    clubs: [
      makeClub('hil', 'Al-Hilal SFC', 'HIL', '#004b93', '#ffffff', '#facc15', 'modern', 'solid', 87, 'Kingdom Arena', 30000),
      makeClub('nas_sa', 'Al-Nassr FC', 'NSR', '#facc15', '#003a70', '#ffffff', 'circle', 'solid', 85, 'Al-Awwal Park', 25000),
      makeClub('itt', 'Al-Ittihad Club', 'ITT', '#111111', '#facc15', '#ffffff', 'shield', 'stripes', 84, 'King Abdullah', 62300),
      makeClub('ahl', 'Al-Ahli Saudi', 'AHL', '#006c35', '#ffffff', '#facc15', 'shield', 'solid', 83, 'Al-Jawhara', 62300),
      makeClub('sha', 'Al-Shabab FC', 'SHB', '#111111', '#ffffff', '#f97316', 'shield', 'chevron', 78, 'SHG Arena', 15000),
      makeClub('ett', 'Al-Ettifaq FC', 'ETT', '#006c35', '#dc2626', '#ffffff', 'shield', 'halves', 77, 'EGO Stadium', 15000),
    ],
  },
  makeQuickLeague('sau_2', 'Saudi First Division', 'Saudi T2', 'SA', 'AFC', 2, 0, 2, 'tr_super_cup', 62, [
    ['NEOM SC', 'NEO', '#1e3a8a', '#facc15'], ['Al-Hazem SC', 'HAZ', '#facc15', '#1d4ed8'],
    ['Abha Club', 'ABH', '#00529f', '#dc2626'], ['Al-Tai FC', 'TAI', '#64748b', '#111111'],
  ]),
  makeQuickLeague('jpn_1', 'J1 League', 'J1 League', 'JP', 'AFC', 1, 0, 2, 'tr_sau_1', 75, [
    ['Vissel Kobe', 'VIS', '#7f1d1d', '#111111'], ['Yokohama F. Marinos', 'YFM', '#00529f', '#dc2626'],
    ['Kawasaki Frontale', 'KAW', '#0ea5e9', '#111111'], ['Urawa Red Diamonds', 'URA', '#dc2626', '#111111'],
  ]),
  makeQuickLeague('jpn_2', 'J2 League', 'J2 League', 'JP', 'AFC', 2, 0, 2, 'tr_dom_cup', 60, [
    ['Shimizu S-Pulse', 'SSP', '#f97316', '#1e3a8a'], ['Yokohama FC', 'YFC', '#0ea5e9', '#ffffff'],
    ['V-Varen Nagasaki', 'VVN', '#f97316', '#1d4ed8'], ['JEF United Chiba', 'JEF', '#facc15', '#16a34a'],
  ]),
  makeQuickLeague('kor_1', 'K League 1', 'K League 1', 'KR', 'AFC', 1, 0, 2, 'tr_sau_1', 73, [
    ['Ulsan HD', 'ULS', '#1d4ed8', '#facc15'], ['Jeonbuk Hyundai', 'JEO', '#16a34a', '#1e3a8a'],
    ['FC Seoul', 'SEO', '#dc2626', '#111111'], ['Pohang Steelers', 'POH', '#dc2626', '#111111'],
  ]),
  makeQuickLeague('kor_2', 'K League 2', 'K League 2', 'KR', 'AFC', 2, 0, 2, 'tr_super_cup', 58, [
    ['Suwon Samsung', 'SUW', '#00529f', '#ffffff'], ['Busan IPark', 'BUS', '#dc2626', '#ffffff'],
    ['FC Anyang', 'ANY', '#581c87', '#ffffff'], ['Seoul E-Land', 'SEL', '#1e3a8a', '#facc15'],
  ]),
  makeQuickLeague('aus_1', 'A-League Men', 'A-League', 'AU', 'AFC', 1, 0, 1, 'tr_sau_1', 69, [
    ['Melbourne City', 'MCY', '#6cabdd', '#ffffff'], ['Sydney FC', 'SYD', '#0ea5e9', '#1e3a8a'],
    ['Central Coast', 'CCM', '#facc15', '#1e3a8a'], ['Western Sydney', 'WSW', '#dc2626', '#111111'],
  ]),
  makeQuickLeague('aus_2', 'Australian Championship', 'Australia T2', 'AU', 'AFC', 2, 0, 1, 'tr_dom_cup', 55, [
    ['South Melbourne', 'SME', '#00529f', '#ffffff'], ['Sydney Olympic', 'SYO', '#0ea5e9', '#ffffff'],
    ['Preston Lions', 'PRL', '#dc2626', '#facc15'], ['Marconi Stallions', 'MAR', '#0ea5e9', '#1e3a8a'],
  ]),
];

const NATIONALITY_POOL_BY_COUNTRY: Record<string, string[]> = {
  'GB-ENG': ['GB-ENG', 'GB-ENG', 'GB-ENG', 'SC', 'NG', 'FR', 'ES', 'BR', 'PT', 'NL', 'GH', 'AR', 'NO'],
  ES: ['ES', 'ES', 'ES', 'AR', 'BR', 'FR', 'PT', 'UY', 'MA', 'NG', 'DE', 'HR'],
  IT: ['IT', 'IT', 'IT', 'BR', 'AR', 'FR', 'NL', 'NG', 'BE', 'HR', 'SN', 'GR'],
  DE: ['DE', 'DE', 'DE', 'FR', 'NL', 'AT', 'CH', 'PL', 'NG', 'BR', 'JP', 'US'],
  FR: ['FR', 'FR', 'FR', 'SN', 'CM', 'CI', 'MA', 'NG', 'BR', 'PT', 'BE', 'ES'],
  NG: ['NG', 'NG', 'NG', 'NG', 'GH', 'CM', 'SN', 'CI', 'ZA', 'EG'],
  BR: ['BR', 'BR', 'BR', 'AR', 'UY', 'CO', 'CL', 'PT', 'NG'],
  AR: ['AR', 'AR', 'AR', 'BR', 'UY', 'CO', 'CL', 'ES'],
  SA: ['SA', 'SA', 'SA', 'BR', 'PT', 'FR', 'EG', 'MA', 'NG', 'AR', 'SN'],
};

function makeEmptySeasonStats(season: string, clubId: string, clubName?: string): PlayerSeasonStats {
  return {
    season, clubId, clubName, competitionType: 'all',
    appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0,
    cleanSheets: 0, goalsConceded: 0, yellowCards: 0, redCards: 0, mvps: 0, avgRating: 0,
  };
}

function makeAvatar(rng: SeededRng, nat: string): AvatarAppearance {
  const skinIdx =
    nat === 'NG' || nat === 'GH' || nat === 'SN' || nat === 'CM' || nat === 'CI' || nat === 'ZA'
      ? rng.int(4, 6)
      : nat === 'BR' || nat === 'CO' || nat === 'MA' || nat === 'EG' || nat === 'SA'
      ? rng.int(2, 5)
      : rng.int(0, 4);
  return {
    skinTone: SKIN_TONES[skinIdx],
    facePreset: rng.int(0, 5),
    hairStyle: rng.pick(HAIR_STYLES),
    hairColor: rng.pick(HAIR_COLORS),
    beads: rng.pick(BEAD_STYLES),
    facialHair: rng.pick(FACIAL_HAIR),
    accessories: rng.next() < 0.2 ? [rng.pick(['headband', 'wristTape', 'tintedVisor'])] : ['none'],
  };
}

function makeMind(rng: SeededRng, age: number, ovr: number): PlayerMind {
  const personality = rng.pick(PERSONALITIES);
  const loyalty = personality === 'ClubLegend' || personality === 'Loyal' ? rng.int(78, 97) : personality === 'Mercenary' ? rng.int(18, 42) : rng.int(45, 76);
  const ambition = personality === 'Ambitious' || personality === 'TrophyHunter' ? rng.int(80, 98) : rng.int(42, 78);
  const greed = personality === 'Mercenary' ? rng.int(78, 98) : rng.int(25, 68);
  const trophyHunger = personality === 'TrophyHunter' ? rng.int(85, 99) : rng.int(40, 82);
  const thoughts: Record<PlayerPersonality, string[]> = {
    Loyal: ['Proud to wear this crest every matchday.', 'Ready to sign an extension if the club wants me.'],
    Ambitious: ['I want Champions League nights and major silverware.', 'Pushing every day to reach the elite level.'],
    Mercenary: ['My agent is monitoring the highest offers worldwide.', 'Show me top wages and I will commit.'],
    TrophyHunter: ['I only care about lifting trophies this season.', 'Hungry for medals and big-game finals.'],
    ClubLegend: ['This club is home — I would never join a rival.', 'Mentoring the youth academy is a priority for me.'],
    Rebellious: ['I demand guaranteed starts or I will ask to leave.', 'Watching my minutes closely this campaign.'],
  };
  return {
    personality,
    loyalty,
    ambition,
    greed,
    trophyHunger,
    wantsTransfer: personality === 'Rebellious' && ovr >= 78 && rng.next() < 0.14,
    currentThought: age >= 33 ? 'Preparing for a memorable final chapter on the pitch.' : rng.pick(thoughts[personality]),
  };
}

function generatePlayerName(rng: SeededRng, nat: string, forceLastName?: string): string {
  const fPool = FIRST_NAMES[nat] ?? FIRST_NAMES.DEFAULT;
  const lPool = LAST_NAMES[nat] ?? LAST_NAMES.DEFAULT;
  return `${rng.pick(fPool)} ${forceLastName ?? rng.pick(lPool)}`;
}

export function calcPlayerValue(ovr: number, age: number, pos: Position, ballonDorMult = 1): number {
  const base = Math.pow(Math.max(50, ovr) - 45, 2.75) * 320;
  const ageFactor = age <= 21 ? 1.38 : age <= 26 ? 1.25 : age <= 29 ? 1.05 : age <= 32 ? 0.68 : 0.34;
  const posFactor = pos === 'FWD' ? 1.18 : pos === 'MID' ? 1.06 : pos === 'DEF' ? 0.92 : 0.85;
  return Math.round(Math.max(80_000, base * ageFactor * posFactor * ballonDorMult));
}

export function calcWeeklyWage(ovr: number, age: number): number {
  const w = Math.pow(Math.max(48, ovr) - 44, 2.2) * 32;
  const ageMod = age <= 19 ? 0.45 : age <= 23 ? 0.78 : 1.0;
  return Math.round(Math.max(1500, w * ageMod));
}

function buildAttributes(rng: SeededRng, pos: Position, ovr: number) {
  const j = () => rng.int(-6, 6);
  const clamp = (v: number) => Math.max(30, Math.min(99, v));
  if (pos === 'GK') return { pac: clamp(ovr - 22 + j()), sho: clamp(ovr - 32 + j()), pas: clamp(ovr - 12 + j()), def: clamp(ovr + 2 + j()), phy: clamp(ovr - 2 + j()), sta: clamp(ovr - 4 + j()) };
  if (pos === 'DEF') return { pac: clamp(ovr - 4 + j()), sho: clamp(ovr - 18 + j()), pas: clamp(ovr - 8 + j()), def: clamp(ovr + 4 + j()), phy: clamp(ovr + 2 + j()), sta: clamp(ovr - 1 + j()) };
  if (pos === 'MID') return { pac: clamp(ovr - 3 + j()), sho: clamp(ovr - 6 + j()), pas: clamp(ovr + 4 + j()), def: clamp(ovr - 5 + j()), phy: clamp(ovr - 4 + j()), sta: clamp(ovr + 2 + j()) };
  return { pac: clamp(ovr + 3 + j()), sho: clamp(ovr + 4 + j()), pas: clamp(ovr - 4 + j()), def: clamp(ovr - 22 + j()), phy: clamp(ovr - 2 + j()), sta: clamp(ovr - 2 + j()) };
}

function generateFixturesForLeague(league: League, seasonLabel: string, startDate: string): Match[] {
  const teams = [...league.clubIds];
  if (teams.length % 2 === 1) teams.push('BYE');
  const n = teams.length;
  const halfRounds = n - 1;
  const fixtures: Match[] = [];
  const startMs = Date.parse(startDate);
  const dayMs = 86_400_000;
  let rotating = [...teams];

  for (let round = 0; round < halfRounds; round++) {
    const roundDate = new Date(startMs + (round * 6 + 3) * dayMs).toISOString().slice(0, 10);
    for (let i = 0; i < n / 2; i++) {
      const home = rotating[i];
      const away = rotating[n - 1 - i];
      if (home === 'BYE' || away === 'BYE') continue;
      fixtures.push({
        id: `fx_${league.id}_${seasonLabel}_r${round + 1}_${i}`,
        date: roundDate, season: seasonLabel, leagueId: league.id,
        competitionName: league.name, competitionType: 'league',
        homeId: round % 2 === 0 ? home : away, awayId: round % 2 === 0 ? away : home,
        round: round + 1, played: false, homeGoals: 0, awayGoals: 0, events: [],
        stats: { homePossession: 50, homeShots: 0, awayShots: 0, homeOnTarget: 0, awayOnTarget: 0, homeCorners: 0, awayCorners: 0, homeFouls: 0, awayFouls: 0 },
        highlights3D: [],
      });
    }
    const fixed = rotating[0];
    const rest = rotating.slice(1);
    rest.unshift(rest.pop()!);
    rotating = [fixed, ...rest];
  }
  const firstHalfCount = fixtures.length;
  for (let k = 0; k < firstHalfCount; k++) {
    const fx = fixtures[k];
    const retRound = fx.round + halfRounds;
    fixtures.push({
      ...fx,
      id: `fx_${league.id}_${seasonLabel}_r${retRound}_ret_${k}`,
      date: new Date(startMs + (retRound * 6 + 5) * dayMs).toISOString().slice(0, 10),
      homeId: fx.awayId, awayId: fx.homeId, round: retRound,
    });
  }
  league.totalRounds = halfRounds * 2;
  return fixtures;
}

export function createTargetedYouthProspect(
  club: Club,
  countryCode: string,
  position: Position,
  date: string,
  rngSeed: number,
  retiredLegendsPool: Player[]
): Player {
  const rng = new SeededRng(rngSeed);
  const academyFactor = (club.youthAcademy.level / 5) * 0.4 + (club.youthAcademy.reputation / 100) * 0.35 + Math.min(1, club.youthAcademy.value / 120_000_000) * 0.25;
  const matchingLegends = retiredLegendsPool.filter(
    (lp) => lp.nationality === countryCode && lp.pos === position
  );
  const isLegacy = matchingLegends.length > 0 && rng.next() < Math.max(0.2, club.youthAcademy.legacyKidChance);
  const parent = isLegacy ? rng.pick(matchingLegends) : undefined;
  const lastName = parent ? parent.name.split(' ').slice(-1)[0] : undefined;
  const age = rng.int(15, 18);
  const canSpawn75Plus = academyFactor >= 0.4 || club.youthAcademy.value >= 25_000_000;
  const ovr = canSpawn75Plus
    ? rng.int(72, Math.min(82, Math.round(74 + academyFactor * 6)))
    : rng.int(62, 76);
  const pot = Math.min(97, Math.max(ovr + rng.int(10, 18), parent ? Math.round(parent.peakOvr * 0.96 + rng.int(0, 6)) : 80));
  const avatar = parent
    ? { ...makeAvatar(rng, countryCode), skinTone: parent.avatar.skinTone, facePreset: parent.avatar.facePreset, hairColor: parent.avatar.hairColor, beads: parent.avatar.beads !== 'none' ? parent.avatar.beads : rng.pick(BEAD_STYLES) }
    : makeAvatar(rng, countryCode);
  const pid = `y_sel_${club.id}_${date}_${rng.int(1000, 99999)}`;
  return {
    id: pid,
    name: generatePlayerName(rng, countryCode, lastName),
    age,
    birthMonthDay: deterministicBirthMD(pid),
    nationality: countryCode,
    pos: position,
    squadNumber: rng.int(40, 69),
    ovr,
    peakOvr: ovr,
    potentialOvr: pot,
    growthRate: Number((1.6 + academyFactor * 1.1).toFixed(2)),
    declineStartAge: 33,
    declineRate: 1.4,
    stats: buildAttributes(rng, position, ovr),
    avatar,
    mind: makeMind(rng, age, ovr),
    lineage: parent
      ? {
          parentPlayerId: parent.id,
          parentName: parent.name,
          parentNationality: parent.nationality,
          parentPeakOvr: parent.peakOvr,
          parentClubs: [parent.clubId ? parent.clubId.toUpperCase() : 'Legend FC'],
          parentAwards: parent.awards.slice(0, 3),
          isAcademyLegacyKid: true,
        }
      : undefined,
    clubId: club.id,
    isYouth: true,
    morale: rng.int(80, 96),
    sharpness: rng.int(74, 90),
    minutesPlayedSeason: 0,
    expectedPlayingTime: 'prospect',
    unhappyForGameTime: false,
    preferredClubs: [club.id],
    dislikedClubs: [],
    agentId: `ag_${rng.int(1, 50)}`,
    wage: calcWeeklyWage(ovr, age),
    value: calcPlayerValue(ovr, age, position, 1),
    ballonDorBoostMultiplier: 1,
    contractYears: 3,
    injuryDays: 0,
    retirementAge: rng.int(33, 35),
    isRetired: false,
    internationalCaps: 0,
    internationalGoals: 0,
    seasonStats: [],
    careerTotals: { totalAppearances: 0, totalStarts: 0, totalMinutes: 0, totalGoals: 0, totalAssists: 0, totalCleanSheets: 0, totalGoalsConceded: 0, totalMvps: 0, careerAvgRating: 0, trophiesCount: 0, awardsCount: 0 },
    transferHistory: [],
    awards: [],
    trophies: [],
    achievements: parent ? [`Son of ${parent.name} (${parent.peakOvr} Peak OVR)`] : ovr >= 75 ? ['Elite 75+ World Academy Prospect'] : ['Global Academy Recruit'],
    currentSeason: makeEmptySeasonStats('2026/27', club.id, club.name),
  };
}

export function createYouthScoutBatch(
  club: Club,
  date: string,
  rngSeed: number,
  retiredLegendsPool: Player[],
  filter?: ScoutFilterOptions
): YouthScoutBatch {
  const rng = new SeededRng(rngSeed);
  const academyFactor = (club.youthAcademy.level / 5) * 0.4 + (club.youthAcademy.reputation / 100) * 0.35 + Math.min(1, club.youthAcademy.value / 120_000_000) * 0.25;
  const coachBoost = (club.youthAcademy.youthCoachQuality - 50) / 100;
  const canSpawn75Plus = academyFactor >= 0.45 || club.youthAcademy.value >= 30_000_000;
  const prospects: Player[] = [];
  const defaultPositions: Position[] = ['GK', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'FWD', 'FWD'];
  const requestedPos = filter?.position && filter.position !== 'ALL' ? filter.position : undefined;
  const requestedCountry = filter?.countryCode && filter.countryCode !== 'ALL' ? filter.countryCode : undefined;
  const allWorldCountries = Object.keys(COUNTRY_NAMES);

  for (let i = 0; i < 8; i++) {
    const pos: Position = requestedPos ?? defaultPositions[i];
    const matchingLegends = retiredLegendsPool.filter(
      (lp) => (!requestedCountry || lp.nationality === requestedCountry) && (!requestedPos || lp.pos === requestedPos)
    );
    const isLegacy = matchingLegends.length > 0 && rng.next() < club.youthAcademy.legacyKidChance * 1.4 && i === 0;
    const parent = isLegacy ? rng.pick(matchingLegends) : undefined;
    const natPool = NATIONALITY_POOL_BY_COUNTRY[club.countryCode] ?? allWorldCountries;
    const nat = requestedCountry ?? (parent ? parent.nationality : i % 2 === 1 ? rng.pick(allWorldCountries) : rng.pick(natPool));
    const lastName = parent ? parent.name.split(' ').slice(-1)[0] : undefined;
    const age = rng.int(15, 18);
    const highTierRoll = canSpawn75Plus && (i < Math.max(1, Math.round(academyFactor * 4)) || isLegacy);
    const ovr = highTierRoll
      ? rng.int(75, Math.min(82, Math.round(75 + academyFactor * 5 + Math.max(0, coachBoost * 3))))
      : rng.int(58, Math.min(76, Math.round(62 + academyFactor * 14)));
    const pot = Math.min(97, Math.max(ovr + rng.int(8, 18), parent ? Math.round(parent.peakOvr * 0.96 + rng.int(0, 6)) : 76));

    const avatar = parent
      ? { ...makeAvatar(rng, nat), skinTone: parent.avatar.skinTone, facePreset: parent.avatar.facePreset, hairColor: parent.avatar.hairColor, beads: parent.avatar.beads !== 'none' ? parent.avatar.beads : rng.pick(BEAD_STYLES) }
      : makeAvatar(rng, nat);

    const pid = `sc_${club.id}_${date}_${i}_${rng.int(100, 9999)}`;
    prospects.push({
      id: pid, name: generatePlayerName(rng, nat, lastName), age, birthMonthDay: deterministicBirthMD(pid), nationality: nat, pos, squadNumber: 40 + i,
      ovr, peakOvr: ovr, potentialOvr: pot, growthRate: Number((1.4 + academyFactor * 1.1).toFixed(2)),
      declineStartAge: 33, declineRate: 1.4, stats: buildAttributes(rng, pos, ovr), avatar, mind: makeMind(rng, age, ovr),
      lineage: parent ? { parentPlayerId: parent.id, parentName: parent.name, parentNationality: parent.nationality, parentPeakOvr: parent.peakOvr, parentClubs: [parent.clubId ? parent.clubId.toUpperCase() : 'Legend FC'], parentAwards: parent.awards.slice(0, 3), isAcademyLegacyKid: true } : undefined,
      clubId: null, isYouth: true, morale: rng.int(76, 94), sharpness: rng.int(72, 88), minutesPlayedSeason: 0,
      expectedPlayingTime: 'prospect', unhappyForGameTime: false, preferredClubs: [club.id], dislikedClubs: [],
      agentId: `ag_${rng.int(1, 50)}`, wage: calcWeeklyWage(ovr, age), value: calcPlayerValue(ovr, age, pos, 1),
      ballonDorBoostMultiplier: 1, contractYears: 3, injuryDays: 0, retirementAge: rng.int(33, 35), isRetired: false,
      internationalCaps: 0, internationalGoals: 0, seasonStats: [],
      careerTotals: { totalAppearances: 0, totalStarts: 0, totalMinutes: 0, totalGoals: 0, totalAssists: 0, totalCleanSheets: 0, totalGoalsConceded: 0, totalMvps: 0, careerAvgRating: 0, trophiesCount: 0, awardsCount: 0 },
      transferHistory: [], awards: [], trophies: [],
      achievements: parent ? [`Son of ${parent.name} (${parent.peakOvr} Peak OVR)`] : ovr >= 75 ? ['Elite 75+ Academy Prospect'] : [],
      currentSeason: makeEmptySeasonStats('2026/27', club.id, club.name),
    });
  }
  return {
    clubId: club.id,
    generatedDate: date,
    academyValue: club.youthAcademy.value,
    academyReputation: club.youthAcademy.reputation,
    filterCountry: requestedCountry ?? 'ALL',
    filterPosition: requestedPos ?? 'ALL',
    prospects: prospects.slice(0, 8),
  };
}

export function buildCompetitionDetails(
  comp: CompetitionRecord,
  pool: Club[],
  players: Record<string, Player>,
  date: string,
  rngSeed: number
): { recentMatches: CompetitionMatchDetail[]; leaders: CompetitionLeaders } {
  const rng = new SeededRng(rngSeed);
  const validClubs = pool.filter(Boolean);
  const matchVenues: Record<string, string[]> = {
    comp_ucl: ['Allianz Arena, Munich', 'Santiago Bernabéu, Madrid', 'Emirates Stadium, London', 'Parc des Princes, Paris', 'San Siro, Milan', 'Anfield, Liverpool'],
    comp_uel: ['Old Trafford, Manchester', 'San Mamés, Bilbao', 'Stadio Olimpico, Rome', 'Signal Iduna Park', 'Gewiss Stadium, Bergamo'],
    comp_uecl: ['Stamford Bridge, London', 'Benito Villamarín, Seville', 'Wrocław Stadium', 'Artemio Franchi, Florence'],
    comp_uefa_super: ['Bluenergy Stadium, Udine', 'National Stadium, Warsaw', 'Karaiskakis Stadium, Piraeus'],
    comp_cwc: ['MetLife Stadium, New Jersey', 'Hard Rock Stadium, Miami', 'Rose Bowl, Los Angeles', 'King Abdullah Sports City'],
  };
  const roundLabel =
    comp.id === 'comp_uefa_super' || comp.category === 'domesticSuperCup'
      ? 'Super Cup Final'
      : comp.id === 'comp_cwc'
      ? 'Group & Knockout Showcase'
      : comp.category === 'domesticCup'
      ? 'Knockout Round'
      : 'League Phase · Matchday';

  const recentMatches: CompetitionMatchDetail[] = [];
  const pairCount = validClubs.length >= 2 ? (comp.teamCount <= 2 ? 1 : Math.min(6, Math.floor(validClubs.length / 2))) : 0;

  for (let i = 0; i < pairCount; i++) {
    const home = validClubs[(i * 2) % validClubs.length];
    const away = validClubs[(i * 2 + 1) % validClubs.length];
    if (!home || !away || home.id === away.id) continue;
    const hG = rng.int(0, 4);
    const aG = rng.int(0, 3);
    const hRoster = home.rosterIds.map((id) => players[id]).filter((p) => p && !p.isRetired);
    const aRoster = away.rosterIds.map((id) => players[id]).filter((p) => p && !p.isRetired);
    const hAttackers = hRoster.filter((p) => p.pos === 'FWD' || p.pos === 'MID').sort((a, b) => b.ovr - a.ovr);
    const aAttackers = aRoster.filter((p) => p.pos === 'FWD' || p.pos === 'MID').sort((a, b) => b.ovr - a.ovr);

    const highlights: string[] = [];
    for (let g = 0; g < hG; g++) {
      const sc = hAttackers[g % Math.max(1, hAttackers.length)] ?? hRoster[0];
      highlights.push(`${rng.int(6, 90)}' GOAL ${home.shortName}: ${sc?.name ?? home.shortName}`);
    }
    for (let g = 0; g < aG; g++) {
      const sc = aAttackers[g % Math.max(1, aAttackers.length)] ?? aRoster[0];
      highlights.push(`${rng.int(8, 92)}' GOAL ${away.shortName}: ${sc?.name ?? away.shortName}`);
    }
    highlights.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
    if (highlights.length === 0) highlights.push("78' Big goalkeeper double save keeps it level");

    const mvpPool = hG >= aG ? hRoster : aRoster;
    const mvp = mvpPool.sort((a, b) => b.ovr - a.ovr)[0];
    const vList = matchVenues[comp.id] ?? [`${home.stadium.name}`];
    recentMatches.push({
      id: `cm_${comp.id}_${i}_${rng.int(10, 9999)}`,
      round: comp.category === 'uefaClub' ? `${roundLabel} ${Math.min(8, 1 + (i % 4))}` : roundLabel,
      date,
      homeId: home.id,
      homeName: home.name,
      awayId: away.id,
      awayName: away.name,
      homeGoals: hG,
      awayGoals: aG,
      venue: vList[i % vList.length],
      attendance: `${(rng.int(28, 79) * 1000 + rng.int(100, 999)).toLocaleString()}`,
      mvpName: mvp?.name ?? home.shortName,
      mvpPlayerId: mvp?.id,
      highlights,
    });
  }

  // Build Top Scorers, Top Assists, and Average Rating across all clubs in the competition
  const allPlayers = validClubs
    .flatMap((c) => c.rosterIds.map((id) => ({ p: players[id], c })))
    .filter(({ p }) => Boolean(p && !p.isRetired));

  const isSingleLeg = comp.teamCount <= 4;
  const maxApps = isSingleLeg ? 2 : comp.id === 'comp_uecl' ? 6 : comp.category === 'uefaClub' ? 8 : 7;

  const scorers: CompetitionLeader[] = [...allPlayers]
    .sort((a, b) => (b.p.pos === 'FWD' ? 10 : b.p.pos === 'MID' ? 4 : -6) + b.p.ovr - ((a.p.pos === 'FWD' ? 10 : a.p.pos === 'MID' ? 4 : -6) + a.p.ovr))
    .slice(0, 12)
    .map(({ p, c }, idx) => ({
      playerId: p.id,
      playerName: p.name,
      clubId: c.id,
      clubName: c.name,
      nationality: p.nationality,
      value: isSingleLeg ? Math.max(1, 3 - Math.floor(idx / 3)) : Math.max(2, Math.round(13 - idx * 0.8 + rng.int(0, 2))),
      apps: isSingleLeg ? rng.int(1, 2) : rng.int(Math.max(3, maxApps - 2), maxApps),
      note: p.pos,
    }))
    .sort((a, b) => b.value - a.value);

  const assists: CompetitionLeader[] = [...allPlayers]
    .sort((a, b) => b.p.stats.pas + (b.p.pos === 'MID' ? 8 : 0) - (a.p.stats.pas + (a.p.pos === 'MID' ? 8 : 0)))
    .slice(0, 12)
    .map(({ p, c }, idx) => ({
      playerId: p.id,
      playerName: p.name,
      clubId: c.id,
      clubName: c.name,
      nationality: p.nationality,
      value: isSingleLeg ? Math.max(1, 2 - Math.floor(idx / 4)) : Math.max(2, Math.round(9 - idx * 0.55 + rng.int(0, 1))),
      apps: isSingleLeg ? rng.int(1, 2) : rng.int(Math.max(3, maxApps - 2), maxApps),
      note: p.pos,
    }))
    .sort((a, b) => b.value - a.value);

  const ratings: CompetitionLeader[] = [...allPlayers]
    .sort((a, b) => b.p.ovr - a.p.ovr)
    .slice(0, 12)
    .map(({ p, c }, idx) => ({
      playerId: p.id,
      playerName: p.name,
      clubId: c.id,
      clubName: c.name,
      nationality: p.nationality,
      value: Number(Math.max(6.8, Math.min(8.85, 8.45 - idx * 0.08 + (rng.next() - 0.5) * 0.14)).toFixed(2)),
      apps: isSingleLeg ? rng.int(1, 2) : rng.int(Math.max(3, maxApps - 2), maxApps),
      note: p.pos,
    }))
    .sort((a, b) => b.value - a.value);

  const keepersAndDefs = allPlayers.filter(({ p }) => p.pos === 'GK' || p.pos === 'DEF');
  const cleanSheets: CompetitionLeader[] = [...keepersAndDefs]
    .sort((a, b) => (b.p.pos === 'GK' ? 10 : 0) + b.p.ovr - ((a.p.pos === 'GK' ? 10 : 0) + a.p.ovr))
    .slice(0, 12)
    .map(({ p, c }, idx) => ({
      playerId: p.id,
      playerName: p.name,
      clubId: c.id,
      clubName: c.name,
      nationality: p.nationality,
      value: isSingleLeg ? (idx < 3 ? 1 : 0) : Math.max(1, Math.round((maxApps * 0.65) - idx * 0.35 + rng.int(0, 1))),
      apps: isSingleLeg ? rng.int(1, 2) : rng.int(Math.max(3, maxApps - 2), maxApps),
      note: p.pos,
    }))
    .sort((a, b) => b.value - a.value);

  const goalsConceded: CompetitionLeader[] = [...allPlayers.filter(({ p }) => p.pos === 'GK')]
    .sort((a, b) => a.p.ovr - b.p.ovr)
    .slice(0, 12)
    .map(({ p, c }, idx) => ({
      playerId: p.id,
      playerName: p.name,
      clubId: c.id,
      clubName: c.name,
      nationality: p.nationality,
      value: isSingleLeg ? rng.int(0, 3) : Math.max(2, Math.round(3 + idx * 0.95 + rng.int(0, 2))),
      apps: isSingleLeg ? rng.int(1, 2) : rng.int(Math.max(3, maxApps - 2), maxApps),
      note: `${p.pos} · GA`,
    }))
    .sort((a, b) => b.value - a.value);

  return {
    recentMatches,
    leaders: {
      topScorers: scorers,
      topAssists: assists,
      topRatings: ratings,
      topCleanSheets: cleanSheets,
      goalsConceded,
    },
  };
}

export function deterministicBirthMD(seedKey: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const abs = Math.abs(hash);
  const month = (abs % 12) + 1;
  const day = (Math.floor(abs / 12) % 28) + 1;
  return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function buildNationalTeamDetails(
  comp: CompetitionRecord,
  players: Record<string, Player>,
  date: string,
  rngSeed: number
): { recentMatches: CompetitionMatchDetail[]; leaders: CompetitionLeaders; nations: string[] } {
  const rng = new SeededRng(rngSeed);
  const confedKey = (comp.confederation as keyof typeof NATIONAL_TEAMS_BY_CONFED) in NATIONAL_TEAMS_BY_CONFED
    ? (comp.confederation as keyof typeof NATIONAL_TEAMS_BY_CONFED)
    : 'FIFA';
  const nations = [...NATIONAL_TEAMS_BY_CONFED[confedKey]];
  const venuesByComp: Record<string, string[]> = {
    comp_world_cup: ['MetLife Stadium, New Jersey', 'Estadio Azteca, Mexico City', 'SoFi Stadium, Los Angeles', 'AT&T Stadium, Dallas'],
    comp_euro: ['Wembley Stadium, London', 'Olympiastadion, Berlin', 'Stade de France, Paris', 'Allianz Arena, Munich'],
    comp_afcon: ['Godswill Akpabio Stadium, Uyo', 'Prince Moulay Abdellah, Rabat', 'Cairo International Stadium', 'Stade Me Abdoulaye Wade'],
    comp_copa_america: ['Estadio Monumental, Buenos Aires', 'Maracanã, Rio de Janeiro', 'Hard Rock Stadium, Miami', 'Estadio Centenario, Montevideo'],
    comp_asian_cup: ['Japan National Stadium, Tokyo', 'Lusail Stadium, Doha', 'King Fahd Stadium, Riyadh', 'Seoul World Cup Stadium'],
    comp_gold_cup: ['Rose Bowl, Pasadena', 'NRG Stadium, Houston', 'Estadio Azteca, Mexico City', 'BMO Field, Toronto'],
  };
  const vList = venuesByComp[comp.id] ?? ['National Stadium'];

  const byNation: Record<string, Player[]> = {};
  Object.values(players).forEach((p) => {
    if (p.isRetired) return;
    if (!nations.includes(p.nationality)) return;
    (byNation[p.nationality] ??= []).push(p);
  });
  Object.values(byNation).forEach((arr) => arr.sort((a, b) => b.ovr - a.ovr));

  const recentMatches: CompetitionMatchDetail[] = [];
  const shuffled = [...nations].sort(() => rng.next() - 0.5);
  const pairCount = Math.min(6, Math.floor(shuffled.length / 2));

  for (let i = 0; i < pairCount; i++) {
    const hCode = shuffled[i * 2];
    const aCode = shuffled[i * 2 + 1];
    if (!hCode || !aCode || hCode === aCode) continue;
    const hName = COUNTRY_NAMES[hCode] ?? hCode;
    const aName = COUNTRY_NAMES[aCode] ?? aCode;
    const hG = rng.int(0, 3);
    const aG = rng.int(0, 3);
    const hSquad = byNation[hCode] ?? [];
    const aSquad = byNation[aCode] ?? [];
    const hAtt = hSquad.filter((p) => p.pos === 'FWD' || p.pos === 'MID');
    const aAtt = aSquad.filter((p) => p.pos === 'FWD' || p.pos === 'MID');

    const highlights: string[] = [];
    for (let g = 0; g < hG; g++) {
      const sc = hAtt[g % Math.max(1, hAtt.length)] ?? hSquad[0];
      highlights.push(`${rng.int(7, 90)}' GOAL ${hName}: ${sc?.name ?? hName}`);
    }
    for (let g = 0; g < aG; g++) {
      const sc = aAtt[g % Math.max(1, aAtt.length)] ?? aSquad[0];
      highlights.push(`${rng.int(9, 91)}' GOAL ${aName}: ${sc?.name ?? aName}`);
    }
    highlights.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
    if (highlights.length === 0) highlights.push("82' Dramatic late save denies stoppage-time winner");

    const mvp = (hG >= aG ? hSquad[0] : aSquad[0]) ?? hSquad[0] ?? aSquad[0];
    recentMatches.push({
      id: `ntm_${comp.id}_${i}_${rng.int(10, 9999)}`,
      round: i === 0 ? 'Opening Showcase' : i < 4 ? 'Group Stage' : 'Qualifying Tie',
      date,
      homeName: hName,
      awayName: aName,
      homeGoals: hG,
      awayGoals: aG,
      venue: vList[i % vList.length],
      attendance: `${(rng.int(42, 86) * 1000 + rng.int(100, 999)).toLocaleString()}`,
      mvpName: mvp?.name ?? hName,
      mvpPlayerId: mvp?.id,
      highlights,
    });
  }

  const poolPlayers = nations.flatMap((code) => (byNation[code] ?? []).slice(0, 5));
  const scorers: CompetitionLeader[] = [...poolPlayers]
    .sort((a, b) => (b.pos === 'FWD' ? 10 : b.pos === 'MID' ? 4 : -6) + b.ovr - ((a.pos === 'FWD' ? 10 : a.pos === 'MID' ? 4 : -6) + a.ovr))
    .slice(0, 12)
    .map((p, idx) => ({
      playerId: p.id,
      playerName: p.name,
      clubId: p.clubId ?? undefined,
      clubName: COUNTRY_NAMES[p.nationality] ?? p.nationality,
      nationality: p.nationality,
      value: Math.max(1, Math.round(7 - idx * 0.45 + rng.int(0, 1))),
      apps: rng.int(3, 7),
      note: p.pos,
    }))
    .sort((a, b) => b.value - a.value);

  const assists: CompetitionLeader[] = [...poolPlayers]
    .sort((a, b) => b.stats.pas + (b.pos === 'MID' ? 8 : 0) - (a.stats.pas + (a.pos === 'MID' ? 8 : 0)))
    .slice(0, 12)
    .map((p, idx) => ({
      playerId: p.id,
      playerName: p.name,
      clubId: p.clubId ?? undefined,
      clubName: COUNTRY_NAMES[p.nationality] ?? p.nationality,
      nationality: p.nationality,
      value: Math.max(1, Math.round(5 - idx * 0.35 + rng.int(0, 1))),
      apps: rng.int(3, 7),
      note: p.pos,
    }))
    .sort((a, b) => b.value - a.value);

  const ratings: CompetitionLeader[] = [...poolPlayers]
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 12)
    .map((p, idx) => ({
      playerId: p.id,
      playerName: p.name,
      clubId: p.clubId ?? undefined,
      clubName: COUNTRY_NAMES[p.nationality] ?? p.nationality,
      nationality: p.nationality,
      value: Number(Math.max(6.8, Math.min(8.85, 8.4 - idx * 0.08 + (rng.next() - 0.5) * 0.14)).toFixed(2)),
      apps: rng.int(3, 7),
      note: p.pos,
    }))
    .sort((a, b) => b.value - a.value);

  const ntKeepersAndDefs = poolPlayers.filter((p) => p.pos === 'GK' || p.pos === 'DEF');
  const cleanSheets: CompetitionLeader[] = [...ntKeepersAndDefs]
    .sort((a, b) => (b.pos === 'GK' ? 10 : 0) + b.ovr - ((a.pos === 'GK' ? 10 : 0) + a.ovr))
    .slice(0, 12)
    .map((p, idx) => ({
      playerId: p.id,
      playerName: p.name,
      clubId: p.clubId ?? undefined,
      clubName: COUNTRY_NAMES[p.nationality] ?? p.nationality,
      nationality: p.nationality,
      value: Math.max(1, Math.round(5 - idx * 0.35 + rng.int(0, 1))),
      apps: rng.int(3, 7),
      note: p.pos,
    }))
    .sort((a, b) => b.value - a.value);

  const goalsConceded: CompetitionLeader[] = [...poolPlayers.filter((p) => p.pos === 'GK')]
    .sort((a, b) => a.ovr - b.ovr)
    .slice(0, 12)
    .map((p, idx) => ({
      playerId: p.id,
      playerName: p.name,
      clubId: p.clubId ?? undefined,
      clubName: COUNTRY_NAMES[p.nationality] ?? p.nationality,
      nationality: p.nationality,
      value: Math.max(1, Math.round(2 + idx * 0.8 + rng.int(0, 2))),
      apps: rng.int(3, 7),
      note: `${p.pos} · GA`,
    }))
    .sort((a, b) => b.value - a.value);

  return {
    recentMatches,
    leaders: {
      topScorers: scorers,
      topAssists: assists,
      topRatings: ratings,
      topCleanSheets: cleanSheets,
      goalsConceded,
    },
    nations,
  };
}

const NATION_KIT_PALETTE: Record<string, [string, string, string]> = {
  'GB-ENG': ['#f8fafc', '#1e3a8a', '#dc2626'],
  ES: ['#b91c1c', '#eab308', '#1e3a8a'],
  FR: ['#1d4ed8', '#ffffff', '#dc2626'],
  DE: ['#ffffff', '#111827', '#facc15'],
  IT: ['#1d4ed8', '#ffffff', '#22c55e'],
  PT: ['#b91c1c', '#15803d', '#facc15'],
  NL: ['#ea580c', '#111827', '#ffffff'],
  BR: ['#facc15', '#15803d', '#1d4ed8'],
  AR: ['#38bdf8', '#ffffff', '#facc15'],
  NG: ['#15803d', '#ffffff', '#22c55e'],
  MA: ['#dc2626', '#15803d', '#ffffff'],
  SN: ['#16a34a', '#facc15', '#dc2626'],
  EG: ['#dc2626', '#ffffff', '#111827'],
  US: ['#1e3a8a', '#ffffff', '#dc2626'],
  JP: ['#1d4ed8', '#ffffff', '#ef4444'],
};

export function buildNationalTeams(
  players: Record<string, Player>,
  coaches: Record<string, Coach>,
  userNationalTeamId?: string,
  userCoachName?: string,
  userProfile?: {
    age?: number;
    nationality?: string;
    tacticalStyle?: Coach['tacticalStyle'];
    preferredFormation?: FormationId;
    stats?: Coach['stats'];
  }
): Record<string, NationalTeamProfile> {
  const result: Record<string, NationalTeamProfile> = {};
  const confeds: ('UEFA' | 'CAF' | 'CONMEBOL' | 'AFC' | 'CONCACAF')[] = ['UEFA', 'CAF', 'CONMEBOL', 'AFC', 'CONCACAF'];
  const allActive = Object.values(players).filter((p) => !p.isRetired).sort((a, b) => b.ovr - a.ovr);
  const allCoaches = Object.values(coaches).filter((c) => !c.isRetired);

  let rankCounter = 1;
  for (const confed of confeds) {
    for (const code of NATIONAL_TEAMS_BY_CONFED[confed]) {
      const ntId = `nt_${code}`;
      const compatriots = allActive.filter((p) => p.nationality === code);
      const squadPool = compatriots.length >= 11
        ? compatriots.slice(0, 23)
        : [...compatriots, ...allActive.filter((p) => p.nationality !== code).slice(0, 15 - compatriots.length)];

      const gk = squadPool.find((p) => p.pos === 'GK');
      const defs = squadPool.filter((p) => p.pos === 'DEF').slice(0, 4);
      const mids = squadPool.filter((p) => p.pos === 'MID').slice(0, 3);
      const fwds = squadPool.filter((p) => p.pos === 'FWD').slice(0, 3);
      const pickedSet = new Set([gk, ...defs, ...mids, ...fwds].filter(Boolean).map((p) => p!.id));
      for (const p of squadPool) {
        if (pickedSet.size >= 11) break;
        pickedSet.add(p.id);
      }
      const lineupIds = [...pickedSet].slice(0, 11);
      const avgOvr = lineupIds.length
        ? Math.round(lineupIds.reduce((s, id) => s + (players[id]?.ovr ?? 76), 0) / lineupIds.length)
        : 76;

      let coach = allCoaches.find((c) => c.nationality === code && !c.nationalTeamId) ?? allCoaches[(rankCounter * 3) % Math.max(1, allCoaches.length)];
      if (userNationalTeamId === ntId && userCoachName) {
        const userMgrId = `co_nt_user_${code}`;
        coaches[userMgrId] = {
          id: userMgrId,
          name: userCoachName,
          age: userProfile?.age ?? 37,
          retirementAge: 68,
          nationality: userProfile?.nationality ?? code,
          clubId: null,
          nationalTeamId: ntId,
          reputation: Math.max(78, avgOvr),
          tacticalStyle: userProfile?.tacticalStyle ?? 'Gegenpress',
          preferredFormation: userProfile?.preferredFormation ?? '4-3-3',
          stats: userProfile?.stats ? { ...userProfile.stats } : { coaching: 84, tactics: 85, manManagement: 86, youthDev: 82 },
          boardConfidence: 88,
          isFormerPlayer: false,
          pastClubs: [],
          trophies: [],
          awards: [],
          rivalries: [],
          status: 'active',
        };
        coach = coaches[userMgrId];
      } else if (coach) {
        coach.nationalTeamId = ntId;
      }

      const palette = NATION_KIT_PALETTE[code] ?? ['#0f766e', '#ffffff', '#f59e0b'];
      result[ntId] = {
        id: ntId,
        code,
        name: COUNTRY_NAMES[code] ?? code,
        confederation: confed,
        coachId: coach?.id ?? '',
        tacticId: coach?.preferredFormation ?? '4-3-3',
        tacticMentality: 'balanced',
        reputation: Math.min(96, Math.max(68, avgOvr)),
        fifaRanking: rankCounter++,
        primaryColor: palette[0],
        secondaryColor: palette[1],
        accentColor: palette[2],
        squadIds: squadPool.map((p) => p.id),
        lineupIds,
        trophies: [],
      };
    }
  }
  return result;
}

export function generateCompetitionFixtures(
  competitions: CompetitionRecord[],
  leagues: League[],
  clubs: Record<string, Club>,
  nationalTeams: Record<string, NationalTeamProfile>,
  seasonLabel: string,
  userClubId?: string,
  userNationalTeamId?: string
): Match[] {
  const startYear = parseInt(seasonLabel.slice(0, 4), 10) || 2026;
  const nextYear = startYear + 1;
  const out: Match[] = [];

  const mkStats = () => ({
    homePossession: 50,
    homeShots: 0,
    awayShots: 0,
    homeOnTarget: 0,
    awayOnTarget: 0,
    homeCorners: 0,
    awayCorners: 0,
    homeFouls: 0,
    awayFouls: 0,
  });

  const euroClubs = leagues
    .filter((l) => l.confederation === 'UEFA' && l.tier === 1)
    .flatMap((l) => l.clubIds.map((cid) => clubs[cid]).filter(Boolean))
    .sort((a, b) => b.reputation - a.reputation);

  const uefaDates = [
    `${startYear}-09-17`,
    `${startYear}-10-01`,
    `${startYear}-10-22`,
    `${startYear}-11-05`,
    `${startYear}-11-26`,
    `${startYear}-12-10`,
    `${nextYear}-01-21`,
    `${nextYear}-01-28`,
  ];

  // UEFA Super Cup
  const superComp = competitions.find((c) => c.id === 'comp_uefa_super');
  if (superComp && clubs['psg'] && clubs['tot']) {
    const scVenue = pickRandomFinalStadium(startYear + 7);
    out.push({
      id: `fx_uefa_sc_${seasonLabel}`,
      date: `${startYear}-08-12`,
      season: seasonLabel,
      competitionId: superComp.id,
      competitionName: superComp.name,
      competitionType: 'superCup',
      stageLabel: 'Final',
      homeId: 'psg',
      awayId: 'tot',
      round: 1,
      neutralVenue: `${scVenue.name}, ${scVenue.city}`,
      neutralVenueCapacity: scVenue.capacity,
      played: false,
      homeGoals: 0,
      awayGoals: 0,
      events: [],
      stats: mkStats(),
      highlights3D: [],
    });
  }

  // UCL, UEL, UECL League Phase Matchdays (with user's club included if in Europe!)
  const uefaPools: { compId: string; pool: Club[]; rounds: number }[] = [
    { compId: 'comp_ucl', pool: euroClubs.slice(0, 36), rounds: 8 },
    { compId: 'comp_uel', pool: euroClubs.slice(18, 54), rounds: 8 },
    { compId: 'comp_uecl', pool: euroClubs.slice(36, 72), rounds: 6 },
  ];

  const userClub = userClubId ? clubs[userClubId] : undefined;
  const userInUefa = uefaPools.some((up) => up.pool.some((c) => c.id === userClubId));
  if (userClub && !userInUefa && userClub.tier === 1) {
    const uLeague = leagues.find((l) => l.id === userClub.leagueId);
    if (uLeague?.confederation === 'UEFA') {
      uefaPools[2].pool[0] = userClub;
    }
  }

  for (const { compId, pool, rounds } of uefaPools) {
    const comp = competitions.find((c) => c.id === compId);
    if (!comp || pool.length < 4) continue;
    for (let r = 0; r < rounds; r++) {
      const date = uefaDates[r] ?? `${nextYear}-01-28`;
      // Generate 8 featured ties per UEFA round (including user club's tie if in pool)
      const pairs: [Club, Club][] = [];
      for (let i = 0; i < Math.min(16, pool.length - 1); i += 2) {
        const a = pool[(i + r * 3) % pool.length];
        const b = pool[(i + 1 + r * 5) % pool.length];
        if (a && b && a.id !== b.id) pairs.push([a, b]);
      }
      pairs.slice(0, 8).forEach(([h, a], idx) => {
        out.push({
          id: `fx_${compId}_${seasonLabel}_md${r + 1}_${idx}`,
          date,
          season: seasonLabel,
          competitionId: compId,
          competitionName: comp.name,
          competitionType: 'continental',
          stageLabel: `League Phase · MD ${r + 1}`,
          homeId: r % 2 === 0 ? h.id : a.id,
          awayId: r % 2 === 0 ? a.id : h.id,
          round: r + 1,
          played: false,
          homeGoals: 0,
          awayGoals: 0,
          events: [],
          stats: mkStats(),
          highlights3D: [],
        });
      });
    }
  }

  // Domestic Cups & Domestic Super Cups
  const cupDates = [`${nextYear}-01-11`, `${nextYear}-02-14`, `${nextYear}-04-18`, `${nextYear}-05-16`];
  const cupStages = ['Round of 16', 'Quarter-Final', 'Semi-Final', 'Final'];
  for (const comp of competitions) {
    if (comp.category === 'domesticCup' && comp.countryCode) {
      const cPool = Object.values(clubs)
        .filter((c) => c.countryCode === comp.countryCode)
        .sort((a, b) => b.reputation - a.reputation)
        .slice(0, 8);
      for (let r = 0; r < 4; r++) {
        const ties = r === 0 ? 4 : r === 1 ? 2 : 1;
        for (let t = 0; t < ties; t++) {
          const h = cPool[(t * 2 + r) % cPool.length];
          const a = cPool[(cPool.length - 1 - t - r + cPool.length) % cPool.length];
          if (!h || !a || h.id === a.id) continue;
          const isFinal = r === 3;
          const finalVenue = isFinal ? pickRandomFinalStadium(startYear + comp.id.length + r) : undefined;
          out.push({
            id: `fx_${comp.id}_${seasonLabel}_r${r + 1}_${t}`,
            date: cupDates[r],
            season: seasonLabel,
            competitionId: comp.id,
            competitionName: comp.name,
            competitionType: 'cup',
            stageLabel: cupStages[r],
            homeId: h.id,
            awayId: a.id,
            round: r + 1,
            neutralVenue: finalVenue ? `${finalVenue.name}, ${finalVenue.city}` : undefined,
            neutralVenueCapacity: finalVenue?.capacity,
            played: false,
            homeGoals: 0,
            awayGoals: 0,
            events: [],
            stats: mkStats(),
            highlights3D: [],
          });
        }
      }
    } else if (comp.category === 'domesticSuperCup' && comp.countryCode) {
      const cPool = Object.values(clubs)
        .filter((c) => c.countryCode === comp.countryCode)
        .sort((a, b) => b.reputation - a.reputation);
      if (cPool.length >= 2) {
        const scVenue = pickRandomFinalStadium(startYear + comp.id.charCodeAt(5));
        out.push({
          id: `fx_${comp.id}_${seasonLabel}_final`,
          date: `${startYear}-08-09`,
          season: seasonLabel,
          competitionId: comp.id,
          competitionName: comp.name,
          competitionType: 'superCup',
          stageLabel: 'Super Cup Final',
          homeId: cPool[0].id,
          awayId: cPool[1].id,
          round: 1,
          neutralVenue: `${scVenue.name}, ${scVenue.city}`,
          neutralVenueCapacity: scVenue.capacity,
          played: false,
          homeGoals: 0,
          awayGoals: 0,
          events: [],
          stats: mkStats(),
          highlights3D: [],
        });
      }
    }
  }

  // Global Continental Club Competitions (Libertadores, Sudamericana, CAF CL, AFC Elite, CONCACAF CC)
  const globalContDates = [`${startYear}-10-15`, `${startYear}-11-19`, `${nextYear}-03-19`, `${nextYear}-05-14`];
  const globalContStages = ['Group Matchday', 'Quarter-Final', 'Semi-Final', 'Final'];
  for (const comp of competitions) {
    if (comp.category !== 'continentalClub') continue;
    const confedClubs = leagues
      .filter((l) => l.confederation === comp.confederation)
      .flatMap((l) => l.clubIds.map((cid) => clubs[cid]).filter(Boolean))
      .sort((a, b) => b.reputation - a.reputation);
    const pool = confedClubs.length >= 4
      ? confedClubs
      : Object.values(clubs).sort((a, b) => b.reputation - a.reputation).slice(0, 12);
    for (let r = 0; r < 4; r++) {
      const ties = r === 0 ? 4 : r === 1 ? 2 : 1;
      for (let t = 0; t < ties; t++) {
        const h = pool[(t * 2 + r) % pool.length];
        const a = pool[(t * 2 + 1 + r * 2) % pool.length];
        if (!h || !a || h.id === a.id) continue;
        const finalVenue = r === 3 ? pickRandomFinalStadium(startYear + comp.id.length * 3) : undefined;
        out.push({
          id: `fx_${comp.id}_${seasonLabel}_r${r + 1}_${t}`,
          date: globalContDates[r],
          season: seasonLabel,
          competitionId: comp.id,
          competitionName: comp.name,
          competitionType: 'continental',
          stageLabel: globalContStages[r],
          homeId: h.id,
          awayId: a.id,
          round: r + 1,
          neutralVenue: finalVenue ? `${finalVenue.name}, ${finalVenue.city}` : undefined,
          neutralVenueCapacity: finalVenue?.capacity,
          played: false,
          homeGoals: 0,
          awayGoals: 0,
          events: [],
          stats: mkStats(),
          highlights3D: [],
        });
      }
    }
  }

  // FIFA Club World Cup (Showcase Ties in early June before Gala)
  const cwc = competitions.find((c) => c.id === 'comp_cwc');
  const topWorld = Object.values(clubs).sort((a, b) => b.reputation - a.reputation).slice(0, 12);
  if (cwc && topWorld.length >= 6) {
    const cwcDates = [`${nextYear}-06-05`, `${nextYear}-06-08`, `${nextYear}-06-11`];
    const cwcStages = ['Group Showcase', 'Semi-Final', 'Final'];
    for (let r = 0; r < 3; r++) {
      const ties = r === 0 ? 4 : r === 1 ? 2 : 1;
      for (let t = 0; t < ties; t++) {
        const h = topWorld[(t * 2 + r) % topWorld.length];
        const a = topWorld[(t * 2 + 1 + r * 3) % topWorld.length];
        if (!h || !a || h.id === a.id) continue;
        const cwcVenue = r === 2 ? pickRandomFinalStadium(startYear + 11) : undefined;
        out.push({
          id: `fx_cwc_${seasonLabel}_r${r + 1}_${t}`,
          date: cwcDates[r],
          season: seasonLabel,
          competitionId: cwc.id,
          competitionName: cwc.name,
          competitionType: 'continental',
          stageLabel: cwcStages[r],
          homeId: h.id,
          awayId: a.id,
          round: r + 1,
          neutralVenue: cwcVenue ? `${cwcVenue.name}, ${cwcVenue.city}` : 'International Venue',
          neutralVenueCapacity: cwcVenue?.capacity,
          played: false,
          homeGoals: 0,
          awayGoals: 0,
          events: [],
          stats: mkStats(),
          highlights3D: [],
        });
      }
    }
  }

  // National Team Competitions & FIFA Break Fixtures!
  const intlDates = [
    { date: `${startYear}-09-10`, stage: 'FIFA Break · Matchday 1' },
    { date: `${startYear}-10-10`, stage: 'FIFA Break · Matchday 2' },
    { date: `${startYear}-11-14`, stage: 'FIFA Break · Matchday 3' },
    { date: `${nextYear}-03-26`, stage: 'Qualifiers · Matchday 4' },
    { date: `${nextYear}-06-06`, stage: 'Tournament Knockout' },
  ];
  const ntList = Object.values(nationalTeams);
  for (const comp of competitions) {
    if (comp.category !== 'nationalTeam') continue;
    const pool = ntList.filter((n) => comp.confederation === 'FIFA' || n.confederation === comp.confederation);
    if (pool.length < 2) continue;
    intlDates.forEach((win, rIdx) => {
      const pairCount = Math.min(4, Math.floor(pool.length / 2));
      for (let i = 0; i < pairCount; i++) {
        const h = pool[(i * 2 + rIdx) % pool.length];
        const a = pool[(i * 2 + 1 + rIdx * 2) % pool.length];
        if (!h || !a || h.id === a.id) continue;
        out.push({
          id: `fx_${comp.id}_${seasonLabel}_w${rIdx + 1}_${i}`,
          date: win.date,
          season: seasonLabel,
          competitionId: comp.id,
          competitionName: comp.name,
          competitionType: 'international',
          stageLabel: win.stage,
          isInternational: true,
          homeId: h.id,
          awayId: a.id,
          homeFlagCode: h.code,
          awayFlagCode: a.code,
          round: rIdx + 1,
          neutralVenue: 'International Arena',
          played: false,
          homeGoals: 0,
          awayGoals: 0,
          events: [],
          stats: mkStats(),
          highlights3D: [],
        });
      }
    });
  }

  // Ensure the user's selected National Team has guaranteed upcoming international matches if not already paired
  if (userNationalTeamId && nationalTeams[userNationalTeamId]) {
    const userNt = nationalTeams[userNationalTeamId];
    const confedComp = competitions.find(
      (c) => c.category === 'nationalTeam' && c.confederation === userNt.confederation
    ) ?? competitions.find((c) => c.id === 'comp_world_cup');
    const rivals = ntList.filter((n) => n.id !== userNt.id);
    intlDates.forEach((win, rIdx) => {
      const hasMatchOnDate = out.some(
        (m) => m.isInternational && m.date === win.date && (m.homeId === userNt.id || m.awayId === userNt.id)
      );
      if (!hasMatchOnDate && rivals.length > 0 && confedComp) {
        const opp = rivals[(rIdx * 3) % rivals.length];
        out.push({
          id: `fx_user_nt_${seasonLabel}_w${rIdx + 1}`,
          date: win.date,
          season: seasonLabel,
          competitionId: confedComp.id,
          competitionName: confedComp.name,
          competitionType: 'international',
          stageLabel: win.stage,
          isInternational: true,
          homeId: rIdx % 2 === 0 ? userNt.id : opp.id,
          awayId: rIdx % 2 === 0 ? opp.id : userNt.id,
          homeFlagCode: rIdx % 2 === 0 ? userNt.code : opp.code,
          awayFlagCode: rIdx % 2 === 0 ? opp.code : userNt.code,
          round: rIdx + 1,
          neutralVenue: `${userNt.name} National Stadium`,
          played: false,
          homeGoals: 0,
          awayGoals: 0,
          events: [],
          stats: mkStats(),
          highlights3D: [],
        });
      }
    });
  }

  return out;
}

export interface InitialCareerOptions {
  careerMode?: 'club' | 'nationalTeam' | 'dual';
  userNationalTeamId?: string;
  userCoachAge?: number;
  userCoachNationality?: string;
  userCoachStyle?: Coach['tacticalStyle'];
  userCoachFormation?: FormationId;
  userCoachStats?: Coach['stats'];
  userPersonalFundsUsd?: number;
  userClubBudgetUsd?: number;
  lockEditorOnSeasonStart?: boolean;
}

function mapCoachStyleToClubTactic(style?: Coach['tacticalStyle']): 'balanced' | 'tikiTaka' | 'gegenpressing' | 'counterAttack' | 'parkTheBus' {
  switch (style) {
    case 'Tiki-Taka':
      return 'tikiTaka';
    case 'Gegenpress':
      return 'gegenpressing';
    case 'Counter-Attack':
      return 'counterAttack';
    case 'Catenaccio':
      return 'parkTheBus';
    default:
      return 'balanced';
  }
}

export function createInitialGameState(
  userClubId = 'ars',
  userCoachName = 'Alex Mercer',
  options?: InitialCareerOptions
): GameState {
  const rng = new SeededRng(20261228);
  const seasonLabel = '2026/27';
  const startDate = '2026-08-01';

  const leagues: League[] = [];
  const clubs: Record<string, Club> = {};
  const players: Record<string, Player> = {};
  const coaches: Record<string, Coach> = {};
  const fixtures: Match[] = [];
  const retiredLegends: string[] = [];
  const retirementAnnouncements: GameState['retirementAnnouncements'] = [];
  const awardsHistory: AwardRecord[] = [];
  const socialFeed: SocialPost[] = [];
  const completedDeals: CompletedDeal[] = [];
  const youthScoutBatches: Record<string, YouthScoutBatch> = {};

  // 1. Seed Hall of Fame Retired Legends (zero Icon awards; records reset cleanly from 2026/27)
  const legendSpecs = [
    { name: 'Thierry Henry', nat: 'FR', pos: 'FWD' as Position, peak: 95, goals: 368, assists: 152, cs: 0, gc: 0, rating: 8.12, apps: 612, mvps: 74, trophies: 14, awards: ['Premier League Legend', 'Golden Boot x4'], club: 'ars' },
    { name: 'Ronaldinho Gaúcho', nat: 'BR', pos: 'FWD' as Position, peak: 96, goals: 312, assists: 214, cs: 0, gc: 0, rating: 8.28, apps: 598, mvps: 98, trophies: 18, awards: ["Ballon d'Or Legend", 'Champions Cup Winner'], club: 'fcb' },
    { name: 'Paolo Maldini', nat: 'IT', pos: 'DEF' as Position, peak: 94, goals: 34, assists: 41, cs: 248, gc: 392, rating: 7.82, apps: 647, mvps: 38, trophies: 20, awards: ['Serie A Legend', 'Champions Cup Legend'], club: 'acm' },
    { name: 'Jay-Jay Okocha', nat: 'NG', pos: 'MID' as Position, peak: 91, goals: 118, assists: 204, cs: 0, gc: 0, rating: 7.94, apps: 540, mvps: 56, trophies: 9, awards: ['NPFL Player of the Year', 'Playmaker Legend'], club: 'eny' },
    { name: 'Gianluigi Buffon', nat: 'IT', pos: 'GK' as Position, peak: 93, goals: 0, assists: 4, cs: 320, gc: 465, rating: 7.85, apps: 685, mvps: 42, trophies: 17, awards: ['Golden Glove Legend', 'World Cup Winner'], club: 'juv' },
    { name: 'Iker Casillas', nat: 'ES', pos: 'GK' as Position, peak: 92, goals: 0, assists: 2, cs: 296, gc: 428, rating: 7.79, apps: 625, mvps: 36, trophies: 15, awards: ['Champions Cup Legend', 'Golden Glove Legend'], club: 'rma' },
    { name: 'Nwankwo Kanu', nat: 'NG', pos: 'FWD' as Position, peak: 90, goals: 214, assists: 92, cs: 0, gc: 0, rating: 7.85, apps: 518, mvps: 49, trophies: 11, awards: ['African Footballer of the Year x2'], club: 'ran' },
    { name: 'Zinedine Zidane', nat: 'FR', pos: 'MID' as Position, peak: 95, goals: 146, assists: 218, cs: 0, gc: 0, rating: 8.15, apps: 586, mvps: 68, trophies: 16, awards: ['Champions Cup Legend', 'World Cup Legend'], club: 'rma' },
    { name: 'Didier Drogba', nat: 'CI', pos: 'FWD' as Position, peak: 92, goals: 306, assists: 88, cs: 0, gc: 0, rating: 7.89, apps: 560, mvps: 52, trophies: 12, awards: ['Golden Boot Legend', 'Champions Cup Winner'], club: 'che' },
    { name: 'David Beckham', nat: 'GB-ENG', pos: 'MID' as Position, peak: 91, goals: 129, assists: 232, cs: 0, gc: 0, rating: 7.84, apps: 552, mvps: 44, trophies: 14, awards: ['Club Owner & Legend'], club: 'mun' },
  ];

  legendSpecs.forEach((leg, idx) => {
    const id = `leg_${idx}`;
    const p: Player = {
      id, name: leg.name, age: rng.int(39, 52), nationality: leg.nat, pos: leg.pos, squadNumber: idx + 1,
      ovr: leg.peak - 10, peakOvr: leg.peak, potentialOvr: leg.peak, growthRate: 0, declineStartAge: 33, declineRate: 1.5,
      stats: buildAttributes(rng, leg.pos, leg.peak), avatar: makeAvatar(rng, leg.nat), mind: makeMind(rng, 45, leg.peak),
      clubId: null, isYouth: false, morale: 90, sharpness: 60, minutesPlayedSeason: 0, expectedPlayingTime: 'star',
      unhappyForGameTime: false, preferredClubs: [leg.club], dislikedClubs: [], agentId: 'retired',
      wage: 0, value: 0, ballonDorBoostMultiplier: 1, contractYears: 0, injuryDays: 0, retirementAge: 34,
      isRetired: true, retiredSeason: 'Pre-2026/27', internationalCaps: 0, internationalGoals: 0,
      boughtClubId: idx === 9 ? 'mia' : idx === 3 ? 'rem' : undefined,
      seasonStats: [],
      careerTotals: { totalAppearances: 0, totalStarts: 0, totalMinutes: 0, totalGoals: 0, totalAssists: 0, totalCleanSheets: 0, totalGoalsConceded: 0, totalMvps: 0, careerAvgRating: 0, trophiesCount: 0, awardsCount: 0 },
      transferHistory: [], awards: [], trophies: [],
      achievements: [`Peak ${leg.peak} OVR`, ...(idx === 9 ? ['Club Owner (Inter Miami CF)'] : idx === 3 ? ['Club Owner (Remo Stars)'] : [])],
      currentSeason: makeEmptySeasonStats(seasonLabel, leg.club),
    };
    players[id] = p;
    retiredLegends.push(id);
  });

  // 2. Build ALL Leagues, Clubs, Real Star Rosters, Coaches & Fixtures
  let playerCounter = 0;
  let coachCounter = 0;

  const realMgrByClub = new Map(REAL_WORLD_MANAGERS.filter((m) => m.clubId).map((m) => [m.clubId!, m]));

  for (const lbp of LEAGUE_BLUEPRINTS) {
    const isEuroT1 = lbp.confederation === 'UEFA' && lbp.tier === 1;
    const uclSpots = isEuroT1 ? 4 : lbp.championsLeagueSpots;
    const uelSpots = isEuroT1 ? 3 : 0;
    const ueclSpots = isEuroT1 ? 3 : 0;

    const league: League = {
      id: lbp.id, name: lbp.name, shortName: lbp.shortName, countryCode: lbp.countryCode,
      confederation: lbp.confederation, tier: lbp.tier, clubIds: [],
      promotionSpots: lbp.promotionSpots,
      championsLeagueSpots: uclSpots,
      europaLeagueSpots: uelSpots,
      conferenceLeagueSpots: ueclSpots,
      continentalSpots: isEuroT1 ? uclSpots + uelSpots + ueclSpots : lbp.continentalSpots,
      playoffSpots: lbp.playoffSpots,
      relegationSpots: lbp.relegationSpots, coefficient: lbp.coefficient, trophyId: lbp.trophyId,
      currentRound: 1, totalRounds: 38, table: [],
    };

    const isBigLeague = lbp.clubs.length >= 12;
    const seniorCount = isBigLeague ? 16 : 13;

    for (let ci = 0; ci < lbp.clubs.length; ci++) {
      const cbp = lbp.clubs[ci];
      const coachId = `co_${coachCounter++}`;
      const natPool = NATIONALITY_POOL_BY_COUNTRY[lbp.countryCode] ?? [lbp.countryCode, 'BR', 'FR', 'NG', 'ES'];
      const isUser = cbp.id === userClubId;
      const realMgr = realMgrByClub.get(cbp.id);

      const coach: Coach = realMgr && !isUser
        ? {
            id: coachId,
            name: realMgr.name,
            age: realMgr.age,
            retirementAge: realMgr.retirementAge,
            nationality: realMgr.nationality,
            clubId: cbp.id,
            reputation: realMgr.reputation,
            tacticalStyle: realMgr.tacticalStyle,
            preferredFormation: realMgr.preferredFormation,
            stats: { ...realMgr.stats },
            boardConfidence: rng.int(76, 92),
            isFormerPlayer: realMgr.isFormerPlayer,
            bio: realMgr.bio,
            pastClubs: realMgr.pastClubs.map((pc) => ({ ...pc })),
            trophies: [],
            awards: [],
            rivalries: [],
            status: 'active',
          }
        : {
            id: coachId,
            name: isUser ? userCoachName : generatePlayerName(rng, lbp.countryCode),
            age: isUser ? (options?.userCoachAge ?? 36) : rng.int(38, 63),
            retirementAge: isUser ? 66 : rng.int(62, 69),
            nationality: isUser ? (options?.userCoachNationality ?? 'NG') : lbp.countryCode,
            clubId: cbp.id,
            reputation: isUser ? Math.max(76, Math.round(cbp.rep - 6)) : Math.max(55, Math.round(cbp.rep - rng.int(0, 10))),
            tacticalStyle: isUser ? (options?.userCoachStyle ?? 'Gegenpress') : rng.pick(TACTICAL_STYLES),
            preferredFormation: isUser ? (options?.userCoachFormation ?? '4-3-3') : rng.pick(FORMATION_LIST),
            stats: isUser && options?.userCoachStats
              ? { ...options.userCoachStats }
              : { coaching: rng.int(64, Math.min(96, Math.round(cbp.rep + 4))), tactics: rng.int(62, Math.min(95, Math.round(cbp.rep + 5))), manManagement: rng.int(64, Math.min(94, Math.round(cbp.rep + 4))), youthDev: rng.int(60, 92) },
            boardConfidence: rng.int(66, 88),
            isFormerPlayer: !isUser && rng.next() < 0.35,
            pastClubs: [], trophies: [], awards: [], rivalries: [], status: 'active',
          };
      coaches[coachId] = coach;

      const acadLevel = (cbp.rep >= 90 ? 5 : cbp.rep >= 82 ? 4 : cbp.rep >= 75 ? 3 : cbp.rep >= 68 ? 2 : 1) as 1 | 2 | 3 | 4 | 5;
      const stadiumLevel = (cbp.capacity >= 60000 ? 5 : cbp.capacity >= 42000 ? 4 : cbp.capacity >= 28000 ? 3 : cbp.capacity >= 16000 ? 2 : 1) as 1 | 2 | 3 | 4 | 5;
      const budgetBase = Math.pow(Math.max(52, cbp.rep) - 49, 2.4) * 145_000;
      const acadValue = Math.round(acadLevel * 18_000_000 * (cbp.rep / 82));

      // All trophies & club records start cleanly from the 2026/27 season.
      const clubTrophies: TrophyRecord[] = [];

      // Apply legendary former-player ownership on Inter Miami & Remo Stars!
      const isLegendOwned = cbp.id === 'mia' || cbp.id === 'rem';
      const ownerPlayerId = cbp.id === 'mia' ? 'leg_9' : cbp.id === 'rem' ? 'leg_3' : undefined;

      const club: Club = {
        id: cbp.id, name: cbp.name, shortName: cbp.shortName, leagueId: lbp.id, countryCode: lbp.countryCode,
        tier: lbp.tier, relegationSpots: lbp.relegationSpots, crestShape: cbp.shape, crestPattern: cbp.pattern,
        primaryColor: cbp.primary, secondaryColor: cbp.secondary, accentColor: cbp.accent,
        seasonKits: { season: seasonLabel, homePrimary: cbp.primary, homeSecondary: cbp.secondary, homePattern: cbp.pattern === 'quartered' ? 'halves' : cbp.pattern === 'chevron' ? 'stripes' : cbp.pattern, awayPrimary: cbp.secondary === '#ffffff' ? '#0f172a' : '#f8fafc', awaySecondary: cbp.primary, awayPattern: 'sash', gkColor: '#10b981', sponsorName: rng.pick(SPONSORS) },
        sponsors: [{ id: `sp_${cbp.id}_1`, name: rng.pick(SPONSORS), annualValueUsd: Math.round(budgetBase * 0.25), yearsRemaining: rng.int(1, 4), bonusCondition: 'Continental / UCL Qualification' }],
        stadium: { name: cbp.stadiumName, capacity: cbp.capacity, level: stadiumLevel, roofType: stadiumLevel >= 5 ? 'dome' : stadiumLevel >= 4 ? 'full' : stadiumLevel >= 3 ? 'partial' : 'open', pitchCondition: rng.int(84, 98), upgradeCostUsd: Math.round(stadiumLevel * 24_000_000) },
        youthAcademy: { level: acadLevel, value: acadValue, reputation: Math.min(98, Math.max(45, Math.round(cbp.rep + rng.int(-4, 4)))), growthSpeedMultiplier: 3.0, scoutingPoolLimit: 8, minScoutOvr: acadLevel >= 3 ? 75 : 64, legacyKidChance: 0.35 + acadLevel * 0.08, youthCoachQuality: Math.min(96, Math.max(52, Math.round(cbp.rep - 3 + rng.int(-4, 5)))) },
        staff: [
          { role: 'Assistant Manager', name: generatePlayerName(rng, lbp.countryCode), rating: Math.max(60, Math.round(cbp.rep - 4)) },
          { role: 'Head of Youth Dev', name: generatePlayerName(rng, lbp.countryCode), rating: Math.max(58, Math.round(cbp.rep - 5)) },
          { role: 'Chief Scout', name: generatePlayerName(rng, lbp.countryCode), rating: Math.max(60, Math.round(cbp.rep - 3)) },
        ],
        budget: isUser && options?.userClubBudgetUsd !== undefined ? options.userClubBudgetUsd : Math.round(budgetBase),
        wageCap: Math.round(budgetBase * 0.022), reputation: Math.round(cbp.rep),
        coefficients: Number((cbp.rep * 1.15).toFixed(1)), rivals: [],
        tacticId: isUser ? (options?.userCoachFormation ?? '4-3-3') : coach.preferredFormation,
        tacticMentality: 'balanced',
        tacticalStyle: isUser ? mapCoachStyleToClubTactic(options?.userCoachStyle) : mapCoachStyleToClubTactic(coach.tacticalStyle),
        pressingIntensity: rng.int(45, 78), coachId,
        ownerName: ownerPlayerId ? players[ownerPlayerId].name : rng.pick(OWNERS),
        ownerIsFormerPlayer: isLegendOwned,
        formerPlayerOwnerId: ownerPlayerId,
        rosterIds: [], youthIds: [], lineupIds: [], trophies: clubTrophies,
        history: [],
        transferHistory: [], boardConfidence: coach.boardConfidence,
      };

      const realStars = REAL_STAR_PLAYERS[cbp.id] ?? [];
      const posSlots: Position[] = seniorCount >= 16
        ? ['GK', 'GK', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD', 'FWD']
        : ['GK', 'GK', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD'];

      // Add real stars first
      const usedReal = new Set<number>();
      for (let pi = 0; pi < posSlots.length; pi++) {
        const pos = posSlots[pi];
        const starIdx = realStars.findIndex((rs, idx) => rs.pos === pos && !usedReal.has(idx));
        const real = starIdx >= 0 ? realStars[starIdx] : undefined;
        if (starIdx >= 0) usedReal.add(starIdx);

        const nat = real ? real.nat : rng.pick(natPool);
        const isRetiringVeteran = real ? real.age >= 34 : pi === posSlots.length - 1;
        const age = real ? real.age : isRetiringVeteran ? rng.int(33, 35) : rng.int(19, 31);
        const starterBonus = pi < 11 ? rng.int(0, 5) : rng.int(-7, -1);
        const ovr = real ? real.ovr : Math.max(54, Math.min(94, Math.round(cbp.rep - 5 + starterBonus + rng.int(-2, 3))));
        const peak = isRetiringVeteran ? Math.min(96, ovr + rng.int(2, 6)) : ovr;
        const pid = `p_${playerCounter++}`;
        const p: Player = {
          id: pid,
          name: real ? real.name : generatePlayerName(rng, nat),
          age, nationality: nat, pos, squadNumber: pi === 0 ? 1 : pi === 1 ? 13 : pi + 1,
          ovr, peakOvr: peak, potentialOvr: age <= 23 ? Math.min(96, ovr + rng.int(4, 12)) : ovr,
          growthRate: age <= 21 ? 1.8 : age <= 25 ? 0.9 : 0.2, declineStartAge: 33, declineRate: 1.5,
          stats: buildAttributes(rng, pos, ovr), avatar: makeAvatar(rng, nat), mind: makeMind(rng, age, ovr),
          clubId: cbp.id, isYouth: false, morale: rng.int(72, 92), sharpness: rng.int(75, 95),
          minutesPlayedSeason: 0, expectedPlayingTime: pi < 3 ? 'star' : pi < 11 ? 'starter' : 'rotation',
          unhappyForGameTime: false, preferredClubs: [cbp.id], dislikedClubs: [],
          agentId: `ag_${rng.int(1, 50)}`, wage: calcWeeklyWage(ovr, age), value: calcPlayerValue(ovr, age, pos, 1),
          ballonDorBoostMultiplier: 1, contractYears: isRetiringVeteran ? 1 : rng.int(1, 5), injuryDays: 0,
          retirementAge: isRetiringVeteran ? age : rng.int(33, 35),
          retirementAnnouncedSeason: isRetiringVeteran ? seasonLabel : undefined,
          isRetired: false, internationalCaps: 0,
          internationalGoals: 0,
          seasonStats: [],
          careerTotals: { totalAppearances: 0, totalStarts: 0, totalMinutes: 0, totalGoals: 0, totalAssists: 0, totalCleanSheets: 0, totalGoalsConceded: 0, totalMvps: 0, careerAvgRating: 0, trophiesCount: 0, awardsCount: 0 },
          transferHistory: [], awards: [], trophies: [],
          achievements: isRetiringVeteran ? [`Club Veteran (${cbp.shortName})`, `Peak ${peak} OVR`] : [],
          currentSeason: makeEmptySeasonStats(seasonLabel, cbp.id, cbp.name),
        };
        players[pid] = p;
        club.rosterIds.push(pid);

        if (isRetiringVeteran) {
          retirementAnnouncements.push({ season: seasonLabel, playerId: pid, clubId: cbp.id, becameCoach: false });
        }
      }

      // Youth Academy Players (retired legends' kids join VARIOUS world academies!)
      const yCount = isBigLeague ? 3 : 2;
      for (let yi = 0; yi < yCount; yi++) {
        const isLegacy = yi === 0 && (ci < 5 || rng.next() < 0.22);
        const parentId = isLegacy ? retiredLegends[(ci + lbp.tier + playerCounter) % retiredLegends.length] : undefined;
        const parent = parentId ? players[parentId] : undefined;
        const pos: Position = yi === 0 ? 'FWD' : yi === 1 ? 'MID' : 'DEF';
        const nat = parent ? parent.nationality : rng.pick(natPool);
        const lastName = parent ? parent.name.split(' ').slice(-1)[0] : undefined;
        const age = rng.int(15, 18);
        const ovr = isLegacy ? Math.min(80, Math.max(75, Math.round(cbp.rep - 14))) : Math.max(55, Math.min(77, Math.round(cbp.rep - 20 + rng.int(0, 8))));
        const pot = parent ? Math.min(97, parent.peakOvr + rng.int(-2, 4)) : Math.min(94, ovr + rng.int(10, 18));
        const yid = `y_${playerCounter++}`;
        players[yid] = {
          id: yid, name: generatePlayerName(rng, nat, lastName), age, nationality: nat, pos, squadNumber: 45 + yi,
          ovr, peakOvr: ovr, potentialOvr: pot, growthRate: 2.2, declineStartAge: 33, declineRate: 1.4,
          stats: buildAttributes(rng, pos, ovr),
          avatar: parent ? { ...makeAvatar(rng, nat), skinTone: parent.avatar.skinTone, hairColor: parent.avatar.hairColor, beads: 'goldBeads' } : makeAvatar(rng, nat),
          mind: makeMind(rng, age, ovr),
          lineage: parent ? { parentPlayerId: parent.id, parentName: parent.name, parentNationality: parent.nationality, parentPeakOvr: parent.peakOvr, parentClubs: [cbp.name], parentAwards: parent.awards.slice(0, 2), isAcademyLegacyKid: true } : undefined,
          clubId: cbp.id, isYouth: true, morale: 88, sharpness: 80, minutesPlayedSeason: 0,
          expectedPlayingTime: 'prospect', unhappyForGameTime: false, preferredClubs: [cbp.id], dislikedClubs: [],
          agentId: `ag_${rng.int(1, 50)}`, wage: calcWeeklyWage(ovr, age), value: calcPlayerValue(ovr, age, pos, 1),
          ballonDorBoostMultiplier: 1, contractYears: 3, injuryDays: 0, retirementAge: rng.int(33, 35),
          isRetired: false, internationalCaps: 0, internationalGoals: 0, seasonStats: [],
          careerTotals: { totalAppearances: 0, totalStarts: 0, totalMinutes: 0, totalGoals: 0, totalAssists: 0, totalCleanSheets: 0, totalGoalsConceded: 0, totalMvps: 0, careerAvgRating: 0, trophiesCount: 0, awardsCount: 0 },
          transferHistory: [], awards: [],
          achievements: parent ? [`Legacy Kid · Son of ${parent.name}`] : ovr >= 75 ? ['Elite 75+ Youth Talent'] : [],
          currentSeason: makeEmptySeasonStats(seasonLabel, cbp.id, cbp.name),
        };
        club.youthIds.push(yid);
      }

      // Auto-pick best XI lineup
      const sortedGK = club.rosterIds.map((id) => players[id]).filter((p) => p.pos === 'GK').sort((a, b) => b.ovr - a.ovr);
      const sortedDEF = club.rosterIds.map((id) => players[id]).filter((p) => p.pos === 'DEF').sort((a, b) => b.ovr - a.ovr);
      const sortedMID = club.rosterIds.map((id) => players[id]).filter((p) => p.pos === 'MID').sort((a, b) => b.ovr - a.ovr);
      const sortedFWD = club.rosterIds.map((id) => players[id]).filter((p) => p.pos === 'FWD').sort((a, b) => b.ovr - a.ovr);
      club.lineupIds = [sortedGK[0]?.id, ...sortedDEF.slice(0, 4).map((p) => p.id), ...sortedMID.slice(0, 3).map((p) => p.id), ...sortedFWD.slice(0, 3).map((p) => p.id)].filter(Boolean) as string[];

      // Assign visible Club Roles (Captain, Vice-Captain, Penalty, Free-Kick, Corner Taker) for ALL clubs!
      const seniorObjs = club.rosterIds.map((id) => players[id]).filter(Boolean);
      const byLeader = [...seniorObjs].sort((a, b) => (b.ovr + b.age * 0.45) - (a.ovr + a.age * 0.45));
      const byPenalty = [...seniorObjs].filter((p) => p.pos !== 'GK').sort((a, b) => (b.stats.sho * 0.7 + b.ovr * 0.3) - (a.stats.sho * 0.7 + a.ovr * 0.3));
      const byFk = [...seniorObjs].filter((p) => p.pos !== 'GK').sort((a, b) => (b.stats.pas * 0.55 + b.stats.sho * 0.45) - (a.stats.pas * 0.55 + a.stats.sho * 0.45));
      const byCorner = [...seniorObjs].filter((p) => p.pos === 'MID' || p.pos === 'FWD' || p.pos === 'DEF').sort((a, b) => b.stats.pas - a.stats.pas);
      club.roles = {
        captainId: byLeader[0]?.id,
        viceCaptainId: byLeader[1]?.id,
        penaltyTakerId: byPenalty[0]?.id,
        freeKickTakerId: byFk[0]?.id,
        cornerTakerId: byCorner[0]?.id,
      };

      clubs[cbp.id] = club;
      league.clubIds.push(cbp.id);
      league.table.push({
        clubId: cbp.id, countryCode: lbp.countryCode, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0, form: [],
        zone:
          ci === 0
            ? 'champion'
            : league.tier === 1 && league.championsLeagueSpots > 0 && ci < league.championsLeagueSpots
            ? 'championsLeague'
            : league.tier === 1 && league.europaLeagueSpots > 0 && ci < league.championsLeagueSpots + league.europaLeagueSpots
            ? 'europaLeague'
            : league.tier === 1 && league.conferenceLeagueSpots > 0 && ci < league.championsLeagueSpots + league.europaLeagueSpots + league.conferenceLeagueSpots
            ? 'conferenceLeague'
            : ci < league.continentalSpots
            ? 'continental'
            : ci >= lbp.clubs.length - lbp.relegationSpots
            ? 'relegation'
            : 'safe',
      });
    }

    // Assign rivalries & disliked clubs for players
    for (let i = 0; i < league.clubIds.length; i++) {
      const c = clubs[league.clubIds[i]];
      const r1 = league.clubIds[(i + 1) % league.clubIds.length];
      const r2 = league.clubIds[(i + 2) % league.clubIds.length];
      c.rivals = [r1, r2].filter((id) => id !== c.id);
      c.rosterIds.slice(0, 4).forEach((pid) => {
        if (players[pid] && rng.next() < 0.7) players[pid].dislikedClubs = [r1];
      });
    }

    leagues.push(league);
    fixtures.push(...generateFixturesForLeague(league, seasonLabel, startDate));
  }

  // 3. Seed Free Agent Players & Free Agent Managers
  for (let fi = 0; fi < 14; fi++) {
    const pos: Position = fi < 2 ? 'GK' : fi < 6 ? 'DEF' : fi < 10 ? 'MID' : 'FWD';
    const nat = rng.pick(['GB-ENG', 'ES', 'IT', 'FR', 'NG', 'BR', 'AR', 'PT', 'NL', 'DE']);
    const age = rng.int(22, 32);
    const ovr = rng.int(72, 84);
    const fid = `fa_p_${fi}`;
    players[fid] = {
      id: fid, name: generatePlayerName(rng, nat), age, nationality: nat, pos, squadNumber: 90,
      ovr, peakOvr: ovr + 1, potentialOvr: age <= 24 ? ovr + 6 : ovr, growthRate: 0.6, declineStartAge: 33, declineRate: 1.5,
      stats: buildAttributes(rng, pos, ovr), avatar: makeAvatar(rng, nat), mind: makeMind(rng, age, ovr),
      clubId: null, isYouth: false, morale: 70, sharpness: 65, minutesPlayedSeason: 0, expectedPlayingTime: 'rotation',
      unhappyForGameTime: false, preferredClubs: [], dislikedClubs: [], agentId: `ag_fa_${fi}`,
      wage: calcWeeklyWage(ovr, age), value: calcPlayerValue(ovr, age, pos, 1), ballonDorBoostMultiplier: 1,
      contractYears: 0, injuryDays: 0, retirementAge: rng.int(33, 35), isRetired: false,
      internationalCaps: 0, internationalGoals: 0, seasonStats: [],
      careerTotals: { totalAppearances: 0, totalStarts: 0, totalMinutes: 0, totalGoals: 0, totalAssists: 0, totalCleanSheets: 0, totalGoalsConceded: 0, totalMvps: 0, careerAvgRating: 0, trophiesCount: 0, awardsCount: 0 },
      transferHistory: [], awards: [], trophies: [], achievements: [], currentSeason: makeEmptySeasonStats(seasonLabel, 'free', 'Free Agent'),
    };
  }

  // Seed Real-World Free Agent Managers + extra free-agent coaches (trophies start at 2026/27)
  REAL_WORLD_MANAGERS.filter((m) => !m.clubId).forEach((m, idx) => {
    const cid = `co_real_fa_${idx}`;
    coaches[cid] = {
      id: cid,
      name: m.name,
      age: m.age,
      retirementAge: m.retirementAge,
      nationality: m.nationality,
      clubId: null,
      reputation: m.reputation,
      tacticalStyle: m.tacticalStyle,
      preferredFormation: m.preferredFormation,
      stats: { ...m.stats },
      boardConfidence: 82,
      isFormerPlayer: m.isFormerPlayer,
      bio: m.bio,
      pastClubs: m.pastClubs.map((pc) => ({ ...pc })),
      trophies: [],
      awards: [],
      rivalries: [],
      status: 'freeAgent',
    };
  });

  for (let fci = 0; fci < 6; fci++) {
    const cid = `co_fa_${fci}`;
    const nat = rng.pick(['GB-ENG', 'ES', 'IT', 'DE', 'FR', 'NG', 'BR', 'PT']);
    coaches[cid] = {
      id: cid, name: generatePlayerName(rng, nat), age: rng.int(36, 63), retirementAge: rng.int(63, 69), nationality: nat, clubId: null,
      reputation: rng.int(68, 86), tacticalStyle: rng.pick(TACTICAL_STYLES), preferredFormation: rng.pick(FORMATION_LIST),
      stats: { coaching: rng.int(70, 90), tactics: rng.int(70, 91), manManagement: rng.int(68, 89), youthDev: rng.int(65, 92) },
      boardConfidence: 75, isFormerPlayer: fci < 4, pastClubs: [], trophies: [], awards: [], rivalries: [], status: 'freeAgent',
    };
  }

  // 4. Initial 8-player Youth Scout Batch for the user's club
  const userClub = clubs[userClubId] ?? Object.values(clubs)[0];
  youthScoutBatches[userClub.id] = createYouthScoutBatch(userClub, startDate, 99123, retiredLegends.map((id) => players[id]));

  // 5. Initial Completed Transfer Deals Log (for Transfer Deals Tab!)
  const findPlayerIdByName = (name: string, fallback: string) =>
    Object.values(players).find((p) => p.name === name)?.id ?? fallback;
  completedDeals.push(
    { id: 'deal_seed_1', date: '2026-07-14', season: '2026/27', playerId: findPlayerIdByName('Kylian Mbappé', 'p_0'), playerName: 'Kylian Mbappé', nationality: 'FR', ovr: 93, fromClubId: 'psg', fromClubName: 'Paris Saint-Germain', toClubId: 'rma', toClubName: 'Real Madrid', feeUsd: 165_000_000, type: 'permanent', note: 'Blockbuster $50M+ Global Deal' },
    { id: 'deal_seed_2', date: '2026-07-21', season: '2026/27', playerId: findPlayerIdByName('Victor Osimhen', 'p_1'), playerName: 'Victor Osimhen', nationality: 'NG', ovr: 89, fromClubId: 'nap', fromClubName: 'SSC Napoli', toClubId: 'ars', toClubName: 'Arsenal FC', feeUsd: 92_000_000, type: 'permanent', note: 'Rumored Summer Bid' },
    { id: 'deal_seed_3', date: '2026-07-26', season: '2026/27', playerId: findPlayerIdByName('Ademola Lookman', 'p_2'), playerName: 'Ademola Lookman', nationality: 'NG', ovr: 87, fromClubId: 'ata', fromClubName: 'Atalanta BC', toClubId: 'che', toClubName: 'Chelsea FC', feeUsd: 64_000_000, type: 'loan', note: 'Season Loan + Buy Option' }
  );

  // 6. Seed Social Feed including RETIRED LEGEND BUYING A CLUB takeover news & Retirement Announcements!
  socialFeed.push(
    {
      id: 'soc_takeover_okocha',
      date: startDate,
      authorId: 'press_takeover',
      authorName: 'Global Ownership Wire',
      authorHandle: '@clubownership',
      authorType: 'newspaper',
      clubId: 'rem',
      countryCode: 'NG',
      context: 'takeover',
      headline: 'LEGEND TAKEOVER: Retired Icon Jay-Jay Okocha Completes Remo Stars Ownership Deal',
      body: 'Former Super Eagles maestro Jay-Jay Okocha has officially acquired a controlling stake in Remo Stars, promising major Youth Academy expansion and global scouting.',
      feeUsdEquiv: 28_000_000,
      sentiment: 'dramatic',
      likes: 24800,
      replies: [{ author: '@npflwatch', text: 'Massive moment for African football ownership!' }],
    },
    {
      id: 'soc_init_ret_roll',
      date: startDate,
      authorId: 'press_global',
      authorName: 'World Football Wire',
      authorHandle: '@worldfootballwire',
      authorType: 'newspaper',
      context: 'retirementAnnouncement',
      headline: `Class of ${seasonLabel}: ${retirementAnnouncements.length} Veterans Announce Final Season`,
      body: `Across all global Tier 1 and Tier 2 pyramids, ${retirementAnnouncements.length} players aged 33–35 have confirmed their farewell season. Many are preparing to become managers or club owners after retirement.`,
      sentiment: 'dramatic',
      likes: 18420,
      replies: [{ author: '@tacticboard', text: 'Who becomes a manager and who buys a club next?' }],
    },
    {
      id: 'soc_init_legacy',
      date: startDate,
      authorId: userClub.id,
      authorName: 'Academy Insider',
      authorHandle: '@academyinsider',
      authorType: 'journalist',
      clubId: userClub.id,
      countryCode: userClub.countryCode,
      context: 'legacyKidIntake',
      headline: `Legacy Bloodline Spotted in ${userClub.name} Youth Academy`,
      body: `${players[userClub.youthIds[0]].name}, son of club legend ${players[userClub.youthIds[0]].lineage?.parentName ?? 'a former icon'}, is training with the U-19s with 75+ OVR readiness.`,
      sentiment: 'positive',
      likes: 12900,
      replies: [],
    }
  );

  // Pick All-Time / Season XI cleanly starting from 2026/27 (populated as matches/seasons unfold)
  const allTimeXIIds: string[] = [];
  const seasonEndXIIds: string[] = [];

  // All awards & competitions start cleanly at 0 from the 2026/27 season
  awardsHistory.push(...createHistoricalAwards());
  const competitions = createCompetitionsSeed();

  // Populate 36-club Swiss League Phase tables for UCL, UEL & UECL starting at 0 pts for 2026/27
  const euroTier1Clubs = leagues
    .filter((l) => l.confederation === 'UEFA' && l.tier === 1)
    .flatMap((l) => l.clubIds.map((cid) => clubs[cid]).filter(Boolean));
  const byRepEuro = [...euroTier1Clubs].sort((a, b) => b.reputation - a.reputation);

  const seedSwissTable = (compId: string, startOffset: number) => {
    const comp = competitions.find((c) => c.id === compId);
    if (!comp) return;
    const pool = byRepEuro.slice(startOffset, startOffset + 36);
    comp.liveTable = pool.map((c, idx) => ({
      clubId: c.id,
      clubName: c.name,
      countryCode: c.countryCode,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gd: 0,
      points: 0,
      status: idx < 8 ? 'r16' : idx < 24 ? 'playoff' : 'eliminated',
    }));
  };
  seedSwissTable('comp_ucl', 0);
  seedSwissTable('comp_uel', 18);
  seedSwissTable('comp_uecl', 36);

  // Assign deterministic real-world birthdays (MM-DD) to every player
  Object.values(players).forEach((p) => {
    if (!p.birthMonthDay) p.birthMonthDay = deterministicBirthMD(p.id);
  });

  // Start all competition match logs & statistical leaders cleanly at 0 for 2026/27
  competitions.forEach((comp) => {
    comp.recentMatches = [];
    comp.leaders = {
      topScorers: [],
      topAssists: [],
      topRatings: [],
      topCleanSheets: [],
      goalsConceded: [],
    };
    comp.knockoutStage = [];
    comp.history = [];
  });

  // Seed Player Rivalries STRICTLY for OVR >= 91 players only
  const elite91Plus = Object.values(players)
    .filter((p) => !p.isRetired && p.ovr >= 91)
    .sort((a, b) => b.ovr - a.ovr);
  elite91Plus.forEach((p, idx) => {
    const rivals: typeof p.rivalries = [];
    for (let j = 0; j < elite91Plus.length && rivals.length < 2; j++) {
      if (idx === j) continue;
      const cand = elite91Plus[(idx + 1 + j * 2) % elite91Plus.length];
      if (!cand || cand.id === p.id || cand.clubId === p.clubId || rivals.some((r) => r.rivalPlayerId === cand.id)) continue;
      const sameLeague = clubs[p.clubId ?? '']?.leagueId === clubs[cand.clubId ?? '']?.leagueId;
      rivals.push({
        rivalPlayerId: cand.id,
        reason: sameLeague ? "Domestic Title & Ballon d'Or Rivalry" : "91+ World Crown & Ballon d'Or Clash",
        intensity: p.ovr >= 93 && cand.ovr >= 93 ? 'historic' : 'fierce',
        matchesPlayed: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsScored: 0,
        assistsRegistered: 0,
        formedSeason: seasonLabel,
      });
    }
    p.rivalries = rivals;
  });

  // Seed Manager Rivalries across top division & European contenders
  for (const league of leagues.filter((l) => l.tier === 1)) {
    const topClubs = [...league.clubIds]
      .map((cid) => clubs[cid])
      .filter(Boolean)
      .sort((a, b) => b.reputation - a.reputation)
      .slice(0, 6);
    for (let i = 0; i < topClubs.length; i++) {
      const cA = topClubs[i];
      const mA = coaches[cA.coachId];
      if (!mA) continue;
      const mRivals = mA.rivalries ?? [];
      for (let k = 1; k <= 2; k++) {
        const cB = topClubs[(i + k) % topClubs.length];
        if (!cB || cB.id === cA.id) continue;
        const mB = coaches[cB.coachId];
        if (!mB || mB.id === mA.id || mRivals.some((r) => r.rivalCoachId === mB.id)) continue;
        mRivals.push({
          rivalCoachId: mB.id,
          reason: `${league.shortName} Title & Tactical Duel`,
          intensity: i === 0 && k === 1 ? 'historic' : 'fierce',
          matchesPlayed: 0,
          wins: 0,
          draws: 0,
          losses: 0,
          formedSeason: seasonLabel,
        });
      }
      mA.rivalries = mRivals;
    }
  }

  // Build all National Teams & Call-Up baseline
  const careerMode = options?.careerMode ?? 'club';
  const userNationalTeamId = options?.userNationalTeamId;
  const nationalTeams = buildNationalTeams(players, coaches, userNationalTeamId, userCoachName, {
    age: options?.userCoachAge,
    nationality: options?.userCoachNationality,
    tacticalStyle: options?.userCoachStyle,
    preferredFormation: options?.userCoachFormation,
    stats: options?.userCoachStats,
  });
  const compFixtures = generateCompetitionFixtures(
    competitions,
    leagues,
    clubs,
    nationalTeams,
    seasonLabel,
    userClub.id,
    userNationalTeamId
  );
  fixtures.push(...compFixtures);

  const initialCallUps: InternationalCallUpRecord[] = [];
  if (userNationalTeamId && nationalTeams[userNationalTeamId]) {
    const nt = nationalTeams[userNationalTeamId];
    initialCallUps.push({
      id: `cu_init_${nt.code}`,
      date: startDate,
      season: seasonLabel,
      competitionName: 'International Squad Announcement',
      nationId: nt.id,
      nationCode: nt.code,
      nationName: nt.name,
      coachId: nt.coachId,
      coachName: coaches[nt.coachId]?.name ?? userCoachName,
      playerIds: nt.squadIds.slice(0, 23),
      userClubPlayerIds: nt.squadIds.filter((pid) => players[pid]?.clubId === userClub.id),
      isUserNationalTeam: true,
    });
  }

  // Seed pre-season Rivals TerraceTalk banter feed (Clubs, 91+ Superstars, Managers)
  const rivalrySeeds: { clubId?: string; cc?: string; rType: 'club' | 'player91' | 'manager'; author: string; handle: string; headline: string; body: string; likes: number; replies: { author: string; text: string }[] }[] = [
    {
      clubId: 'rma',
      cc: 'ES',
      rType: 'club',
      author: 'El Clásico Wire',
      handle: '@elclasicowire',
      headline: 'EL CLÁSICO WARM-UP: Real Madrid & Barcelona Fans Trade Early Title Shots',
      body: 'Bernabéu ultras and Camp Nou supporters are already circling the first derby date. With 91+ superstars on both wings, expect fireworks and tough tackles.',
      likes: 31420,
      replies: [
        { author: '@culevoice', text: 'Flick’s high line won’t blink once this season.' },
        { author: '@halamadrid99', text: 'Wait till Mbappé and Vinícius hit the transition.' },
      ],
    },
    {
      clubId: 'ars',
      cc: 'GB-ENG',
      rType: 'club',
      author: 'North London Terrace',
      handle: '@nld_banter',
      headline: 'North London Derby Brewing: Arsenal & Spurs Rivalry Heats Up Before Kickoff',
      body: 'Supporters across N5 and N17 are already debating midfields, high presses, and who picks up the first yellow card in the derby.',
      likes: 18240,
      replies: [
        { author: '@goonercentral', text: 'North London stays red — check the clean sheet chart.' },
        { author: '@spursy_not', text: 'Ange’s press is going to rattle you early.' },
      ],
    },
    {
      clubId: 'mci',
      cc: 'GB-ENG',
      rType: 'manager',
      author: 'Touchline Duel',
      handle: '@touchlineduel',
      headline: 'Tactical Mind Games: Pep Guardiola vs Arne Slot Title Feud Begins',
      body: 'Manchester City and Liverpool bosses traded pointed remarks about fixture congestion and pressing intensity ahead of the 2026/27 Premier League opener.',
      likes: 22910,
      replies: [
        { author: '@etihadblue', text: '4-1-4-1 positional control still sets the standard.' },
        { author: '@anfieldkop', text: 'Heavy tempo and counter-pressing breaks low blocks.' },
      ],
    },
    {
      clubId: 'int',
      cc: 'IT',
      rType: 'club',
      author: 'Curva Nord & Sud',
      handle: '@milanoderby',
      headline: 'Derby della Madonnina: Inter vs AC Milan Rivalry Ignites San Siro',
      body: 'Both halves of Milan expect a bruising, card-heavy battle as Inzaghi’s 3-5-2 clashes with Rossoneri counter-attackers.',
      likes: 15680,
      replies: [
        { author: '@nerazzurri20', text: 'Second star energy all season long.' },
      ],
    },
    {
      clubId: 'bay',
      cc: 'DE',
      rType: 'club',
      author: 'Der Klassiker Desk',
      handle: '@derklassiker',
      headline: 'Der Klassiker & Bundesliga Race: Bayern, Leverkusen & Dortmund Lock Horns',
      body: 'After tactical revolutions across Germany, supporters are counting down to the fiercest title race in a decade.',
      likes: 14120,
      replies: [
        { author: '@b04ultras', text: 'Xabi’s 3-4-3 still fears nobody in Munich.' },
      ],
    },
  ];
  rivalrySeeds.forEach((rv, i) => {
    socialFeed.unshift({
      id: `soc_riv_seed_${i}`,
      date: startDate,
      authorId: rv.clubId ?? 'press_rivalry',
      authorName: rv.author,
      authorHandle: rv.handle,
      authorType: 'fan',
      clubId: rv.clubId,
      countryCode: rv.cc,
      context: 'rivalry',
      rivalryType: rv.rType,
      headline: rv.headline,
      body: rv.body,
      sentiment: 'dramatic',
      likes: rv.likes,
      replies: rv.replies,
    });
  });

  if (elite91Plus.length >= 2) {
    socialFeed.unshift({
      id: 'soc_riv_91_clash',
      date: startDate,
      authorId: elite91Plus[0].id,
      authorName: 'Ballon d’Or Debate',
      authorHandle: '@bdordebate',
      authorType: 'pundit',
      clubId: elite91Plus[0].clubId ?? undefined,
      countryCode: elite91Plus[0].nationality,
      context: 'rivalry',
      rivalryType: 'player91',
      headline: `91+ SUPERRIVALRY: ${elite91Plus[0].name} (${elite91Plus[0].ovr}) vs ${elite91Plus[1].name} (${elite91Plus[1].ovr})`,
      body: `Fans are split ahead of the 2026/27 kick-off — only players rated 91+ enter the elite world rivalry bracket for the Ballon d’Or and Golden Boot.`,
      sentiment: 'dramatic',
      likes: 41200,
      replies: [
        { author: '@footballpulse', text: 'Every goal and MVP in head-to-head derbies counts double in the terrace!' },
      ],
    });
  }

  // Assign realistic League Prize Pools (Winner & Total Pool)
  leagues.forEach((lg) => {
    const baseWinner =
      lg.id === 'eng1' ? 195_000_000 :
      lg.id === 'esp1' ? 155_000_000 :
      lg.id === 'ger1' ? 128_000_000 :
      lg.id === 'ita1' ? 118_000_000 :
      lg.id === 'fra1' ? 98_000_000 :
      lg.tier === 1 ? (lg.confederation === 'UEFA' ? 52_000_000 : lg.id === 'bra1' ? 28_000_000 : lg.id === 'sau1' ? 35_000_000 : 12_000_000) :
      lg.tier === 2 ? 18_000_000 : 8_000_000;
    lg.prizePoolWinnerUsd = baseWinner;
    lg.prizePoolTotalUsd = Math.round(baseWinner * (lg.clubIds.length * 0.48));
  });

  // Ensure initial sponsor deals carry rich metadata
  Object.values(clubs).forEach((c) => {
    c.sponsors = (c.sponsors ?? []).map((s, idx) => ({
      ...s,
      category: s.category ?? (idx === 0 ? 'shirt' : idx === 1 ? 'sleeve' : 'stadium'),
      tier: s.tier ?? (c.reputation >= 85 ? 'title' : c.reputation >= 72 ? 'major' : 'regional'),
      bonusAmountUsd: s.bonusAmountUsd ?? Math.round(s.annualValueUsd * 0.25),
      signedSeason: s.signedSeason ?? seasonLabel,
    }));
  });

  return {
    version: 10,
    careerMode,
    userClubId: userClub.id,
    userNationalTeamId,
    userCoachName,
    userPersonalFundsUsd: options?.userPersonalFundsUsd ?? 500_000_000,
    userOwnedClubIds: [],
    isUserRetired: false,
    disciplineRules: {
      yellowBanThreshold: 5,
      doubleYellowBanMatches: 1,
      straightRedBanMatches: 2,
      autoExcludeSuspended: true,
      autoExcludeInjured: true,
    },
    settings: {
      offlineOnly: true, autoSaveEnabled: true, antiSackingEnabled: false, audioEnabled: true,
      theme: 'cleanDark', currency: 'USD', exchangeRates: { ...DEFAULT_EXCHANGE_RATES },
      youthGrowthMultiplier: 3.0, playerDeclineStartAge: 33, ballonDorBoostPct: 35,
      blockbusterThresholdUsd: 50_000_000, cameraMode: 'broadcast', matchSpeed: 1,
      currentDate: startDate, seasonLabel, seasonNumber: 1, editorUnlocked: true,
      editorPermanentlyClosed: false,
      lockEditorOnSeasonStart: true,
    },
    leagues, clubs, nationalTeams, internationalCallUps: initialCallUps,
    players, coaches, competitions, fixtures, socialFeed,
    awardsHistory,
    transferOffers: [],
    completedDeals,
    youthScoutBatches,
    retiredLegends,
    retirementAnnouncements,
    retiredCoachesHistory: [],
    urgentAlerts: [],
    lastRetirementBannerSeason: undefined,
    allTimeXIIds,
    monthEndXIIds: [],
    seasonEndXIIds,
  };
}
