/*
# Create city_alerts table for live Bangkok incident pins

1. New Tables
- `city_alerts`: shared, public incident pins shown on every rider's map.
  - `id` (uuid, primary key)
  - `alert_type` (text, not null): accident | fire | flood | roadwork | police | traffic | hazard | other
  - `title` (text, not null): short headline shown on the pin popup
  - `note` (text): optional detail text
  - `latitude` (double precision, not null)
  - `longitude` (double precision, not null)
  - `source` (text, not null, default 'community'): community | news_feed
  - `source_url` (text): hyperlink to the news page, when the alert came from a feed
  - `created_at` (timestamptz, default now())
  - `expires_at` (timestamptz, not null): pins auto-hide after this
  - `place_text` (text): human-readable place name for spoken/label use

2. Security
- Enable RLS on `city_alerts`.
- Grant SELECT and INSERT on city_alerts (columns: alert_type, title, note, latitude, longitude, source, source_url, expires_at, place_text) to anon + authenticated: the app has no sign-in, and alerts are intentionally shared/public.
- SELECT policy: anyone can read non-expired rows (USING true; expiry filtered by query).
- INSERT policy: anyone can create an alert (community reports and server feeds).
- service_role gets full grants for the feed-fetching backend.

3. Index
- Index on (expires_at) for the common "active alerts" query.
- Index on (latitude, longitude) for nearby-alert lookups during rides.
*/

CREATE TABLE IF NOT EXISTS city_alerts (
id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
alert_type text NOT NULL DEFAULT 'other',
title text NOT NULL,
note text,
latitude double precision NOT NULL,
longitude double precision NOT NULL,
source text NOT NULL DEFAULT 'community',
source_url text,
created_at timestamptz NOT NULL DEFAULT now(),
expires_at timestamptz NOT NULL DEFAULT (now() + interval '6 hours'),
place_text text
);

ALTER TABLE city_alerts ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON city_alerts TO anon, authenticated;
GRANT INSERT (alert_type, title, note, latitude, longitude, source, source_url, expires_at, place_text) ON city_alerts TO anon, authenticated;
GRANT ALL ON city_alerts TO service_role;

DROP POLICY IF EXISTS "Anyone can view active city alerts" ON city_alerts;
CREATE POLICY "Anyone can view active city alerts"
ON city_alerts FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Anyone can submit a city alert" ON city_alerts;
CREATE POLICY "Anyone can submit a city alert"
ON city_alerts FOR INSERT
TO anon, authenticated
WITH CHECK (true);

CREATE INDEX IF NOT EXISTS city_alerts_expires_idx ON city_alerts (expires_at);
CREATE INDEX IF NOT EXISTS city_alerts_geo_idx ON city_alerts (latitude, longitude);
