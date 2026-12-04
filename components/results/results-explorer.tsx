"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import type { Match, Team } from "@/lib/types";
import {
  awayCleanSheet,
  filterResults,
  groupResultsByRound,
  homeCleanSheet,
  matchOutcome,
  summarizeResults,
  totalGoals,
  type CleanSheetFilter,
  type GoalBand,
  type MarginBand,
  type ResultFilter,
  type ResultFilters,
  type ResultSort,
} from "@/lib/logic/results";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const SORT_LABELS: Record<ResultSort, string> = {
  "round-asc": "Round: low to high",
  "round-desc": "Round: high to low",
  "goals-desc": "Most goals",
  "margin-desc": "Biggest win",
  "date-desc": "Newest first",
  "date-asc": "Oldest first",
};

const GOAL_BANDS: Array<{ value: GoalBand; label: string }> = [
  { value: "all", label: "Any total" },
  { value: "0-1", label: "0-1 goals" },
  { value: "2-3", label: "2-3 goals" },
  { value: "4-5", label: "4-5 goals" },
  { value: "6+", label: "6+ goals" },
];

const MARGIN_BANDS: Array<{ value: MarginBand; label: string }> = [
  { value: "all", label: "Any margin" },
  { value: "draw", label: "Draw" },
  { value: "1", label: "1 goal" },
  { value: "2", label: "2 goals" },
  { value: "3+", label: "3+ goals" },
];

const RESULT_OPTIONS: Array<{ value: ResultFilter; label: string }> = [
  { value: "all", label: "Any result" },
  { value: "home", label: "Home win" },
  { value: "away", label: "Away win" },
  { value: "draw", label: "Draw" },
];

const CLEAN_SHEET_OPTIONS: Array<{ value: CleanSheetFilter; label: string }> = [
  { value: "all", label: "Any" },
  { value: "any", label: "At least one" },
  { value: "home", label: "Home team" },
  { value: "away", label: "Away team" },
  { value: "none", label: "Neither" },
];

const DEFAULT_FILTERS: ResultFilters = {
  round: "all",
  team: "all",
  result: "all",
  goalBand: "all",
  margin: "all",
  cleanSheet: "all",
  venue: "all",
  search: "",
};

function teamById(teams: Team[], id: number) {
  return teams.find((team) => team.id === Number(id));
}

function teamLabel(teams: Team[], id: number) {
  return teamById(teams, id)?.name || "Unknown Team";
}

interface ResultsExplorerProps {
  results: Match[];
  teams: Team[];
}

