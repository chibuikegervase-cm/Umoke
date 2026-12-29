import type {
  AvatarAppearance,
  AwardRecord,
  Club,
  Coach,
  CompetitionCardRules,
  FormationId,
  GameState,
  InternationalCallUpRecord,
  League,
  LiveMatchCardEvent,
  Match,
  MatchEvent,
  MatchHighlight3D,
  NationalTeamProfile,
  Player,
  PlayerAttributes,
  PlayerPersonality,
  PlayMode,
  Position,
  ScoutFilterOptions,
  SocialPost,
  TacticalStyle,
  Top30Entry,
  TransferOffer,
} from '../types/game';
import { FORMATIONS, TACTICAL_STYLES } from './formations';
import {
  buildCompetitionDetails,
  buildNationalTeamDetails,
  buildNationalTeams,
  calcPlayerValue,
  calcWeeklyWage,
  createTargetedYouthProspect,
  createYouthScoutBatch,
  deterministicBirthMD,
  generateCompetitionFixtures,
} from '../data/worldSeed';
import {
  getNextDueSeasonLabel,
  isInternationalCompetitionDue,
  NATIONAL_TEAMS_BY_CONFED,
  pickRandomFinalStadium,
  SPONSOR_OFFERS_CATALOG,
} from '../data/competitionsSeed';
import { COUNTRY_NAMES } from '../assets/offline/flags';
import { isBlockbusterUsd } from './currency';

export const DEFAULT_DISCIPLINE_RULES = {
  yellowBanThreshold: 5,
  doubleYellowBanMatches: 1,
  straightRedBanMatches: 3,
  autoExcludeSuspended: true,
  autoExcludeInjured: true,
};

export function getDisciplineRules(state: GameState) {
  return state.disciplineRules ?? DEFAULT_DISCIPLINE_RULES;
}

export function getCompetitionCardRules(
  competitionType: Match['competitionType'],
  competitionName?: string
): CompetitionCardRules {
  switch (competitionType) {
    case 'continental':
      return {
        competitionType,
        label: competitionName || 'Continental Cup',
        yellowBanThreshold: 3,
        doubleYellowBanMatches: 1,
        straightRedBanMatches: 2,
        resetNote: 'Yellow card tally resets before the Semi-Finals.',
      };
    case 'cup':
      return {
        competitionType,
        label: competitionName || 'Domestic Cup',
        yellowBanThreshold: 2,
        doubleYellowBanMatches: 1,
        straightRedBanMatches: 3,
        resetNote: 'Yellow cards clear after the Quarter-Finals.',
      };
    case 'superCup':
      return {
        competitionType,
        label: competitionName || 'Super Cup',
        yellowBanThreshold: 2,
        doubleYellowBanMatches: 1,
        straightRedBanMatches: 2,
        resetNote: 'Single-tie disciplinary rules apply.',
      };
    case 'international':
      return {
        competitionType,
        label: competitionName || 'International Tournament',
        yellowBanThreshold: 2,
        doubleYellowBanMatches: 1,
        straightRedBanMatches: 2,
        resetNote: 'Single yellow cards reset after the Quarter-Finals.',
      };
    case 'league':
    default:
      return {
        competitionType: 'league',
        label: competitionName || 'Domestic League',
        yellowBanThreshold: 5,
        doubleYellowBanMatches: 1,
        straightRedBanMatches: 3,
        resetNote: '5 yellows = 1-match ban; tally resets on ban.',
      };
  }
}

function syncPlayerSuspensionSummary(p: Player): void {
  const byComp = p.suspensionsByComp;
  if (byComp) {
    let bestMatches = 0;
    let bestReason: string | undefined;
    let bestComp: string | undefined;
    for (const key of Object.keys(byComp)) {
      const entry = byComp[key];
      if (!entry || entry.matches <= 0) {
        delete byComp[key];
        continue;
      }
      if (entry.matches > bestMatches) {
        bestMatches = entry.matches;
        bestReason = entry.reason;
        bestComp = entry.compName;
      }
    }
    p.suspendedMatches = bestMatches;
    p.suspensionReason = bestMatches > 0 ? bestReason : undefined;
    p.suspendedCompetition = bestMatches > 0 ? bestComp : undefined;
  }
}

export function isPlayerBannedForCompetition(p: Player, competitionType: Match['competitionType']): boolean {
  const compBan = p.suspensionsByComp?.[competitionType];
  if (compBan && compBan.matches > 0) return true;
  if (!p.suspensionsByComp || Object.keys(p.suspensionsByComp).length === 0) {
    return (p.suspendedMatches ?? 0) > 0;
  }
  return false;
}

export function getPlayerBanLabelForComp(
  p: Player,
  competitionType: Match['competitionType']
): { matches: number; reason: string; compName: string } | null {
  const compBan = p.suspensionsByComp?.[competitionType];
  if (compBan && compBan.matches > 0) return compBan;
  if ((p.suspendedMatches ?? 0) > 0 && (!p.suspensionsByComp || Object.keys(p.suspensionsByComp).length === 0)) {
    return {
      matches: p.suspendedMatches ?? 1,
      reason: p.suspensionReason ?? 'Suspension',
      compName: p.suspendedCompetition ?? 'All Competitions',
    };
  }
  return null;
}

export interface BannedPlayerRecord {
  player: Player;
  club?: Club;
  matches: number;
  reason: string;
  compName: string;
  compType: string;
  yellowsInComp: number;
}

export function getBannedPlayersList(
  state: GameState,
  opts?: { clubId?: string; limit?: number }
): BannedPlayerRecord[] {
  const results: BannedPlayerRecord[] = [];
  for (const p of Object.values(state.players)) {
    if (p.isRetired) continue;
    if (opts?.clubId && p.clubId !== opts.clubId) continue;
    const club = p.clubId ? state.clubs[p.clubId] : undefined;
    if (p.suspensionsByComp && Object.keys(p.suspensionsByComp).length > 0) {
      for (const [compType, entry] of Object.entries(p.suspensionsByComp)) {
        if (!entry || entry.matches <= 0) continue;
        results.push({
          player: p,
          club,
          matches: entry.matches,
          reason: entry.reason,
          compName: entry.compName,
          compType,
          yellowsInComp: p.yellowCardsByComp?.[compType] ?? p.yellowCardAccumulation ?? 0,
        });
      }
    } else if ((p.suspendedMatches ?? 0) > 0) {
      results.push({
        player: p,
        club,
        matches: p.suspendedMatches ?? 1,
        reason: p.suspensionReason ?? 'Suspension',
        compName: p.suspendedCompetition ?? 'League',
        compType: 'league',
        yellowsInComp: p.yellowCardAccumulation ?? 0,
      });
    }
  }
  results.sort((a, b) => b.matches - a.matches || b.player.ovr - a.player.ovr);
  return opts?.limit ? results.slice(0, opts.limit) : results;
}

export function isPlayerAvailableForMatch(p: Player): { available: boolean; reason?: string } {
  if (p.isRetired) return { available: false, reason: 'Retired' };
  if ((p.suspendedMatches ?? 0) > 0) {
    return {
      available: false,
      reason: `Suspended (${p.suspendedMatches}m${p.suspendedCompetition ? ` · ${p.suspendedCompetition}` : ''}${p.suspensionReason ? ` · ${p.suspensionReason}` : ''})`,
    };
  }
  if ((p.injuryDays ?? 0) > 0) {
    return {
      available: false,
      reason: `Injured (${p.injuryDays}d${p.injuryReason ? ` · ${p.injuryReason}` : ''})`,
    };
  }
  return { available: true };
}

export function getPlayerBirthMonthDay(player: Player): string {
  return player.birthMonthDay || deterministicBirthMD(player.id);
}

export function hasSeasonStarted(state: GameState): boolean {
  if (state.settings.seasonNumber > 1) return true;
  if (state.fixtures.some((f) => f.played)) return true;
  const startYear = state.settings.seasonLabel.slice(0, 4);
  return state.settings.currentDate > `${startYear}-08-01`;
}

export function lockEditorPermanentlyIfStarted(state: GameState): void {
  if (state.settings.editorPermanentlyClosed || hasSeasonStarted(state)) {
    state.settings.editorPermanentlyClosed = true;
    state.settings.editorUnlocked = false;
  }
}

export function isEditorLocked(state: GameState): boolean {
  if (state.settings.editorPermanentlyClosed || !state.settings.editorUnlocked) return true;
  if (hasSeasonStarted(state)) {
    state.settings.editorPermanentlyClosed = true;
    state.settings.editorUnlocked = false;
    return true;
  }
  return false;
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(Date.parse(isoDate) + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function nextSeasonLabel(current: string): string {
  const y = parseInt(current.slice(0, 4), 10) + 1;
  return `${y}/${String(y + 1).slice(2)}`;
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e5).toString(36)}`;
}

function pushSocial(state: GameState, post: Omit<SocialPost, 'id' | 'likes' | 'replies'> & { likes?: number; replies?: SocialPost['replies'] }): void {
  state.socialFeed.unshift({
    id: uid('soc'),
    likes: post.likes ?? Math.floor(800 + Math.random() * 14000),
    replies: post.replies ?? [],
    ...post,
  });
  if (state.socialFeed.length > 180) state.socialFeed.length = 180;
}

export function recalcLeagueTable(league: League, clubs: Record<string, Club>): void {
  league.table.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.gd !== a.gd) return b.gd - a.gd;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return (clubs[a.clubId]?.name ?? '').localeCompare(clubs[b.clubId]?.name ?? '');
  });
  const total = league.table.length;
  league.table.forEach((row, idx) => {
    if (idx === 0) row.zone = 'champion';
    else if (league.tier === 1 && league.championsLeagueSpots > 0 && idx < league.championsLeagueSpots) row.zone = 'championsLeague';
    else if (league.tier === 1 && league.europaLeagueSpots > 0 && idx < league.championsLeagueSpots + league.europaLeagueSpots) row.zone = 'europaLeague';
    else if (league.tier === 1 && league.conferenceLeagueSpots > 0 && idx < league.championsLeagueSpots + league.europaLeagueSpots + league.conferenceLeagueSpots) row.zone = 'conferenceLeague';
    else if (league.tier === 2 && idx < league.promotionSpots) row.zone = 'continental';
    else if (league.tier === 2 && idx < league.promotionSpots + league.playoffSpots) row.zone = 'playoff';
    else if (league.tier === 1 && idx < league.continentalSpots) row.zone = 'continental';
    else if (idx >= total - league.relegationSpots) row.zone = 'relegation';
    else row.zone = 'safe';
  });
}

export function getLiveTop30(
  state: GameState,
  category: 'ballonDor' | 'goldenBoot' | 'goldenGlove' | 'playmaker'
): Top30Entry[] {
  const pool = Object.values(state.players).filter((p) => !p.isRetired && p.clubId && state.clubs[p.clubId]);
  const filtered = category === 'goldenGlove' ? pool.filter((p) => p.pos === 'GK') : pool;
  const hasPlayed = filtered.some((p) => p.currentSeason.appearances > 0);

  const scoreOf = (p: Player): number => {
    if (category === 'goldenBoot') return hasPlayed ? p.currentSeason.goals : p.ovr * 0.4 + p.stats.sho * 0.6;
    if (category === 'goldenGlove') return hasPlayed ? p.currentSeason.cleanSheets * 10 - p.currentSeason.goalsConceded * 0.3 : p.ovr + p.stats.def * 0.3;
    if (category === 'playmaker') return hasPlayed ? p.currentSeason.assists : p.ovr * 0.4 + p.stats.pas * 0.6;
    return hasPlayed
      ? p.currentSeason.avgRating * 10 + p.currentSeason.goals * 0.9 + p.currentSeason.assists * 0.7 + (p.pos === 'GK' ? p.currentSeason.cleanSheets * 0.9 : 0)
      : p.ovr * 1.15 + p.peakOvr * 0.1;
  };

  return [...filtered]
    .sort((a, b) => scoreOf(b) - scoreOf(a))
    .slice(0, 30)
    .map((p, idx) => {
      const club = p.clubId ? state.clubs[p.clubId] : undefined;
      const summary =
        category === 'goldenBoot'
          ? hasPlayed
            ? `${p.currentSeason.goals}G · ${p.currentSeason.appearances} Apps`
            : `OVR ${p.ovr} · SHO ${p.stats.sho}`
          : category === 'goldenGlove'
          ? hasPlayed
            ? `${p.currentSeason.cleanSheets} CS · ${p.currentSeason.goalsConceded} GA`
            : `OVR ${p.ovr} · DEF ${p.stats.def}`
          : category === 'playmaker'
          ? hasPlayed
            ? `${p.currentSeason.assists}A · ${p.currentSeason.appearances} Apps`
            : `OVR ${p.ovr} · PAS ${p.stats.pas}`
          : hasPlayed
          ? `${p.currentSeason.goals}G ${p.currentSeason.assists}A · ${p.currentSeason.avgRating.toFixed(2)} Avg`
          : `OVR ${p.ovr} · ${p.pos} · Projected`;
      return {
        rank: idx + 1,
        playerId: p.id,
        playerName: p.name,
        clubId: club?.id,
        clubName: club?.name ?? 'Free Agent',
        nationality: p.nationality,
        score: Number(scoreOf(p).toFixed(1)),
        statSummary: summary,
      };
    });
}

function simulateAllCompetitionsForSeason(state: GameState, finishedSeason: string): void {
  if (!state.competitions) return;
  const pickWeightedWinner = (candidates: Club[]) => {
    if (candidates.length < 2) return null;
    const sorted = [...candidates].sort((a, b) => b.reputation + Math.random() * 16 - (a.reputation + Math.random() * 16));
    const winner = sorted[0];
    const runnerUp = sorted[1];
    const wG = 1 + Math.floor(Math.random() * 3);
    const rG = Math.floor(Math.random() * (wG + 1));
    const score = wG === rG ? `${wG}–${rG} (${4 + Math.floor(Math.random() * 2)}–${2 + Math.floor(Math.random() * 2)} pen)` : `${wG}–${rG}`;
    const star = winner.rosterIds.map((id) => state.players[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr)[0];
    const gk = winner.rosterIds.map((id) => state.players[id]).filter((p) => p && p.pos === 'GK').sort((a, b) => b.ovr - a.ovr)[0];
    return { winner, runnerUp, score, star, gk };
  };

  const awardClubAndCoach = (comp: GameState['competitions'][number], winner: Club) => {
    const trophyRec = {
      id: uid('tr'),
      trophyId: comp.trophyId,
      season: finishedSeason,
      competition: comp.name,
      clubId: winner.id,
      title: comp.name,
      tier: 1 as const,
    };
    winner.trophies.unshift(trophyRec);
    winner.rosterIds.forEach((pid) => {
      const sp = state.players[pid];
      if (!sp || sp.isRetired) return;
      if (!sp.trophies) sp.trophies = [];
      sp.trophies.unshift({ ...trophyRec, id: uid('ptr') });
      sp.careerTotals.trophiesCount = sp.trophies.length;
    });
    const coach = state.coaches[winner.coachId];
    if (coach) coach.trophies.unshift(`${comp.shortName} (${finishedSeason})`);
    winner.budget += comp.prizeMoney?.winnerUsd ?? (comp.id === 'comp_ucl' ? 65_000_000 : comp.id === 'comp_cwc' ? 50_000_000 : comp.category === 'uefaClub' ? 28_000_000 : 12_000_000);
    if (winner.id === state.userClubId && (comp.prizeMoney?.winnerUsd ?? 0) > 0) {
      state.urgentAlerts.unshift({
        id: uid('alt'),
        type: 'prizeMoney',
        title: `${comp.shortName} Champion Prize Money`,
        body: `${winner.name} earned $${((comp.prizeMoney?.winnerUsd ?? 0) / 1_000_000).toFixed(1)}M for winning ${comp.name}!`,
        date: state.settings.currentDate,
        relatedId: winner.id,
      });
    }
  };

  let uclWinner: Club | undefined;
  let uelWinner: Club | undefined;
  const finishedStartYear = parseInt(finishedSeason.slice(0, 4), 10) || 2026;

  for (const comp of state.competitions) {
    if (comp.category === 'nationalTeam') {
      const isDue = isInternationalCompetitionDue(comp.id, finishedStartYear);
      comp.nextDueSeason = getNextDueSeasonLabel(comp.id, finishedStartYear + 1);
      if (!isDue) continue;
      const confedKey = (comp.confederation as keyof typeof NATIONAL_TEAMS_BY_CONFED) in NATIONAL_TEAMS_BY_CONFED
        ? (comp.confederation as keyof typeof NATIONAL_TEAMS_BY_CONFED)
        : 'FIFA';
      const nations = NATIONAL_TEAMS_BY_CONFED[confedKey];
      if (nations.length < 2) continue;

      const activeByNation = new Map<string, Player[]>();
      Object.values(state.players).forEach((p) => {
        if (p.isRetired || !nations.includes(p.nationality)) return;
        const arr = activeByNation.get(p.nationality) ?? [];
        arr.push(p);
        activeByNation.set(p.nationality, arr);
      });

      const rated = nations.map((code) => {
        const sq = (activeByNation.get(code) ?? []).sort((a, b) => b.ovr - a.ovr);
        const top = sq.slice(0, 11);
        const avgOvr = top.length > 0 ? top.reduce((s, p) => s + p.ovr, 0) / top.length : 72;
        return { code, name: COUNTRY_NAMES[code] ?? code, squad: sq, power: avgOvr + Math.random() * 14 };
      });
      rated.sort((a, b) => b.power - a.power);

      const winner = rated[0];
      const runnerUp = rated[1];
      const wG = 1 + Math.floor(Math.random() * 3);
      const rG = Math.floor(Math.random() * (wG + 1));
      const score = wG === rG ? `${wG}–${rG} (${4 + Math.floor(Math.random() * 2)}–${2 + Math.floor(Math.random() * 2)} pen)` : `${wG}–${rG}`;
      const star = winner.squad[0];
      const gk = winner.squad.find((p) => p.pos === 'GK');

      // Award international caps & goals to participating squads
      rated.forEach((nation, nIdx) => {
        const capGain = nIdx < 2 ? 6 : nIdx < 6 ? 5 : 3;
        nation.squad.slice(0, 18).forEach((p) => {
          p.internationalCaps = (p.internationalCaps ?? 0) + capGain;
          if ((p.pos === 'FWD' || p.pos === 'MID') && Math.random() < (p.pos === 'FWD' ? 0.55 : 0.3)) {
            p.internationalGoals = (p.internationalGoals ?? 0) + (1 + Math.floor(Math.random() * (nIdx < 2 ? 3 : 2)));
          }
        });
      });

      const ntDetails = buildNationalTeamDetails(
        comp,
        state.players,
        state.settings.currentDate,
        Math.floor(Math.random() * 999999) + state.settings.seasonNumber * 43
      );
      comp.recentMatches = ntDetails.recentMatches;
      if (!comp.leaders || comp.leaders.topScorers.length === 0) {
        comp.leaders = ntDetails.leaders;
      }

      const pickedVenueObj = pickRandomFinalStadium(finishedStartYear * 17 + comp.id.length * 31 + Math.floor(Math.random() * 18));
      const pickedVenue = `${pickedVenueObj.name}, ${pickedVenueObj.city}`;
      const attendance = `${Math.floor(pickedVenueObj.capacity * (0.88 + Math.random() * 0.11)).toLocaleString()}`;
      const scorerTop = comp.leaders.topScorers[0] ?? ntDetails.leaders.topScorers[0];
      const assistTop = comp.leaders.topAssists[0] ?? ntDetails.leaders.topAssists[0];
      const ratingTop = comp.leaders.topRatings[0] ?? ntDetails.leaders.topRatings[0];
      const gkTop = comp.leaders.topCleanSheets[0] ?? ntDetails.leaders.topCleanSheets[0];

      const mvpPlayer = (ratingTop?.playerId ? state.players[ratingTop.playerId] : undefined) ?? star;
      const scorerPlayer = scorerTop?.playerId ? state.players[scorerTop.playerId] : star;
      const assistPlayer = assistTop?.playerId ? state.players[assistTop.playerId] : undefined;
      const gkPlayer = (gkTop?.playerId ? state.players[gkTop.playerId] : undefined) ?? gk;

      comp.history.unshift({
        season: finishedSeason,
        winnerName: winner.name,
        runnerUpName: runnerUp.name,
        score,
        venue: pickedVenue,
        attendance,
        mvp: mvpPlayer ? `${mvpPlayer.name} (${winner.name})` : winner.name,
        matchSummary: `${winner.name} conquered ${comp.shortName} beating ${runnerUp.name} ${score} at ${pickedVenue}`,
        topScorer: scorerTop ? `${scorerTop.playerName} (${scorerTop.value}G)` : scorerPlayer?.name,
        topAssister: assistTop ? `${assistTop.playerName} (${assistTop.value}A)` : assistPlayer?.name,
        bestPlayer: mvpPlayer?.name,
        bestGk: gkPlayer?.name,
        isHistorical: false,
      });

      // Record Competition Awards (Top Scorer, Top Assister, MVP, Goalkeeper of the Tournament)
      const recordCompAward = (
        awardId: string,
        type: 'compScorer' | 'compAssister' | 'compMvp' | 'compGk',
        title: string,
        winnerPlayer: Player | undefined,
        snapshot: string,
        metal: 'gold' | 'platinum'
      ) => {
        if (!winnerPlayer) return;
        const label = `${comp.shortName} ${title} (${finishedSeason})`;
        if (!winnerPlayer.awards.includes(label)) {
          winnerPlayer.awards.unshift(label);
          winnerPlayer.careerTotals.awardsCount = winnerPlayer.awards.length;
        }
        state.awardsHistory.unshift({
          id: uid('awr'),
          awardId,
          season: finishedSeason,
          competition: comp.name,
          type,
          title: `${comp.shortName} ${title}`,
          winnerIds: [winnerPlayer.id],
          winnerNames: [winnerPlayer.name],
          clubIds: winnerPlayer.clubId ? [winnerPlayer.clubId] : [],
          statsSnapshot: snapshot,
          metal,
        });
      };

      recordCompAward('aw_comp_scorer', 'compScorer', 'Top Scorer', scorerPlayer, scorerTop ? `${scorerTop.value} Goals` : 'Top Scorer', 'gold');
      recordCompAward('aw_comp_assister', 'compAssister', 'Top Assister', assistPlayer, assistTop ? `${assistTop.value} Assists` : 'Top Assister', 'platinum');
      recordCompAward('aw_comp_mvp', 'compMvp', 'MVP', mvpPlayer, ratingTop ? `${ratingTop.value} Avg Rating` : 'Tournament MVP', 'gold');
      recordCompAward('aw_comp_gk', 'compGk', 'Goalkeeper of the Tournament', gkPlayer, gkTop ? `${gkTop.value} Clean Sheets` : 'Best Goalkeeper', 'gold');

      // Award trophy to winning nation's squad members
      const ntTrophyRec = {
        id: uid('tr_nt'),
        trophyId: comp.trophyId,
        season: finishedSeason,
        competition: comp.name,
        clubId: '',
        title: `${comp.shortName} Champion (${winner.name})`,
        tier: 1 as const,
      };
      winner.squad.slice(0, 23).forEach((p) => {
        if (!p.trophies) p.trophies = [];
        p.trophies.unshift({ ...ntTrophyRec, id: uid('ptr') });
        p.careerTotals.trophiesCount = p.trophies.length;
      });

      pushSocial(state, {
        date: state.settings.currentDate,
        authorId: comp.id,
        authorName: comp.shortName,
        authorHandle: `@${comp.shortName.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        authorType: 'league',
        context: 'award',
        headline: `${winner.name} win the ${comp.shortName} (${finishedSeason})`,
        body: `🏆 ${winner.name.toUpperCase()} WIN ${comp.name.toUpperCase()} (${finishedSeason})! Beat ${runnerUp.name} ${score} at ${pickedVenue}.${mvpPlayer ? ` MVP: ${mvpPlayer.name}.` : ''}${scorerPlayer ? ` Top Scorer: ${scorerPlayer.name}.` : ''}`,
        sentiment: 'positive',
      });
      continue;
    }

    let pool: Club[] = [];
    if (comp.id === 'comp_ucl') {
      const euroLeagues = state.leagues.filter((l) => l.confederation === 'UEFA' && l.tier === 1);
      pool = euroLeagues.flatMap((l) => l.table.slice(0, 4).map((r) => state.clubs[r.clubId]).filter(Boolean));
    } else if (comp.id === 'comp_uel') {
      const euroLeagues = state.leagues.filter((l) => l.confederation === 'UEFA' && l.tier === 1);
      pool = euroLeagues.flatMap((l) => l.table.slice(4, 7).map((r) => state.clubs[r.clubId]).filter(Boolean));
    } else if (comp.id === 'comp_uecl') {
      const euroLeagues = state.leagues.filter((l) => l.confederation === 'UEFA' && l.tier === 1);
      pool = euroLeagues.flatMap((l) => l.table.slice(7, 10).map((r) => state.clubs[r.clubId]).filter(Boolean));
    } else if (comp.id === 'comp_uefa_super' && uclWinner && uelWinner && uclWinner.id !== uelWinner.id) {
      pool = [uclWinner, uelWinner];
    } else if (comp.id === 'comp_cwc') {
      pool = Object.values(state.clubs).sort((a, b) => b.reputation - a.reputation).slice(0, 32);
    } else if (comp.countryCode) {
      pool = Object.values(state.clubs)
        .filter((c) => c.countryCode === comp.countryCode)
        .sort((a, b) => b.reputation - a.reputation)
        .slice(0, comp.category === 'domesticSuperCup' ? 4 : 16);
    }

    const res = pickWeightedWinner(pool);
    if (!res) continue;
    if (comp.id === 'comp_ucl') uclWinner = res.winner;
    if (comp.id === 'comp_uel') uelWinner = res.winner;

    if (comp.id === 'comp_ucl' || comp.id === 'comp_uel' || comp.id === 'comp_uecl') {
      const gamesCount = comp.id === 'comp_uecl' ? 6 : 8;
      const swissRows = pool.slice(0, 36).map((c) => {
        const strength = (c.reputation - 60) / 38;
        const winP = Math.max(0.18, Math.min(0.84, 0.35 + strength * 0.45 + (Math.random() - 0.5) * 0.25));
        const won = Math.min(gamesCount, Math.max(0, Math.round(gamesCount * winP)));
        const rem = gamesCount - won;
        const drawn = rem > 0 ? Math.floor(Math.random() * (Math.min(rem, 3) + 1)) : 0;
        const lost = gamesCount - won - drawn;
        const gd = won * 2 - lost * 2 + Math.floor(Math.random() * 5) - 2;
        return {
          clubId: c.id,
          clubName: c.name,
          countryCode: c.countryCode,
          played: gamesCount,
          won,
          drawn,
          lost,
          gd,
          points: won * 3 + drawn,
          status: 'eliminated' as 'r16' | 'playoff' | 'eliminated',
        };
      });
      swissRows.sort((a, b) => (b.points !== a.points ? b.points - a.points : b.gd - a.gd));
      swissRows.forEach((row, idx) => {
        row.status = idx < 8 ? 'r16' : idx < 24 ? 'playoff' : 'eliminated';
      });
      comp.liveTable = swissRows;

      // Build authentic Knockout Bracket preview (QFs, SFs, Final — no away goals!)
      const top8 = swissRows.slice(0, 8);
      const makeTie = (round: 'Quarter-Finals' | 'Semi-Finals' | 'Final', aName: string, bName: string, aId?: string, bId?: string, forcedWinner?: string, forcedScore?: string) => {
        const aG = 1 + Math.floor(Math.random() * 3);
        const bG = Math.floor(Math.random() * 3);
        const win = forcedWinner ?? (aG >= bG ? aName : bName);
        return {
          round,
          homeId: aId,
          awayId: bId,
          homeName: aName,
          awayName: bName,
          score: forcedScore ?? `${aG}–${bG} agg`,
          winnerName: win,
        };
      };
      if (top8.length >= 4) {
        comp.knockoutStage = [
          makeTie('Final', res.winner.name, res.runnerUp.name, res.winner.id, res.runnerUp.id, res.winner.name, res.score),
          makeTie('Semi-Finals', res.winner.name, top8[2].clubName, res.winner.id, top8[2].clubId, res.winner.name),
          makeTie('Semi-Finals', res.runnerUp.name, top8[3].clubName, res.runnerUp.id, top8[3].clubId, res.runnerUp.name),
          ...(top8.length >= 8
            ? [
                makeTie('Quarter-Finals', top8[0].clubName, top8[7].clubName, top8[0].clubId, top8[7].clubId),
                makeTie('Quarter-Finals', top8[1].clubName, top8[6].clubName, top8[1].clubId, top8[6].clubId),
                makeTie('Quarter-Finals', top8[2].clubName, top8[5].clubName, top8[2].clubId, top8[5].clubId),
                makeTie('Quarter-Finals', top8[3].clubName, top8[4].clubName, top8[3].clubId, top8[4].clubId),
              ]
            : []),
        ];
      }
    }

    const details = buildCompetitionDetails(
      comp,
      pool,
      state.players,
      state.settings.currentDate,
      Math.floor(Math.random() * 999999) + state.settings.seasonNumber * 31
    );
    if (!comp.recentMatches || comp.recentMatches.length === 0) {
      comp.recentMatches = details.recentMatches;
    }
    if (!comp.leaders || comp.leaders.topScorers.length === 0) {
      comp.leaders = details.leaders;
    }

    const pickedVenueObj = pickRandomFinalStadium(finishedStartYear * 13 + comp.id.length * 19 + Math.floor(Math.random() * 18));
    const pickedVenue = `${pickedVenueObj.name}, ${pickedVenueObj.city}`;
    const attendance = `${Math.floor(pickedVenueObj.capacity * (0.86 + Math.random() * 0.13)).toLocaleString()}`;
    const scorerTop = comp.leaders.topScorers[0] ?? details.leaders.topScorers[0];
    const assistTop = comp.leaders.topAssists[0] ?? details.leaders.topAssists[0];
    const ratingTop = comp.leaders.topRatings[0] ?? details.leaders.topRatings[0];
    const gkTop = comp.leaders.topCleanSheets[0] ?? details.leaders.topCleanSheets[0];

    const scorerPlayer = scorerTop?.playerId ? state.players[scorerTop.playerId] : res.star;
    const assistPlayer = assistTop?.playerId ? state.players[assistTop.playerId] : undefined;
    const mvpPlayer = (ratingTop?.playerId ? state.players[ratingTop.playerId] : undefined) ?? res.star;
    const gkPlayer = (gkTop?.playerId ? state.players[gkTop.playerId] : undefined) ?? res.gk;

    const mvpName = mvpPlayer ? `${mvpPlayer.name} (${mvpPlayer.ovr} OVR)` : res.winner.shortName;
    comp.history.unshift({
      season: finishedSeason,
      winnerId: res.winner.id,
      winnerName: res.winner.name,
      runnerUpId: res.runnerUp.id,
      runnerUpName: res.runnerUp.name,
      score: res.score,
      venue: pickedVenue,
      attendance,
      mvp: mvpName,
      matchSummary: `${res.winner.shortName} lifted the ${comp.shortName} at ${pickedVenue}${mvpPlayer ? ` · MVP: ${mvpPlayer.name}` : ''}`,
      topScorer: scorerTop ? `${scorerTop.playerName} (${scorerTop.value}G)` : scorerPlayer?.name,
      topAssister: assistTop ? `${assistTop.playerName} (${assistTop.value}A)` : assistPlayer?.name,
      bestPlayer: mvpPlayer?.name,
      bestGk: gkPlayer?.name,
      isHistorical: false,
    });
    comp.lastWinnerClubId = res.winner.id;
    comp.lastRunnerUpClubId = res.runnerUp.id;
    awardClubAndCoach(comp, res.winner);

    const recordClubCompAward = (
      awardId: string,
      type: 'compScorer' | 'compAssister' | 'compMvp' | 'compGk',
      title: string,
      winnerPlayer: Player | undefined,
      snapshot: string,
      metal: 'gold' | 'platinum'
    ) => {
      if (!winnerPlayer) return;
      const label = `${comp.shortName} ${title} (${finishedSeason})`;
      if (!winnerPlayer.awards.includes(label)) {
        winnerPlayer.awards.unshift(label);
        winnerPlayer.careerTotals.awardsCount = winnerPlayer.awards.length;
      }
      state.awardsHistory.unshift({
        id: uid('awr'),
        awardId,
        season: finishedSeason,
        competition: comp.name,
        type,
        title: `${comp.shortName} ${title}`,
        winnerIds: [winnerPlayer.id],
        winnerNames: [winnerPlayer.name],
        clubIds: winnerPlayer.clubId ? [winnerPlayer.clubId] : [],
        statsSnapshot: snapshot,
        metal,
      });
    };

    recordClubCompAward('aw_comp_scorer', 'compScorer', 'Top Scorer', scorerPlayer, scorerTop ? `${scorerTop.value} Goals` : 'Top Scorer', 'gold');
    recordClubCompAward('aw_comp_assister', 'compAssister', 'Top Assister', assistPlayer, assistTop ? `${assistTop.value} Assists` : 'Top Assister', 'platinum');
    recordClubCompAward('aw_comp_mvp', 'compMvp', 'MVP', mvpPlayer, ratingTop ? `${ratingTop.value} Avg Rating` : 'Tournament MVP', 'gold');
    recordClubCompAward('aw_comp_gk', 'compGk', 'Goalkeeper of the Tournament', gkPlayer, gkTop ? `${gkTop.value} Clean Sheets` : 'Best Goalkeeper', 'gold');

    if (comp.id === 'comp_ucl' || comp.id === 'comp_cwc') {
      pushSocial(state, {
        date: state.settings.currentDate,
        authorId: res.winner.id,
        authorName: comp.shortName,
        authorHandle: `@${comp.shortName.toLowerCase()}official`,
        authorType: 'league',
        clubId: res.winner.id,
        countryCode: res.winner.countryCode,
        context: 'award',
        headline: `${comp.name.toUpperCase()} CHAMPIONS: ${res.winner.name} Beat ${res.runnerUp.name} (${res.score})`,
        body: `MVP: ${mvpPlayer?.name ?? 'TBD'} · Top Scorer: ${scorerPlayer?.name ?? 'TBD'} · Best GK: ${gkPlayer?.name ?? 'TBD'}.`,
        sentiment: 'positive',
      });
    }
  }
}

