import { describe, expect, it } from "vitest";
import {
  awayCleanSheet,
  filterResults,
  groupResultsByRound,
  homeCleanSheet,
  matchOutcome,
  matchesCleanSheet,
  matchesGoalBand,
  matchesMarginBand,
  summarizeResults,
  totalGoals,
  type ResultFilters,
} from "@/lib/logic/results";
import type { Match } from "@/lib/types";

function match(partial: Partial<Match> & Pick<Match, "id" | "homeId" | "awayId">): Match {
  return {
    round: 1,
    homeScore: null,
    awayScore: null,
    status: "completed",
    date: "",
    time: "",
    venue: "",
    events: [],
    ...partial,
  };
}

const teams: Record<number, string> = {
  1: "Alpha",
  2: "Bravo",
  3: "Charlie",
  4: "Delta",
};

const getTeamName = (id: number) => teams[id] ?? "Unknown Team";

const defaults: ResultFilters = {
  round: "all",
  team: "all",
  result: "all",
  goalBand: "all",
  margin: "all",
  cleanSheet: "all",
  venue: "all",
  search: "",
};

const results: Match[] = [
  match({
    id: 1,
    round: 1,
    homeId: 1,
    awayId: 2,
    homeScore: 3,
    awayScore: 1,
    date: "2026-01-05",
    venue: "Main Ground",
  }),
  match({
    id: 2,
    round: 1,
    homeId: 3,
    awayId: 4,
    homeScore: 0,
    awayScore: 0,
    date: "2026-01-06",
    venue: "Main Ground",
  }),
  match({
    id: 3,
    round: 2,
    homeId: 2,
    awayId: 3,
    homeScore: 1,
    awayScore: 2,
    date: "2026-01-12",
    venue: "North Pitch",
  }),
  match({
    id: 4,
    round: 2,
    homeId: 4,
    awayId: 1,
    homeScore: 4,
    awayScore: 4,
    date: "2026-01-13",
    venue: "North Pitch",
  }),
];

describe("result helpers", () => {
  it("computes goals, outcomes and clean sheets", () => {
    expect(totalGoals(results[0])).toBe(4);
    expect(matchOutcome(results[0])).toBe("home");
    expect(matchOutcome(results[2])).toBe("away");
    expect(matchOutcome(results[3])).toBe("draw");
    expect(homeCleanSheet(results[1])).toBe(true);
    expect(awayCleanSheet(results[1])).toBe(true);
    expect(homeCleanSheet(results[2])).toBe(false);
  });

  it("matches goal bands", () => {
    expect(matchesGoalBand(results[1], "0-1")).toBe(true);
    expect(matchesGoalBand(results[1], "2-3")).toBe(false);
    expect(matchesGoalBand(results[0], "4-5")).toBe(true);
    expect(matchesGoalBand(results[3], "6+")).toBe(true);
  });

  it("matches winning-margin bands", () => {
    expect(matchesMarginBand(results[0], "2")).toBe(true);
    expect(matchesMarginBand(results[0], "1")).toBe(false);
    expect(matchesMarginBand(results[2], "1")).toBe(true);
    expect(matchesMarginBand(results[3], "draw")).toBe(true);
    expect(matchesMarginBand(results[3], "3+")).toBe(false);
  });

  it("matches clean-sheet filters", () => {
    expect(matchesCleanSheet(results[1], "any")).toBe(true);
    expect(matchesCleanSheet(results[1], "home")).toBe(true);
    expect(matchesCleanSheet(results[1], "away")).toBe(true);
    expect(matchesCleanSheet(results[0], "home")).toBe(false);
    expect(matchesCleanSheet(results[2], "home")).toBe(false);
    expect(matchesCleanSheet(results[0], "none")).toBe(true);
    expect(matchesCleanSheet(results[1], "none")).toBe(false);
  });
});

