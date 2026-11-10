-- Enforce the organization privacy setting for every public player identity
-- exposed by live events and player statistics.
CREATE OR REPLACE VIEW public_live_events AS
SELECT
  f.id AS match_id,
  f.round,
  f.competition_id,
  f.season_id,
  c.organization_id,
  COALESCE(o.public_player_names_enabled, FALSE) AS public_player_names_enabled,
  f.home_team_id,
  ht.name AS home_team_name,
  ht.logo_url AS home_team_logo,
  f.away_team_id,
  at.name AS away_team_name,
  at.logo_url AS away_team_logo,
  f.home_score,
  f.away_score,
  f.status,
  f.date,
  f.time::TEXT,
  f.venue,
  me.id AS event_id,
  me.event_type,
  me.minute,
  me.team_id,
  CASE WHEN COALESCE(o.public_player_names_enabled, FALSE) THEN p.name ELSE NULL END AS player_name,
  CASE WHEN COALESCE(o.public_player_names_enabled, FALSE) THEN p.id ELSE NULL END AS player_id,
  NULL::TEXT AS player_photo_url
FROM match_events me
JOIN fixtures f ON f.id = me.match_id
JOIN competitions c ON c.id = f.competition_id
LEFT JOIN teams ht ON ht.id = f.home_team_id
LEFT JOIN teams at ON at.id = f.away_team_id
LEFT JOIN players p ON p.id = me.player_id
LEFT JOIN organizations o ON o.id = c.organization_id
WHERE f.status IN ('live', 'in-progress', 'completed')
   OR (f.status = 'scheduled' AND f.date = CURRENT_DATE);

GRANT SELECT ON public_live_events TO anon;

CREATE OR REPLACE VIEW public_player_statistics AS
SELECT
  f.competition_id,
  f.season_id,
  CASE WHEN COALESCE(o.public_player_names_enabled, FALSE) THEN p.id ELSE NULL END AS player_id,
  CASE WHEN COALESCE(o.public_player_names_enabled, FALSE) THEN p.name ELSE NULL END AS player_name,
  me.team_id,
  COALESCE(st.display_name, t.name) AS team_name,
  COUNT(me.id) FILTER (WHERE me.event_type IN ('goal', 'penalty_goal'))::INTEGER AS goals,
  COUNT(me.id) FILTER (WHERE me.event_type = 'assist')::INTEGER AS assists,
  COUNT(me.id) FILTER (WHERE me.event_type IN ('yellow', 'yellow_card'))::INTEGER AS yellow_cards,
  COUNT(me.id) FILTER (WHERE me.event_type IN ('red', 'red_card'))::INTEGER AS red_cards,
  COUNT(DISTINCT me.match_id)::INTEGER AS appearances
FROM match_events me
JOIN fixtures f ON f.id = me.match_id AND f.status = 'completed'
JOIN players p ON p.id = me.player_id
JOIN teams t ON t.id = me.team_id
JOIN competitions c ON c.id = f.competition_id
LEFT JOIN organizations o ON o.id = c.organization_id
LEFT JOIN season_teams st ON st.season_id = f.season_id AND st.team_id = me.team_id
WHERE f.competition_id IS NOT NULL
GROUP BY
  f.competition_id,
  f.season_id,
  CASE WHEN COALESCE(o.public_player_names_enabled, FALSE) THEN p.id ELSE NULL END,
  CASE WHEN COALESCE(o.public_player_names_enabled, FALSE) THEN p.name ELSE NULL END,
  me.team_id,
  COALESCE(st.display_name, t.name);

GRANT SELECT ON public_player_statistics TO anon;