export function ensureClubRoles(club: Club, players: Record<string, Player>): void {
  const validIds = new Set(club.rosterIds.filter((id) => players[id] && !players[id].isRetired));
  const seniorObjs = [...validIds].map((id) => players[id]);
  if (seniorObjs.length === 0) return;
  const current = club.roles ?? {};
  const byLeader = [...seniorObjs].sort((a, b) => (b.ovr + b.age * 0.45) - (a.ovr + a.age * 0.45));
  const byPenalty = [...seniorObjs].filter((p) => p.pos !== 'GK').sort((a, b) => (b.stats.sho * 0.7 + b.ovr * 0.3) - (a.stats.sho * 0.7 + a.ovr * 0.3));
  const byFk = [...seniorObjs].filter((p) => p.pos !== 'GK').sort((a, b) => (b.stats.pas * 0.55 + b.stats.sho * 0.45) - (a.stats.pas * 0.55 + a.stats.sho * 0.45));
  const byCorner = [...seniorObjs].filter((p) => p.pos !== 'GK').sort((a, b) => b.stats.pas - a.stats.pas);
  club.roles = {
    captainId: current.captainId && validIds.has(current.captainId) ? current.captainId : byLeader[0]?.id,
    viceCaptainId: current.viceCaptainId && validIds.has(current.viceCaptainId) ? current.viceCaptainId : byLeader[1]?.id,
    penaltyTakerId: current.penaltyTakerId && validIds.has(current.penaltyTakerId) ? current.penaltyTakerId : byPenalty[0]?.id,
    freeKickTakerId: current.freeKickTakerId && validIds.has(current.freeKickTakerId) ? current.freeKickTakerId : byFk[0]?.id,
    cornerTakerId: current.cornerTakerId && validIds.has(current.cornerTakerId) ? current.cornerTakerId : byCorner[0]?.id,
  };
}

function getClubRating(state: GameState, club: Club): { att: number; mid: number; def: number; gk: number } {
  const lineup = club.lineupIds
    .map((id) => state.players[id])
    .filter((p): p is Player => Boolean(p && !p.isRetired));
  const pool = lineup.length >= 7 ? lineup : club.rosterIds.map((id) => state.players[id]).filter(Boolean).slice(0, 11);
  if (pool.length === 0) return { att: 65, mid: 65, def: 65, gk: 65 };

  const gks = pool.filter((p) => p.pos === 'GK');
  const defs = pool.filter((p) => p.pos === 'DEF');
  const mids = pool.filter((p) => p.pos === 'MID');
  const fwds = pool.filter((p) => p.pos === 'FWD');

  const avg = (arr: Player[], fallback: number) =>
    arr.length ? arr.reduce((s, p) => s + p.ovr, 0) / arr.length : fallback;
  const allAvg = avg(pool, 68);

  const mentMod =
    club.tacticMentality === 'allOut'
      ? { att: 4.0, mid: 0.5, def: -4.0 }
      : club.tacticMentality === 'attacking'
      ? { att: 2.2, mid: 0.4, def: -2.0 }
      : club.tacticMentality === 'defensive'
      ? { att: -2.2, mid: 0.2, def: 3.0 }
      : { att: 0, mid: 0, def: 0 };

  const fMeta = FORMATIONS[club.tacticId] ?? FORMATIONS['4-3-3'];
  const sMeta = TACTICAL_STYLES[club.tacticalStyle ?? 'balanced'] ?? TACTICAL_STYLES.balanced;

  return {
    att: avg(fwds, allAvg) + mentMod.att + fMeta.attMod + sMeta.attMod,
    mid: avg(mids, allAvg) + mentMod.mid + fMeta.midMod + sMeta.midMod,
    def: avg(defs, allAvg) + mentMod.def + fMeta.defMod + sMeta.defMod,
    gk: avg(gks, allAvg) + (sMeta.id === 'parkTheBus' ? 1.5 : 0),
  };
}

function updatePlayerCareerTotals(p: Player): void {
  const seasons = [...p.seasonStats, p.currentSeason].filter((s) => s.appearances > 0);
  let apps = 0;
  let starts = 0;
  let mins = 0;
  let goals = 0;
  let assists = 0;
  let cs = 0;
  let gc = 0;
  let mvps = 0;
  let ratingWeighted = 0;

  for (const s of seasons) {
    apps += s.appearances;
    starts += s.starts;
    mins += s.minutes;
    goals += s.goals;
    assists += s.assists;
    cs += s.cleanSheets;
    gc += s.goalsConceded;
    mvps += s.mvps;
    ratingWeighted += s.avgRating * s.appearances;
  }

  p.careerTotals = {
    totalAppearances: apps,
    totalStarts: starts,
    totalMinutes: mins,
    totalGoals: goals,
    totalAssists: assists,
    totalCleanSheets: cs,
    totalGoalsConceded: gc,
    totalMvps: mvps,
    careerAvgRating: apps > 0 ? Number((ratingWeighted / apps).toFixed(2)) : 0,
    trophiesCount: p.careerTotals.trophiesCount,
    awardsCount: p.awards.length,
  };
}

export function nationalTeamToClubFacade(nt: NationalTeamProfile): Club {
  return {
    id: nt.id,
    name: nt.name,
    shortName: nt.code.replace('GB-', ''),
    leagueId: `intl_${nt.confederation}`,
    countryCode: nt.code,
    tier: 1,
    relegationSpots: 0,
    crestShape: 'shield',
    crestPattern: 'halves',
    primaryColor: nt.primaryColor,
    secondaryColor: nt.secondaryColor,
    accentColor: nt.accentColor,
    seasonKits: {
      season: '2026/27',
      homePrimary: nt.primaryColor,
      homeSecondary: nt.secondaryColor,
      homePattern: 'solid',
      awayPrimary: nt.secondaryColor,
      awaySecondary: nt.primaryColor,
      awayPattern: 'sash',
      gkColor: '#10b981',
      sponsorName: nt.code.replace('GB-', ''),
    },
    sponsors: [],
    stadium: { name: `${nt.name} National Arena`, capacity: 68000, level: 5, roofType: 'partial', pitchCondition: 95, upgradeCostUsd: 0 },
    youthAcademy: { level: 3, value: 0, reputation: nt.reputation, growthSpeedMultiplier: 1, scoutingPoolLimit: 8, minScoutOvr: 75, legacyKidChance: 0, youthCoachQuality: 80 },
    staff: [],
    budget: 0,
    wageCap: 0,
    reputation: nt.reputation,
    coefficients: nt.reputation,
    rivals: [],
    tacticId: nt.tacticId,
    tacticMentality: nt.tacticMentality,
    tacticalStyle: nt.tacticalStyle ?? 'balanced',
    pressingIntensity: nt.tacticalStyle === 'gegenpressing' ? 88 : nt.tacticalStyle === 'parkTheBus' ? 28 : 68,
    coachId: nt.coachId,
    ownerName: `${nt.name} FA`,
    rosterIds: nt.squadIds,
    youthIds: [],
    lineupIds: nt.lineupIds,
    trophies: nt.trophies,
    history: [],
    transferHistory: [],
    boardConfidence: 85,
  };
}

export function resolveMatchSides(
  state: GameState,
  match: Match
): {
  homeClub: Club;
  awayClub: Club;
  homeLineup: Player[];
  awayLineup: Player[];
  homeSuspended: Player[];
  awaySuspended: Player[];
} | null {
  const hClub = state.clubs[match.homeId] ?? (state.nationalTeams?.[match.homeId] ? nationalTeamToClubFacade(state.nationalTeams[match.homeId]) : undefined);
  const aClub = state.clubs[match.awayId] ?? (state.nationalTeams?.[match.awayId] ? nationalTeamToClubFacade(state.nationalTeams[match.awayId]) : undefined);
  if (!hClub || !aClub) return null;
  const rules = getDisciplineRules(state);
  const resolveLineup = (c: Club): { lineup: Player[]; suspended: Player[] } => {
    const pool = (c.lineupIds.length >= 7 ? c.lineupIds : c.rosterIds.slice(0, 11))
      .map((id) => state.players[id])
      .filter((p): p is Player => Boolean(p && !p.isRetired));
    const allRoster = c.rosterIds
      .map((id) => state.players[id])
      .filter((p): p is Player => Boolean(p && !p.isRetired));
    const suspended = allRoster.filter((p) => isPlayerBannedForCompetition(p, match.competitionType));
    if (!rules.autoExcludeSuspended) {
      return { lineup: pool, suspended };
    }
    const eligibleLineup = pool.filter((p) => !isPlayerBannedForCompetition(p, match.competitionType));
    const usedIds = new Set(eligibleLineup.map((p) => p.id));
    if (eligibleLineup.length < 11) {
      const benchCandidates = allRoster
        .filter((p) => !usedIds.has(p.id) && !isPlayerBannedForCompetition(p, match.competitionType))
        .sort((a, b) => b.ovr - a.ovr);
      for (const cand of benchCandidates) {
        if (eligibleLineup.length >= 11) break;
        eligibleLineup.push(cand);
        usedIds.add(cand.id);
      }
    }
    return { lineup: eligibleLineup.length > 0 ? eligibleLineup : pool, suspended };
  };
  const hRes = resolveLineup(hClub);
  const aRes = resolveLineup(aClub);
  return {
    homeClub: hClub,
    awayClub: aClub,
    homeLineup: hRes.lineup,
    awayLineup: aRes.lineup,
    homeSuspended: hRes.suspended,
    awaySuspended: aRes.suspended,
  };
}

export function updateTeamTactics(
  state: GameState,
  teamId: string,
  tacticId: FormationId,
  tacticMentality: Club['tacticMentality'],
  tacticalStyle?: TacticalStyle
): void {
  const nextPress =
    tacticalStyle === 'gegenpressing'
      ? 88
      : tacticalStyle === 'tikiTaka'
      ? 72
      : tacticalStyle === 'counterAttack'
      ? 46
      : tacticalStyle === 'parkTheBus'
      ? 26
      : 60;
  if (state.clubs[teamId]) {
    state.clubs[teamId].tacticId = tacticId;
    state.clubs[teamId].tacticMentality = tacticMentality;
    if (tacticalStyle) {
      state.clubs[teamId].tacticalStyle = tacticalStyle;
      state.clubs[teamId].pressingIntensity = nextPress;
    }
  } else if (state.nationalTeams?.[teamId]) {
    state.nationalTeams[teamId].tacticId = tacticId;
    state.nationalTeams[teamId].tacticMentality = tacticMentality;
    if (tacticalStyle) {
      state.nationalTeams[teamId].tacticalStyle = tacticalStyle;
    }
  }
}