describe("filterResults", () => {
  it("filters by round, team, result, goals, clean sheet and venue", () => {
    expect(
      filterResults(results, { ...defaults, round: "2" }, getTeamName).map((m) => m.id)
    ).toEqual([3, 4]);
    expect(
      filterResults(results, { ...defaults, team: "3" }, getTeamName).map((m) => m.id)
    ).toEqual([2, 3]);
    expect(
      filterResults(results, { ...defaults, result: "draw" }, getTeamName).map((m) => m.id)
    ).toEqual([2, 4]);
    expect(
      filterResults(results, { ...defaults, goalBand: "0-1" }, getTeamName).map((m) => m.id)
    ).toEqual([2]);
    expect(
      filterResults(results, { ...defaults, margin: "draw" }, getTeamName).map((m) => m.id)
    ).toEqual([2, 4]);
    expect(
      filterResults(results, { ...defaults, margin: "2" }, getTeamName).map((m) => m.id)
    ).toEqual([1]);
    expect(
      filterResults(results, { ...defaults, cleanSheet: "away" }, getTeamName).map((m) => m.id)
    ).toEqual([2]);
    expect(
      filterResults(results, { ...defaults, venue: "North Pitch" }, getTeamName).map((m) => m.id)
    ).toEqual([3, 4]);
  });

  it("searches team names, venues, dates and scorelines", () => {
    expect(
      filterResults(results, { ...defaults, search: "charlie" }, getTeamName).map((m) => m.id)
    ).toEqual([2, 3]);
    expect(
      filterResults(results, { ...defaults, search: "north" }, getTeamName).map((m) => m.id)
    ).toEqual([3, 4]);
    expect(
      filterResults(results, { ...defaults, search: "2026-01-05" }, getTeamName).map((m) => m.id)
    ).toEqual([1]);
    expect(
      filterResults(results, { ...defaults, search: "4-4" }, getTeamName).map((m) => m.id)
    ).toEqual([4]);
  });

  it("combines filters", () => {
    const filtered = filterResults(
      results,
      { ...defaults, team: "3", round: "1", cleanSheet: "home" },
      getTeamName
    );
    expect(filtered.map((m) => m.id)).toEqual([2]);
  });
});

describe("groupResultsByRound", () => {
  it("groups by round and computes round totals", () => {
    const groups = groupResultsByRound(results, "round-asc");

    expect(groups.map((group) => group.round)).toEqual([1, 2]);
    expect(groups[0].matches.map((m) => m.id)).toEqual([1, 2]);
    expect(groups[0].goals).toBe(4);
    expect(groups[0].cleanSheets).toBe(1);
    expect(groups[0].biggestMargin).toBe(2);
    expect(groups[1].goals).toBe(11);
    expect(groups[1].biggestMargin).toBe(1);
  });

  it("orders rounds by goals, margin and date when requested", () => {
    expect(groupResultsByRound(results, "goals-desc").map((group) => group.round)).toEqual([2, 1]);
    expect(groupResultsByRound(results, "round-desc").map((group) => group.round)).toEqual([2, 1]);
    expect(groupResultsByRound(results, "date-desc").map((group) => group.round)).toEqual([2, 1]);
    expect(groupResultsByRound(results, "date-asc").map((group) => group.round)).toEqual([1, 2]);
  });

  it("sorts matches inside a round", () => {
    const groups = groupResultsByRound(results, "date-desc");
    expect(groups[0].matches.map((m) => m.id)).toEqual([4, 3]);
  });
});

describe("summarizeResults", () => {
  it("summarises results and computes goals per match", () => {
    const summary = summarizeResults(results);

    expect(summary.matches).toBe(4);
    expect(summary.goals).toBe(15);
    expect(summary.average).toBe(3.8);
    expect(summary.cleanSheets).toBe(1);
    expect(summary.homeWins).toBe(1);
    expect(summary.awayWins).toBe(1);
    expect(summary.draws).toBe(2);
  });

  it("handles an empty result set", () => {
    expect(summarizeResults([])).toEqual({
      matches: 0,
      goals: 0,
      average: 0,
      cleanSheets: 0,
      homeWins: 0,
      awayWins: 0,
      draws: 0,
    });
  });
});
