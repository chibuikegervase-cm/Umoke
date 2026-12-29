export type CurrencyCode = 'NGN' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'SAR';

export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

export type FormationId =
  | '4-2-4'
  | '4-3-3'
  | '4-4-2'
  | '4-2-3-1'
  | '3-5-2'
  | '5-3-2'
  | '4-1-4-1'
  | '3-4-3'
  | '4-1-2-1-2'
  | '4-3-2-1'
  | '4-4-1-1'
  | '3-4-2-1'
  | '5-4-1'
  | '4-2-2-2';

export type TacticalStyle = 'balanced' | 'tikiTaka' | 'gegenpressing' | 'counterAttack' | 'parkTheBus';

export type PlayMode = 'simText' | 'sim2D' | 'manage3D' | 'keyActions3D' | 'playable3D';

export type ThemeMode = 'cleanDark' | 'cleanLight' | 'lightBlue';

export type HairStyle =
  | 'shortCrop'
  | 'buzz'
  | 'afro'
  | 'fade'
  | 'braids'
  | 'dreads'
  | 'ponytail'
  | 'mohawk'
  | 'curly'
  | 'slickBack'
  | 'bald';

export type FacialHair = 'none' | 'stubble' | 'beard' | 'goatee' | 'mustache';

export type BeadStyle = 'none' | 'goldBeads' | 'whiteBeads' | 'clubColorBeads' | 'mixedBeads';

export interface AvatarAppearance {
  skinTone: string;
  facePreset: number; // 0-5
  hairStyle: HairStyle;
  hairColor: string;
  beads: BeadStyle;
  facialHair: FacialHair;
  accessories: ('none' | 'headband' | 'wristTape' | 'captainArmband' | 'tintedVisor')[];
}

export interface PlayerAttributes {
  pac: number;
  sho: number;
  pas: number;
  def: number;
  phy: number;
  sta: number;
}

export interface PlayerSeasonStats {
  season: string;
  clubId: string;
  clubName?: string;
  competitionType: 'league' | 'cup' | 'continental' | 'international' | 'all';
  appearances: number;
  starts: number;
  minutes: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  goalsConceded: number;
  yellowCards: number;
  redCards: number;
  mvps: number;
  avgRating: number;
}

export interface PlayerCareerTotals {
  totalAppearances: number;
  totalStarts: number;
  totalMinutes: number;
  totalGoals: number;
  totalAssists: number;
  totalCleanSheets: number;
  totalGoalsConceded: number;
  totalMvps: number;
  careerAvgRating: number;
  trophiesCount: number;
  awardsCount: number;
}

export interface FamilyLineage {
  parentPlayerId: string;
  parentName: string;
  parentNationality: string;
  parentPeakOvr: number;
  parentClubs: string[];
  parentAwards: string[];
  isAcademyLegacyKid: true;
}

export interface TransferHistoryEntry {
  season: string;
  date: string;
  fromClubId: string | null;
  toClubId: string | null;
  feeUsd: number;
  type: 'transfer' | 'free' | 'loan' | 'release' | 'youthPromotion' | 'retirement';
}

export interface LoanInfo {
  fromClubId: string;
  toClubId: string;
  endDate: string;
  buyOptionUsd?: number;
}

export type PlayerPersonality = 'Loyal' | 'Ambitious' | 'Mercenary' | 'TrophyHunter' | 'ClubLegend' | 'Rebellious';

export interface PlayerMind {
  personality: PlayerPersonality;
  loyalty: number; // 0-100
  ambition: number; // 0-100
  greed: number; // 0-100
  trophyHunger: number; // 0-100
  wantsTransfer: boolean;
  demandReason?: string;
  currentThought: string;
}

export interface PlayerRivalry {
  rivalPlayerId: string;
  reason: string;
  intensity: 'heated' | 'fierce' | 'historic';
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsScored: number;
  assistsRegistered: number;
  formedSeason: string;
}

export interface ManagerRivalry {
  rivalCoachId: string;
  reason: string;
  intensity: 'heated' | 'fierce' | 'historic';
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  formedSeason: string;
}