function mapCoachStyleToClubTactic(style?: Coach['tacticalStyle']): TacticalStyle {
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

export function applyOwnerDelegatedManagerAutomation(state: GameState, club: Club): void {
  if (!isOwnerDelegatedClub(state, club.id)) return;
  const coach = club.coachId ? state.coaches[club.coachId] : undefined;
  if (!coach) return;
  club.tacticId = coach.preferredFormation;
  club.tacticalStyle = mapCoachStyleToClubTactic(coach.tacticalStyle);
  club.pressingIntensity =
    club.tacticalStyle === 'gegenpressing'
      ? 88
      : club.tacticalStyle === 'tikiTaka'
      ? 72
      : club.tacticalStyle === 'counterAttack'
      ? 46
      : club.tacticalStyle === 'parkTheBus'
      ? 26
      : 60;

  const squad = club.rosterIds
    .map((id) => state.players[id])
    .filter((p): p is Player => Boolean(p && !p.isRetired));
  const gk = squad.filter((p) => p.pos === 'GK').sort((a, b) => b.ovr - a.ovr).slice(0, 1);
  const defs = squad.filter((p) => p.pos === 'DEF').sort((a, b) => b.ovr - a.ovr).slice(0, 4);
  const mids = squad.filter((p) => p.pos === 'MID').sort((a, b) => b.ovr - a.ovr).slice(0, 3);
  const fwds = squad.filter((p) => p.pos === 'FWD').sort((a, b) => b.ovr - a.ovr).slice(0, 3);
  const picked = [...gk, ...defs, ...mids, ...fwds].map((p) => p.id);
  const pickedSet = new Set(picked);
  for (const p of [...squad].sort((a, b) => b.ovr - a.ovr)) {
    if (picked.length >= 11) break;
    if (!pickedSet.has(p.id)) {
      picked.push(p.id);
      pickedSet.add(p.id);
    }
  }
  club.lineupIds = picked.slice(0, 11);
}

export function syncRivalries(state: GameState): void {
  const season = state.settings.seasonLabel;
  const activeElite91 = Object.values(state.players)
    .filter((p) => !p.isRetired && p.ovr >= 91)
    .sort((a, b) => b.ovr - a.ovr);

  for (const p of Object.values(state.players)) {
    if (p.isRetired || p.ovr < 91) {
      if (p.rivalries && p.rivalries.length > 0) p.rivalries = [];
      continue;
    }
    const kept = (p.rivalries ?? []).filter((r) => {
      const rp = state.players[r.rivalPlayerId];
      return Boolean(rp && !rp.isRetired && rp.ovr >= 91 && rp.id !== p.id);
    });
    for (const cand of activeElite91) {
      if (kept.length >= 2) break;
      if (cand.id === p.id || cand.clubId === p.clubId || kept.some((r) => r.rivalPlayerId === cand.id)) continue;
      const sameLeague = state.clubs[p.clubId ?? '']?.leagueId === state.clubs[cand.clubId ?? '']?.leagueId;
      kept.push({
        rivalPlayerId: cand.id,
        reason: sameLeague ? "Domestic Title & Ballon d'Or Rivalry" : "91+ World Crown & Ballon d'Or Clash",
        intensity: p.ovr >= 93 && cand.ovr >= 93 ? 'historic' : 'fierce',
        matchesPlayed: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsScored: 0,
        assistsRegistered: 0,
        formedSeason: season,
      });
    }
    p.rivalries = kept;
  }

  for (const league of state.leagues.filter((l) => l.tier === 1)) {
    const topClubs = league.clubIds
      .map((cid) => state.clubs[cid])
      .filter(Boolean)
      .sort((a, b) => b.reputation - a.reputation)
      .slice(0, 6);
    for (let i = 0; i < topClubs.length; i++) {
      const cA = topClubs[i];
      const mA = state.coaches[cA.coachId];
      if (!mA || mA.isRetired) continue;
      const mRivals = (mA.rivalries ?? []).filter((r) => Boolean(state.coaches[r.rivalCoachId] && !state.coaches[r.rivalCoachId].isRetired));
      for (let k = 1; k <= 2 && mRivals.length < 2; k++) {
        const cB = topClubs[(i + k) % topClubs.length];
        const mB = cB ? state.coaches[cB.coachId] : undefined;
        if (!mB || mB.id === mA.id || mRivals.some((r) => r.rivalCoachId === mB.id)) continue;
        mRivals.push({
          rivalCoachId: mB.id,
          reason: `${league.shortName} Title & Tactical Duel`,
          intensity: 'fierce',
          matchesPlayed: 0,
          wins: 0,
          draws: 0,
          losses: 0,
          formedSeason: season,
        });
      }
      mA.rivalries = mRivals;
    }
  }
}

export function simulateMatch(
  state: GameState,
  matchId: string,
  opts?: {
    playMode?: PlayMode;
    forcedHomeGoals?: number;
    forcedAwayGoals?: number;
    forcedCards?: LiveMatchCardEvent[];
    emitSocial?: boolean;
  }
): Match | null {
  const match = state.fixtures.find((m) => m.id === matchId);
  if (!match || match.played) return match ?? null;

  const resolved = resolveMatchSides(state, match);
  if (!resolved) return null;
  const { homeClub: home, awayClub: away, homeLineup, awayLineup } = resolved;

  lockEditorPermanentlyIfStarted(state);

  const hR = getClubRating(state, home);
  const aR = getClubRating(state, away);
  const homeEdge = match.neutralVenue ? 0 : 2.6;

  const hStyle = TACTICAL_STYLES[home.tacticalStyle ?? 'balanced'] ?? TACTICAL_STYLES.balanced;
  const aStyle = TACTICAL_STYLES[away.tacticalStyle ?? 'balanced'] ?? TACTICAL_STYLES.balanced;
  const hExp = Math.max(0.35, 1.38 + (hR.att - aR.def + homeEdge) * 0.085 + (hR.mid - aR.mid) * 0.04);
  const aExp = Math.max(0.28, 1.15 + (aR.att - hR.def - homeEdge) * 0.085 + (aR.mid - hR.mid) * 0.04);

  const samplePoisson = (lam: number) => {
    const L = Math.exp(-lam);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= Math.random();
    } while (p > L && k < 8);
    return Math.min(7, k - 1);
  };

  const homeGoals = opts?.forcedHomeGoals ?? samplePoisson(hExp);
  const awayGoals = opts?.forcedAwayGoals ?? samplePoisson(aExp);

  match.played = true;
  match.playMode = opts?.playMode ?? 'manage3D';
  match.homeGoals = homeGoals;
  match.awayGoals = awayGoals;

  const stylePossShift = (hStyle.possessionBonus - aStyle.possessionBonus) * 0.7;
  const hPoss = Math.max(26, Math.min(74, Math.round(50 + (hR.mid - aR.mid) * 1.3 + stylePossShift + (Math.random() - 0.5) * 8)));
  match.stats = {
    homePossession: hPoss,
    homeShots: Math.max(homeGoals + 2, Math.round(hExp * 6.5 * hStyle.shotRateMult + Math.random() * 5)),
    awayShots: Math.max(awayGoals + 2, Math.round(aExp * 6.2 * aStyle.shotRateMult + Math.random() * 5)),
    homeOnTarget: Math.max(homeGoals, Math.round(homeGoals + 2 + Math.random() * 4)),
    awayOnTarget: Math.max(awayGoals, Math.round(awayGoals + 2 + Math.random() * 4)),
    homeCorners: Math.floor(2 + Math.random() * 8),
    awayCorners: Math.floor(2 + Math.random() * 8),
    homeFouls: Math.floor((hStyle.id === 'gegenpressing' ? 9 : 6) + Math.random() * 9),
    awayFouls: Math.floor((aStyle.id === 'gegenpressing' ? 9 : 6) + Math.random() * 9),
  };

  const pickScorer = (lineup: Player[]) => {
    const fwds = lineup.filter((p) => p.pos === 'FWD');
    const mids = lineup.filter((p) => p.pos === 'MID');
    const defs = lineup.filter((p) => p.pos === 'DEF');
    const r = Math.random();
    if (r < 0.62 && fwds.length) return fwds[Math.floor(Math.random() * fwds.length)];
    if (r < 0.9 && mids.length) return mids[Math.floor(Math.random() * mids.length)];
    if (defs.length) return defs[Math.floor(Math.random() * defs.length)];
    return lineup[0];
  };

  const pickAssister = (lineup: Player[], scorerId: string) => {
    const pool = lineup.filter((p) => p.id !== scorerId && p.pos !== 'GK');
    if (!pool.length) return undefined;
    const weighted = [...pool.filter((p) => p.pos === 'MID'), ...pool.filter((p) => p.pos === 'MID'), ...pool];
    return weighted[Math.floor(Math.random() * weighted.length)];
  };

  const events: MatchEvent[] = [];
  const highlights3D: MatchHighlight3D[] = [];
  const goalsMap = new Map<string, number>();
  const assistsMap = new Map<string, number>();

  for (let g = 0; g < homeGoals; g++) {
    const minute = Math.max(2, Math.min(90, Math.floor(4 + Math.random() * 86)));
    const scorer = pickScorer(homeLineup);
    if (!scorer) continue;
    const assister = Math.random() < 0.8 ? pickAssister(homeLineup, scorer.id) : undefined;
    goalsMap.set(scorer.id, (goalsMap.get(scorer.id) ?? 0) + 1);
    if (assister) assistsMap.set(assister.id, (assistsMap.get(assister.id) ?? 0) + 1);
    events.push({
      minute,
      type: 'goal',
      clubId: home.id,
      playerId: scorer.id,
      playerName: scorer.name,
      secondaryPlayerId: assister?.id,
      secondaryPlayerName: assister?.name,
      description: assister ? `${scorer.name} scores! (Assist: ${assister.name})` : `${scorer.name} finishes calmly!`,
    });
    highlights3D.push({
      minute,
      type: 'goal',
      attackingClubId: home.id,
      shooterId: scorer.id,
      startX: 16 + Math.random() * 14,
      startZ: (Math.random() - 0.5) * 14,
      targetY: 0.7 + Math.random() * 1.4,
      targetZ: (Math.random() - 0.5) * 5.2,
      scored: true,
    });
  }

  for (let g = 0; g < awayGoals; g++) {
    const minute = Math.max(2, Math.min(90, Math.floor(4 + Math.random() * 86)));
    const scorer = pickScorer(awayLineup);
    if (!scorer) continue;
    const assister = Math.random() < 0.8 ? pickAssister(awayLineup, scorer.id) : undefined;
    goalsMap.set(scorer.id, (goalsMap.get(scorer.id) ?? 0) + 1);
    if (assister) assistsMap.set(assister.id, (assistsMap.get(assister.id) ?? 0) + 1);
    events.push({
      minute,
      type: 'goal',
      clubId: away.id,
      playerId: scorer.id,
      playerName: scorer.name,
      secondaryPlayerId: assister?.id,
      secondaryPlayerName: assister?.name,
      description: assister ? `${scorer.name} strikes for ${away.shortName}! (Assist: ${assister.name})` : `${scorer.name} scores for ${away.shortName}!`,
    });
    highlights3D.push({
      minute,
      type: 'goal',
      attackingClubId: away.id,
      shooterId: scorer.id,
      startX: -(16 + Math.random() * 14),
      startZ: (Math.random() - 0.5) * 14,
      targetY: 0.7 + Math.random() * 1.4,
      targetZ: (Math.random() - 0.5) * 5.2,
      scored: true,
    });
  }

  // Add a dramatic save highlight for 3D Key Actions
  highlights3D.push({
    minute: 55 + Math.floor(Math.random() * 25),
    type: 'save',
    attackingClubId: homeGoals >= awayGoals ? away.id : home.id,
    shooterId: (homeGoals >= awayGoals ? awayLineup[awayLineup.length - 1] : homeLineup[homeLineup.length - 1])?.id ?? '',
    startX: 18,
    startZ: 4,
    targetY: 1.5,
    targetZ: 2.4,
    scored: false,
  });

  // Discipline (Competition-Specific Yellow Cards, Double-Yellows, Straight Reds) & Matchday Injury Engine
  const compRules = getCompetitionCardRules(match.competitionType, match.competitionName);
  const compKey = match.competitionType;
  const isDerbyMatch =
    !match.isInternational &&
    (Boolean(home.rivals?.includes(away.id)) || Boolean(away.rivals?.includes(home.id)));
  const INJURY_REASONS = ['Hamstring Strain', 'Ankle Sprain', 'Groin Tightness', 'Calf Knock', 'Knee Bruise', 'Muscle Fatigue'];
  const cardsThisMatch: string[] = [];

  const applyYellowToPlayer = (target: Player, sideClub: Club, minute: number) => {
    target.currentSeason.yellowCards += 1;
    if (!target.yellowCardsByComp) target.yellowCardsByComp = {};
    const nextY = (target.yellowCardsByComp[compKey] ?? 0) + 1;
    target.yellowCardsByComp[compKey] = nextY;
    if (compKey === 'league') target.yellowCardAccumulation = nextY;
    events.push({
      minute,
      type: 'yellow',
      clubId: sideClub.id,
      playerId: target.id,
      playerName: target.name,
      description: `Yellow Card (${match.competitionName}): ${target.name} (${sideClub.shortName}) booked · ${nextY}/${compRules.yellowBanThreshold}`,
    });
    if (nextY >= compRules.yellowBanThreshold) {
      target.yellowCardsByComp[compKey] = 0;
      if (compKey === 'league') target.yellowCardAccumulation = 0;
      if (!target.suspensionsByComp) target.suspensionsByComp = {};
      const prevBan = target.suspensionsByComp[compKey]?.matches ?? 0;
      target.suspensionsByComp[compKey] = {
        matches: Math.max(prevBan, 1),
        reason: `${compRules.yellowBanThreshold} Yellow Cards`,
        compName: match.competitionName,
      };
      syncPlayerSuspensionSummary(target);
      if (sideClub.id === state.userClubId || sideClub.id === state.userNationalTeamId) {
        state.urgentAlerts.unshift({
          id: uid('alt'),
          type: 'discipline',
          title: `Suspension (${match.competitionName}): ${target.name}`,
          body: `${target.name} reached ${compRules.yellowBanThreshold} yellow cards in ${match.competitionName} and is banned for 1 match.`,
          date: match.date,
          relatedId: target.id,
        });
      }
    }
  };

  const applyRedToPlayer = (target: Player, sideClub: Club, minute: number, secondYellow: boolean) => {
    target.currentSeason.redCards += 1;
    const banMatches = secondYellow
      ? compRules.doubleYellowBanMatches
      : compRules.straightRedBanMatches;
    if (!target.suspensionsByComp) target.suspensionsByComp = {};
    const prevBan = target.suspensionsByComp[compKey]?.matches ?? 0;
    target.suspensionsByComp[compKey] = {
      matches: Math.max(prevBan, banMatches),
      reason: secondYellow ? '2nd Yellow Red Card' : 'Straight Red Card',
      compName: match.competitionName,
    };
    syncPlayerSuspensionSummary(target);
    events.push({
      minute,
      type: 'red',
      clubId: sideClub.id,
      playerId: target.id,
      playerName: target.name,
      description: secondYellow
        ? `RED CARD (2nd Yellow · ${match.competitionName}): ${target.name} sent off for ${sideClub.shortName}! (${banMatches}-match ban)`
        : `STRAIGHT RED (${match.competitionName}): ${target.name} (${sideClub.shortName}) dismissed! (${banMatches}-match ban)`,
    });
    cardsThisMatch.push(
      `${target.name} (${sideClub.shortName} · ${secondYellow ? '2nd Yellow Red' : 'Straight Red'})`
    );
    if (sideClub.id === state.userClubId || sideClub.id === state.userNationalTeamId) {
      state.urgentAlerts.unshift({
        id: uid('alt'),
        type: 'discipline',
        title: `${secondYellow ? 'Red Card Ban' : 'Straight Red Ban'} (${match.competitionName}): ${target.name}`,
        body: `${target.name} was sent off (${secondYellow ? 'second yellow' : 'straight red'}) vs ${sideClub.id === home.id ? away.shortName : home.shortName} in ${match.competitionName} — ${banMatches}-match ban.`,
        date: match.date,
        relatedId: target.id,
      });
    }
  };

  const processDisciplineForSide = (lineup: Player[], sideClub: Club) => {
    const outfield = lineup.filter((p) => p.pos !== 'GK');
    if (outfield.length === 0) return;

    // Serve 1 match ban for squad players suspended in THIS competition who sat out today
    const squadIds = state.clubs[sideClub.id]?.rosterIds ?? state.nationalTeams?.[sideClub.id]?.squadIds ?? [];
    for (const pid of squadIds) {
      const sp = state.players[pid];
      if (!sp) continue;
      const playedToday = lineup.some((lp) => lp.id === pid);
      if (playedToday) continue;
      const compBan = sp.suspensionsByComp?.[compKey];
      if (compBan && compBan.matches > 0) {
        compBan.matches = Math.max(0, compBan.matches - 1);
        if (compBan.matches === 0 && sp.suspensionsByComp) {
          delete sp.suspensionsByComp[compKey];
        }
        syncPlayerSuspensionSummary(sp);
      } else if ((!sp.suspensionsByComp || Object.keys(sp.suspensionsByComp).length === 0) && (sp.suspendedMatches ?? 0) > 0) {
        sp.suspendedMatches = Math.max(0, (sp.suspendedMatches ?? 0) - 1);
        if (sp.suspendedMatches === 0) {
          sp.suspensionReason = undefined;
          sp.suspendedCompetition = undefined;
        }
      }
    }

    const hasForcedCards = Array.isArray(opts?.forcedCards);
    if (hasForcedCards) {
      const sideForced = (opts!.forcedCards ?? [])
        .filter((fc) => fc.clubId === sideClub.id)
        .sort((a, b) => a.minute - b.minute);

      for (const fc of sideForced) {
        const target =
          lineup.find((p) => p.id === fc.playerId) ??
          state.players[fc.playerId];
        if (!target) continue;

        if (fc.type === 'red') {
          applyRedToPlayer(target, sideClub, fc.minute, Boolean(fc.secondYellow));
        } else {
          applyYellowToPlayer(target, sideClub, fc.minute);
        }
      }
    } else {
      const yellowChanceBase = isDerbyMatch ? 0.24 : 0.14;
      const pickedYellowIds = new Set<string>();
      const yellowCount = Math.min(4, Math.floor(Math.random() * (isDerbyMatch ? 4 : 3) + (Math.random() < yellowChanceBase * 3 ? 1 : 0)));

      for (let i = 0; i < yellowCount; i++) {
        const target = outfield[Math.floor(Math.random() * outfield.length)];
        if (!target) continue;
        const minute = Math.max(6, Math.min(90, Math.floor(8 + Math.random() * 82)));

        if (pickedYellowIds.has(target.id)) {
          applyRedToPlayer(target, sideClub, minute, true);
          continue;
        }
        pickedYellowIds.add(target.id);
        applyYellowToPlayer(target, sideClub, minute);
      }

      // Rare straight red card (slightly higher in fiery derbies)
      if (Math.random() < (isDerbyMatch ? 0.14 : 0.055)) {
        const target = outfield[Math.floor(Math.random() * outfield.length)];
        if (target) {
          const minute = Math.max(14, Math.min(89, Math.floor(15 + Math.random() * 74)));
          applyRedToPlayer(target, sideClub, minute, false);
        }
      }
    }

    // Realistic in-match injury risk
    if (Math.random() < (isDerbyMatch ? 0.09 : 0.055)) {
      const victim = outfield[Math.floor(Math.random() * outfield.length)];
      if (victim && (victim.injuryDays ?? 0) === 0) {
        const minute = Math.max(10, Math.min(86, Math.floor(12 + Math.random() * 74)));
        const days = 5 + Math.floor(Math.random() * 19);
        const reason = INJURY_REASONS[Math.floor(Math.random() * INJURY_REASONS.length)];
        victim.injuryDays = days;
        victim.injuryReason = reason;
        events.push({
          minute,
          type: 'injury',
          clubId: sideClub.id,
          playerId: victim.id,
          playerName: victim.name,
          description: `Injury: ${victim.name} (${sideClub.shortName}) forced off with ${reason} (~${days} days out).`,
        });
        if (sideClub.id === state.userClubId) {
          state.urgentAlerts.unshift({
            id: uid('alt'),
            type: 'injury',
            title: `Injury Alert: ${victim.name}`,
            body: `${victim.name} suffered a ${reason} and is expected to miss ~${days} days.`,
            date: match.date,
            relatedId: victim.id,
          });
        }
      }
    }
  };

  processDisciplineForSide(homeLineup, home);
  processDisciplineForSide(awayLineup, away);
  events.sort((a, b) => a.minute - b.minute);

  // Update EVERY player's season & career stats (goals, assists, avgRating, cleanSheets, goalsConceded, international caps!)
  let bestPlayer: Player | null = null;
  let bestRating = -1;

  const applyLineupStats = (lineup: Player[], conceded: number, scored: number, sideClub: Club) => {
    const cleanSheet = conceded === 0;
    for (const p of lineup) {
      const s = p.currentSeason;
      const g = goalsMap.get(p.id) ?? 0;
      const a = assistsMap.get(p.id) ?? 0;
      const matchRating = Number(
        Math.max(
          5.2,
          Math.min(
            9.9,
            6.5 +
              g * 0.95 +
              a * 0.65 +
              (cleanSheet && (p.pos === 'GK' || p.pos === 'DEF') ? 0.65 : 0) +
              (scored > conceded ? 0.35 : scored < conceded ? -0.35 : 0) +
              (Math.random() - 0.45) * 0.9
          )
        ).toFixed(2)
      );

      const prevTotalApps = s.appearances;
      s.appearances += 1;
      s.starts += 1;
      s.minutes += 90;
      s.goals += g;
      s.assists += a;
      if (cleanSheet && (p.pos === 'GK' || p.pos === 'DEF')) {
        s.cleanSheets += 1;
      }
      if (p.pos === 'GK' || p.pos === 'DEF') {
        s.goalsConceded += conceded;
      }
      if (match.isInternational) {
        p.internationalCaps = (p.internationalCaps ?? 0) + 1;
        p.internationalGoals = (p.internationalGoals ?? 0) + g;
      }
      s.avgRating = Number(((s.avgRating * prevTotalApps + matchRating) / s.appearances).toFixed(2));
      p.minutesPlayedSeason += 90;
      p.sharpness = Math.min(100, p.sharpness + 2);
      p.morale = Math.max(30, Math.min(100, p.morale + (scored > conceded ? 3 : scored < conceded ? -2 : 1)));

      if (matchRating > bestRating) {
        bestRating = matchRating;
        bestPlayer = p;
      }
      if (!match.isInternational && state.clubs[sideClub.id]) {
        s.clubId = sideClub.id;
        s.clubName = sideClub.name;
      }
      updatePlayerCareerTotals(p);
    }
  };

  applyLineupStats(homeLineup, awayGoals, homeGoals, home);
  applyLineupStats(awayLineup, homeGoals, awayGoals, away);

  if (bestPlayer) {
    const bp = bestPlayer as Player;
    match.mvpPlayerId = bp.id;
    bp.currentSeason.mvps += 1;
    updatePlayerCareerTotals(bp);
    events.push({
      minute: 90,
      type: 'mvp',
      clubId: bp.clubId ?? home.id,
      playerId: bp.id,
      playerName: bp.name,
      description: `Match MVP: ${bp.name} (${bestRating.toFixed(1)} Rating)`,
    });
  }

  events.sort((a, b) => a.minute - b.minute);
  match.events = events;
  match.highlights3D = highlights3D.sort((a, b) => a.minute - b.minute);

  // Update League Table & Board Confidence
  if (match.leagueId) {
    const league = state.leagues.find((l) => l.id === match.leagueId);
    if (league) {
      const hRow = league.table.find((r) => r.clubId === home.id);
      const aRow = league.table.find((r) => r.clubId === away.id);
      if (hRow && aRow) {
        hRow.played++; aRow.played++;
        hRow.gf += homeGoals; hRow.ga += awayGoals; hRow.gd = hRow.gf - hRow.ga;
        aRow.gf += awayGoals; aRow.ga += homeGoals; aRow.gd = aRow.gf - aRow.ga;
        if (homeGoals > awayGoals) {
          hRow.won++; hRow.points += 3; hRow.form = [...hRow.form.slice(-4), 'W'];
          aRow.lost++; aRow.form = [...aRow.form.slice(-4), 'L'];
          if (state.clubs[home.id]) state.clubs[home.id].boardConfidence = Math.min(100, state.clubs[home.id].boardConfidence + 2);
          if (state.clubs[away.id]) state.clubs[away.id].boardConfidence = Math.max(10, state.clubs[away.id].boardConfidence - 2);
        } else if (awayGoals > homeGoals) {
          aRow.won++; aRow.points += 3; aRow.form = [...aRow.form.slice(-4), 'W'];
          hRow.lost++; hRow.form = [...hRow.form.slice(-4), 'L'];
          if (state.clubs[away.id]) state.clubs[away.id].boardConfidence = Math.min(100, state.clubs[away.id].boardConfidence + 3);
          if (state.clubs[home.id]) state.clubs[home.id].boardConfidence = Math.max(10, state.clubs[home.id].boardConfidence - 3);
        } else {
          hRow.drawn++; hRow.points++; hRow.form = [...hRow.form.slice(-4), 'D'];
          aRow.drawn++; aRow.points++; aRow.form = [...aRow.form.slice(-4), 'D'];
        }
        recalcLeagueTable(league, state.clubs);
        league.currentRound = Math.max(league.currentRound, match.round);
      }
    }
  }

  // Update non-league Competition Showcase Matches & Swiss League Phase Table
  if (match.competitionId) {
    const comp = state.competitions.find((c) => c.id === match.competitionId);
    if (comp) {
      const mvp = bestPlayer as Player | null;
      const goalLines = events
        .filter((e) => e.type === 'goal')
        .map((e) => `${e.minute}' GOAL ${e.clubId === home.id ? home.shortName : away.shortName}: ${e.playerName}`);
      comp.recentMatches = [
        {
          id: match.id,
          round: match.stageLabel ?? `Round ${match.round}`,
          date: match.date,
          homeId: home.id,
          homeName: home.name,
          awayId: away.id,
          awayName: away.name,
          homeGoals,
          awayGoals,
          venue: match.neutralVenue ?? home.stadium.name,
          attendance: `${(36 + Math.floor(Math.random() * 44)).toLocaleString()},${100 + Math.floor(Math.random() * 890)}`,
          mvpName: mvp?.name ?? home.shortName,
          mvpPlayerId: mvp?.id,
          highlights: goalLines.length ? goalLines : ["81' Tactical battle decided by late defending"],
        },
        ...(comp.recentMatches ?? []),
      ].slice(0, 12);

      if (comp.liveTable && !match.isInternational) {
        const hRow = comp.liveTable.find((r) => r.clubId === home.id);
        const aRow = comp.liveTable.find((r) => r.clubId === away.id);
        if (hRow && aRow) {
          hRow.played++; aRow.played++;
          hRow.gd += homeGoals - awayGoals;
          aRow.gd += awayGoals - homeGoals;
          if (homeGoals > awayGoals) { hRow.won++; hRow.points += 3; aRow.lost++; }
          else if (awayGoals > homeGoals) { aRow.won++; aRow.points += 3; hRow.lost++; }
          else { hRow.drawn++; hRow.points++; aRow.drawn++; aRow.points++; }
          comp.liveTable.sort((x, y) => (y.points !== x.points ? y.points - x.points : y.gd - x.gd));
          comp.liveTable.forEach((r, idx) => {
            r.status = idx < 8 ? 'r16' : idx < 24 ? 'playoff' : 'eliminated';
          });
        }
      }

      // Live Competition Statistical Leaders (Top Scorer, Assister, Rating, Clean Sheets, Conceded, MVPs)
      if (!comp.leaders) {
        comp.leaders = { topScorers: [], topAssists: [], topRatings: [], topCleanSheets: [], goalsConceded: [], topMvps: [] };
      }
      if (!comp.leaders.topMvps) comp.leaders.topMvps = [];
      const upsertLeader = (arr: typeof comp.leaders.topScorers, p: Player, clubObj: Club, delta: number, isAvg = false) => {
        if (!p) return;
        const existing = arr.find((x) => x.playerId === p.id || x.playerName === p.name);
        if (existing) {
          if (isAvg) {
            existing.value = Number(((existing.value * existing.apps + delta) / (existing.apps + 1)).toFixed(2));
          } else {
            existing.value += delta;
          }
          existing.apps += 1;
        } else if (delta > 0 || isAvg) {
          arr.push({
            playerId: p.id,
            playerName: p.name,
            clubId: clubObj.id,
            clubName: clubObj.name,
            nationality: p.nationality,
            value: isAvg ? Number(delta.toFixed(2)) : delta,
            apps: 1,
            note: p.pos,
          });
        }
        arr.sort((a, b) => b.value - a.value);
        if (arr.length > 15) arr.length = 15;
      };
      const feedSide = (lineup: Player[], side: Club, conceded: number) => {
        for (const p of lineup) {
          const g = goalsMap.get(p.id) ?? 0;
          const a = assistsMap.get(p.id) ?? 0;
          if (g > 0) upsertLeader(comp.leaders!.topScorers, p, side, g);
          if (a > 0) upsertLeader(comp.leaders!.topAssists, p, side, a);
          upsertLeader(comp.leaders!.topRatings, p, side, p.currentSeason.avgRating || 6.8, true);
          if (p.pos === 'GK' || p.pos === 'DEF') {
            if (conceded === 0) upsertLeader(comp.leaders!.topCleanSheets, p, side, 1);
            if (p.pos === 'GK') upsertLeader(comp.leaders!.goalsConceded, p, side, conceded);
          }
        }
      };
      feedSide(homeLineup, home, awayGoals);
      feedSide(awayLineup, away, homeGoals);
      if (mvp) {
        const mvpSide = homeLineup.some((lp) => lp.id === mvp.id) ? home : away;
        upsertLeader(comp.leaders.topMvps, mvp, mvpSide, 1);
      }
    }
  }

  // Update Head-to-Head Stats for Manager Rivalries & 91+ Player Rivalries
  const hCoach = home.coachId ? state.coaches[home.coachId] : undefined;
  const aCoach = away.coachId ? state.coaches[away.coachId] : undefined;
  if (hCoach && aCoach && hCoach.id !== aCoach.id) {
    const hRiv = hCoach.rivalries?.find((r) => r.rivalCoachId === aCoach.id);
    const aRiv = aCoach.rivalries?.find((r) => r.rivalCoachId === hCoach.id);
    if (hRiv) {
      hRiv.matchesPlayed += 1;
      if (homeGoals > awayGoals) hRiv.wins += 1;
      else if (homeGoals === awayGoals) hRiv.draws += 1;
      else hRiv.losses += 1;
    }
    if (aRiv) {
      aRiv.matchesPlayed += 1;
      if (awayGoals > homeGoals) aRiv.wins += 1;
      else if (homeGoals === awayGoals) aRiv.draws += 1;
      else aRiv.losses += 1;
    }
  }

  for (const hp of homeLineup) {
    if (hp.ovr < 91 || !hp.rivalries?.length) continue;
    for (const ap of awayLineup) {
      if (ap.ovr < 91) continue;
      const hr = hp.rivalries.find((r) => r.rivalPlayerId === ap.id);
      if (hr) {
        hr.matchesPlayed += 1;
        hr.goalsScored += goalsMap.get(hp.id) ?? 0;
        hr.assistsRegistered += assistsMap.get(hp.id) ?? 0;
        if (homeGoals > awayGoals) hr.wins += 1;
        else if (homeGoals === awayGoals) hr.draws += 1;
        else hr.losses += 1;
      }
      const ar = ap.rivalries?.find((r) => r.rivalPlayerId === hp.id);
      if (ar) {
        ar.matchesPlayed += 1;
        ar.goalsScored += goalsMap.get(ap.id) ?? 0;
        ar.assistsRegistered += assistsMap.get(ap.id) ?? 0;
        if (awayGoals > homeGoals) ar.wins += 1;
        else if (homeGoals === awayGoals) ar.draws += 1;
        else ar.losses += 1;
      }
    }
  }

  // Mandatory Social Feed posts for Matchday MVP, Rivals TerraceTalk & user matches
  const isUserMatch =
    home.id === state.userClubId ||
    away.id === state.userClubId ||
    (Boolean(state.userNationalTeamId) && (home.id === state.userNationalTeamId || away.id === state.userNationalTeamId));
  const has91Clash =
    homeLineup.some((p) => p.ovr >= 91) && awayLineup.some((p) => p.ovr >= 91);
  const hasManagerRivalry = Boolean(
    hCoach && aCoach && hCoach.rivalries?.some((r) => r.rivalCoachId === aCoach.id)
  );

  if (isDerbyMatch || hasManagerRivalry || (has91Clash && (isUserMatch || cardsThisMatch.length > 0 || Math.random() < 0.45))) {
    const winnerClub = homeGoals > awayGoals ? home : awayGoals > homeGoals ? away : null;
    const rType = isDerbyMatch ? 'club' : hasManagerRivalry ? 'manager' : 'player91';
    const cardSnippet = cardsThisMatch.length > 0 ? ` Cards flew: ${cardsThisMatch.slice(0, 2).join(', ')}.` : '';
    pushSocial(state, {
      date: match.date,
      authorId: winnerClub?.id ?? home.id,
      authorName: isDerbyMatch ? 'TerraceTalk Derbies' : hasManagerRivalry ? 'Touchline Duel' : '91+ Rivalry Wire',
      authorHandle: isDerbyMatch ? '@rivalterrace' : hasManagerRivalry ? '@touchlineduel' : '@elite91clash',
      authorType: 'fan',
      clubId: state.clubs[home.id] ? (winnerClub?.id ?? home.id) : undefined,
      countryCode: home.countryCode,
      context: 'rivalry',
      rivalryType: rType,
      headline: winnerClub
        ? `RIVALRY VERDICT: ${winnerClub.shortName} Claims Bragging Rights (${home.shortName} ${homeGoals}–${awayGoals} ${away.shortName})`
        : `FIERY STALEMATE: ${home.shortName} ${homeGoals}–${awayGoals} ${away.shortName} Splits Rival Terraces`,
      body: `Tempers flared across ${match.competitionName} as ${home.name} hosted ${away.name}.${cardSnippet} Fans on both sides are already counting down to the return fixture.`,
      sentiment: cardsThisMatch.length > 0 ? 'warning' : 'dramatic',
    });
  }

  if (isUserMatch || opts?.emitSocial) {
    const mvp = bestPlayer as Player | null;
    pushSocial(state, {
      date: match.date,
      authorId: 'press_matchday',
      authorName: 'TerraceTalk Live',
      authorHandle: '@terracetalk',
      authorType: 'pundit',
      clubId: state.clubs[home.id] ? (homeGoals >= awayGoals ? home.id : away.id) : undefined,
      countryCode: home.countryCode,
      context: 'mvp',
      headline: `${home.shortName} ${homeGoals}–${awayGoals} ${away.shortName}: ${mvp ? mvp.name : 'Full-Time'} Crowned MVP`,
      body: mvp
        ? `${mvp.name} delivered a ${bestRating.toFixed(1)} rating masterclass in ${match.competitionName} as ${home.name} hosted ${away.name}.`
        : `Final whistle in ${match.competitionName}: ${home.name} ${homeGoals}–${awayGoals} ${away.name}.`,
      sentiment: isUserMatch ? 'dramatic' : 'positive',
    });
  }

  return match;
}

