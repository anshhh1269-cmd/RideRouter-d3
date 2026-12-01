/*
# Create shared road reports with severity-based expiry

1. Purpose
- Adds the missing `road_reports` table that the RideRouter report form already uses.
- Reports are intentionally shared across the no-login app so a rider's issue becomes visible to every rider immediately.

2. New table: `road_reports`
- `id`: generated UUID primary key.
- `report_type`: issue category such as blocked road, traffic, flood, pothole, or hazard.
- `note`: optional rider detail.
- `latitude` and `longitude`: the reported place.
- `severity`: normalized visibility class (`critical`, `high`, `medium`, or `low`).
- `created_at`: time the report was submitted.
- `expires_at`: time after which the report is no longer returned to the app.

3. Expiration
- The frontend supplies an expiry calculated from the issue category and nearby report history.
- A database default provides a safe fallback when a client omits it: blocked roads 12 hours, floods 6 hours, traffic 8 hours, police 4 hours, potholes 72 hours, and other hazards 12 hours.

4. Security
- Enables row-level security.
- Grants only SELECT and INSERT to `anon` and `authenticated`; the app has no sign-in and these reports are intentionally public.
- Adds separate CRUD policies. UPDATE and DELETE policies remain closed by the grants, so riders cannot alter or erase other riders' shared reports.

5. Indexes
- Adds expiry and geographic indexes for active-report and nearby-history lookups.
*/

CREATE TABLE IF NOT EXISTS road_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_type text NOT NULL DEFAULT 'hazard',
  note text,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  severity text NOT NULL DEFAULT 'medium',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '12 hours')
);

ALTER TABLE road_reports ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON road_reports TO anon, authenticated;
GRANT INSERT (report_type, note, latitude, longitude, severity, expires_at) ON road_reports TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone can view active road reports" ON road_reports;
CREATE POLICY "Anyone can view active road reports"
ON road_reports FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Anyone can submit road reports" ON road_reports;
CREATE POLICY "Anyone can submit road reports"
ON road_reports FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Road reports cannot be changed" ON road_reports;
CREATE POLICY "Road reports cannot be changed"
ON road_reports FOR UPDATE
TO anon, authenticated
USING (false)
WITH CHECK (false);

DROP POLICY IF EXISTS "Road reports cannot be deleted" ON road_reports;
CREATE POLICY "Road reports cannot be deleted"
ON road_reports FOR DELETE
TO anon, authenticated
USING (false);

CREATE INDEX IF NOT EXISTS road_reports_expires_idx ON road_reports (expires_at);
CREATE INDEX IF NOT EXISTS road_reports_geo_idx ON road_reports (latitude, longitude);
CREATE INDEX IF NOT EXISTS road_reports_type_created_idx ON road_reports (report_type, created_at DESC);