export interface Player {
  id: string;
  name: string;
  age: number;
  birthMonthDay?: string; // 'MM-DD'
  lastAgedSeason?: string;
  nationality: string; // ISO code e.g. 'GB-ENG', 'NG', 'ES', 'BR'
  pos: Position;
  squadNumber: number;
  ovr: number;
  peakOvr: number;
  potentialOvr: number;
  growthRate: number;
  declineStartAge: number; // default 33
  declineRate: number;
  stats: PlayerAttributes;
  avatar: AvatarAppearance;
  mind?: PlayerMind;
  lineage?: FamilyLineage;
  clubId: string | null; // null = free agent
  isYouth: boolean;
  morale: number; // 0-100
  sharpness: number; // 0-100
  minutesPlayedSeason: number;
  expectedPlayingTime: 'star' | 'starter' | 'rotation' | 'prospect';
  unhappyForGameTime: boolean;
  preferredClubs: string[];
  dislikedClubs: string[];
  rivalries?: PlayerRivalry[]; // strictly OVR >= 91 players only
  agentId: string;
  wage: number; // weekly USD
  value: number; // USD
  ballonDorBoostMultiplier: number;
  contractYears: number;
  loanInfo?: LoanInfo;
  transferRequest?: TransferRequest;
  injuryDays: number;
  injuryReason?: string;
  suspendedMatches?: number;
  yellowCardAccumulation?: number;
  suspensionReason?: string;
  suspendedCompetition?: string;
  yellowCardsByComp?: Record<string, number>;
  suspensionsByComp?: Record<string, { matches: number; reason: string; compName: string }>;
  retirementAge: number; // 33-35
  retirementAnnouncedSeason?: string;
  isRetired: boolean;
  retiredSeason?: string;
  becameCoachId?: string;
  boughtClubId?: string;
  internationalCaps: number;
  internationalGoals: number;
  seasonStats: PlayerSeasonStats[];
  careerTotals: PlayerCareerTotals;
  transferHistory: TransferHistoryEntry[];
  awards: string[];
  trophies?: TrophyRecord[];
  achievements: string[];
  // Dynamic ranking movement trackers
  prevPerformanceRank?: number;
  prevRatingRank?: number;
  prevOvr?: number;
  performanceScore?: number;
  // Current season fast accumulators
  currentSeason: PlayerSeasonStats;
}

export interface LiveMatchCardEvent {
  minute: number;
  clubId: string;
  playerId: string;
  playerName: string;
  type: 'yellow' | 'red';
  secondYellow?: boolean;
}

export interface ScoutFilterOptions {
  countryCode?: string; // ISO code or 'ALL'
  position?: Position | 'ALL';
}

export interface YouthScoutBatch {
  clubId: string;
  generatedDate: string;
  academyValue: number;
  academyReputation: number;
  filterCountry?: string;
  filterPosition?: Position | 'ALL';
  prospects: Player[]; // strictly max 8
}

export type TrophySilhouette =
  | 'chalice'
  | 'amphora'
  | 'shield'
  | 'globe'
  | 'saladDish'
  | 'obelisks'
  | 'crown'
  | 'star'
  | 'glove'
  | 'boot'
  | 'clipboard'
  | 'medal';

export type TrophyMetal = 'gold' | 'silver' | 'platinum' | 'roseGold' | 'bronze';

export interface TrophyDefinition {
  id: string;
  code: string;
  name: string;
  scope: 'domesticLeague' | 'domesticCup' | 'superCup' | 'continental' | 'international' | 'individual';
  tier: 1 | 2 | 0;
  silhouette: TrophySilhouette;
  metal: TrophyMetal;
  ribbonColors: [string, string];
  engraving: string;
}

export interface AwardDefinition {
  id: string;
  code: string;
  name: string;
  cadence: 'match' | 'weekly' | 'monthly' | 'annual' | 'allTime';
  tier: 1 | 2 | 0;
  trophyAssetId: string;
  criteria: string;
  valueBoostPct?: number;
  metal: TrophyMetal;
}

export interface ClubHistoryEntry {
  season: string;
  leagueId: string;
  tier: 1 | 2;
  position: number;
  points: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  notableEvents: string[];
  recordTransferIn?: { playerName: string; feeUsd: number };
  recordTransferOut?: { playerName: string; feeUsd: number };
}

export interface TrophyRecord {
  id: string;
  trophyId: string;
  season: string;
  competition: string;
  clubId: string;
  title: string;
  tier: 1 | 2 | 0;
}