export function refreshYouthScoutBatch(state: GameState, clubId: string, filter?: ScoutFilterOptions): void {
  const club = state.clubs[clubId];
  if (!club) return;
  const legends = state.retiredLegends.map((id) => state.players[id]).filter(Boolean);
  const seed = Math.floor(Math.random() * 9999999) + state.settings.seasonNumber * 101;
  const batch = createYouthScoutBatch(club, state.settings.currentDate, seed, legends, filter);
  state.youthScoutBatches[clubId] = batch;

  const legacyKid = batch.prospects.find((p) => p.lineage?.isAcademyLegacyKid);
  if (legacyKid && clubId === state.userClubId) {
    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: clubId,
      authorName: 'Academy Insider',
      authorHandle: '@academyinsider',
      authorType: 'journalist',
      clubId,
      countryCode: legacyKid.nationality,
      context: 'legacyKidIntake',
      headline: `Legacy Scout Report: ${legacyKid.name} (${legacyKid.ovr} OVR)`,
      body: `Son of legend ${legacyKid.lineage?.parentName} has appeared in ${club.name}'s 8-player youth scouting batch with ${legacyKid.potentialOvr} potential.`,
      sentiment: 'positive',
    });
  }
}

export function recruitTargetedYouth(
  state: GameState,
  clubId: string,
  countryCode: string,
  position: Position
): { ok: boolean; msg: string; playerId?: string } {
  const club = state.clubs[clubId];
  if (!club) return { ok: false, msg: 'Club not found.' };
  const legends = state.retiredLegends.map((id) => state.players[id]).filter(Boolean);
  const seed = Math.floor(Math.random() * 9999999) + club.youthIds.length * 37 + state.settings.seasonNumber * 73;
  const prospect = createTargetedYouthProspect(club, countryCode, position, state.settings.currentDate, seed, legends);
  const fee = Math.round(prospect.value * 0.12);
  if (club.budget < fee) {
    return { ok: false, msg: `Insufficient club funds ($${(fee / 1_000_000).toFixed(2)}M compensation needed).` };
  }
  club.budget -= fee;
  state.players[prospect.id] = prospect;
  club.youthIds.unshift(prospect.id);

  pushSocial(state, {
    date: state.settings.currentDate,
    authorId: clubId,
    authorName: club.name,
    authorHandle: `@${club.shortName.toLowerCase()}official`,
    authorType: 'club',
    clubId,
    countryCode,
    context: prospect.lineage ? 'legacyKidIntake' : 'youthBreakthrough',
    headline: `GLOBAL ACADEMY SIGNING: ${club.shortName} Recruits ${prospect.name} (${prospect.pos}, ${countryCode})`,
    body: `${prospect.name} (${prospect.age}, ${prospect.ovr} OVR / ${prospect.potentialOvr} POT) joins ${club.name}'s youth academy from ${COUNTRY_NAMES[countryCode] ?? countryCode}.`,
    sentiment: 'positive',
  });

  return { ok: true, msg: `Recruited ${prospect.name} (${prospect.pos}, ${prospect.ovr} OVR) from ${COUNTRY_NAMES[countryCode] ?? countryCode}!`, playerId: prospect.id };
}

export function signScoutProspect(state: GameState, clubId: string, prospectId: string): { ok: boolean; msg: string } {
  const club = state.clubs[clubId];
  const batch = state.youthScoutBatches[clubId];
  if (!club || !batch) return { ok: false, msg: 'Scouting batch unavailable.' };
  const idx = batch.prospects.findIndex((p) => p.id === prospectId);
  if (idx === -1) return { ok: false, msg: 'Prospect not found.' };
  const p = batch.prospects[idx];
  const fee = Math.round(p.value * 0.15);
  if (club.budget < fee) return { ok: false, msg: 'Insufficient club funds for signing compensation.' };
  club.budget -= fee;
  p.clubId = clubId;
  p.isYouth = true;
  state.players[p.id] = p;
  club.youthIds.push(p.id);
  batch.prospects.splice(idx, 1);

  pushSocial(state, {
    date: state.settings.currentDate,
    authorId: clubId,
    authorName: club.name,
    authorHandle: `@${club.shortName.toLowerCase()}official`,
    authorType: 'club',
    clubId,
    countryCode: p.nationality,
    context: p.lineage ? 'legacyKidIntake' : 'youthBreakthrough',
    headline: `${club.shortName} Signs ${p.ovr} OVR Youth Prospect ${p.name}`,
    body: p.lineage
      ? `Legacy talent ${p.name} (son of ${p.lineage.parentName}) officially joins ${club.name}'s academy!`
      : `${p.name} (${p.age}, ${p.pos}) has signed academy terms with ${club.name}. Potential: ${p.potentialOvr}.`,
    sentiment: 'positive',
  });
  return { ok: true, msg: `${p.name} signed to Youth Academy.` };
}

export function promoteYouthPlayer(state: GameState, clubId: string, playerId: string): { ok: boolean; msg: string } {
  const club = state.clubs[clubId];
  const p = state.players[playerId];
  if (!club || !p) return { ok: false, msg: 'Player not found.' };
  club.youthIds = club.youthIds.filter((id) => id !== playerId);
  if (!club.rosterIds.includes(playerId)) club.rosterIds.push(playerId);
  p.isYouth = false;
  p.contractYears = 4;
  p.transferHistory.push({
    season: state.settings.seasonLabel,
    date: state.settings.currentDate,
    fromClubId: clubId,
    toClubId: clubId,
    feeUsd: 0,
    type: 'youthPromotion',
  });
  pushSocial(state, {
    date: state.settings.currentDate,
    authorId: clubId,
    authorName: club.name,
    authorHandle: `@${club.shortName.toLowerCase()}official`,
    authorType: 'club',
    clubId,
    countryCode: p.nationality,
    context: 'youthBreakthrough',
    headline: `${p.name} Promoted to ${club.name} Senior Squad`,
    body: `Academy graduate ${p.name} (${p.age}, ${p.ovr} OVR) steps up to the first team.`,
    sentiment: 'positive',
  });
  state.urgentAlerts.unshift({
    id: uid('alt'),
    type: 'youthPromotion',
    title: `Youth Promoted: ${p.name} (${club.shortName})`,
    body: `${club.name} promoted ${p.age}yo ${p.pos} ${p.name} (${p.ovr} OVR) from the academy to the first team.`,
    date: state.settings.currentDate,
    relatedId: p.id,
  });
  if (state.urgentAlerts.length > 40) state.urgentAlerts.length = 40;
  return { ok: true, msg: `${p.name} promoted to senior squad.` };
}

export function executeTransfer(
  state: GameState,
  playerId: string,
  toClubId: string,
  feeUsd: number,
  type: 'permanent' | 'loan' = 'permanent',
  buyOptionUsd?: number
): { ok: boolean; refused?: boolean; msg: string } {
  const p = state.players[playerId];
  const toClub = state.clubs[toClubId];
  if (!p || !toClub) return { ok: false, msg: 'Invalid player or club.' };
  if (p.isRetired) return { ok: false, msg: 'Cannot sign a retired player.' };
  const fromClub = p.clubId ? state.clubs[p.clubId] : null;

  // Transfer refusal check for disliked/rival clubs!
  if (p.dislikedClubs.includes(toClubId) || (fromClub && fromClub.rivals.includes(toClubId) && p.morale >= 60)) {
    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: 'fab_refusal',
      authorName: 'Transfer Desk',
      authorHandle: '@transferdesk',
      authorType: 'journalist',
      clubId: toClubId,
      countryCode: p.nationality,
      context: 'transfer',
      headline: `REFUSED: ${p.name} Rejects Move to Rival ${toClub.shortName}`,
      body: `${p.name} turned down personal terms with ${toClub.name}, citing fierce club rivalry and loyalty.`,
      sentiment: 'warning',
    });
    state.completedDeals.unshift({
      id: uid('deal'),
      date: state.settings.currentDate,
      season: state.settings.seasonLabel,
      playerId: p.id,
      playerName: p.name,
      nationality: p.nationality,
      ovr: p.ovr,
      fromClubId: fromClub?.id ?? null,
      fromClubName: fromClub?.name ?? 'Free Agent',
      toClubId,
      toClubName: toClub.name,
      feeUsd,
      type: 'refused',
      note: 'Player refused rival/disliked club',
    });
    return { ok: false, refused: true, msg: `${p.name} refused the move to rival/disliked club ${toClub.name}!` };
  }

  if (toClub.budget < feeUsd) {
    return { ok: false, msg: `${toClub.name} lacks the funds for this fee.` };
  }

  toClub.budget -= feeUsd;
  if (fromClub) {
    fromClub.budget += feeUsd;
    fromClub.rosterIds = fromClub.rosterIds.filter((id) => id !== playerId);
    fromClub.lineupIds = fromClub.lineupIds.filter((id) => id !== playerId);
    fromClub.transferHistory.unshift({
      season: state.settings.seasonLabel,
      date: state.settings.currentDate,
      fromClubId: fromClub.id,
      toClubId,
      feeUsd,
      type: type === 'loan' ? 'loan' : 'transfer',
    });
  }

  p.clubId = toClubId;
  p.isYouth = false;
  p.contractYears = type === 'loan' ? 1 : 4;
  p.morale = Math.min(100, p.morale + 10);
  if (type === 'loan' && fromClub) {
    p.loanInfo = {
      fromClubId: fromClub.id,
      toClubId,
      endDate: addDays(state.settings.currentDate, 300),
      buyOptionUsd,
    };
  } else {
    p.loanInfo = undefined;
  }

  if (!toClub.rosterIds.includes(playerId)) toClub.rosterIds.push(playerId);
  p.transferHistory.unshift({
    season: state.settings.seasonLabel,
    date: state.settings.currentDate,
    fromClubId: fromClub?.id ?? null,
    toClubId,
    feeUsd,
    type: fromClub ? (type === 'loan' ? 'loan' : 'transfer') : 'free',
  });
  toClub.transferHistory.unshift(p.transferHistory[0]);

  state.completedDeals.unshift({
    id: uid('deal'),
    date: state.settings.currentDate,
    season: state.settings.seasonLabel,
    playerId: p.id,
    playerName: p.name,
    nationality: p.nationality,
    ovr: p.ovr,
    fromClubId: fromClub?.id ?? null,
    fromClubName: fromClub?.name ?? 'Free Agent',
    toClubId,
    toClubName: toClub.name,
    feeUsd,
    type: fromClub ? (type === 'loan' ? 'loan' : 'permanent') : 'free',
    note: isBlockbusterUsd(feeUsd, state.settings) ? 'Blockbuster $50M+ Global Deal' : undefined,
  });

  const blockbuster = isBlockbusterUsd(feeUsd, state.settings);
  pushSocial(state, {
    date: state.settings.currentDate,
    authorId: toClubId,
    authorName: blockbuster ? 'Global Transfer Alert' : toClub.name,
    authorHandle: blockbuster ? '@transferdesk' : `@${toClub.shortName.toLowerCase()}official`,
    authorType: blockbuster ? 'journalist' : 'club',
    clubId: toClubId,
    countryCode: p.nationality,
    context: blockbuster ? 'blockbusterTransfer' : 'signing',
    headline: blockbuster
      ? `BLOCKBUSTER ($50M+): ${p.name} Completes ${Math.round(feeUsd / 1_000_000)}M Move to ${toClub.shortName}`
      : `OFFICIAL: ${toClub.shortName} Signs ${p.name} (${p.ovr} OVR)`,
    body: fromClub
      ? `${p.name} leaves ${fromClub.name} to join ${toClub.name} on a ${type === 'loan' ? 'season loan' : 'permanent deal'} for $${(feeUsd / 1_000_000).toFixed(1)}M.`
      : `Free agent ${p.name} signs a fresh contract with ${toClub.name}.`,
    feeUsdEquiv: feeUsd,
    sentiment: blockbuster ? 'dramatic' : 'positive',
  });

  if (blockbuster) {
    state.urgentAlerts.push({
      id: uid('al'),
      title: 'Blockbuster $50M+ Transfer',
      body: `${p.name} joined ${toClub.name} for $${(feeUsd / 1_000_000).toFixed(1)}M.`,
      type: 'transfer',
      date: state.settings.currentDate,
      relatedId: p.id,
    });
  }

  return { ok: true, msg: `${p.name} signed for ${toClub.name}!` };
}

export function releasePlayer(state: GameState, playerId: string): { ok: boolean; msg: string } {
  const p = state.players[playerId];
  if (!p || !p.clubId) return { ok: false, msg: 'Player is already a free agent.' };
  const club = state.clubs[p.clubId];
  if (club) {
    club.rosterIds = club.rosterIds.filter((id) => id !== playerId);
    club.youthIds = club.youthIds.filter((id) => id !== playerId);
    club.lineupIds = club.lineupIds.filter((id) => id !== playerId);
    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: club.id,
      authorName: club.name,
      authorHandle: `@${club.shortName.toLowerCase()}official`,
      authorType: 'club',
      clubId: club.id,
      countryCode: p.nationality,
      context: 'release',
      headline: `RELEASED: ${club.shortName} Parts Ways with ${p.name}`,
      body: `${p.name} (${p.age}, ${p.ovr} OVR) enters the free-agent pool immediately after leaving ${club.name}.`,
      sentiment: 'warning',
    });
  }
  p.transferHistory.unshift({
    season: state.settings.seasonLabel,
    date: state.settings.currentDate,
    fromClubId: p.clubId,
    toClubId: null,
    feeUsd: 0,
    type: 'release',
  });
  state.completedDeals.unshift({
    id: uid('deal'),
    date: state.settings.currentDate,
    season: state.settings.seasonLabel,
    playerId: p.id,
    playerName: p.name,
    nationality: p.nationality,
    ovr: p.ovr,
    fromClubId: p.clubId,
    fromClubName: club?.name ?? 'Unknown Club',
    toClubId: null,
    toClubName: 'Free Agency',
    feeUsd: 0,
    type: 'release',
  });
  p.clubId = null;
  p.contractYears = 0;
  p.morale = Math.max(40, p.morale - 12);
  return { ok: true, msg: `${p.name} released to free agency.` };
}

export const MAX_STADIUM_CAPACITY = 100_000;

export function upgradeClubStadium(state: GameState, clubId: string, silent = false): { ok: boolean; msg: string } {
  const club = state.clubs[clubId];
  if (!club) return { ok: false, msg: 'Club not found.' };
  if (club.stadium.capacity >= MAX_STADIUM_CAPACITY) {
    return { ok: false, msg: `Stadium already at maximum capacity (${MAX_STADIUM_CAPACITY.toLocaleString()} seats).` };
  }
  if (club.budget < club.stadium.upgradeCostUsd) return { ok: false, msg: 'Insufficient funds for stadium expansion.' };
  const addSeats = Math.min(10_000, MAX_STADIUM_CAPACITY - club.stadium.capacity);
  club.budget -= club.stadium.upgradeCostUsd;
  club.stadium.capacity += addSeats;
  club.stadium.level = (
    club.stadium.capacity >= 80_000
      ? 5
      : club.stadium.capacity >= 60_000
      ? 4
      : club.stadium.capacity >= 42_000
      ? 3
      : club.stadium.capacity >= 26_000
      ? 2
      : 1
  ) as 1 | 2 | 3 | 4 | 5;
  club.stadium.roofType =
    club.stadium.capacity >= 80_000
      ? 'dome'
      : club.stadium.capacity >= 55_000
      ? 'full'
      : club.stadium.capacity >= 30_000
      ? 'partial'
      : 'open';
  club.stadium.upgradeCostUsd =
    club.stadium.capacity >= MAX_STADIUM_CAPACITY
      ? 0
      : Math.round(Math.min(95_000_000, Math.max(18_000_000, club.stadium.upgradeCostUsd * 1.18)));
  club.reputation = Math.min(99, club.reputation + 1);
  if (!silent || clubId === state.userClubId) {
    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: clubId,
      authorName: club.name,
      authorHandle: `@${club.shortName.toLowerCase()}official`,
      authorType: 'club',
      clubId,
      countryCode: club.countryCode,
      context: 'stadiumUpgrade',
      headline: `${club.shortName} Expands ${club.stadium.name} to ${club.stadium.capacity.toLocaleString()} Seats`,
      body: `Added +${addSeats.toLocaleString()} seats (${club.stadium.roofType} roof, Level ${club.stadium.level}), boosting matchday revenues.`,
      sentiment: 'positive',
    });
  }
  state.urgentAlerts.unshift({
    id: uid('alt'),
    type: 'stadium',
    title: `Stadium Upgraded: ${club.shortName}`,
    body: `${club.stadium.name} expanded by +${addSeats.toLocaleString()} to ${club.stadium.capacity.toLocaleString()} seats.`,
    date: state.settings.currentDate,
    relatedId: club.id,
  });
  if (state.urgentAlerts.length > 40) state.urgentAlerts.length = 40;
  return { ok: true, msg: `Stadium expanded to ${club.stadium.capacity.toLocaleString()} seats!` };
}

export function upgradeClubAcademy(state: GameState, clubId: string, silent = false): { ok: boolean; msg: string } {
  const club = state.clubs[clubId];
  if (!club) return { ok: false, msg: 'Club not found.' };
  if (club.youthAcademy.level >= 5) return { ok: false, msg: 'Youth Academy already at maximum Level 5.' };
  const cost = club.youthAcademy.level * 12_000_000;
  if (club.budget < cost) return { ok: false, msg: 'Insufficient funds for academy upgrade.' };
  club.budget -= cost;
  club.youthAcademy.level = (club.youthAcademy.level + 1) as 1 | 2 | 3 | 4 | 5;
  club.youthAcademy.value += 22_000_000;
  club.youthAcademy.reputation = Math.min(99, club.youthAcademy.reputation + 5);
  club.youthAcademy.youthCoachQuality = Math.min(99, club.youthAcademy.youthCoachQuality + 4);
  club.youthAcademy.minScoutOvr = club.youthAcademy.level >= 3 ? 75 : 68;
  club.youthAcademy.legacyKidChance = Math.min(0.85, club.youthAcademy.legacyKidChance + 0.08);
  if (!silent || clubId === state.userClubId) {
    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: clubId,
      authorName: club.name,
      authorHandle: `@${club.shortName.toLowerCase()}official`,
      authorType: 'club',
      clubId,
      countryCode: club.countryCode,
      context: 'academyUpgrade',
      headline: `${club.shortName} Upgrades Youth Academy to Level ${club.youthAcademy.level}`,
      body: `Academy value rises to $${Math.round(club.youthAcademy.value / 1_000_000)}M, improving 75+ OVR youth scout odds and legacy kid development.`,
      sentiment: 'positive',
    });
  }
  return { ok: true, msg: `Youth Academy upgraded to Level ${club.youthAcademy.level}!` };
}

export function getClubTakeoverPrice(state: GameState, clubId: string): number {
  const club = state.clubs[clubId];
  if (!club) return 0;
  return Math.round(club.reputation * 2_400_000 + Math.max(0, club.budget) * 0.45);
}

export function isUserClubOwner(state: GameState, clubId: string): boolean {
  if (!clubId) return false;
  return Boolean(state.clubs[clubId]?.userOwned || state.userOwnedClubIds?.includes(clubId));
}

export function isOwnerDelegatedClub(state: GameState, clubId?: string | null): boolean {
  if (!clubId) return false;
  return isUserClubOwner(state, clubId);
}

export function buyClub(state: GameState, clubId: string): { ok: boolean; msg: string } {
  const club = state.clubs[clubId];
  if (!club) return { ok: false, msg: 'Club not found.' };
  if (isUserClubOwner(state, clubId)) {
    return { ok: false, msg: `You already own ${club.name}.` };
  }

  const price = getClubTakeoverPrice(state, clubId);
  const funds = state.userPersonalFundsUsd ?? 500_000_000;
  if (funds < price) {
    return { ok: false, msg: `Insufficient personal funds. You need $${(price / 1_000_000).toFixed(1)}M to buy ${club.name}.` };
  }

  state.userPersonalFundsUsd = funds - price;
  club.userOwned = true;
  club.ownerName = state.userCoachName;
  club.ownerIsFormerPlayer = false;
  club.formerPlayerOwnerId = undefined;
  club.boardConfidence = 100;

  if (!state.userOwnedClubIds) state.userOwnedClubIds = [];
  if (!state.userOwnedClubIds.includes(clubId)) state.userOwnedClubIds.push(clubId);

  const capitalInjection = Math.round(price * 0.15);
  club.budget += capitalInjection;

  // Hand senior management over to a Head Coach (user retains Player Roles & Youth Academy + Hiring/Sacking)
  if (!club.coachId || !state.coaches[club.coachId] || state.coaches[club.coachId].name === state.userCoachName) {
    const oldUserCoach = club.coachId ? state.coaches[club.coachId] : undefined;
    const replacement = Object.values(state.coaches).find(
      (c) => (c.status === 'freeAgent' || c.status === 'sacked') && !c.isRetired && c.name !== state.userCoachName
    );
    if (replacement) {
      if (oldUserCoach && oldUserCoach.name === state.userCoachName) {
        oldUserCoach.clubId = null;
        oldUserCoach.status = 'retired';
      }
      replacement.clubId = club.id;
      replacement.status = 'active';
      replacement.boardConfidence = 90;
      replacement.pastClubs.unshift({
        clubId: club.id,
        clubName: club.name,
        fromSeason: state.settings.seasonLabel,
        toSeason: 'Present',
      });
      club.coachId = replacement.id;
    }
  }
  applyOwnerDelegatedManagerAutomation(state, club);

  pushSocial(state, {
    date: state.settings.currentDate,
    authorId: 'press_takeover',
    authorName: 'Global Ownership Wire',
    authorHandle: '@clubownership',
    authorType: 'newspaper',
    clubId: club.id,
    countryCode: club.countryCode,
    context: 'takeover',
    headline: `TAKEOVER COMPLETE: ${state.userCoachName} Buys ${club.name}!`,
    body: `${state.userCoachName} acquired full ownership of ${club.name} for $${(price / 1_000_000).toFixed(1)}M, delegating first-team duties to ${state.coaches[club.coachId]?.name ?? 'the Head Coach'} while retaining Player Roles & Youth Academy control.`,
    feeUsdEquiv: price,
    sentiment: 'dramatic',
  });

  state.urgentAlerts.unshift({
    id: uid('al_own'),
    title: `You Bought ${club.name}!`,
    body: `Owner Transition active: Head Coach ${state.coaches[club.coachId]?.name ?? 'TBD'} handles senior lineups, tactics & matchdays while you manage Player Roles, Youth Academy, and Manager Hiring/Sacking.`,
    type: 'board',
    date: state.settings.currentDate,
    relatedId: club.id,
  });
  if (state.urgentAlerts.length > 40) state.urgentAlerts.length = 40;

  return { ok: true, msg: `You now own ${club.name}! Your Head Coach manages senior team duties while you oversee Player Roles & Youth Academy.` };
}

export function sackClubManager(state: GameState, clubId: string): { ok: boolean; msg: string } {
  const club = state.clubs[clubId];
  if (!club) return { ok: false, msg: 'Club not found.' };
  if (!isUserClubOwner(state, clubId)) {
    return { ok: false, msg: `You must own ${club.name} before sacking its manager.` };
  }

  const oldCoach = club.coachId ? state.coaches[club.coachId] : undefined;
  if (!oldCoach) {
    return { ok: false, msg: `${club.name} currently has no active manager to sack.` };
  }

  oldCoach.clubId = null;
  oldCoach.status = 'sacked';
  oldCoach.boardConfidence = 20;
  if (oldCoach.pastClubs[0] && oldCoach.pastClubs[0].clubId === club.id) {
    oldCoach.pastClubs[0].toSeason = state.settings.seasonLabel;
  }
  club.coachId = '';
  club.boardConfidence = 50;

  pushSocial(state, {
    date: state.settings.currentDate,
    authorId: club.id,
    authorName: 'Breaking News',
    authorHandle: '@breakingfootball',
    authorType: 'journalist',
    clubId: club.id,
    countryCode: club.countryCode,
    context: 'sacking',
    headline: `SACKED BY OWNER: ${state.userCoachName} Dismisses ${oldCoach.name} at ${club.name}`,
    body: `New club owner ${state.userCoachName} relieved ${oldCoach.name} of managerial duties with immediate effect. Free-agent managers are now linked with the vacant post.`,
    sentiment: 'warning',
  });

  state.urgentAlerts.unshift({
    id: uid('al_sack'),
    title: `Manager Sacked at ${club.shortName}`,
    body: `You sacked ${oldCoach.name}. Visit All Managers to appoint a free-agent replacement.`,
    type: 'sacking',
    date: state.settings.currentDate,
    relatedId: club.id,
  });
  if (state.urgentAlerts.length > 40) state.urgentAlerts.length = 40;

  return { ok: true, msg: `Sacked ${oldCoach.name} from ${club.name}. You can now hire a new manager.` };
}

