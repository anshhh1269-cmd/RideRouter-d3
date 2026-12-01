/*
# Grant the shared road report feed access to the alert function

1. Modified tables
- `road_reports`: no columns or rows are changed.

2. Security
- Grants SELECT to `service_role` because the public `city-alerts` Edge Function reads active rider reports with its server-side Supabase client.
- Existing public read and insert policies remain unchanged; this only allows the function's database role to perform its read.

3. Important notes
- This is a single-tenant, no-sign-in RideRouter app, so rider reports are intentionally shared with all riders.
- The existing expiry index and RLS policies continue to control browser access.
*/

GRANT SELECT ON TABLE public.road_reports TO service_role;