export interface Coach {
  id: string;
  name: string;
  age: number;
  retirementAge: number;
  isRetired?: boolean;
  retiredSeason?: string;
  nationality: string;
  clubId: string | null;
  nationalTeamId?: string | null;
  reputation: number; // 1-100
  tacticalStyle: 'Gegenpress' | 'Tiki-Taka' | 'Counter-Attack' | 'Direct' | 'Wing Play' | 'Catenaccio';
  preferredFormation: FormationId;
  stats: {
    coaching: number;
    tactics: number;
    manManagement: number;
    youthDev: number;
  };
  boardConfidence: number; // 0-100
  isFormerPlayer: boolean;
  formerPlayerId?: string;
  bio?: string;
  pastClubs: { clubId: string; clubName: string; fromSeason: string; toSeason: string }[];
  trophies: string[];
  awards: string[];
  rivalries?: ManagerRivalry[];
  status: 'active' | 'freeAgent' | 'sacked' | 'retired';
}

export interface SeasonKit {
  season: string;
  homePrimary: string;
  homeSecondary: string;
  homePattern: 'solid' | 'stripes' | 'hoops' | 'halves' | 'sash' | 'chevron';
  awayPrimary: string;
  awaySecondary: string;
  awayPattern: 'solid' | 'stripes' | 'hoops' | 'halves' | 'sash' | 'chevron';
  gkColor: string;
  sponsorName: string;
}

export interface SponsorDeal {
  id: string;
  name: string;
  category?: 'shirt' | 'sleeve' | 'stadium' | 'training';
  tier?: 'title' | 'major' | 'regional';
  annualValueUsd: number;
  bonusAmountUsd?: number;
  yearsRemaining: number;
  bonusCondition: string;
  signedSeason?: string;
}

export interface StadiumInfo {
  name: string;
  capacity: number;
  level: 1 | 2 | 3 | 4 | 5;
  roofType: 'open' | 'partial' | 'full' | 'dome';
  pitchCondition: number;
  upgradeCostUsd: number;
}

export interface YouthAcademyInfo {
  level: 1 | 2 | 3 | 4 | 5;
  value: number; // USD valuation affecting 75+ scout odds
  reputation: number; // 1-100
  growthSpeedMultiplier: number;
  scoutingPoolLimit: 8;
  minScoutOvr: number; // 75 when value/rep high
  legacyKidChance: number; // 0-1
  youthCoachQuality: number; // 1-100
}

export interface ClubRoles {
  captainId?: string;
  viceCaptainId?: string;
  penaltyTakerId?: string;
  freeKickTakerId?: string;
  cornerTakerId?: string;
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  leagueId: string;
  countryCode: string;
  tier: 1 | 2;
  relegationSpots: number;
  crestShape: 'shield' | 'circle' | 'diamond' | 'banner' | 'modern' | 'hexagon';
  crestPattern: 'stripes' | 'halves' | 'quartered' | 'sash' | 'chevron' | 'solid';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  customLogoDataUri?: string;
  seasonKits: SeasonKit;
  sponsors: SponsorDeal[];
  stadium: StadiumInfo;
  youthAcademy: YouthAcademyInfo;
  staff: { role: string; name: string; rating: number }[];
  budget: number; // USD
  wageCap: number; // weekly USD
  reputation: number; // 1-100
  coefficients: number;
  rivals: string[]; // clubIds
  tacticId: FormationId;
  tacticMentality: 'defensive' | 'balanced' | 'attacking' | 'allOut';
  tacticalStyle?: TacticalStyle;
  pressingIntensity: number; // 1-100
  coachId: string;
  ownerName: string;
  ownerIsFormerPlayer?: boolean;
  formerPlayerOwnerId?: string;
  userOwned?: boolean;
  rosterIds: string[];
  youthIds: string[];
  lineupIds: string[]; // 11 starter IDs
  roles?: ClubRoles;
  trophies: TrophyRecord[];
  history: ClubHistoryEntry[];
  transferHistory: TransferHistoryEntry[];
  boardConfidence: number;
}

export interface League {
  id: string;
  name: string;
  shortName: string;
  countryCode: string;
  confederation: 'UEFA' | 'CAF' | 'CONMEBOL' | 'AFC' | 'CONCACAF';
  tier: 1 | 2;
  clubIds: string[];
  promotionSpots: number;
  championsLeagueSpots: number; // 4 UCL slots for ALL European Tier 1 leagues
  europaLeagueSpots: number; // 3 UEL slots for ALL European Tier 1 leagues
  conferenceLeagueSpots: number; // 3 UECL slots for ALL European Tier 1 leagues
  continentalSpots: number;
  playoffSpots: number;
  relegationSpots: number;
  coefficient: number;
  trophyId: string;
  customLogoDataUri?: string;
  prizePoolWinnerUsd?: number;
  prizePoolTotalUsd?: number;
  currentRound: number;
  totalRounds: number;
  table: LeagueTableRow[];
}

