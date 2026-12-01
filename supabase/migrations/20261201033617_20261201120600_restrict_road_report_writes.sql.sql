/*
# Restrict shared road report writes

1. Modified tables
- `road_reports`: keeps browser SELECT and INSERT access for shared rider reporting.
- `road_reports`: removes browser UPDATE and DELETE table privileges so submitted reports cannot be edited or erased from the public client.

2. Security
- The table remains protected by RLS.
- Existing separate SELECT, INSERT, UPDATE-deny, and DELETE-deny policies remain in place.
- `service_role` retains server-side SELECT access for the city alert feed.

3. Important notes
- RideRouter has no sign-in screen and reports are intentionally shared across all riders.
- Report expiry is controlled by the `expires_at` value supplied by the reporting flow.
*/

REVOKE UPDATE, DELETE ON TABLE public.road_reports FROM anon, authenticated;