export function switchActiveClub(state: GameState, clubId: string): { ok: boolean; msg: string } {
  const club = state.clubs[clubId];
  if (!club) return { ok: false, msg: 'Club not found.' };
  if (!isUserClubOwner(state, clubId)) {
    return { ok: false, msg: `Buy ${club.name} first to take direct control.` };
  }
  state.userClubId = clubId;
  refreshYouthScoutBatch(state, clubId);
  return { ok: true, msg: `Switched active club control to ${club.name}.` };
}

export function hireCoach(state: GameState, clubId: string, coachId: string): { ok: boolean; msg: string } {
  const club = state.clubs[clubId];
  const coach = state.coaches[coachId];
  if (!club || !coach) return { ok: false, msg: 'Club or coach not found.' };
  if (coach.isRetired || coach.status === 'retired') {
    return { ok: false, msg: `${coach.name} has retired from touchline management.` };
  }
  if (club.coachId === coachId) {
    return { ok: false, msg: `${coach.name} is already managing ${club.name}.` };
  }

  // If poaching an active manager from another club, cleanly vacate their previous club
  const poachedFromClub = coach.clubId && coach.clubId !== clubId ? state.clubs[coach.clubId] : undefined;
  if (poachedFromClub) {
    poachedFromClub.coachId = '';
    if (coach.pastClubs[0] && coach.pastClubs[0].clubId === poachedFromClub.id) {
      coach.pastClubs[0].toSeason = state.settings.seasonLabel;
    }
  }

  const oldCoach = club.coachId ? state.coaches[club.coachId] : undefined;
  if (oldCoach && oldCoach.id !== coachId) {
    oldCoach.clubId = null;
    oldCoach.status = 'freeAgent';
    if (oldCoach.pastClubs[0] && oldCoach.pastClubs[0].clubId === club.id) {
      oldCoach.pastClubs[0].toSeason = state.settings.seasonLabel;
    }
  }

  coach.clubId = clubId;
  coach.status = 'active';
  coach.boardConfidence = 75;
  coach.pastClubs.unshift({ clubId, clubName: club.name, fromSeason: state.settings.seasonLabel, toSeason: 'Present' });
  club.coachId = coachId;
  club.boardConfidence = isUserClubOwner(state, clubId) ? 100 : 75;
  club.tacticId = coach.preferredFormation;
  if (isOwnerDelegatedClub(state, clubId)) {
    applyOwnerDelegatedManagerAutomation(state, club);
  }

  // If an AI club lost its manager via poaching, fill it from available free agents so it keeps functioning
  if (poachedFromClub && !isUserClubOwner(state, poachedFromClub.id) && poachedFromClub.id !== state.userClubId) {
    const replacement = Object.values(state.coaches).find(
      (c) => (c.status === 'freeAgent' || c.status === 'sacked') && !c.isRetired && c.id !== coachId
    );
    if (replacement) {
      replacement.clubId = poachedFromClub.id;
      replacement.status = 'active';
      replacement.boardConfidence = 72;
      replacement.pastClubs.unshift({
        clubId: poachedFromClub.id,
        clubName: poachedFromClub.name,
        fromSeason: state.settings.seasonLabel,
        toSeason: 'Present',
      });
      poachedFromClub.coachId = replacement.id;
    }
  }

  pushSocial(state, {
    date: state.settings.currentDate,
    authorId: clubId,
    authorName: club.name,
    authorHandle: `@${club.shortName.toLowerCase()}official`,
    authorType: 'club',
    clubId,
    countryCode: coach.nationality,
    context: 'appointment',
    headline: `APPOINTED: ${club.shortName} Names ${coach.name} as Head Coach`,
    body: `${coach.isFormerPlayer ? 'Former player ' : ''}${coach.name}${poachedFromClub ? ` leaves ${poachedFromClub.name} and` : ''} takes charge using ${coach.tacticalStyle} (${coach.preferredFormation}).`,
    sentiment: 'positive',
  });
  return { ok: true, msg: `${coach.name} appointed manager of ${club.name}.` };
}

function runAutonomousAIClubManagement(state: GameState): void {
  // For Owner-Delegated clubs, the hired Head Coach runs senior lineups, tactics & contracts automatically
  for (const ownedId of state.userOwnedClubIds ?? []) {
    const ownedClub = state.clubs[ownedId];
    if (ownedClub && ownedClub.coachId) {
      applyOwnerDelegatedManagerAutomation(state, ownedClub);
    }
  }

  const allClubs = Object.values(state.clubs).filter((c) => c.id !== state.userClubId && !c.userOwned);
  const sampleCount = Math.min(8, allClubs.length);

  for (let i = 0; i < sampleCount; i++) {
    const club = allClubs[Math.floor(Math.random() * allClubs.length)];
    // Autonomous Stadium Upgrade (up to 100,000 spectators)
    if (club.stadium.capacity < MAX_STADIUM_CAPACITY && club.budget > Math.max(club.stadium.upgradeCostUsd, 18_000_000) * 1.4 && Math.random() < 0.08) {
      upgradeClubStadium(state, club.id, true);
    }
    // Autonomous Youth Academy Upgrade
    if (club.youthAcademy.level < 5 && club.budget > club.youthAcademy.level * 18_000_000 && Math.random() < 0.1) {
      upgradeClubAcademy(state, club.id, true);
    }
    // Autonomous Manager Sacking & Hiring on Low Board Confidence
    if (club.boardConfidence < 38 && Math.random() < 0.25) {
      const oldCoach = state.coaches[club.coachId];
      if (oldCoach) {
        oldCoach.clubId = null;
        oldCoach.status = 'sacked';
        pushSocial(state, {
          date: state.settings.currentDate,
          authorId: club.id,
          authorName: 'Breaking News',
          authorHandle: '@breakingfootball',
          authorType: 'journalist',
          clubId: club.id,
          countryCode: club.countryCode,
          context: 'sacking',
          headline: `SACKED: ${club.name} Parts Ways with ${oldCoach.name}`,
          body: `Board confidence collapsed to ${club.boardConfidence}% following poor results.`,
          sentiment: 'warning',
        });
      }
      const freeCoach = Object.values(state.coaches).find((c) => c.status === 'freeAgent');
      if (freeCoach) {
        hireCoach(state, club.id, freeCoach.id);
      }
    }
  }

  // Autonomous Retired Player Club Takeover (Former Legend Buys a Club!)
  if (state.retiredLegends.length > 0 && Math.random() < 0.015) {
    const buyerId = state.retiredLegends[Math.floor(Math.random() * state.retiredLegends.length)];
    const buyer = state.players[buyerId];
    const targetClub = allClubs.find((c) => !c.ownerIsFormerPlayer && !c.userOwned && c.reputation < 82);
    if (buyer && targetClub && !buyer.boughtClubId) {
      const takeoverPrice = Math.round(targetClub.reputation * 520_000);
      buyer.boughtClubId = targetClub.id;
      buyer.achievements.unshift(`Club Owner (${targetClub.name})`);
      targetClub.ownerName = buyer.name;
      targetClub.ownerIsFormerPlayer = true;
      targetClub.formerPlayerOwnerId = buyer.id;
      targetClub.budget += Math.round(takeoverPrice * 0.45);
      pushSocial(state, {
        date: state.settings.currentDate,
        authorId: 'press_takeover',
        authorName: 'Global Ownership Wire',
        authorHandle: '@clubownership',
        authorType: 'newspaper',
        clubId: targetClub.id,
        countryCode: buyer.nationality,
        context: 'takeover',
        headline: `LEGEND TAKEOVER: Retired Star ${buyer.name} Buys ${targetClub.name}!`,
        body: `${buyer.name} completed a $${(takeoverPrice / 1_000_000).toFixed(1)}M takeover of ${targetClub.name} and injected fresh capital into the club budget.`,
        feeUsdEquiv: takeoverPrice,
        sentiment: 'dramatic',
      });
      state.urgentAlerts.push({
        id: uid('al'),
        title: `Legend Takeover: ${buyer.name}`,
        body: `Retired player ${buyer.name} bought ${targetClub.name} for $${(takeoverPrice / 1_000_000).toFixed(1)}M!`,
        type: 'transfer',
        date: state.settings.currentDate,
        relatedId: targetClub.id,
      });
    }
  }

  // Players With Their Own Mind: occasional autonomous thoughts/transfer demands
  if (Math.random() < 0.04) {
    const userClub = state.clubs[state.userClubId];
    if (userClub) {
      const candidates = userClub.rosterIds.map((id) => state.players[id]).filter((p): p is Player => Boolean(p && p.mind));
      if (candidates.length) {
        const p = candidates[Math.floor(Math.random() * candidates.length)];
        if (p.mind && !userClub.lineupIds.includes(p.id) && p.expectedPlayingTime !== 'rotation' && (p.mind.personality === 'Ambitious' || p.mind.personality === 'Rebellious')) {
          p.mind.wantsTransfer = true;
          p.mind.demandReason = 'Wants guaranteed starting XI football';
          p.mind.currentThought = 'I am too good for the bench. Start me or listen to offers.';
          p.unhappyForGameTime = true;
        } else if (p.mind && p.morale >= 80 && (p.mind.personality === 'Loyal' || p.mind.personality === 'ClubLegend')) {
          p.mind.wantsTransfer = false;
          p.mind.currentThought = `Loving life at ${userClub.shortName}. Ready to give everything for the badge.`;
        }
      }
    }
  }
}