export interface LeagueTableRow {
  clubId: string;
  countryCode: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
  zone:
    | 'champion'
    | 'championsLeague'
    | 'europaLeague'
    | 'conferenceLeague'
    | 'continental'
    | 'playoff'
    | 'safe'
    | 'relegation';
}

export interface MatchEvent {
  minute: number;
  type: 'goal' | 'assist' | 'yellow' | 'red' | 'save' | 'post' | 'sub' | 'injury' | 'mvp';
  clubId: string;
  playerId: string;
  playerName: string;
  secondaryPlayerId?: string;
  secondaryPlayerName?: string;
  description: string;
}

export interface MatchHighlight3D {
  minute: number;
  type: 'goal' | 'chance' | 'save' | 'penalty';
  attackingClubId: string;
  shooterId: string;
  startX: number;
  startZ: number;
  targetY: number;
  targetZ: number;
  scored: boolean;
}

export interface Match {
  id: string;
  date: string;
  season: string;
  leagueId?: string;
  competitionId?: string;
  competitionName: string;
  competitionType: 'league' | 'cup' | 'superCup' | 'continental' | 'international';
  stageLabel?: string;
  isInternational?: boolean;
  homeId: string;
  awayId: string;
  homeFlagCode?: string;
  awayFlagCode?: string;
  round: number;
  neutralVenue?: string;
  neutralVenueCapacity?: number;
  played: boolean;
  playMode?: PlayMode;
  homeGoals: number;
  awayGoals: number;
  mvpPlayerId?: string;
  events: MatchEvent[];
  stats: {
    homePossession: number;
    homeShots: number;
    awayShots: number;
    homeOnTarget: number;
    awayOnTarget: number;
    homeCorners: number;
    awayCorners: number;
    homeFouls: number;
    awayFouls: number;
  };
  highlights3D: MatchHighlight3D[];
}

export type SocialContext =
  | 'preMatch'
  | 'postMatch'
  | 'transfer'
  | 'blockbusterTransfer'
  | 'mvp'
  | 'appointment'
  | 'signing'
  | 'release'
  | 'sacking'
  | 'award'
  | 'retirement'
  | 'retirementAnnouncement'
  | 'callUp'
  | 'sponsor'
  | 'stadiumUpgrade'
  | 'academyUpgrade'
  | 'youthBreakthrough'
  | 'legacyKidIntake'
  | 'hairChange'
  | 'kitReveal'
  | 'takeover'
  | 'rivalry'
  | 'newspaper';

export interface SocialPost {
  id: string;
  date: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorType: 'journalist' | 'club' | 'player' | 'coach' | 'fan' | 'league' | 'pundit' | 'newspaper';
  clubId?: string;
  countryCode?: string;
  context: SocialContext;
  rivalryType?: 'club' | 'player91' | 'manager';
  headline: string;
  body: string;
  feeUsdEquiv?: number;
  sentiment: 'positive' | 'neutral' | 'dramatic' | 'warning';
  likes: number;
  replies: { author: string; text: string }[];
  likedByUser?: boolean;
}

export interface Top30Entry {
  rank: number;
  playerId?: string;
  playerName: string;
  clubId?: string;
  clubName: string;
  nationality: string;
  score: number;
  statSummary: string;
}

export interface AwardRecord {
  id: string;
  awardId: string;
  season: string;
  month?: string;
  week?: number;
  competition?: string;
  type:
    | 'ballonDor'
    | 'managerYear'
    | 'goldenBoot'
    | 'goldenGlove'
    | 'goldenBoy'
    | 'bestXI'
    | 'playmaker'
    | 'leagueScorer'
    | 'leagueAssister'
    | 'leagueMvp'
    | 'leagueGk'
    | 'compScorer'
    | 'compAssister'
    | 'compMvp'
    | 'compGk'
    | 'potm'
    | 'potw'
    | 'mvp'
    | 'monthXI'
    | 'seasonXI'
    | 'allTimeXI'
    | 'tierAward';
  title: string;
  winnerIds: string[];
  winnerNames: string[];
  clubIds: string[];
  statsSnapshot: string;
  metal: TrophyMetal;
  valueBoostPct?: number;
  isHistorical?: boolean;
  top30?: Top30Entry[];
}

