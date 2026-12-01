import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  try {
    const url = new URL(req.url);
    const lat = Number(url.searchParams.get("lat") ?? "13.7563");
    const lng = Number(url.searchParams.get("lng") ?? "100.5018");
    const rad = Math.min(Number(url.searchParams.get("radius") ?? "25"), 50);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const body = JSON.stringify({ lat, lng, radius_km: rad });
    const sources = [
      {
        name: "USGS earthquakes (regional proxy feed)",
        url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson",
        parse: (j: any) => {
          const out: any[] = [];
          for (const f of j.features ?? []) {
            const [lo, la] = f.geometry?.coordinates ?? [];
            if (la == null) continue;
            const mag = f.properties?.mag ?? 0;
            if (mag < 4.5) continue;
            out.push({
              alert_type: "other",
              title: `Earthquake M${mag} — ${f.properties?.place ?? "regional"}`,
              latitude: la,
              longitude: lo,
              source: "news_feed",
              source_url: f.properties?.url ?? null,
              expires_at: new Date(Date.now() + 12 * 3600e3).toISOString(),
            });
          }
          return out;
        },
      },
    ];

    const inserts: any[] = [];
    for (const s of sources) {
      try {
        const r = await fetch(s.url, { signal: AbortSignal.timeout(8000) });
        if (!r.ok) continue;
        const j = await r.json();
        inserts.push(...s.parse(j));
      } catch (_) { /* skip dead feed */ }
    }

    // Keep only feeds near Bangkok; dedupe against existing live rows by title.
    const bangkok = inserts.filter(a =>
      a.latitude > 12.8 && a.latitude < 14.8 && a.longitude > 99.8 && a.longitude < 101.3);
    if (bangkok.length) {
      const { data: existing } = await supabase
        .from("city_alerts").select("title").eq("source", "news_feed")
        .gt("expires_at", new Date().toISOString());
      const seen = new Set((existing ?? []).map((e: any) => e.title));
      const fresh = bangkok.filter(a => !seen.has(a.title));
      if (fresh.length) await supabase.from("city_alerts").insert(fresh);
    }

    const { data, error } = await supabase
      .from("city_alerts")
      .select("id,alert_type,title,note,latitude,longitude,source,source_url,place_text,created_at,expires_at")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(80);

    if (error) throw new Error(error.message);

    const { data: reports } = await supabase
      .from("road_reports")
      .select("id,report_type,note,latitude,longitude,created_at,expires_at")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(80);
    const riderAlerts = (reports ?? []).map((report: any) => ({
      id: `report-${report.id}`,
      alert_type: report.report_type || "hazard",
      title: report.note ? `Rider report: ${report.note}` : "Rider-reported road issue",
      note: report.note,
      latitude: report.latitude,
      longitude: report.longitude,
      source: "community",
      source_url: null,
      place_text: "Rider report",
      created_at: report.created_at,
      expires_at: report.expires_at,
    }));
    const alerts = [...(data ?? []), ...riderAlerts]
      .sort((a: any, b: any) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .slice(0, 80);
    return new Response(JSON.stringify({ alerts }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message, alerts: [] }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