function runMonthEndAwards(state: GameState): void {
  const active = Object.values(state.players).filter((p) => !p.isRetired && p.currentSeason.appearances > 0);
  if (active.length < 11) return;
  const best = [...active].sort((a, b) => b.currentSeason.avgRating - a.currentSeason.avgRating)[0];
  const monthLabel = state.settings.currentDate.slice(0, 7);

  state.awardsHistory.unshift({
    id: uid('awr'),
    awardId: 'aw_potm',
    season: state.settings.seasonLabel,
    month: monthLabel,
    type: 'potm',
    title: `Player of the Month (${monthLabel})`,
    winnerIds: [best.id],
    winnerNames: [best.name],
    clubIds: best.clubId ? [best.clubId] : [],
    statsSnapshot: `${best.currentSeason.avgRating.toFixed(2)} Avg · ${best.currentSeason.goals}G ${best.currentSeason.assists}A`,
    metal: 'silver',
    valueBoostPct: 3,
  });

  const bestClub = best.clubId ? state.clubs[best.clubId] : undefined;
  pushSocial(state, {
    date: state.settings.currentDate,
    authorId: best.id,
    authorName: best.name,
    authorHandle: `@${best.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    authorType: 'player',
    clubId: best.clubId ?? undefined,
    countryCode: best.nationality,
    context: 'award',
    headline: `${best.name} Speaks After Winning Player of the Month (${monthLabel})`,
    body: `"Grateful to win Player of the Month! Huge credit to my teammates at ${bestClub?.name ?? 'the club'} and our fans—we're pushing even harder next month."`,
    sentiment: 'positive',
  });

  const pickPos = (pos: Player['pos'], n: number) =>
    active.filter((p) => p.pos === pos).sort((a, b) => b.currentSeason.avgRating - a.currentSeason.avgRating).slice(0, n).map((p) => p.id);
  state.monthEndXIIds = [...pickPos('GK', 1), ...pickPos('DEF', 4), ...pickPos('MID', 3), ...pickPos('FWD', 3)];
}

export function concludeSeasonAndRollover(state: GameState): void {
  const finishedSeason = state.settings.seasonLabel;
  const newSeason = nextSeasonLabel(finishedSeason);
  const newStartDate = `${parseInt(newSeason.slice(0, 4), 10)}-08-01`;

  // 1. Play any remaining unplayed league matches quickly
  for (const fx of state.fixtures) {
    if (!fx.played && fx.season === finishedSeason) {
      simulateMatch(state, fx.id, { emitSocial: false });
    }
  }

  // 2. Crown League Champions & archive Club History
  for (const league of state.leagues) {
    recalcLeagueTable(league, state.clubs);
    league.table.forEach((row, idx) => {
      const club = state.clubs[row.clubId];
      if (!club) return;
      club.history.unshift({
        season: finishedSeason,
        leagueId: league.id,
        tier: league.tier,
        position: idx + 1,
        points: row.points,
        played: row.played,
        won: row.won,
        drawn: row.drawn,
        lost: row.lost,
        notableEvents:
          idx === 0
            ? [`Won ${league.shortName} Championship!`]
            : row.zone === 'championsLeague'
            ? ['Qualified for UEFA Champions League']
            : row.zone === 'relegation'
            ? ['Relegated']
            : row.zone === 'continental'
            ? ['Continental Qualification']
            : [],
      });
      if (idx === 0) {
        const leagueTrophy = {
          id: uid('tr'),
          trophyId: league.trophyId,
          season: finishedSeason,
          competition: league.name,
          clubId: club.id,
          title: `${league.shortName} Champion`,
          tier: league.tier,
        };
        club.trophies.unshift(leagueTrophy);
        club.rosterIds.forEach((pid) => {
          const sp = state.players[pid];
          if (!sp || sp.isRetired) return;
          if (!sp.trophies) sp.trophies = [];
          sp.trophies.unshift({ ...leagueTrophy, id: uid('ptr') });
          sp.careerTotals.trophiesCount = sp.trophies.length;
        });
        club.budget += league.tier === 1 ? 35_000_000 : 12_000_000;
        const cCoach = state.coaches[club.coachId];
        if (cCoach) cCoach.trophies.unshift(`${league.shortName} (${finishedSeason})`);
      }
    });
  }

  // 2b. Simulate UEFA Champions League (4 slots), Europa League (3), Conference League (3), Super Cups, Domestic Cups & Club World Cup!
  simulateAllCompetitionsForSeason(state, finishedSeason);

  // 3. Annual Awards Gala (Ballon d'Or with Market Value Boost, Manager of the Year, Golden Boot, Golden Glove, Playmaker + TOP 30 Lists)
  const active = Object.values(state.players).filter((p) => !p.isRetired && p.currentSeason.appearances > 0);
  const top30BallonDor = getLiveTop30(state, 'ballonDor');
  const top30GoldenBoot = getLiveTop30(state, 'goldenBoot');
  const top30GoldenGlove = getLiveTop30(state, 'goldenGlove');
  const top30Playmaker = getLiveTop30(state, 'playmaker');

  const byImpact = [...active].sort(
    (a, b) =>
      b.currentSeason.avgRating * 10 + b.currentSeason.goals * 0.9 + b.currentSeason.assists * 0.7 -
      (a.currentSeason.avgRating * 10 + a.currentSeason.goals * 0.9 + a.currentSeason.assists * 0.7)
  );
  const bDor = byImpact[0];
  if (bDor) {
    const boostPct = state.settings.ballonDorBoostPct || 35;
    // +1 OVR permanent rating increase for Ballon d'Or winner!
    bDor.ovr = Math.min(99, bDor.ovr + 1);
    bDor.peakOvr = Math.max(bDor.peakOvr, bDor.ovr);
    bDor.potentialOvr = Math.max(bDor.potentialOvr, bDor.ovr);
    bDor.stats.pac = Math.min(99, bDor.stats.pac + 1);
    bDor.stats.sho = Math.min(99, bDor.stats.sho + 1);
    bDor.stats.pas = Math.min(99, bDor.stats.pas + 1);
    bDor.stats.phy = Math.min(99, bDor.stats.phy + 1);

    bDor.ballonDorBoostMultiplier = Number((bDor.ballonDorBoostMultiplier * (1 + boostPct / 100)).toFixed(2));
    bDor.value = calcPlayerValue(bDor.ovr, bDor.age, bDor.pos, bDor.ballonDorBoostMultiplier);
    bDor.awards.unshift(`Ballon d'Or (${finishedSeason})`);
    bDor.achievements.unshift(`Ballon d'Or Winner (${finishedSeason}) · +1 OVR`);
    bDor.careerTotals.awardsCount = bDor.awards.length;

    state.awardsHistory.unshift({
      id: uid('awr'),
      awardId: 'aw_ballon_dor',
      season: finishedSeason,
      type: 'ballonDor',
      title: "Ballon d'Or",
      winnerIds: [bDor.id],
      winnerNames: [bDor.name],
      clubIds: bDor.clubId ? [bDor.clubId] : [],
      statsSnapshot: `${bDor.currentSeason.goals}G · ${bDor.currentSeason.assists}A · ${bDor.currentSeason.avgRating.toFixed(2)} Avg · +1 OVR · +${boostPct}% Value`,
      metal: 'gold',
      valueBoostPct: boostPct,
      top30: top30BallonDor,
    });

    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: 'gala',
      authorName: 'Awards Gala',
      authorHandle: '@awardsgala',
      authorType: 'league',
      clubId: bDor.clubId ?? undefined,
      countryCode: bDor.nationality,
      context: 'award',
      headline: `BALLON D'OR: ${bDor.name} Wins (+1 OVR to ${bDor.ovr} & +${boostPct}% Value)`,
      body: `${bDor.name} claimed the ${finishedSeason} Ballon d'Or with ${bDor.currentSeason.goals} goals and ${bDor.currentSeason.assists} assists, earning a +1 overall rating boost!`,
      sentiment: 'positive',
    });

    const bdClub = bDor.clubId ? state.clubs[bDor.clubId] : undefined;
    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: bDor.id,
      authorName: bDor.name,
      authorHandle: `@${bDor.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      authorType: 'player',
      clubId: bDor.clubId ?? undefined,
      countryCode: bDor.nationality,
      context: 'award',
      headline: `${bDor.name}: "Winning the ${finishedSeason} Ballon d'Or Is a Dream Come True!"`,
      body: `"Thank you to my family, coaches, and everyone at ${bdClub?.name ?? 'my club'}. Holding this golden ball after ${bDor.currentSeason.goals} goals and ${bDor.currentSeason.assists} assists means the world. This is just the beginning!"`,
      sentiment: 'positive',
    });
  }

  const topScorer = [...active].sort((a, b) => b.currentSeason.goals - a.currentSeason.goals)[0];
  if (topScorer) {
    topScorer.awards.unshift(`Golden Boot (${finishedSeason})`);
    state.awardsHistory.unshift({
      id: uid('awr'),
      awardId: 'aw_golden_boot',
      season: finishedSeason,
      type: 'goldenBoot',
      title: 'Golden Boot',
      winnerIds: [topScorer.id],
      winnerNames: [topScorer.name],
      clubIds: topScorer.clubId ? [topScorer.clubId] : [],
      statsSnapshot: `${topScorer.currentSeason.goals} Goals`,
      metal: 'gold',
      top30: top30GoldenBoot,
    });
    const tsClub = topScorer.clubId ? state.clubs[topScorer.clubId] : undefined;
    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: topScorer.id,
      authorName: topScorer.name,
      authorHandle: `@${topScorer.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      authorType: 'player',
      clubId: topScorer.clubId ?? undefined,
      countryCode: topScorer.nationality,
      context: 'award',
      headline: `${topScorer.name} Lifts the ${finishedSeason} Golden Boot (${topScorer.currentSeason.goals} Goals)`,
      body: `"${topScorer.currentSeason.goals} goals this campaign—every single one belongs to the squad at ${tsClub?.name ?? 'the club'} for feeding me chances all season!"`,
      sentiment: 'positive',
    });
  }

  const topGk = [...active].filter((p) => p.pos === 'GK').sort((a, b) => b.currentSeason.cleanSheets - a.currentSeason.cleanSheets)[0];
  if (topGk) {
    topGk.awards.unshift(`Golden Glove (${finishedSeason})`);
    state.awardsHistory.unshift({
      id: uid('awr'),
      awardId: 'aw_golden_glove',
      season: finishedSeason,
      type: 'goldenGlove',
      title: 'Golden Glove',
      winnerIds: [topGk.id],
      winnerNames: [topGk.name],
      clubIds: topGk.clubId ? [topGk.clubId] : [],
      statsSnapshot: `${topGk.currentSeason.cleanSheets} Clean Sheets · ${topGk.currentSeason.goalsConceded} Conceded`,
      metal: 'gold',
      top30: top30GoldenGlove,
    });
    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: topGk.id,
      authorName: topGk.name,
      authorHandle: `@${topGk.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      authorType: 'player',
      clubId: topGk.clubId ?? undefined,
      countryCode: topGk.nationality,
      context: 'award',
      headline: `${topGk.name} Claims ${finishedSeason} Golden Glove (${topGk.currentSeason.cleanSheets} Clean Sheets)`,
      body: `"Shutting the door ${topGk.currentSeason.cleanSheets} times takes an entire back line fighting for every tackle. Proud to take the Golden Glove home!"`,
      sentiment: 'positive',
    });
  }

  const topAssister = [...active].sort((a, b) => b.currentSeason.assists - a.currentSeason.assists)[0];
  if (topAssister) {
    topAssister.awards.unshift(`Playmaker Crown (${finishedSeason})`);
    state.awardsHistory.unshift({
      id: uid('awr'),
      awardId: 'aw_playmaker',
      season: finishedSeason,
      type: 'playmaker',
      title: 'Playmaker Crown',
      winnerIds: [topAssister.id],
      winnerNames: [topAssister.name],
      clubIds: topAssister.clubId ? [topAssister.clubId] : [],
      statsSnapshot: `${topAssister.currentSeason.assists} Assists`,
      metal: 'platinum',
      top30: top30Playmaker,
    });
    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: topAssister.id,
      authorName: topAssister.name,
      authorHandle: `@${topAssister.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      authorType: 'player',
      clubId: topAssister.clubId ?? undefined,
      countryCode: topAssister.nationality,
      context: 'award',
      headline: `${topAssister.name} Wins the ${finishedSeason} Playmaker Crown (${topAssister.currentSeason.assists} Assists)`,
      body: `"Nothing beats setting up a teammate with the perfect final ball. ${topAssister.currentSeason.assists} assists and counting!"`,
      sentiment: 'positive',
    });
  }

  const topCoach = Object.values(state.coaches).filter((c) => c.status === 'active').sort((a, b) => b.boardConfidence + b.reputation - (a.boardConfidence + a.reputation))[0];
  if (topCoach) {
    topCoach.awards.unshift(`Manager of the Year (${finishedSeason})`);
    state.awardsHistory.unshift({
      id: uid('awr'),
      awardId: 'aw_moty',
      season: finishedSeason,
      type: 'managerYear',
      title: 'Manager of the Year',
      winnerIds: [topCoach.id],
      winnerNames: [topCoach.name],
      clubIds: topCoach.clubId ? [topCoach.clubId] : [],
      statsSnapshot: `${topCoach.tacticalStyle} · ${topCoach.boardConfidence}% Confidence`,
      metal: 'gold',
    });
    const tcClub = topCoach.clubId ? state.clubs[topCoach.clubId] : undefined;
    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: topCoach.id,
      authorName: topCoach.name,
      authorHandle: `@${topCoach.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      authorType: 'coach',
      clubId: topCoach.clubId ?? undefined,
      countryCode: topCoach.nationality,
      context: 'award',
      headline: `${topCoach.name} Named ${finishedSeason} Manager of the Year`,
      body: `"This award belongs to the staff and players at ${tcClub?.name ?? 'our club'} who bought into our ${topCoach.tacticalStyle} philosophy from day one."`,
      sentiment: 'positive',
    });
  }

  // Golden Boy (Best U21 Player)
  const goldenBoy = [...active]
    .filter((p) => p.age <= 21)
    .sort(
      (a, b) =>
        b.currentSeason.avgRating * 10 + b.currentSeason.goals * 0.9 + b.currentSeason.assists * 0.7 -
        (a.currentSeason.avgRating * 10 + a.currentSeason.goals * 0.9 + a.currentSeason.assists * 0.7)
    )[0];
  if (goldenBoy) {
    goldenBoy.awards.unshift(`Golden Boy (${finishedSeason})`);
    goldenBoy.careerTotals.awardsCount = goldenBoy.awards.length;
    goldenBoy.value = calcPlayerValue(goldenBoy.ovr, goldenBoy.age, goldenBoy.pos, Number((goldenBoy.ballonDorBoostMultiplier * 1.15).toFixed(2)));
    state.awardsHistory.unshift({
      id: uid('awr'),
      awardId: 'aw_golden_boy',
      season: finishedSeason,
      type: 'goldenBoy',
      title: 'Golden Boy',
      winnerIds: [goldenBoy.id],
      winnerNames: [goldenBoy.name],
      clubIds: goldenBoy.clubId ? [goldenBoy.clubId] : [],
      statsSnapshot: `Age ${goldenBoy.age} · ${goldenBoy.currentSeason.goals}G ${goldenBoy.currentSeason.assists}A · ${goldenBoy.currentSeason.avgRating.toFixed(2)} Avg`,
      metal: 'gold',
      valueBoostPct: 15,
    });
    const gbClub = goldenBoy.clubId ? state.clubs[goldenBoy.clubId] : undefined;
    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: goldenBoy.id,
      authorName: goldenBoy.name,
      authorHandle: `@${goldenBoy.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      authorType: 'player',
      clubId: goldenBoy.clubId ?? undefined,
      countryCode: goldenBoy.nationality,
      context: 'award',
      headline: `GOLDEN BOY (${finishedSeason}): ${goldenBoy.name} Named World's Best U21`,
      body: `"Honored to win the ${finishedSeason} Golden Boy! Grateful to ${gbClub?.name ?? 'my club'} for trusting young talent."`,
      sentiment: 'positive',
    });
  }

  // Every League's 4 Annual Awards: League Top Scorer, League Top Assister, League MVP, League Goalkeeper of the Tournament!
  for (const league of state.leagues) {
    const leaguePlayers = league.clubIds
      .flatMap((cid) => state.clubs[cid]?.rosterIds ?? [])
      .map((pid) => state.players[pid])
      .filter((p): p is Player => Boolean(p && !p.isRetired && p.currentSeason.appearances > 0));
    if (leaguePlayers.length === 0) continue;

    const lScorer = [...leaguePlayers].sort((a, b) => b.currentSeason.goals - a.currentSeason.goals)[0];
    const lAssister = [...leaguePlayers].sort((a, b) => b.currentSeason.assists - a.currentSeason.assists)[0];
    const lMvp = [...leaguePlayers].sort(
      (a, b) =>
        b.currentSeason.avgRating * 10 + b.currentSeason.goals * 0.9 + b.currentSeason.assists * 0.7 -
        (a.currentSeason.avgRating * 10 + a.currentSeason.goals * 0.9 + a.currentSeason.assists * 0.7)
    )[0];
    const lGk = [...leaguePlayers]
      .filter((p) => p.pos === 'GK')
      .sort((a, b) => b.currentSeason.cleanSheets * 10 - b.currentSeason.goalsConceded - (a.currentSeason.cleanSheets * 10 - a.currentSeason.goalsConceded))[0];

    const recordLeagueAward = (
      awardId: string,
      type: 'leagueScorer' | 'leagueAssister' | 'leagueMvp' | 'leagueGk',
      title: string,
      winner: Player | undefined,
      snapshot: string,
      metal: 'gold' | 'platinum'
    ) => {
      if (!winner) return;
      const label = `${league.shortName} ${title} (${finishedSeason})`;
      winner.awards.unshift(label);
      winner.careerTotals.awardsCount = winner.awards.length;
      state.awardsHistory.unshift({
        id: uid('awr'),
        awardId,
        season: finishedSeason,
        competition: league.name,
        type,
        title: `${league.shortName} ${title}`,
        winnerIds: [winner.id],
        winnerNames: [winner.name],
        clubIds: winner.clubId ? [winner.clubId] : [],
        statsSnapshot: snapshot,
        metal,
      });
    };

    if (lScorer && lScorer.currentSeason.goals > 0) {
      recordLeagueAward('aw_league_scorer', 'leagueScorer', 'Top Scorer', lScorer, `${lScorer.currentSeason.goals} Goals`, 'gold');
      const lClub = lScorer.clubId ? state.clubs[lScorer.clubId] : undefined;
      pushSocial(state, {
        date: state.settings.currentDate,
        authorId: lScorer.id,
        authorName: lScorer.name,
        authorHandle: `@${lScorer.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        authorType: 'player',
        clubId: lScorer.clubId ?? undefined,
        countryCode: lScorer.nationality,
        context: 'award',
        headline: `${league.shortName} Top Scorer: ${lScorer.name} Reacts (${lScorer.currentSeason.goals} Goals)`,
        body: `"Top scorer in ${league.name}! Thank you to ${lClub?.name ?? 'my club'} and the supporters for pushing me every matchday."`,
        sentiment: 'positive',
      });
    }
    if (lAssister && lAssister.currentSeason.assists > 0) {
      recordLeagueAward('aw_league_assister', 'leagueAssister', 'Top Assister', lAssister, `${lAssister.currentSeason.assists} Assists`, 'platinum');
    }
    if (lMvp) {
      recordLeagueAward('aw_league_mvp', 'leagueMvp', 'MVP', lMvp, `${lMvp.currentSeason.avgRating.toFixed(2)} Avg · ${lMvp.currentSeason.goals}G ${lMvp.currentSeason.assists}A`, 'gold');
    }
    if (lGk) {
      recordLeagueAward('aw_league_gk', 'leagueGk', 'Goalkeeper of the Tournament', lGk, `${lGk.currentSeason.cleanSheets} CS · ${lGk.currentSeason.goalsConceded} Conceded`, 'gold');
    }
  }

  // Best 11 of the Year (Season-End XI)
  const pickPos = (pos: Player['pos'], n: number) =>
    active.filter((p) => p.pos === pos).sort((a, b) => b.currentSeason.avgRating - a.currentSeason.avgRating).slice(0, n).map((p) => p.id);
  state.seasonEndXIIds = [...pickPos('GK', 1), ...pickPos('DEF', 4), ...pickPos('MID', 3), ...pickPos('FWD', 3)];
  if (state.allTimeXIIds.length === 0) state.allTimeXIIds = [...state.seasonEndXIIds];
  if (state.seasonEndXIIds.length > 0) {
    const xiNames = state.seasonEndXIIds.map((id) => state.players[id]?.name).filter(Boolean) as string[];
    const xiClubIds = state.seasonEndXIIds.map((id) => state.players[id]?.clubId).filter(Boolean) as string[];
    state.seasonEndXIIds.forEach((id) => {
      const sp = state.players[id];
      if (!sp) return;
      sp.awards.unshift(`Best 11 of the Year (${finishedSeason})`);
      sp.careerTotals.awardsCount = sp.awards.length;
    });
    state.awardsHistory.unshift({
      id: uid('awr'),
      awardId: 'aw_best_xi',
      season: finishedSeason,
      type: 'bestXI',
      title: 'Best 11 of the Year',
      winnerIds: [...state.seasonEndXIIds],
      winnerNames: xiNames,
      clubIds: xiClubIds,
      statsSnapshot: `World XI (${xiNames.slice(0, 3).join(', ')}...)`,
      metal: 'platinum',
    });
  }

  // 4. Archive seasonStats, Age Players, Age-33+ Decline, Retire 33-35 & Convert Selected Retirees to Coaches
  const newAnnounced: GameState['retirementAnnouncements'] = [];
  for (const p of Object.values(state.players)) {
    if (p.isRetired) continue;
    if (p.currentSeason.appearances > 0) {
      p.seasonStats.unshift({ ...p.currentSeason });
      updatePlayerCareerTotals(p);
    }
    if (p.lastAgedSeason !== finishedSeason) {
      p.age += 1;
      p.lastAgedSeason = finishedSeason;
    }

    // Retire announced players (ages 33-35)
    if (p.retirementAnnouncedSeason === finishedSeason || p.age >= p.retirementAge + 1) {
      p.isRetired = true;
      p.retiredSeason = finishedSeason;
      const oldClub = p.clubId ? state.clubs[p.clubId] : null;
      if (oldClub) {
        oldClub.rosterIds = oldClub.rosterIds.filter((id) => id !== p.id);
        oldClub.lineupIds = oldClub.lineupIds.filter((id) => id !== p.id);
      }
      if (!state.retiredLegends.includes(p.id) && p.peakOvr >= 76) {
        state.retiredLegends.push(p.id);
      }
      // Option to become a coach at ages 33-35!
      if (p.peakOvr >= 78 && Math.random() < 0.45) {
        const cid = uid('co_ret');
        const newCoach: Coach = {
          id: cid,
          name: p.name,
          age: p.age,
          retirementAge: 65,
          nationality: p.nationality,
          clubId: null,
          reputation: Math.min(86, Math.max(58, p.peakOvr - 12)),
          tacticalStyle: 'Gegenpress',
          preferredFormation: '4-3-3',
          stats: { coaching: 72, tactics: 71, manManagement: 76, youthDev: 78 },
          boardConfidence: 75,
          isFormerPlayer: true,
          formerPlayerId: p.id,
          pastClubs: oldClub ? [{ clubId: oldClub.id, clubName: oldClub.name, fromSeason: finishedSeason, toSeason: finishedSeason }] : [],
          trophies: p.awards.slice(0, 2),
          awards: [],
          status: 'freeAgent',
        };
        state.coaches[cid] = newCoach;
        p.becameCoachId = cid;
        pushSocial(state, {
          date: newStartDate,
          authorId: oldClub?.id ?? 'press_global',
          authorName: 'Manager Wire',
          authorHandle: '@managerwire',
          authorType: 'journalist',
          clubId: oldClub?.id,
          countryCode: p.nationality,
          context: 'appointment',
          headline: `${p.name} Retires & Becomes a Licensed Manager`,
          body: `Fresh off retiring at age ${p.age}, former ${oldClub?.name ?? 'star'} player ${p.name} enters the coaching market with ${newCoach.reputation} reputation.`,
          sentiment: 'positive',
        });
      }
      p.clubId = null;
      p.value = 0;
      p.wage = 0;
    } else {
      // Decline at 33+ or fast youth growth at 15-21
      if (p.age >= (state.settings.playerDeclineStartAge || 33)) {
        const drop = Math.max(1, Math.round(p.declineRate + Math.random()));
        p.prevOvr = p.ovr;
        p.ovr = Math.max(48, p.ovr - drop);
        p.stats.pac = Math.max(30, p.stats.pac - drop * 2);
        p.stats.sta = Math.max(30, p.stats.sta - drop);
      } else if (p.age <= 21 && p.ovr < p.potentialOvr) {
        const gain = Math.max(1, Math.round((p.growthRate * (state.settings.youthGrowthMultiplier || 3.0)) * 0.7));
        p.prevOvr = p.ovr;
        p.ovr = Math.min(p.potentialOvr, p.ovr + gain);
        p.peakOvr = Math.max(p.peakOvr, p.ovr);
      }
      p.value = calcPlayerValue(p.ovr, p.age, p.pos, p.ballonDorBoostMultiplier);
      p.wage = calcWeeklyWage(p.ovr, p.age);
      p.contractYears = Math.max(0, p.contractYears - 1);

      // Season-start Retirement Announcement across ALL clubs!
      if (p.clubId && p.age >= 33 && p.age >= p.retirementAge) {
        p.retirementAnnouncedSeason = newSeason;
        newAnnounced.push({
          season: newSeason,
          playerId: p.id,
          clubId: p.clubId,
          becameCoach: false,
        });
      }
    }

    p.yellowCardAccumulation = 0;
    p.yellowCardsByComp = {};
    p.currentSeason = {
      season: newSeason,
      clubId: p.clubId ?? 'free',
      clubName: p.clubId ? state.clubs[p.clubId]?.name : 'Free Agent',
      competitionType: 'all',
      appearances: 0,
      starts: 0,
      minutes: 0,
      goals: 0,
      assists: 0,
      cleanSheets: 0,
      goalsConceded: 0,
      yellowCards: 0,
      redCards: 0,
      mvps: 0,
      avgRating: 0,
    };
  }

  // 4b. Manager Aging & Real-World Manager Retirement!
  for (const coach of Object.values(state.coaches)) {
    if (coach.status === 'retired' || coach.isRetired) continue;
    coach.age += 1;
    if (coach.age >= (coach.retirementAge || 66)) {
      const lastClub = coach.clubId ? state.clubs[coach.clubId] : undefined;
      coach.isRetired = true;
      coach.retiredSeason = finishedSeason;
      coach.status = 'retired';
      state.retiredCoachesHistory.unshift({
        season: finishedSeason,
        coachId: coach.id,
        coachName: coach.name,
        nationality: coach.nationality,
        lastClubName: lastClub?.name ?? 'Free Agent',
        trophiesCount: coach.trophies.length,
      });
      pushSocial(state, {
        date: newStartDate,
        authorId: lastClub?.id ?? 'press_global',
        authorName: 'Manager Wire',
        authorHandle: '@managerwire',
        authorType: 'newspaper',
        clubId: lastClub?.id,
        countryCode: coach.nationality,
        context: 'retirement',
        headline: `TOUCHLINE FAREWELL: Manager ${coach.name} Retires (${coach.trophies.length} Trophies)`,
        body: `After an iconic managerial career ending at age ${coach.age}${lastClub ? ` with ${lastClub.name}` : ''}, ${coach.name} officially steps down from management.`,
        sentiment: 'dramatic',
      });
      if (lastClub) {
        const replacement = Object.values(state.coaches).find((c) => c.status === 'freeAgent' && !c.isRetired);
        coach.clubId = null;
        if (replacement) {
          hireCoach(state, lastClub.id, replacement.id);
        }
      }
    }
  }

  // 4c. Spawn Retired Players' Kids into VARIOUS World Youth Academies (not just their parent's old club!)
  const allClubList = Object.values(state.clubs);
  const spawnCount = Math.min(6, state.retiredLegends.length);
  for (let li = 0; li < spawnCount; li++) {
    const parentId = state.retiredLegends[Math.floor(Math.random() * state.retiredLegends.length)];
    const parent = state.players[parentId];
    const academyClub = allClubList[Math.floor(Math.random() * allClubList.length)];
    if (!parent || !academyClub) continue;
    const lastName = parent.name.split(' ').slice(-1)[0];
    const kidId = uid('legacy_kid');
    const firstNames = ['Mateo', 'Lucas', 'Diego', 'Kai', 'Leo', 'Samuel', 'Gabriel', 'Noah', 'Enzo', 'David', 'Kofi', 'Sadio'];
    const kidName = `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastName}`;
    const kidOvr = Math.max(70, Math.min(79, Math.round(academyClub.reputation - 15 + Math.random() * 8)));
    const kidPot = Math.min(97, Math.max(kidOvr + 12, parent.peakOvr - 1 + Math.floor(Math.random() * 5)));
    state.players[kidId] = {
      id: kidId,
      name: kidName,
      age: 15 + Math.floor(Math.random() * 3),
      nationality: parent.nationality,
      pos: parent.pos,
      squadNumber: 49,
      ovr: kidOvr,
      peakOvr: kidOvr,
      potentialOvr: kidPot,
      growthRate: 2.3,
      declineStartAge: 33,
      declineRate: 1.4,
      stats: { ...parent.stats, pac: Math.max(60, kidOvr + 2), sho: Math.max(55, kidOvr), pas: Math.max(58, kidOvr), def: Math.max(45, kidOvr - 5), phy: Math.max(56, kidOvr - 2), sta: Math.max(65, kidOvr + 2) },
      avatar: { ...parent.avatar, facialHair: 'none', beads: 'goldBeads' },
      lineage: {
        parentPlayerId: parent.id,
        parentName: parent.name,
        parentNationality: parent.nationality,
        parentPeakOvr: parent.peakOvr,
        parentClubs: [academyClub.name],
        parentAwards: parent.awards.slice(0, 2),
        isAcademyLegacyKid: true,
      },
      clubId: academyClub.id,
      isYouth: true,
      morale: 90,
      sharpness: 80,
      minutesPlayedSeason: 0,
      expectedPlayingTime: 'prospect',
      unhappyForGameTime: false,
      preferredClubs: [academyClub.id],
      dislikedClubs: [],
      agentId: 'ag_legacy',
      wage: calcWeeklyWage(kidOvr, 16),
      value: calcPlayerValue(kidOvr, 16, parent.pos, 1),
      ballonDorBoostMultiplier: 1,
      contractYears: 3,
      injuryDays: 0,
      retirementAge: 34,
      isRetired: false,
      internationalCaps: 0,
      internationalGoals: 0,
      seasonStats: [],
      careerTotals: { totalAppearances: 0, totalStarts: 0, totalMinutes: 0, totalGoals: 0, totalAssists: 0, totalCleanSheets: 0, totalGoalsConceded: 0, totalMvps: 0, careerAvgRating: 0, trophiesCount: 0, awardsCount: 0 },
      transferHistory: [],
      awards: [],
      achievements: [`Legacy Kid · Son of ${parent.name}`],
      currentSeason: { season: newSeason, clubId: academyClub.id, clubName: academyClub.name, competitionType: 'all', appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0, goalsConceded: 0, yellowCards: 0, redCards: 0, mvps: 0, avgRating: 0 },
    };
    academyClub.youthIds.push(kidId);
    if (li < 2) {
      pushSocial(state, {
        date: newStartDate,
        authorId: academyClub.id,
        authorName: 'Global Youth Wire',
        authorHandle: '@youthwire',
        authorType: 'journalist',
        clubId: academyClub.id,
        countryCode: parent.nationality,
        context: 'legacyKidIntake',
        headline: `LEGACY INTAKE: ${kidName} (Son of ${parent.name}) Joins ${academyClub.name} Academy`,
        body: `The son of retired legend ${parent.name} has signed with ${academyClub.name}'s youth academy in ${academyClub.countryCode} at ${kidOvr} OVR (POT ${kidPot}).`,
        sentiment: 'positive',
      });
    }
  }

  // Repair club roles across ALL clubs after retirements
  allClubList.forEach((c) => ensureClubRoles(c, state.players));
  // Sync 91+ Player & Manager rivalries cleanly after OVR growth/decline & retirements
  syncRivalries(state);

  state.retirementAnnouncements = newAnnounced;
  state.settings.seasonLabel = newSeason;
  state.settings.seasonNumber += 1;
  state.settings.currentDate = newStartDate;
  state.settings.editorPermanentlyClosed = true;
  state.settings.editorUnlocked = false;
  state.lastRetirementBannerSeason = undefined;

  // Reset League Tables & Annual Kits & Generate Next Season Fixtures
  for (const league of state.leagues) {
    league.currentRound = 1;
    league.table = league.clubIds.map((cid, idx) => ({
      clubId: cid,
      countryCode: state.clubs[cid].countryCode,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      points: 0,
      form: [],
      zone:
        idx === 0
          ? 'champion'
          : league.tier === 1 && league.championsLeagueSpots > 0 && idx < league.championsLeagueSpots
          ? 'championsLeague'
          : league.tier === 1 && league.europaLeagueSpots > 0 && idx < league.championsLeagueSpots + league.europaLeagueSpots
          ? 'europaLeague'
          : league.tier === 1 && league.conferenceLeagueSpots > 0 && idx < league.championsLeagueSpots + league.europaLeagueSpots + league.conferenceLeagueSpots
          ? 'conferenceLeague'
          : idx < league.continentalSpots
          ? 'continental'
          : idx >= league.clubIds.length - league.relegationSpots
          ? 'relegation'
          : 'safe',
    }));
  }

  // Generate fresh round-robin fixtures for all leagues
  const newFixtures: Match[] = [];
  const startMs = Date.parse(newStartDate);
  const dayMs = 86_400_000;
  for (const league of state.leagues) {
    const teams = [...league.clubIds];
    if (teams.length % 2 === 1) teams.push('BYE');
    const n = teams.length;
    const half = n - 1;
    let rot = [...teams];
    const first: Match[] = [];
    for (let r = 0; r < half; r++) {
      const rDate = new Date(startMs + (r * 6 + 3) * dayMs).toISOString().slice(0, 10);
      for (let i = 0; i < n / 2; i++) {
        const h = rot[i];
        const a = rot[n - 1 - i];
        if (h === 'BYE' || a === 'BYE') continue;
        first.push({
          id: `fx_${league.id}_${newSeason}_r${r + 1}_${i}`,
          date: rDate,
          season: newSeason,
          leagueId: league.id,
          competitionName: league.name,
          competitionType: 'league',
          homeId: r % 2 === 0 ? h : a,
          awayId: r % 2 === 0 ? a : h,
          round: r + 1,
          played: false,
          homeGoals: 0,
          awayGoals: 0,
          events: [],
          stats: { homePossession: 50, homeShots: 0, awayShots: 0, homeOnTarget: 0, awayOnTarget: 0, homeCorners: 0, awayCorners: 0, homeFouls: 0, awayFouls: 0 },
          highlights3D: [],
        });
      }
      const fix = rot[0];
      const rest = rot.slice(1);
      rest.unshift(rest.pop()!);
      rot = [fix, ...rest];
    }
    const second = first.map((fx, k) => ({
      ...fx,
      id: `fx_${league.id}_${newSeason}_r${fx.round + half}_ret_${k}`,
      date: new Date(startMs + ((fx.round + half) * 6 + 5) * dayMs).toISOString().slice(0, 10),
      homeId: fx.awayId,
      awayId: fx.homeId,
      round: fx.round + half,
    }));
    newFixtures.push(...first, ...second);
  }

  // Also regenerate fresh Cup, European, Club World Cup & National Team fixtures for next season
  if (!state.nationalTeams || Object.keys(state.nationalTeams).length === 0) {
    state.nationalTeams = buildNationalTeams(state.players, state.coaches, state.userNationalTeamId, state.userCoachName);
  }
  newFixtures.push(
    ...generateCompetitionFixtures(
      state.competitions,
      state.leagues,
      state.clubs,
      state.nationalTeams,
      newSeason,
      state.userClubId,
      state.userNationalTeamId
    )
  );
  state.fixtures = newFixtures;

  // Pay seasonal salary & owner dividends into personal funds
  const ownedCount = Object.values(state.clubs).filter((c) => isUserClubOwner(state, c.id)).length;
  state.userPersonalFundsUsd = (state.userPersonalFundsUsd ?? 500_000_000) + 20_000_000 + ownedCount * 45_000_000;

  // Refresh user youth scouting batch (8 players with potential Legacy Kids from the new retired class!)
  refreshYouthScoutBatch(state, state.userClubId);

  pushSocial(state, {
    date: newStartDate,
    authorId: 'press_global',
    authorName: 'World Football Wire',
    authorHandle: '@worldfootballwire',
    authorType: 'newspaper',
    context: 'retirementAnnouncement',
    headline: `Class of ${newSeason}: ${newAnnounced.length} Veterans Confirm Final Season`,
    body: `Clubs across every global pyramid announced retiring players for ${newSeason}. Visit the Awards Gala to inspect their full tributes.`,
    sentiment: 'dramatic',
  });

  state.urgentAlerts.push({
    id: uid('al'),
    title: `Season ${newSeason} Begins`,
    body: `Awards Gala completed! ${newAnnounced.length} retiring veterans announced across all clubs.`,
    type: 'retirement',
    date: newStartDate,
  });

  refreshPlayerRankings(state);
}