export type CompetitionCategory =
  | 'uefaClub'
  | 'continentalClub'
  | 'superCup'
  | 'clubWorldCup'
  | 'domesticCup'
  | 'domesticSuperCup'
  | 'nationalTeam';

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  endDate?: string;
  type: 'uefa' | 'intlBreak' | 'transferWindow' | 'cupFinal' | 'awards' | 'tournament';
  title: string;
  detail: string;
}

export interface CompetitionHistoryEntry {
  season: string;
  winnerId?: string;
  winnerName: string;
  runnerUpId?: string;
  runnerUpName: string;
  score: string;
  venue: string;
  attendance?: string;
  mvp?: string;
  matchSummary?: string;
  topScorer?: string;
  topAssister?: string;
  bestPlayer?: string;
  bestGk?: string;
  isHistorical?: boolean;
}

export interface CompetitionMatchDetail {
  id: string;
  round: string;
  date: string;
  homeId?: string;
  homeName: string;
  awayId?: string;
  awayName: string;
  homeGoals: number;
  awayGoals: number;
  venue: string;
  attendance: string;
  mvpName: string;
  mvpPlayerId?: string;
  highlights: string[];
}

export interface CompetitionLeader {
  playerId?: string;
  playerName: string;
  clubId?: string;
  clubName: string;
  nationality: string;
  value: number;
  apps: number;
  note?: string;
}

export interface CompetitionLeaders {
  topScorers: CompetitionLeader[];
  topAssists: CompetitionLeader[];
  topRatings: CompetitionLeader[];
  topCleanSheets: CompetitionLeader[];
  goalsConceded: CompetitionLeader[];
  topMvps?: CompetitionLeader[];
}

export interface UefaLeaguePhaseRow {
  clubId: string;
  clubName: string;
  countryCode: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gd: number;
  points: number;
  status: 'r16' | 'playoff' | 'eliminated';
}

export interface KnockoutTie {
  round: 'Playoffs' | 'Round of 16' | 'Quarter-Finals' | 'Semi-Finals' | 'Final';
  homeId?: string;
  homeName: string;
  awayId?: string;
  awayName: string;
  score: string;
  winnerName: string;
}

export interface CompetitionPrizeStructure {
  winnerUsd: number;
  runnerUpUsd: number;
  semiFinalistUsd: number;
  participationUsd: number;
}

export interface CompetitionRecord {
  id: string;
  name: string;
  shortName: string;
  category: CompetitionCategory;
  confederation: 'UEFA' | 'FIFA' | 'CAF' | 'CONMEBOL' | 'CONCACAF' | 'AFC';
  countryCode?: string;
  trophyId: string;
  customLogoDataUri?: string;
  teamCount: number;
  slotsPerLeague?: { ucl?: number; uel?: number; uecl?: number };
  prizeMoney?: CompetitionPrizeStructure;
  cycleIntervalYears?: number;
  dueStartYears?: number[];
  nextDueSeason?: string;
  formatSummary: string;
  rules: string[];
  history: CompetitionHistoryEntry[];
  recentMatches?: CompetitionMatchDetail[];
  leaders?: CompetitionLeaders;
  liveTable?: UefaLeaguePhaseRow[];
  knockoutStage?: KnockoutTie[];
  lastWinnerClubId?: string;
  lastRunnerUpClubId?: string;
}

export interface TransferRequest {
  active: boolean;
  requestedDate: string;
  reason: string;
  interestedClubId?: string;
  proposedFeeUsd?: number;
  proposedWage?: number;
}

export interface TransferOffer {
  id: string;
  date: string;
  playerId: string;
  fromClubId: string;
  toClubId: string;
  feeUsd: number;
  wageOffered: number;
  type: 'permanent' | 'loan';
  buyOptionUsd?: number;
  status: 'pending' | 'accepted' | 'rejected' | 'countered' | 'refusedByPlayer';
  note?: string;
}

export interface UrgentAlert {
  id: string;
  title: string;
  body: string;
  type:
    | 'transfer'
    | 'retirement'
    | 'award'
    | 'legacyKid'
    | 'sacking'
    | 'injury'
    | 'discipline'
    | 'board'
    | 'deadline'
    | 'contract'
    | 'youthPromotion'
    | 'stadium'
    | 'prizeMoney'
    | 'sponsor'
    | 'international';
  date: string;
  relatedId?: string;
}

