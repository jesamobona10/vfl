"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { useResolvedTeams } from "@/lib/hooks/use-resolved-teams";
import { completedMatches } from "@/lib/logic/standings";
import { ResultsExplorer } from "@/components/results/results-explorer";
import { EmptyState, LoadingState } from "@/components/shared/skeleton";

export default function CompResultsPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const cId = params.cId as string;
  const seasonId = searchParams.get("seasonId");
  const fixtures = useAppStore((s) => s.fixtures);
  const setFixtures = useAppStore((s) => s.setFixtures);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFixtures([]);
    const query = new URLSearchParams({ competition_id: cId });
    if (seasonId) query.set("season_id", seasonId);

    fetch(`/api/organizations/${slug}/fixtures?${query.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setFixtures(Array.isArray(data.fixtures) ? data.fixtures : []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, cId, seasonId, setFixtures]);

  const teams = useResolvedTeams(seasonId);
  const results = useMemo(() => completedMatches(fixtures), [fixtures]);

  if (loading) return <LoadingState label="Loading results" />;

  if (results.length === 0) {
    return (
      <EmptyState
        title="No completed matches"
        description="Finish a fixture to see results here."
      />
    );
  }

  return <ResultsExplorer results={results} teams={teams} />;
}