export function triggerPlayerTransferRequest(
  state: GameState,
  playerId: string,
  reason = 'Unhappy with current situation and wants a fresh challenge'
): { ok: boolean; msg: string } {
  const p = state.players[playerId];
  if (!p || p.isRetired || !p.clubId) return { ok: false, msg: 'Player unavailable for transfer request.' };
  const fromClub = state.clubs[p.clubId];
  if (!fromClub) return { ok: false, msg: 'Current club not found.' };

  const buyers = Object.values(state.clubs).filter(
    (c) => c.id !== fromClub.id && !p.dislikedClubs.includes(c.id) && !fromClub.rivals.includes(c.id) && c.budget >= Math.round(p.value * 0.75)
  );
  const buyer = buyers.sort((a, b) => b.reputation - a.reputation)[0] ?? Object.values(state.clubs).find((c) => c.id !== fromClub.id);
  if (!buyer) return { ok: false, msg: 'No interested club available right now.' };

  const fee = Math.min(buyer.budget, Math.round(p.value * (0.9 + Math.random() * 0.25)));
  const proposedWage = Math.round(p.wage * 1.2);
  const today = state.settings.currentDate;

  p.morale = Math.max(25, p.morale - 8);
  p.unhappyForGameTime = true;
  if (p.mind) {
    p.mind.wantsTransfer = true;
    p.mind.currentThought = `I've asked to leave ${fromClub.shortName} and opened contract talks with ${buyer.name}.`;
  }
  p.transferRequest = {
    active: true,
    requestedDate: today,
    reason,
    interestedClubId: buyer.id,
    proposedFeeUsd: fee,
    proposedWage,
  };

  // Create/arrange a live pending contract offer from the interested club
  const existing = state.transferOffers.find(
    (o) => o.status === 'pending' && o.playerId === p.id && o.toClubId === buyer.id
  );
  if (!existing) {
    state.transferOffers.unshift({
      id: uid('off'),
      date: today,
      playerId: p.id,
      fromClubId: fromClub.id,
      toClubId: buyer.id,
      feeUsd: fee,
      wageOffered: proposedWage,
      type: 'permanent',
      status: 'pending',
      note: `Player-requested move (${reason})`,
    });
  }

  pushSocial(state, {
    date: today,
    authorId: p.id,
    authorName: p.name,
    authorHandle: `@${p.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    authorType: 'player',
    clubId: fromClub.id,
    countryCode: p.nationality,
    context: 'transfer',
    headline: `TRANSFER REQUEST: ${p.name} Wants to Leave ${fromClub.shortName} for ${buyer.shortName}`,
    body: `"I have formally asked to leave ${fromClub.name}. ${reason}. My agent has already arranged personal terms with ${buyer.name}."`,
    feeUsdEquiv: fee,
    sentiment: 'dramatic',
  });

  if (fromClub.id === state.userClubId) {
    state.urgentAlerts.push({
      id: uid('al'),
      title: `${p.name} Requested to Leave`,
      body: `${p.name} arranged terms with ${buyer.name} ($${(fee / 1_000_000).toFixed(1)}M fee, $${Math.round(proposedWage / 1000)}k/wk).`,
      type: 'transfer',
      date: today,
      relatedId: p.id,
    });
  }

  return { ok: true, msg: `${p.name} submitted a transfer request and arranged talks with ${buyer.name}.` };
}

export function resolveTransferRequestTalks(state: GameState, playerId: string): { ok: boolean; msg: string } {
  const p = state.players[playerId];
  if (!p) return { ok: false, msg: 'Player not found.' };
  p.transferRequest = undefined;
  p.unhappyForGameTime = false;
  p.morale = Math.min(92, p.morale + 18);
  if (p.mind) {
    p.mind.wantsTransfer = false;
    p.mind.currentThought = 'Good talks with the boss. I am committed to staying and fighting for my place.';
  }
  state.transferOffers.forEach((o) => {
    if (o.status === 'pending' && o.playerId === p.id && o.note?.startsWith('Player-requested')) {
      o.status = 'rejected';
    }
  });
  return { ok: true, msg: `Held positive talks with ${p.name} — transfer request withdrawn!` };
}

export function approveTransferRequest(state: GameState, playerId: string): { ok: boolean; msg: string } {
  const p = state.players[playerId];
  const req = p?.transferRequest;
  if (!p || !req || !req.active || !req.interestedClubId) {
    return { ok: false, msg: 'No active arranged transfer request.' };
  }
  const fromClubId = p.clubId;
  const toClubId = req.interestedClubId;
  const fee = req.proposedFeeUsd ?? p.value;
  const res = executeTransfer(state, p.id, toClubId, fee, 'permanent');
  if (res.ok) {
    if (req.proposedWage) p.wage = req.proposedWage;
    p.transferRequest = undefined;
    p.unhappyForGameTime = false;
    if (p.mind) {
      p.mind.wantsTransfer = false;
      p.mind.currentThought = `Thrilled to finalize my new contract at ${state.clubs[toClubId]?.name ?? 'my new club'}!`;
    }
    if (fromClubId && state.clubs[fromClubId]) ensureClubRoles(state.clubs[fromClubId], state.players);
    if (state.clubs[toClubId]) ensureClubRoles(state.clubs[toClubId], state.players);
    state.transferOffers.forEach((o) => {
      if (o.status === 'pending' && o.playerId === p.id && o.toClubId === toClubId) {
        o.status = 'accepted';
      }
    });
  }
  return res;
}

export function simulateMarketDay(state: GameState): { dealsCount: number; bidsCount: number } {
  const aiClubs = Object.values(state.clubs).filter((c) => c.id !== state.userClubId && c.rosterIds.length >= 13);
  const userClub = state.clubs[state.userClubId];
  const today = state.settings.currentDate;
  let dealsCount = 0;
  let bidsCount = 0;

  // Owner-delegated club: Head Coach automatically sells/buys/handles senior offers too!
  if (userClub && isOwnerDelegatedClub(state, userClub.id) && userClub.coachId) {
    const pendingForOwned = state.transferOffers.filter((o) => o.status === 'pending' && o.fromClubId === userClub.id);
    for (const off of pendingForOwned) {
      const target = state.players[off.playerId];
      if (!target) continue;
      if (off.feeUsd >= target.value * 1.1 && userClub.rosterIds.length > 14) {
        const res = executeTransfer(state, target.id, off.toClubId, off.feeUsd, off.type);
        off.status = res.ok ? 'accepted' : 'rejected';
        if (res.ok) {
          applyOwnerDelegatedManagerAutomation(state, userClub);
          dealsCount += 1;
        }
      } else {
        off.status = 'rejected';
      }
    }
  }

  // Unhappy players across clubs can formally request to leave & arrange talks with a new club
  const unhappyCandidates = Object.values(state.players).filter(
    (p) => !p.isRetired && !p.isYouth && p.clubId && !p.transferRequest?.active && (p.morale < 58 || p.unhappyForGameTime || p.mind?.wantsTransfer)
  );
  if (unhappyCandidates.length > 0 && Math.random() < 0.45) {
    const unhappy = unhappyCandidates[Math.floor(Math.random() * unhappyCandidates.length)];
    const reqRes = triggerPlayerTransferRequest(
      state,
      unhappy.id,
      unhappy.unhappyForGameTime ? 'Seeking regular first-team minutes' : 'Unhappy with squad role and ambition'
    );
    if (reqRes.ok) bidsCount += 1;
  }

  if (aiClubs.length >= 2) {
    const numDeals = 2 + Math.floor(Math.random() * 3);
    const freeAgents = Object.values(state.players).filter((p) => !p.isRetired && !p.isYouth && !p.clubId);

    for (let i = 0; i < numDeals; i++) {
      // 25% chance to sign a free agent
      if (freeAgents.length > 0 && Math.random() < 0.25) {
        const fa = freeAgents.splice(Math.floor(Math.random() * freeAgents.length), 1)[0];
        const buyer = aiClubs[Math.floor(Math.random() * aiClubs.length)];
        if (fa && buyer) {
          const res = executeTransfer(state, fa.id, buyer.id, 0, 'permanent');
          if (res.ok) {
            ensureClubRoles(buyer, state.players);
            dealsCount += 1;
          }
        }
        continue;
      }

      // Autonomous AI club-to-club transfer (permanent, loan, blockbuster $50M+, or rival refusal)
      const seller = aiClubs[Math.floor(Math.random() * aiClubs.length)];
      if (!seller || seller.rosterIds.length <= 13) continue;
      const buyerCandidates = aiClubs.filter((c) => c.id !== seller.id && c.budget >= 8_000_000);
      if (buyerCandidates.length === 0) continue;
      const buyer = buyerCandidates[Math.floor(Math.random() * buyerCandidates.length)];
      const sellable = seller.rosterIds
        .map((id) => state.players[id])
        .filter((p) => p && !p.isRetired && !p.isYouth && p.value <= buyer.budget * 0.9);
      if (sellable.length === 0) continue;
      const target = sellable[Math.floor(Math.random() * sellable.length)];
      const isLoan = Math.random() < 0.22;
      const fee = isLoan
        ? Math.round(target.value * 0.14)
        : Math.round(target.value * (0.92 + Math.random() * 0.3));
      const res = executeTransfer(state, target.id, buyer.id, fee, isLoan ? 'loan' : 'permanent');
      if (res.ok) {
        ensureClubRoles(seller, state.players);
        ensureClubRoles(buyer, state.players);
        dealsCount += 1;
      } else if (res.refused) {
        dealsCount += 1;
      }
    }
  }

  // Generate a live incoming bid on one of the user's players
  if (userClub && userClub.rosterIds.length > 13 && state.transferOffers.filter((o) => o.status === 'pending').length < 6) {
    const existingIds = new Set(state.transferOffers.filter((o) => o.status === 'pending').map((o) => o.playerId));
    const candidates = userClub.rosterIds
      .map((id) => state.players[id])
      .filter((p) => p && !p.isRetired && !existingIds.has(p.id));
    const target = candidates[Math.floor(Math.random() * candidates.length)];
    if (target) {
      const buyers = aiClubs.filter((c) => c.budget >= target.value * 0.9);
      const buyer = buyers[Math.floor(Math.random() * buyers.length)];
      if (buyer) {
        const isLoan = Math.random() < 0.2;
        const fee = isLoan
          ? Math.round(target.value * 0.16)
          : Math.round(target.value * (0.95 + Math.random() * 0.4));
        const offer: TransferOffer = {
          id: uid('off'),
          date: today,
          playerId: target.id,
          fromClubId: userClub.id,
          toClubId: buyer.id,
          feeUsd: fee,
          wageOffered: Math.round(target.wage * 1.18),
          type: isLoan ? 'loan' : 'permanent',
          status: 'pending',
        };
        state.transferOffers.unshift(offer);
        state.urgentAlerts.push({
          id: uid('al'),
          title: `Transfer Bid for ${target.name}`,
          body: `${buyer.name} offered $${(fee / 1_000_000).toFixed(1)}M (${isLoan ? 'loan' : 'permanent'}) for ${target.name}.`,
          type: 'transfer',
          date: today,
          relatedId: offer.id,
        });
        bidsCount += 1;
      }
    }
  }

  return { dealsCount, bidsCount };
}

function runBirthdayAging(state: GameState): void {
  const today = state.settings.currentDate;
  const todayMD = today.slice(5, 10);
  const season = state.settings.seasonLabel;
  const declineStart = state.settings.playerDeclineStartAge || 33;

  for (const p of Object.values(state.players)) {
    if (p.isRetired) continue;
    if (getPlayerBirthMonthDay(p) !== todayMD) continue;
    if (p.lastAgedSeason === season) continue;

    p.age += 1;
    p.lastAgedSeason = season;

    if (p.age >= declineStart && Math.random() < 0.45 && p.ovr > 55) {
      p.prevOvr = p.ovr;
      p.ovr = Math.max(55, p.ovr - 1);
      p.stats.pac = Math.max(35, p.stats.pac - 1);
      p.stats.phy = Math.max(40, p.stats.phy - 1);
    } else if (p.age <= 22 && p.ovr < p.potentialOvr && Math.random() < 0.4) {
      p.prevOvr = p.ovr;
      p.ovr = Math.min(p.potentialOvr, p.ovr + 1);
      p.peakOvr = Math.max(p.peakOvr, p.ovr);
    }

    p.value = calcPlayerValue(p.ovr, p.age, p.pos, p.ballonDorBoostMultiplier);
    p.wage = calcWeeklyWage(p.ovr, p.age);

    if (p.clubId === state.userClubId) {
      state.urgentAlerts.unshift({
        id: uid('al_bday'),
        title: `Happy Birthday, ${p.name}!`,
        body: `${p.name} (${p.pos}) turned ${p.age} today (${todayMD}).`,
        type: 'board',
        date: today,
        relatedId: p.id,
      });
    } else if (p.ovr >= 90) {
      pushSocial(state, {
        date: today,
        authorId: p.id,
        authorName: 'TerraceTalk',
        authorHandle: '@terracetalk',
        authorType: 'fan',
        context: 'award',
        headline: `${p.name} turns ${p.age} today`,
        body: `🎂 Happy ${p.age}th birthday to world-class star ${p.name} (${p.ovr} OVR)!`,
        sentiment: 'positive',
      });
    }
  }
  if (state.urgentAlerts.length > 40) state.urgentAlerts.length = 40;
}

export function isUserFixture(state: GameState, fx: Match): boolean {
  const isClubMatch = fx.homeId === state.userClubId || fx.awayId === state.userClubId;
  const isNtMatch = Boolean(state.userNationalTeamId && (fx.homeId === state.userNationalTeamId || fx.awayId === state.userNationalTeamId));
  if (state.careerMode === 'nationalTeam') return isNtMatch;
  return isClubMatch || isNtMatch;
}

export function appointNationalTeamCoach(
  state: GameState,
  nationId: string,
  coachId: string
): { ok: boolean; msg: string } {
  if (!state.nationalTeams) {
    state.nationalTeams = buildNationalTeams(state.players, state.coaches, state.userNationalTeamId, state.userCoachName);
  }
  const nt = state.nationalTeams[nationId];
  const coach = state.coaches[coachId];
  if (!nt || !coach) return { ok: false, msg: 'National team or manager not found.' };
  if (coach.isRetired || coach.status === 'retired') {
    return { ok: false, msg: `${coach.name} has retired from management.` };
  }
  const prevCoach = nt.coachId ? state.coaches[nt.coachId] : undefined;
  if (prevCoach && prevCoach.id !== coachId) {
    prevCoach.nationalTeamId = null;
  }
  if (coach.nationalTeamId && state.nationalTeams[coach.nationalTeamId]) {
    state.nationalTeams[coach.nationalTeamId].coachId = '';
  }
  coach.nationalTeamId = nt.id;
  nt.coachId = coach.id;
  nt.tacticId = coach.preferredFormation;

  pushSocial(state, {
    date: state.settings.currentDate,
    authorId: nt.id,
    authorName: `${nt.name} FA`,
    authorHandle: `@${nt.code.toLowerCase()}fa`,
    authorType: 'league',
    countryCode: nt.code,
    context: 'callUp',
    headline: `NATIONAL TEAM CALL-UP: ${coach.name} Appointed ${nt.name} Head Coach`,
    body: `${nt.name} FA officially called up ${coach.name} to lead the national side (${coach.tacticalStyle}, ${coach.preferredFormation}).`,
    sentiment: 'positive',
  });
  return { ok: true, msg: `${coach.name} called up to manage ${nt.name}!` };
}

export function callUpPlayersForInternationalWindow(
  state: GameState,
  competitionName = 'FIFA International Window'
): { count: number; userClubCalledCount: number } {
  if (!state.nationalTeams) {
    state.nationalTeams = buildNationalTeams(state.players, state.coaches, state.userNationalTeamId, state.userCoachName);
  }
  if (!state.internationalCallUps) state.internationalCallUps = [];
  const today = state.settings.currentDate;
  const season = state.settings.seasonLabel;
  const nations = Object.values(state.nationalTeams);
  let count = 0;
  let userClubCalledCount = 0;

  // Manager call-up: occasionally offer or promote an unattached or top club manager to a vacant national team
  const vacantNations = nations.filter((n) => !n.coachId);
  for (const vn of vacantNations.slice(0, 2)) {
    const candidate = Object.values(state.coaches).find((c) => !c.isRetired && !c.nationalTeamId);
    if (candidate) appointNationalTeamCoach(state, vn.id, candidate.id);
  }

  for (const nt of nations) {
    const eligible = Object.values(state.players)
      .filter((p) => !p.isRetired && !p.isYouth && p.nationality === nt.code)
      .sort((a, b) => b.ovr - a.ovr);
    const chosen = eligible.length >= 11
      ? eligible.slice(0, 23)
      : nt.squadIds.map((id) => state.players[id]).filter((p): p is Player => Boolean(p && !p.isRetired)).slice(0, 23);
    if (chosen.length === 0) continue;

    nt.squadIds = chosen.map((p) => p.id);
    const gk = chosen.find((p) => p.pos === 'GK');
    const defs = chosen.filter((p) => p.pos === 'DEF').slice(0, 4);
    const mids = chosen.filter((p) => p.pos === 'MID').slice(0, 3);
    const fwds = chosen.filter((p) => p.pos === 'FWD').slice(0, 3);
    const set11 = new Set([gk, ...defs, ...mids, ...fwds].filter(Boolean).map((p) => p!.id));
    for (const p of chosen) {
      if (set11.size >= 11) break;
      set11.add(p.id);
    }
    nt.lineupIds = [...set11].slice(0, 11);

    const userClubPlayers = chosen.filter((p) => p.clubId === state.userClubId).map((p) => p.id);
    userClubCalledCount += userClubPlayers.length;

    const coach = state.coaches[nt.coachId];
    const rec: InternationalCallUpRecord = {
      id: uid('cu'),
      date: today,
      season,
      competitionName,
      nationId: nt.id,
      nationCode: nt.code,
      nationName: nt.name,
      coachId: nt.coachId,
      coachName: coach?.name ?? (state.userNationalTeamId === nt.id ? state.userCoachName : 'National Coach'),
      playerIds: nt.squadIds,
      userClubPlayerIds: userClubPlayers,
      isUserNationalTeam: state.userNationalTeamId === nt.id,
    };
    state.internationalCallUps.unshift(rec);
    count += 1;
  }
  if (state.internationalCallUps.length > 80) state.internationalCallUps.length = 80;

  if (userClubCalledCount > 0 || state.userNationalTeamId) {
    const userClub = state.clubs[state.userClubId];
    const userNt = state.userNationalTeamId ? state.nationalTeams[state.userNationalTeamId] : undefined;
    pushSocial(state, {
      date: today,
      authorId: 'fifa_callups',
      authorName: 'International Duty Wire',
      authorHandle: '@intlcallups',
      authorType: 'journalist',
      countryCode: userNt?.code ?? userClub?.countryCode,
      context: 'callUp',
      headline: userNt
        ? `${userNt.name} Announces ${competitionName} Call-Up Squad`
        : `${userClubCalledCount} ${userClub?.shortName ?? 'Club'} Stars Receive National Team Call-Ups`,
      body: userNt
        ? `Head coach ${state.userCoachName} selected a 23-man ${userNt.name} squad for ${competitionName}.`
        : `${userClubCalledCount} players from ${userClub?.name ?? 'your club'} have been called up for international duty.`,
      sentiment: 'positive',
    });
    state.urgentAlerts.unshift({
      id: uid('al_intl'),
      title: `International Call-Ups (${competitionName})`,
      body: userNt
        ? `${userNt.name} squad announced under ${state.userCoachName}. ${userClubCalledCount} of your club players also called up.`
        : `${userClubCalledCount} ${userClub?.shortName ?? ''} players called up to their national teams!`,
      type: 'board',
      date: today,
    });
    if (state.urgentAlerts.length > 40) state.urgentAlerts.length = 40;
  }

  return { count, userClubCalledCount };
}

export function advanceOneDay(state: GameState): { playedUserMatch: Match | null; seasonRolled: boolean } {
  const prevMonth = state.settings.currentDate.slice(0, 7);
  state.settings.currentDate = addDays(state.settings.currentDate, 1);
  const today = state.settings.currentDate;
  lockEditorPermanentlyIfStarted(state);

  // Real-world birthday aging (guarded per season so players age exactly +1/year)
  runBirthdayAging(state);

  // Daily injury recovery countdown worldwide
  Object.values(state.players).forEach((p) => {
    if ((p.injuryDays ?? 0) > 0) {
      p.injuryDays = Math.max(0, p.injuryDays - 1);
      if (p.injuryDays === 0) p.injuryReason = undefined;
    }
  });

  // Trigger International Call-Up announcements on official FIFA Break dates
  const md = today.slice(5, 10);
  if (md === '09-07' || md === '10-05' || md === '11-09' || md === '03-22' || md === '06-03') {
    const label =
      md === '06-03'
        ? 'Summer Tournament Camp'
        : md === '03-22'
        ? 'March FIFA Qualifiers'
        : 'FIFA International Break';
    callUpPlayersForInternationalWindow(state, label);
  }

  // Monthly expiring contract alert for user club
  if (today.slice(0, 7) !== prevMonth && !state.isUserRetired) {
    const uc = state.clubs[state.userClubId];
    if (uc) {
      const expiring = uc.rosterIds
        .map((id) => state.players[id])
        .filter((p) => p && !p.isRetired && !p.isYouth && p.contractYears <= 1);
      if (expiring.length > 0) {
        state.urgentAlerts.unshift({
          id: uid('alt'),
          type: 'contract',
          title: `${expiring.length} Contract${expiring.length > 1 ? 's' : ''} Expiring Soon`,
          body: `${expiring.slice(0, 3).map((p) => p.name).join(', ')}${expiring.length > 3 ? ` +${expiring.length - 3} more` : ''} have ≤1 year remaining at ${uc.shortName}.`,
          date: today,
          relatedId: expiring[0].id,
        });
      }
    }
  }

  // Daily fast youth academy growth XP (subtle daily progress!)
  const userClub = state.clubs[state.userClubId];
  if (userClub) {
    const mult = state.settings.youthGrowthMultiplier || 3.0;
    userClub.youthIds.forEach((yid) => {
      const yp = state.players[yid];
      if (!yp || yp.ovr >= yp.potentialOvr) return;
      if (Math.random() < 0.03 * mult) {
        yp.prevOvr = yp.ovr;
        yp.ovr = Math.min(yp.potentialOvr, yp.ovr + 1);
        yp.peakOvr = Math.max(yp.peakOvr, yp.ovr);
        yp.value = calcPlayerValue(yp.ovr, yp.age, yp.pos, yp.ballonDorBoostMultiplier);
      }
    });
  }

  // Autonomous AI club management
  runAutonomousAIClubManagement(state);

  // Sim fixtures scheduled today (for Owner-Delegated clubs, Head Coach handles senior matchdays unless watching; national team matches remain user-playable)
  const hasDueFixtures = state.fixtures.some((fx) => !fx.played && fx.date <= today);
  if (hasDueFixtures) {
    snapshotRankingBaseline(state);
  }
  let pendingUserMatch: Match | null = null;
  let fixturesPlayedToday = 0;
  for (const fx of state.fixtures) {
    if (fx.played || fx.date > today) continue;
    if (isUserFixture(state, fx)) {
      const isNtMatch = Boolean(fx.isInternational && state.userNationalTeamId && (fx.homeId === state.userNationalTeamId || fx.awayId === state.userNationalTeamId));
      const delegatedClubMatch = !isNtMatch && isOwnerDelegatedClub(state, state.userClubId) && Boolean(state.clubs[state.userClubId]?.coachId);
      if (!delegatedClubMatch) {
        if (!pendingUserMatch) pendingUserMatch = fx;
        continue;
      }
      // Head Coach simulates the Owner-Delegated club match automatically!
      if (simulateMatch(state, fx.id, { emitSocial: true })) fixturesPlayedToday++;
      continue;
    }
    if (simulateMatch(state, fx.id, { emitSocial: false })) fixturesPlayedToday++;
  }
  if (fixturesPlayedToday > 0) {
    refreshPlayerRankings(state);
  }

  // Month-End Awards
  if (today.slice(0, 7) !== prevMonth) {
    runMonthEndAwards(state);
    refreshYouthScoutBatch(state, state.userClubId);
  }

  // Check if season is complete
  const remaining = state.fixtures.filter((f) => !f.played);
  if (remaining.length === 0) {
    concludeSeasonAndRollover(state);
    return { playedUserMatch: null, seasonRolled: true };
  }

  // Living transfer market ticks automatically as days pass
  if (Math.random() < 0.45) {
    simulateMarketDay(state);
  }

  return { playedUserMatch: pendingUserMatch, seasonRolled: false };
}

export function getNextUserMatch(state: GameState): Match | null {
  return (
    state.fixtures
      .filter((f) => !f.played && isUserFixture(state, f))
      .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
  );
}

export function advanceToNextMatchday(state: GameState): Match | null {
  for (let i = 0; i < 14; i++) {
    const { playedUserMatch, seasonRolled } = advanceOneDay(state);
    if (seasonRolled) return getNextUserMatch(state);
    if (playedUserMatch) return playedUserMatch;
  }
  return getNextUserMatch(state);
}

export function autoSimulateOtherMatches(
  state: GameState,
  upToDate: string,
  excludeMatchId?: string
): { simulatedCount: number; seasonRolled: boolean } {
  let simulatedCount = 0;
  for (const fx of state.fixtures) {
    if (fx.played || fx.id === excludeMatchId || fx.date > upToDate) continue;
    const userOwnedDelegated =
      !fx.isInternational &&
      isUserFixture(state, fx) &&
      isOwnerDelegatedClub(state, state.userClubId) &&
      Boolean(state.clubs[state.userClubId]?.coachId);
    if (isUserFixture(state, fx) && !userOwnedDelegated) continue;
    if (simulateMatch(state, fx.id, { emitSocial: false })) {
      simulatedCount++;
    }
  }
  const remaining = state.fixtures.filter((f) => !f.played);
  if (remaining.length === 0) {
    concludeSeasonAndRollover(state);
    return { simulatedCount, seasonRolled: true };
  }
  return { simulatedCount, seasonRolled: false };
}

export function quickSimEntireSeason(state: GameState): void {
  lockEditorPermanentlyIfStarted(state);
  snapshotRankingBaseline(state);
  const season = state.settings.seasonLabel;
  for (const fx of state.fixtures) {
    if (!fx.played && fx.season === season) {
      simulateMatch(state, fx.id, { emitSocial: false });
    }
  }
  concludeSeasonAndRollover(state);
}

export interface LeaderboardRow {
  player: Player;
  value: number;
  clubName: string;
  clubShort: string;
  clubCountry: string;
  crestClub?: Club;
}

export type StatMetric = 'goals' | 'assists' | 'avgRating' | 'cleanSheets' | 'goalsConceded';
export type LeaderboardFilter = 'all' | 'active' | 'retired' | 'gkOnly';
export type LeaderboardScope = 'career' | 'season';

export function getRankedLeaderboard(
  state: GameState,
  metric: StatMetric,
  filter: LeaderboardFilter,
  scope: LeaderboardScope,
  limit = 100
): LeaderboardRow[] {
  const list = Object.values(state.players).filter((p) => {
    if (p.isYouth && p.careerTotals.totalAppearances === 0) return false;
    if (filter === 'active' && p.isRetired) return false;
    if (filter === 'retired' && !p.isRetired) return false;
    if (filter === 'gkOnly' && p.pos !== 'GK') return false;
    return true;
  });

  const rows: LeaderboardRow[] = list.map((p) => {
    let val = 0;
    if (scope === 'career') {
      switch (metric) {
        case 'goals': val = p.careerTotals.totalGoals; break;
        case 'assists': val = p.careerTotals.totalAssists; break;
        case 'avgRating': val = p.careerTotals.careerAvgRating; break;
        case 'cleanSheets': val = p.careerTotals.totalCleanSheets; break;
        case 'goalsConceded': val = p.careerTotals.totalGoalsConceded; break;
      }
    } else {
      switch (metric) {
        case 'goals': val = p.currentSeason.goals; break;
        case 'assists': val = p.currentSeason.assists; break;
        case 'avgRating': val = p.currentSeason.avgRating; break;
        case 'cleanSheets': val = p.currentSeason.cleanSheets; break;
        case 'goalsConceded': val = p.currentSeason.goalsConceded; break;
      }
    }
    const club = p.clubId ? state.clubs[p.clubId] : undefined;
    return {
      player: p,
      value: val,
      clubName: p.isRetired ? 'Retired' : club?.name ?? 'Free Agent',
      clubShort: p.isRetired ? 'RET' : club?.shortName ?? 'FA',
      clubCountry: club?.countryCode ?? p.nationality,
      crestClub: club,
    };
  });

  // Always strictly ranked HIGHEST TO LOWEST as requested!
  rows.sort((a, b) => b.value - a.value || b.player.ovr - a.player.ovr);
  return rows.slice(0, limit);
}

export interface ActiveRankingRow {
  rank: number;
  prevRank?: number;
  delta: number; // positive = moved UP, negative = moved DOWN, 0 = unchanged
  player: Player;
  score: number;
  ovrDelta: number;
  clubName: string;
  clubShort: string;
  clubCountry: string;
  leagueId?: string;
  crestClub?: Club;
}

export function computePerformanceScore(p: Player): number {
  const s = p.currentSeason;
  const apps = s.appearances ?? 0;
  const ratingBonus = apps > 0 ? Math.max(0, (s.avgRating - 6.0) * 18) : (p.ovr - 65) * 0.4;
  const cleanSheetBonus =
    p.pos === 'GK' ? s.cleanSheets * 4.5 : p.pos === 'DEF' ? s.cleanSheets * 2.4 : s.cleanSheets * 0.4;
  const disciplinePenalty = s.redCards * 5.0 + s.yellowCards * 0.4;
  const raw =
    p.ovr * 0.85 +
    ratingBonus +
    s.goals * 4.2 +
    s.assists * 3.1 +
    cleanSheetBonus +
    s.mvps * 5.5 +
    Math.min(18, apps * 0.45) -
    disciplinePenalty;
  return Number(Math.max(10, raw).toFixed(1));
}

function comparePerformance(a: Player, b: Player): number {
  const sa = computePerformanceScore(a);
  const sb = computePerformanceScore(b);
  if (sb !== sa) return sb - sa;
  if (b.ovr !== a.ovr) return b.ovr - a.ovr;
  if (b.currentSeason.goals !== a.currentSeason.goals) return b.currentSeason.goals - a.currentSeason.goals;
  return a.name.localeCompare(b.name);
}

function compareRatingHighToLow(a: Player, b: Player): number {
  if (b.ovr !== a.ovr) return b.ovr - a.ovr;
  if (b.potentialOvr !== a.potentialOvr) return b.potentialOvr - a.potentialOvr;
  if (b.currentSeason.avgRating !== a.currentSeason.avgRating) return b.currentSeason.avgRating - a.currentSeason.avgRating;
  if (b.currentSeason.goals !== a.currentSeason.goals) return b.currentSeason.goals - a.currentSeason.goals;
  return a.name.localeCompare(b.name);
}

export function refreshPlayerRankings(state: GameState): void {
  const active = Object.values(state.players).filter((p) => !p.isRetired);
  if (active.length === 0) return;

  const perfSorted = [...active].sort(comparePerformance);
  perfSorted.forEach((p, idx) => {
    const newRank = idx + 1;
    p.performanceScore = computePerformanceScore(p);
    if (p.prevPerformanceRank == null) {
      p.prevPerformanceRank = newRank;
    }
  });

  const ovrSorted = [...active].sort(compareRatingHighToLow);
  ovrSorted.forEach((p, idx) => {
    const newRank = idx + 1;
    if (p.prevRatingRank == null) {
      p.prevRatingRank = newRank;
    }
    if (p.prevOvr == null) {
      p.prevOvr = p.ovr;
    }
  });
}

export function snapshotRankingBaseline(state: GameState): void {
  const active = Object.values(state.players).filter((p) => !p.isRetired);
  const perfSorted = [...active].sort(comparePerformance);
  perfSorted.forEach((p, idx) => {
    p.prevPerformanceRank = idx + 1;
    p.performanceScore = computePerformanceScore(p);
  });
  const ovrSorted = [...active].sort(compareRatingHighToLow);
  ovrSorted.forEach((p, idx) => {
    p.prevRatingRank = idx + 1;
    p.prevOvr = p.ovr;
  });
}

export interface RankingFilter {
  pos?: Position | 'ALL';
  leagueId?: string;
  query?: string;
  includeYouth?: boolean;
}

export function getActivePerformanceRankings(
  state: GameState,
  filter?: RankingFilter
): ActiveRankingRow[] {
  const active = Object.values(state.players).filter((p) => {
    if (p.isRetired) return false;
    if (!filter?.includeYouth && p.isYouth && p.currentSeason.appearances === 0) return false;
    return true;
  });

  const sorted = active.sort(comparePerformance);
  const q = filter?.query?.trim().toLowerCase() ?? '';
  const posFilter = filter?.pos && filter.pos !== 'ALL' ? filter.pos : null;
  const leagueFilter = filter?.leagueId && filter.leagueId !== 'ALL' ? filter.leagueId : null;

  const rows: ActiveRankingRow[] = [];
  sorted.forEach((p, idx) => {
    const rank = idx + 1;
    const club = p.clubId ? state.clubs[p.clubId] : undefined;
    if (posFilter && p.pos !== posFilter) return;
    if (leagueFilter && club?.leagueId !== leagueFilter) return;
    if (q) {
      const cName = club?.name.toLowerCase() ?? 'free agent';
      if (!p.name.toLowerCase().includes(q) && !cName.includes(q)) return;
    }
    const prevRank = p.prevPerformanceRank ?? rank;
    rows.push({
      rank,
      prevRank,
      delta: prevRank - rank,
      player: p,
      score: computePerformanceScore(p),
      ovrDelta: p.ovr - (p.prevOvr ?? p.ovr),
      clubName: club?.name ?? 'Free Agent',
      clubShort: club?.shortName ?? 'FA',
      clubCountry: club?.countryCode ?? p.nationality,
      leagueId: club?.leagueId,
      crestClub: club,
    });
  });
  return rows;
}

export function getRatingRankings(
  state: GameState,
  filter?: RankingFilter
): ActiveRankingRow[] {
  const active = Object.values(state.players).filter((p) => {
    if (p.isRetired) return false;
    if (!filter?.includeYouth && p.isYouth && p.currentSeason.appearances === 0) return false;
    return true;
  });

  const sorted = active.sort(compareRatingHighToLow);
  const q = filter?.query?.trim().toLowerCase() ?? '';
  const posFilter = filter?.pos && filter.pos !== 'ALL' ? filter.pos : null;
  const leagueFilter = filter?.leagueId && filter.leagueId !== 'ALL' ? filter.leagueId : null;

  const rows: ActiveRankingRow[] = [];
  sorted.forEach((p, idx) => {
    const rank = idx + 1;
    const club = p.clubId ? state.clubs[p.clubId] : undefined;
    if (posFilter && p.pos !== posFilter) return;
    if (leagueFilter && club?.leagueId !== leagueFilter) return;
    if (q) {
      const cName = club?.name.toLowerCase() ?? 'free agent';
      if (!p.name.toLowerCase().includes(q) && !cName.includes(q)) return;
    }
    const prevRank = p.prevRatingRank ?? rank;
    rows.push({
      rank,
      prevRank,
      delta: prevRank - rank,
      player: p,
      score: computePerformanceScore(p),
      ovrDelta: p.ovr - (p.prevOvr ?? p.ovr),
      clubName: club?.name ?? 'Free Agent',
      clubShort: club?.shortName ?? 'FA',
      clubCountry: club?.countryCode ?? p.nationality,
      leagueId: club?.leagueId,
      crestClub: club,
    });
  });
  return rows;
}

export interface CreateCustomPlayerInput {
  name: string;
  nationality: string;
  pos: Position;
  age: number;
  birthMonthDay: string;
  squadNumber: number;
  ovr: number;
  potentialOvr: number;
  clubId: string | null;
  isYouth: boolean;
  personality: PlayerPersonality;
  stats: PlayerAttributes;
  avatar: AvatarAppearance;
}

export function createCustomPlayer(
  state: GameState,
  input: CreateCustomPlayerInput
): { ok: boolean; msg: string; playerId?: string } {
  if (isEditorLocked(state)) {
    return { ok: false, msg: 'Player creation is locked because the season has started.' };
  }
  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    return { ok: false, msg: 'Please enter a valid player name (at least 2 characters).' };
  }

  const age = Math.max(15, Math.min(42, Math.round(input.age)));
  const ovr = Math.max(45, Math.min(99, Math.round(input.ovr)));
  const pot = Math.max(ovr, Math.min(99, Math.round(input.potentialOvr)));
  const club = input.clubId ? state.clubs[input.clubId] : undefined;
  const isYouth = Boolean(club && input.isYouth && age <= 21);
  const pid = uid('custom_p');
  const value = calcPlayerValue(ovr, age, input.pos, 1);
  const wage = calcWeeklyWage(ovr, age);

  const player: Player = {
    id: pid,
    name: cleanName,
    age,
    birthMonthDay: input.birthMonthDay || deterministicBirthMD(pid),
    nationality: input.nationality || 'GB-ENG',
    pos: input.pos,
    squadNumber: Math.max(1, Math.min(99, Math.round(input.squadNumber || 9))),
    ovr,
    peakOvr: ovr,
    potentialOvr: pot,
    growthRate: age <= 21 ? 2.2 : 1.1,
    declineStartAge: state.settings.playerDeclineStartAge || 33,
    declineRate: 1.4,
    stats: { ...input.stats },
    avatar: { ...input.avatar, accessories: [...input.avatar.accessories] },
    mind: {
      personality: input.personality,
      loyalty: input.personality === 'Loyal' || input.personality === 'ClubLegend' ? 88 : 65,
      ambition: input.personality === 'Ambitious' || input.personality === 'TrophyHunter' ? 88 : 68,
      greed: input.personality === 'Mercenary' ? 86 : 48,
      trophyHunger: input.personality === 'TrophyHunter' ? 92 : 70,
      wantsTransfer: false,
      currentThought: club ? `Excited to prove myself at ${club.name}.` : 'Looking for the right club project.',
    },
    clubId: club ? club.id : null,
    isYouth,
    morale: 86,
    sharpness: 84,
    minutesPlayedSeason: 0,
    expectedPlayingTime: ovr >= 82 ? 'star' : ovr >= 75 ? 'starter' : isYouth ? 'prospect' : 'rotation',
    unhappyForGameTime: false,
    preferredClubs: club ? [club.id] : [],
    dislikedClubs: [],
    agentId: 'ag_custom',
    wage,
    value,
    ballonDorBoostMultiplier: 1,
    contractYears: 4,
    injuryDays: 0,
    retirementAge: 34,
    isRetired: false,
    internationalCaps: 0,
    internationalGoals: 0,
    seasonStats: [],
    careerTotals: {
      totalAppearances: 0,
      totalStarts: 0,
      totalMinutes: 0,
      totalGoals: 0,
      totalAssists: 0,
      totalCleanSheets: 0,
      totalGoalsConceded: 0,
      totalMvps: 0,
      careerAvgRating: 0,
      trophiesCount: 0,
      awardsCount: 0,
    },
    transferHistory: club
      ? [{ date: state.settings.currentDate, season: state.settings.seasonLabel, fromClubId: null, toClubId: club.id, feeUsd: 0, type: 'free' }]
      : [],
    awards: [],
    trophies: [],
    achievements: [`Created into world database (${state.settings.seasonLabel})`],
    currentSeason: {
      season: state.settings.seasonLabel,
      clubId: club?.id ?? '',
      clubName: club?.name ?? 'Free Agent',
      competitionType: 'all',
      appearances: 0,
      starts: 0,
      minutes: 0,
      goals: 0,
      assists: 0,
      cleanSheets: 0,
      goalsConceded: 0,
      yellowCards: 0,
      redCards: 0,
      mvps: 0,
      avgRating: 0,
    },
  };

  state.players[pid] = player;

  if (club) {
    if (isYouth) {
      club.youthIds.unshift(pid);
    } else {
      club.rosterIds.unshift(pid);
      if (club.lineupIds.length < 11) {
        club.lineupIds.push(pid);
      }
    }
  }

  pushSocial(state, {
    date: state.settings.currentDate,
    authorId: club?.id ?? pid,
    authorName: club?.name ?? 'Transfer Radar',
    authorHandle: club ? `@${club.shortName.toLowerCase()}official` : '@transferradar',
    authorType: club ? 'club' : 'journalist',
    clubId: club?.id,
    countryCode: player.nationality,
    context: 'signing',
    headline: club ? `NEW ARRIVAL: ${club.name} Registers ${player.name} (${player.ovr} OVR)` : `NEW FREE AGENT: ${player.name} (${player.ovr} OVR)`,
    body: `${player.pos}, age ${player.age}, joins ${club ? club.name : 'the free-agent market'} with ${player.potentialOvr} potential.`,
    sentiment: 'positive',
  });

  return { ok: true, msg: `${player.name} created (${player.ovr} OVR · ${club ? club.name : 'Free Agent'})!`, playerId: pid };
}

export function signClubSponsor(state: GameState, clubId: string, offerId: string): { ok: boolean; msg: string } {
  const club = state.clubs[clubId];
  const offer = SPONSOR_OFFERS_CATALOG.find((o) => o.id === offerId);
  if (!club || !offer) return { ok: false, msg: 'Sponsor offer or club not found.' };
  if (club.reputation < offer.minReputation) {
    return { ok: false, msg: `${club.shortName} needs Reputation ${offer.minReputation}+ to sign ${offer.name}.` };
  }
  if (club.sponsors.some((s) => s.name === offer.name)) {
    return { ok: false, msg: `${offer.name} is already an active sponsor.` };
  }
  const scaledAnnual = Math.round(offer.baseAnnualUsd * Math.max(0.65, club.reputation / 84));
  const scaledBonus = Math.round(offer.bonusAmountUsd * Math.max(0.65, club.reputation / 84));
  const upfront = Math.round(scaledAnnual * 0.35);
  club.sponsors.push({
    id: uid('sp'),
    name: offer.name,
    category: offer.category,
    tier: offer.tier,
    annualValueUsd: scaledAnnual,
    bonusAmountUsd: scaledBonus,
    yearsRemaining: offer.years,
    bonusCondition: offer.bonusCondition,
    signedSeason: state.settings.seasonLabel,
  });
  club.budget += upfront;
  pushSocial(state, {
    date: state.settings.currentDate,
    authorId: clubId,
    authorName: club.name,
    authorHandle: `@${club.shortName.toLowerCase()}official`,
    authorType: 'club',
    clubId,
    countryCode: club.countryCode,
    context: 'sponsor',
    headline: `${club.name} Signs ${offer.years}-Year Commercial Deal with ${offer.name}`,
    body: `Worth $${(scaledAnnual / 1_000_000).toFixed(1)}M/year with a $${(upfront / 1_000_000).toFixed(1)}M upfront advance into club transfer funds.`,
    feeUsdEquiv: scaledAnnual * offer.years,
    sentiment: 'positive',
  });
  state.urgentAlerts.unshift({
    id: uid('alt'),
    type: 'sponsor',
    title: `Sponsor Signed: ${offer.name}`,
    body: `${club.shortName} received $${(upfront / 1_000_000).toFixed(1)}M advance from ${offer.name}.`,
    date: state.settings.currentDate,
    relatedId: clubId,
  });
  return { ok: true, msg: `Signed ${offer.name}! +$${(upfront / 1_000_000).toFixed(1)}M upfront added.` };
}

export function renewPlayerContract(state: GameState, playerId: string, addYears = 3): { ok: boolean; msg: string } {
  const p = state.players[playerId];
  if (!p || p.isRetired) return { ok: false, msg: 'Player not available for renewal.' };
  const club = p.clubId ? state.clubs[p.clubId] : undefined;
  const bonusFee = Math.round(Math.max(250_000, p.wage * 6));
  if (club && club.budget >= bonusFee) {
    club.budget -= bonusFee;
  }
  p.contractYears = Math.max(1, p.contractYears) + addYears;
  p.morale = Math.min(100, p.morale + 10);
  if (p.mind) p.mind.wantsTransfer = false;
  if (club) {
    pushSocial(state, {
      date: state.settings.currentDate,
      authorId: club.id,
      authorName: club.name,
      authorHandle: `@${club.shortName.toLowerCase()}official`,
      authorType: 'club',
      clubId: club.id,
      countryCode: p.nationality,
      context: 'signing',
      headline: `${p.name} Extends Contract at ${club.name} (+${addYears} Years)`,
      body: `${p.name} (${p.ovr} OVR) commits his future until ${p.contractYears} years remaining on the deal.`,
      sentiment: 'positive',
    });
  }
  return { ok: true, msg: `${p.name} renewed for +${addYears} years!` };
}

export function retireUserCareer(state: GameState): { ok: boolean; msg: string } {
  if (state.isUserRetired) return { ok: false, msg: 'Already retired into Spectator Mode.' };
  const club = state.clubs[state.userClubId];
  const trophiesWon = (club?.trophies.length ?? 0) +
    (state.userOwnedClubIds ?? []).reduce((acc, cid) => acc + (state.clubs[cid]?.trophies.length ?? 0), 0);
  state.isUserRetired = true;
  state.retiredCareerSummary = {
    seasonsManaged: state.settings.seasonNumber,
    retiredDate: state.settings.currentDate,
    retiredSeason: state.settings.seasonLabel,
    clubsOwned: state.userOwnedClubIds?.length ?? 0,
    trophiesWon,
    clubsManaged: club ? [club.name] : [],
    careerEarningsUsd: state.userPersonalFundsUsd ?? 0,
  };
  pushSocial(state, {
    date: state.settings.currentDate,
    authorId: 'press_retirement',
    authorName: 'World Football Wire',
    authorHandle: '@worldfootballwire',
    authorType: 'newspaper',
    clubId: club?.id,
    context: 'retirement',
    headline: `END OF AN ERA: ${state.userCoachName} Retires From Active Management`,
    body: `After ${state.settings.seasonNumber} season(s), ${state.userCoachName} steps back to watch world football unfold from the executive box.`,
    sentiment: 'dramatic',
  });
  return { ok: true, msg: `${state.userCoachName} retired! Spectator mode is now active.` };
}

export function updateClubCustomLogo(state: GameState, clubId: string, dataUri?: string): { ok: boolean; msg: string } {
  const club = state.clubs[clubId];
  if (!club) return { ok: false, msg: 'Club not found.' };
  if (dataUri && !dataUri.startsWith('data:image/')) return { ok: false, msg: 'Please upload a valid PNG/JPG/SVG/WebP image.' };
  club.customLogoDataUri = dataUri;
  return { ok: true, msg: dataUri ? `Updated custom logo for ${club.name}.` : `Reset logo for ${club.name}.` };
}

export function updateCompetitionCustomLogo(state: GameState, compId: string, dataUri?: string): { ok: boolean; msg: string } {
  const comp = state.competitions.find((c) => c.id === compId);
  if (!comp) return { ok: false, msg: 'Competition not found.' };
  if (dataUri && !dataUri.startsWith('data:image/')) return { ok: false, msg: 'Please upload a valid PNG/JPG/SVG/WebP image.' };
  comp.customLogoDataUri = dataUri;
  return { ok: true, msg: dataUri ? `Updated custom logo for ${comp.name}.` : `Reset logo for ${comp.name}.` };
}

export function exportJsonDatapack(state: GameState): string {
  const pack = {
    type: 'pitchcrown-datapack',
    version: state.version,
    seasonLabel: state.settings.seasonLabel,
    clubs: Object.fromEntries(
      Object.entries(state.clubs).map(([id, c]) => [
        id,
        {
          id: c.id,
          name: c.name,
          shortName: c.shortName,
          primaryColor: c.primaryColor,
          secondaryColor: c.secondaryColor,
          accentColor: c.accentColor,
          customLogoDataUri: c.customLogoDataUri,
          stadium: c.stadium,
          reputation: c.reputation,
          budget: c.budget,
        },
      ])
    ),
    competitions: state.competitions.map((comp) => ({
      id: comp.id,
      name: comp.name,
      shortName: comp.shortName,
      customLogoDataUri: comp.customLogoDataUri,
    })),
    players: Object.fromEntries(
      Object.entries(state.players).slice(0, 600).map(([id, p]) => [
        id,
        { id: p.id, name: p.name, ovr: p.ovr, age: p.age, pos: p.pos, nationality: p.nationality, clubId: p.clubId },
      ])
    ),
  };
  return JSON.stringify(pack, null, 2);
}

export function applyJsonDatapack(state: GameState, rawObj: unknown): { ok: boolean; msg: string } {
  if (!rawObj || typeof rawObj !== 'object') return { ok: false, msg: 'Invalid JSON datapack.' };
  const obj = rawObj as Record<string, unknown>;
  let appliedClubs = 0;
  let appliedPlayers = 0;
  let appliedComps = 0;

  if (obj.clubs && typeof obj.clubs === 'object') {
    for (const [cid, patch] of Object.entries(obj.clubs as Record<string, Record<string, unknown>>)) {
      const target = state.clubs[cid];
      if (!target || !patch) continue;
      if (typeof patch.name === 'string') target.name = patch.name;
      if (typeof patch.shortName === 'string') target.shortName = patch.shortName;
      if (typeof patch.primaryColor === 'string') target.primaryColor = patch.primaryColor;
      if (typeof patch.secondaryColor === 'string') target.secondaryColor = patch.secondaryColor;
      if (typeof patch.customLogoDataUri === 'string' && patch.customLogoDataUri.startsWith('data:image/')) {
        target.customLogoDataUri = patch.customLogoDataUri;
      }
      if (typeof patch.reputation === 'number') target.reputation = Math.max(20, Math.min(99, patch.reputation));
      if (typeof patch.budget === 'number') target.budget = Math.max(0, patch.budget);
      appliedClubs++;
    }
  }
  if (Array.isArray(obj.competitions)) {
    for (const patch of obj.competitions as Record<string, unknown>[]) {
      const target = state.competitions.find((c) => c.id === patch.id);
      if (!target) continue;
      if (typeof patch.name === 'string') target.name = patch.name;
      if (typeof patch.shortName === 'string') target.shortName = patch.shortName;
      if (typeof patch.customLogoDataUri === 'string' && patch.customLogoDataUri.startsWith('data:image/')) {
        target.customLogoDataUri = patch.customLogoDataUri;
      }
      appliedComps++;
    }
  }
  if (obj.players && typeof obj.players === 'object') {
    for (const [pid, patch] of Object.entries(obj.players as Record<string, Record<string, unknown>>)) {
      const target = state.players[pid];
      if (!target || !patch) continue;
      if (typeof patch.name === 'string') target.name = patch.name;
      if (typeof patch.ovr === 'number') target.ovr = Math.max(40, Math.min(99, patch.ovr));
      if (typeof patch.age === 'number') target.age = Math.max(15, Math.min(45, patch.age));
      appliedPlayers++;
    }
  }
  return { ok: true, msg: `Datapack applied: ${appliedClubs} clubs, ${appliedComps} competitions, ${appliedPlayers} players updated.` };
}

export function sanitizeGameState(raw: GameState): GameState {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid save object');
  if (!raw.clubs || !raw.players || !raw.leagues) throw new Error('Missing core data');

  if (!raw.userClubId || !raw.clubs[raw.userClubId]) {
    raw.userClubId = Object.keys(raw.clubs)[0];
  }
  if (!raw.userCoachName) raw.userCoachName = 'Alex Mercer';
  if (typeof raw.userPersonalFundsUsd !== 'number') raw.userPersonalFundsUsd = 500_000_000;
  if (!Array.isArray(raw.userOwnedClubIds)) raw.userOwnedClubIds = [];
  if (!Array.isArray(raw.competitions)) raw.competitions = [];
  if (!Array.isArray(raw.fixtures)) raw.fixtures = [];
  if (!Array.isArray(raw.socialFeed)) raw.socialFeed = [];
  if (!Array.isArray(raw.awardsHistory)) raw.awardsHistory = [];
  if (!Array.isArray(raw.transferOffers)) raw.transferOffers = [];
  if (!Array.isArray(raw.completedDeals)) raw.completedDeals = [];
  if (!Array.isArray(raw.retiredLegends)) raw.retiredLegends = [];
  if (!Array.isArray(raw.retirementAnnouncements)) raw.retirementAnnouncements = [];
  if (!Array.isArray(raw.retiredCoachesHistory)) raw.retiredCoachesHistory = [];
  if (!Array.isArray(raw.urgentAlerts)) raw.urgentAlerts = [];
  if (!raw.youthScoutBatches) raw.youthScoutBatches = {};
  if (!raw.coaches) raw.coaches = {};
  if (!raw.careerMode) raw.careerMode = 'club';
  if (!raw.nationalTeams || Object.keys(raw.nationalTeams).length === 0) {
    raw.nationalTeams = buildNationalTeams(raw.players, raw.coaches, raw.userNationalTeamId, raw.userCoachName);
  }
  if (!Array.isArray(raw.internationalCallUps)) raw.internationalCallUps = [];
  if (typeof raw.isUserRetired !== 'boolean') raw.isUserRetired = false;
  if (!raw.disciplineRules) raw.disciplineRules = { ...DEFAULT_DISCIPLINE_RULES };

  if (raw.settings) {
    raw.settings.offlineOnly = true;
    raw.settings.lockEditorOnSeasonStart = true;
    if (typeof raw.settings.editorUnlocked !== 'boolean') raw.settings.editorUnlocked = true;
    lockEditorPermanentlyIfStarted(raw);
  }
  syncRivalries(raw);

  // Ensure non-league & international competition fixtures exist if imported from older version
  const hasCompFixtures = raw.fixtures.some((f) => Boolean(f.competitionId));
  if (!hasCompFixtures && raw.competitions.length > 0) {
    raw.fixtures.push(
      ...generateCompetitionFixtures(
        raw.competitions,
        raw.leagues,
        raw.clubs,
        raw.nationalTeams,
        raw.settings.seasonLabel,
        raw.userClubId,
        raw.userNationalTeamId
      )
    );
  }

  // Ensure all competitions have 6-metric leaders hydrated (incl. Top 10 MVPs)
  raw.competitions.forEach((comp) => {
    if (comp.leaders) {
      if (!Array.isArray(comp.leaders.topCleanSheets)) comp.leaders.topCleanSheets = [];
      if (!Array.isArray(comp.leaders.goalsConceded)) comp.leaders.goalsConceded = [];
      if (!Array.isArray(comp.leaders.topMvps)) comp.leaders.topMvps = [];
    }
  });

  Object.values(raw.clubs).forEach((c) => {
    if (!Array.isArray(c.rosterIds)) c.rosterIds = [];
    if (!Array.isArray(c.youthIds)) c.youthIds = [];
    if (!Array.isArray(c.lineupIds)) c.lineupIds = c.rosterIds.slice(0, 11);
    if (!Array.isArray(c.trophies)) c.trophies = [];
    if (!Array.isArray(c.rivals)) c.rivals = [];
    if (!Array.isArray(c.history)) c.history = [];
    if (!Array.isArray(c.transferHistory)) c.transferHistory = [];
    if (!c.tacticalStyle) {
      const coachStyle = raw.coaches?.[c.coachId]?.tacticalStyle ?? '';
      c.tacticalStyle = coachStyle.includes('Tiki')
        ? 'tikiTaka'
        : coachStyle.includes('Gegen')
        ? 'gegenpressing'
        : coachStyle.includes('Counter')
        ? 'counterAttack'
        : coachStyle.includes('Low') || coachStyle.includes('Bus')
        ? 'parkTheBus'
        : 'balanced';
    }
    if (raw.userOwnedClubIds!.includes(c.id)) c.userOwned = true;
    if (c.userOwned && !raw.userOwnedClubIds!.includes(c.id)) raw.userOwnedClubIds!.push(c.id);
    // Repair lineup gaps if transfers/releases trimmed below 11
    if (c.lineupIds.length < 11 && c.rosterIds.length > c.lineupIds.length) {
      const set = new Set(c.lineupIds);
      for (const pid of c.rosterIds) {
        if (c.lineupIds.length >= 11) break;
        if (!set.has(pid) && raw.players[pid] && !raw.players[pid].isRetired) {
          c.lineupIds.push(pid);
          set.add(pid);
        }
      }
    }
  });

  Object.values(raw.players).forEach((p) => {
    if (!p.birthMonthDay) p.birthMonthDay = deterministicBirthMD(p.id);
    if (!Array.isArray(p.awards)) p.awards = [];
    if (!Array.isArray(p.trophies)) p.trophies = [];
    if (!Array.isArray(p.achievements)) p.achievements = [];
    if (!Array.isArray(p.seasonStats)) p.seasonStats = [];
    if (!Array.isArray(p.transferHistory)) p.transferHistory = [];
    if (!p.avatar || !Array.isArray(p.avatar.accessories)) {
      p.avatar = {
        skinTone: p.avatar?.skinTone ?? '#d2996c',
        facePreset: p.avatar?.facePreset ?? 1,
        hairStyle: p.avatar?.hairStyle ?? 'shortCrop',
        hairColor: p.avatar?.hairColor ?? '#1a1a1a',
        beads: p.avatar?.beads ?? 'none',
        facialHair: p.avatar?.facialHair ?? 'none',
        accessories: [],
      };
    } else if (typeof p.avatar.facePreset !== 'number') {
      p.avatar.facePreset = 1;
    }
  });

  refreshPlayerRankings(raw);
  return raw;
}