export interface GameSettings {
  offlineOnly: true;
  autoSaveEnabled: boolean;
  antiSackingEnabled: boolean;
  audioEnabled: boolean;
  theme: ThemeMode;
  currency: CurrencyCode;
  exchangeRates: Record<CurrencyCode, number>;
  youthGrowthMultiplier: number; // default 3.0
  playerDeclineStartAge: number; // default 33
  ballonDorBoostPct: number; // default 35
  blockbusterThresholdUsd: number; // 50_000_000
  cameraMode: 'broadcast' | 'tactical' | 'behindPlayer' | 'sideline';
  matchSpeed: 1 | 2 | 4;
  currentDate: string; // ISO YYYY-MM-DD
  seasonLabel: string; // e.g. '2026/27'
  seasonNumber: number;
  editorUnlocked: boolean;
  editorPermanentlyClosed?: boolean;
  lockEditorOnSeasonStart?: boolean;
}

export interface CompletedDeal {
  id: string;
  date: string;
  season: string;
  playerId: string;
  playerName: string;
  nationality: string;
  ovr: number;
  fromClubId: string | null;
  fromClubName: string;
  toClubId: string | null;
  toClubName: string;
  feeUsd: number;
  type: 'permanent' | 'loan' | 'free' | 'release' | 'refused' | 'youthPromotion';
  note?: string;
}

export interface NationalTeamProfile {
  id: string;
  code: string;
  name: string;
  confederation: 'UEFA' | 'CAF' | 'CONMEBOL' | 'AFC' | 'CONCACAF' | 'FIFA';
  coachId: string;
  tacticId: FormationId;
  tacticMentality: 'defensive' | 'balanced' | 'attacking' | 'allOut';
  tacticalStyle?: TacticalStyle;
  reputation: number;
  fifaRanking: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  squadIds: string[];
  lineupIds: string[];
  trophies: TrophyRecord[];
}

export interface InternationalCallUpRecord {
  id: string;
  date: string;
  season: string;
  competitionName: string;
  nationId: string;
  nationCode: string;
  nationName: string;
  coachId: string;
  coachName: string;
  playerIds: string[];
  userClubPlayerIds: string[];
  isUserNationalTeam?: boolean;
}

export interface RetiredCareerSummary {
  seasonsManaged: number;
  retiredDate: string;
  retiredSeason: string;
  clubsOwned: number;
  trophiesWon: number;
  clubsManaged: string[];
  careerEarningsUsd: number;
}

export interface DisciplineRules {
  yellowBanThreshold: number;
  doubleYellowBanMatches: number;
  straightRedBanMatches: number;
  autoExcludeSuspended: boolean;
  autoExcludeInjured: boolean;
}

export interface CompetitionCardRules {
  competitionType: Match['competitionType'];
  label: string;
  yellowBanThreshold: number;
  doubleYellowBanMatches: number;
  straightRedBanMatches: number;
  resetNote: string;
}

export interface GameState {
  version: number;
  careerMode?: 'club' | 'nationalTeam' | 'dual';
  userClubId: string;
  userNationalTeamId?: string;
  userCoachName: string;
  userPersonalFundsUsd?: number;
  userOwnedClubIds?: string[];
  isUserRetired?: boolean;
  retiredCareerSummary?: RetiredCareerSummary;
  disciplineRules?: DisciplineRules;
  settings: GameSettings;
  leagues: League[];
  clubs: Record<string, Club>;
  nationalTeams?: Record<string, NationalTeamProfile>;
  internationalCallUps?: InternationalCallUpRecord[];
  players: Record<string, Player>;
  coaches: Record<string, Coach>;
  competitions: CompetitionRecord[];
  fixtures: Match[];
  socialFeed: SocialPost[];
  awardsHistory: AwardRecord[];
  transferOffers: TransferOffer[];
  completedDeals: CompletedDeal[];
  youthScoutBatches: Record<string, YouthScoutBatch>;
  retiredLegends: string[]; // playerIds
  retirementAnnouncements: { season: string; playerId: string; clubId: string; becameCoach: boolean; coachId?: string }[];
  retiredCoachesHistory: { season: string; coachId: string; coachName: string; nationality: string; lastClubName: string; trophiesCount: number }[];
  urgentAlerts: UrgentAlert[];
  lastRetirementBannerSeason?: string;
  allTimeXIIds: string[];
  monthEndXIIds: string[];
  seasonEndXIIds: string[];
}

export interface SaveSlotMeta {
  slotId: string;
  label: string;
  clubName: string;
  clubId?: string;
  coachName?: string;
  trophiesCount?: number;
  isRetired?: boolean;
  careerMode?: string;
  seasonLabel: string;
  currentDate: string;
  savedAt: string;
  sizeBytes: number;
}
