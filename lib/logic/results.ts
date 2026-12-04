import type { Match } from "../types";

export type ResultFilter = "all" | "home" | "away" | "draw";
export type GoalBand = "all" | "0-1" | "2-3" | "4-5" | "6+";
export type MarginBand = "all" | "draw" | "1" | "2" | "3+";
export type CleanSheetFilter = "all" | "any" | "home" | "away" | "none";
export type ResultSort =
  "round-asc" | "round-desc" | "goals-desc" | "margin-desc" | "date-desc" | "date-asc";

export interface ResultFilters {
  /** "all" or a round number as a string. */
  round: string;
  /** "all" or a team ID as a string. */
  team: string;
  result: ResultFilter;
  goalBand: GoalBand;
  margin: MarginBand;
  cleanSheet: CleanSheetFilter;
  /** "all" or an exact venue name. */
  venue: string;
  search: string;
}

export interface ResultSummary {
  matches: number;
  goals: number;
  /** Average goals per match, to one decimal place. */
  average: number;
  cleanSheets: number;
  homeWins: number;
  awayWins: number;
  draws: number;
}

export interface ResultRoundGroup {
  round: number;
  matches: Match[];
  goals: number;
  cleanSheets: number;
  biggestMargin: number;
  latestDate: string;
}

export function matchScore(match: Match) {
  return {
    home: Number(match.homeScore ?? 0),
    away: Number(match.awayScore ?? 0),
  };
}

export function totalGoals(match: Match) {
  const { home, away } = matchScore(match);
  return home + away;
}

export function goalMargin(match: Match) {
  const { home, away } = matchScore(match);
  return Math.abs(home - away);
}

/** True when the home team kept a clean sheet (the away side scored 0). */
export function homeCleanSheet(match: Match) {
  return matchScore(match).away === 0;
}

/** True when the away team kept a clean sheet (the home side scored 0). */
export function awayCleanSheet(match: Match) {
  return matchScore(match).home === 0;
}

export function matchOutcome(match: Match): Exclude<ResultFilter, "all"> {
  const { home, away } = matchScore(match);
  if (home > away) return "home";
  if (away > home) return "away";
  return "draw";
}

export function matchesGoalBand(match: Match, band: GoalBand) {
  if (band === "all") return true;
  const goals = totalGoals(match);
  if (band === "0-1") return goals <= 1;
  if (band === "2-3") return goals >= 2 && goals <= 3;
  if (band === "4-5") return goals >= 4 && goals <= 5;
  return goals >= 6;
}

export function matchesMarginBand(match: Match, band: MarginBand) {
  if (band === "all") return true;
  const margin = goalMargin(match);
  if (band === "draw") return margin === 0;
  if (band === "1") return margin === 1;
  if (band === "2") return margin === 2;
  return margin >= 3;
}

export function matchesCleanSheet(match: Match, filter: CleanSheetFilter) {
  const homeCS = homeCleanSheet(match);
  const awayCS = awayCleanSheet(match);
  if (filter === "all") return true;
  if (filter === "any") return homeCS || awayCS;
  if (filter === "home") return homeCS;
  if (filter === "away") return awayCS;
  return !homeCS && !awayCS;
}

function compareMatches(a: Match, b: Match, sort: ResultSort) {
  if (sort === "goals-desc") return totalGoals(b) - totalGoals(a) || b.round - a.round;
  if (sort === "margin-desc") return goalMargin(b) - goalMargin(a) || totalGoals(b) - totalGoals(a);
  if (sort === "date-desc") return (b.date || "").localeCompare(a.date || "") || b.round - a.round;
  if (sort === "date-asc") return (a.date || "").localeCompare(b.date || "") || a.round - b.round;
  if (sort === "round-desc") return b.round - a.round || (b.date || "").localeCompare(a.date || "");
  return a.round - b.round || (a.date || "").localeCompare(b.date || "");
}

/** Apply every active result filter, including a free-text search. */
export function filterResults(
  results: Match[],
  filters: ResultFilters,
  getTeamName: (teamId: number) => string
): Match[] {
  const query = filters.search.trim().toLowerCase();

  return results.filter((match) => {
    if (filters.round !== "all" && match.round !== Number(filters.round)) return false;

    if (
      filters.team !== "all" &&
      match.homeId !== Number(filters.team) &&
      match.awayId !== Number(filters.team)
    ) {
      return false;
    }

    if (filters.result !== "all" && matchOutcome(match) !== filters.result) return false;
    if (!matchesGoalBand(match, filters.goalBand)) return false;
    if (!matchesMarginBand(match, filters.margin)) return false;
    if (!matchesCleanSheet(match, filters.cleanSheet)) return false;
    if (filters.venue !== "all" && match.venue !== filters.venue) return false;

    if (query) {
      const haystack = [
        getTeamName(match.homeId),
        getTeamName(match.awayId),
        match.venue || "",
        match.date || "",
        `${match.homeScore}-${match.awayScore}`,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Group completed results by round. Round groups are always kept together so
 * the page can categorise results even when sorting by goals, margin or date.
 */
export function groupResultsByRound(matches: Match[], sort: ResultSort): ResultRoundGroup[] {
  const byRound = new Map<number, Match[]>();
  for (const match of matches) {
    const list = byRound.get(match.round);
    if (list) list.push(match);
    else byRound.set(match.round, [match]);
  }

  const groups = Array.from(byRound.entries()).map(([round, roundMatches]) => ({
    round,
    matches: [...roundMatches].sort((a, b) => compareMatches(a, b, sort)),
    goals: roundMatches.reduce((sum, match) => sum + totalGoals(match), 0),
    cleanSheets: roundMatches.filter((match) => homeCleanSheet(match) || awayCleanSheet(match))
      .length,
    biggestMargin: roundMatches.reduce((max, match) => Math.max(max, goalMargin(match)), 0),
    latestDate: roundMatches.reduce(
      (max, match) => ((match.date || "") > max ? match.date || "" : max),
      ""
    ),
  }));

  return groups.sort((a, b) => {
    if (sort === "round-desc") return b.round - a.round;
    if (sort === "goals-desc") return b.goals - a.goals || a.round - b.round;
    if (sort === "margin-desc") return b.biggestMargin - a.biggestMargin || a.round - b.round;
    if (sort === "date-desc") return b.latestDate.localeCompare(a.latestDate) || a.round - b.round;
    if (sort === "date-asc") return a.latestDate.localeCompare(b.latestDate) || a.round - b.round;
    return a.round - b.round;
  });
}

export function summarizeResults(matches: Match[]): ResultSummary {
  const goals = matches.reduce((sum, match) => sum + totalGoals(match), 0);

  return {
    matches: matches.length,
    goals,
    average: matches.length ? Math.round((goals / matches.length) * 10) / 10 : 0,
    cleanSheets: matches.filter((match) => homeCleanSheet(match) || awayCleanSheet(match)).length,
    homeWins: matches.filter((match) => matchOutcome(match) === "home").length,
    awayWins: matches.filter((match) => matchOutcome(match) === "away").length,
    draws: matches.filter((match) => matchOutcome(match) === "draw").length,
  };
}