export function ResultsExplorer({ results, teams }: ResultsExplorerProps) {
  const [filters, setFilters] = useState<ResultFilters>(DEFAULT_FILTERS);
  const [sort, setSort] = useState<ResultSort>("round-asc");

  const updateFilter = <K extends keyof ResultFilters>(key: K, value: ResultFilters[K]) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const rounds = useMemo(
    () => Array.from(new Set(results.map((match) => match.round))).sort((a, b) => a - b),
    [results]
  );

  const resultTeams = useMemo(() => {
    const ids = new Set<number>();
    for (const match of results) {
      ids.add(match.homeId);
      ids.add(match.awayId);
    }
    return teams.filter((team) => ids.has(team.id)).sort((a, b) => a.name.localeCompare(b.name));
  }, [results, teams]);

  const venues = useMemo(
    () =>
      Array.from(
        new Set(
          results
            .map((match) => match.venue)
            .filter((venue): venue is string => Boolean(venue?.trim()))
        )
      ).sort((a, b) => a.localeCompare(b)),
    [results]
  );

  const filtered = useMemo(
    () => filterResults(results, filters, (teamId) => teamLabel(teams, teamId)),
    [results, filters, teams]
  );

  const groups = useMemo(() => groupResultsByRound(filtered, sort), [filtered, sort]);
  const summary = useMemo(() => summarizeResults(filtered), [filtered]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.round !== "all") count += 1;
    if (filters.team !== "all") count += 1;
    if (filters.result !== "all") count += 1;
    if (filters.goalBand !== "all") count += 1;
    if (filters.margin !== "all") count += 1;
    if (filters.cleanSheet !== "all") count += 1;
    if (filters.venue !== "all") count += 1;
    if (filters.search.trim()) count += 1;
    return count;
  }, [filters]);

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setSort("round-asc");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Results</h2>
          <p className="text-sm text-muted">
            {summary.matches} of {results.length} completed match
            {results.length !== 1 ? "es" : ""}
            {activeFilterCount > 0
              ? ` (${activeFilterCount} filter${activeFilterCount !== 1 ? "s" : ""} active)`
              : ""}
          </p>
        </div>
        {activeFilterCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<RotateCcw className="h-4 w-4" />}
            onClick={resetFilters}
          >
            Clear filters
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        <SummaryStat label="Matches" value={summary.matches} />
        <SummaryStat label="Goals" value={summary.goals} />
        <SummaryStat label="Avg / match" value={summary.average.toFixed(1)} />
        <SummaryStat label="Clean sheets" value={summary.cleanSheets} />
        <SummaryStat label="Home wins" value={summary.homeWins} />
        <SummaryStat label="Away wins" value={summary.awayWins} />
        <SummaryStat label="Draws" value={summary.draws} />
      </div>

      <div className="card space-y-3 p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-ink-2">
          <SlidersHorizontal className="h-4 w-4" aria-hidden />
          Filters
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Search"
            placeholder="Team, venue, score or date"
            value={filters.search}
            onChange={(event) => updateFilter("search", event.target.value)}
          />

          <Select
            label="Round"
            value={filters.round}
            onChange={(event) => updateFilter("round", event.target.value)}
          >
            <option value="all">All rounds</option>
            {rounds.map((round) => (
              <option key={round} value={round}>
                Round {round}
              </option>
            ))}
          </Select>

          <Select
            label="Team"
            value={filters.team}
            onChange={(event) => updateFilter("team", event.target.value)}
          >
            <option value="all">All teams</option>
            {resultTeams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </Select>

          <Select
            label="Result"
            value={filters.result}
            onChange={(event) => updateFilter("result", event.target.value as ResultFilter)}
          >
            {RESULT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>

          <Select
            label="Total goals"
            value={filters.goalBand}
            onChange={(event) => updateFilter("goalBand", event.target.value as GoalBand)}
          >
            {GOAL_BANDS.map((band) => (
              <option key={band.value} value={band.value}>
                {band.label}
              </option>
            ))}
          </Select>

          <Select
            label="Winning margin"
            value={filters.margin}
            onChange={(event) => updateFilter("margin", event.target.value as MarginBand)}
          >
            {MARGIN_BANDS.map((band) => (
              <option key={band.value} value={band.value}>
                {band.label}
              </option>
            ))}
          </Select>

          <Select
            label="Clean sheet"
            value={filters.cleanSheet}
            onChange={(event) => updateFilter("cleanSheet", event.target.value as CleanSheetFilter)}
          >
            {CLEAN_SHEET_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>

          <Select
            label="Venue"
            value={filters.venue}
            onChange={(event) => updateFilter("venue", event.target.value)}
          >
            <option value="all">All venues</option>
            {venues.map((venue) => (
              <option key={venue} value={venue}>
                {venue}
              </option>
            ))}
          </Select>

          <Select
            label="Sort by"
            value={sort}
            onChange={(event) => setSort(event.target.value as ResultSort)}
          >
            {(Object.keys(SORT_LABELS) as ResultSort[]).map((option) => (
              <option key={option} value={option}>
                {SORT_LABELS[option]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="font-medium">No results match your filters</p>
          <p className="mt-1 text-sm text-muted">
            Try widening the filters or clearing your search.
          </p>
          <Button variant="outline" size="sm" className="mt-4" onClick={resetFilters}>
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <section key={group.round} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2 px-4 py-3 sm:px-5">
                <div className="flex items-baseline gap-2">
                  <strong className="text-sm">Round {group.round}</strong>
                  <span className="text-xs text-muted">
                    {group.matches.length} match{group.matches.length !== 1 ? "es" : ""}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="neutral">{group.goals} goals</Badge>
                  <Badge variant="brand">
                    {group.cleanSheets} clean sheet{group.cleanSheets !== 1 ? "s" : ""}
                  </Badge>
                  <Badge variant="neutral">
                    {group.biggestMargin > 0
                      ? `Biggest win by ${group.biggestMargin}`
                      : "All draws"}
                  </Badge>
                </div>
              </div>

              <div className="divide-y divide-line">
                {group.matches.map((match) => (
                  <ResultRow key={match.id} match={match} teams={teams} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryStat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="card px-3 py-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function TeamLogo({ team }: { team: Team | undefined }) {
  if (team?.logo_url) {
    return (
      <Image
        src={team.logo_url}
        alt=""
        width={28}
        height={28}
        className="h-7 w-7 shrink-0 rounded-full object-cover"
      />
    );
  }

  return (
    <div
      aria-hidden
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-bold text-muted"
    >
      {team?.name?.[0] || "?"}
    </div>
  );
}

function ResultRow({ match, teams }: { match: Match; teams: Team[] }) {
  const home = teamById(teams, match.homeId);
  const away = teamById(teams, match.awayId);
  const homeScore = Number(match.homeScore ?? 0);
  const awayScore = Number(match.awayScore ?? 0);
  const outcome = matchOutcome(match);
  const homeWon = outcome === "home";
  const awayWon = outcome === "away";
  const homeCS = homeCleanSheet(match);
  const awayCS = awayCleanSheet(match);
  const cleanSheetLabel =
    homeCS && awayCS
      ? "Both clean sheets"
      : homeCS
        ? "Home clean sheet"
        : awayCS
          ? "Away clean sheet"
          : null;

  return (
    <div className="px-4 py-3 sm:px-5">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
        <div className="flex min-w-0 items-center justify-end gap-2">
          <TeamLogo team={home} />
          <span
            className={cn(
              "truncate text-sm sm:text-base",
              homeWon ? "font-semibold" : "text-ink-2"
            )}
          >
            {home?.name || "Unknown Team"}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="text-lg font-bold tabular-nums">{homeScore}</span>
          <span className="text-sm text-muted">-</span>
          <span className="text-lg font-bold tabular-nums">{awayScore}</span>
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "truncate text-sm sm:text-base",
              awayWon ? "font-semibold" : "text-ink-2"
            )}
          >
            {away?.name || "Unknown Team"}
          </span>
          <TeamLogo team={away} />
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
        <Badge variant={outcome === "draw" ? "neutral" : "brand"}>
          {outcome === "home" ? "Home win" : outcome === "away" ? "Away win" : "Draw"}
        </Badge>
        <Badge variant="neutral">{totalGoals(match)} goals</Badge>
        {cleanSheetLabel ? <Badge variant="finished">{cleanSheetLabel}</Badge> : null}
        {match.date ? <span>{match.date}</span> : null}
        {match.time ? <span>{match.time}</span> : null}
        {match.venue ? <span>· {match.venue}</span> : null}
      </div>
    </div>
  );
}
