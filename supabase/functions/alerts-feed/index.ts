import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

// Free public geo-RSS/JSON feeds that can carry Bangkok incidents.
// Each entry: feed URL + parser producing alert rows. Add more feeds here over time.
const FEEDS: { url: string; parse: (j: any) => any[] }[] = [
  {
    url: "https://www.gdacs.org/xml/rss.xml",
    parse: (j) => {
      const items: any[] = Array.isArray(j?.rss?.channel?.item) ? j.rss.channel.item : j?.rss?.channel?.item ? [j.rss.channel.item] : [];
      return items.slice(0, 20).map((it: any) => {
        let lat: number | null = null, lng: number | null = null;
        const geo = String(it.geo ?? "").trim();
        if (geo) { const p = geo.split(/[\s,]+/); if (p.length === 2 && isFinite(+p[0]) && isFinite(+p[1])) { lat = +p[0]; lng = +p[1]; } }
        if (lat == null) {
          const txt = `${it.title ?? ""} ${it.description ?? ""}`;
          const m = txt.match(/([+-]?\d+\.\d+)\s*,?\s*([+-]?\d+\.\d+)/);
          if (m) { lat = Number(m[1]); lng = Number(m[2]); }
        }
        return {
          title: String(it.title ?? "Disaster alert").slice(0, 160),
          latitude: lat, longitude: lng,
          source_url: typeof it.link === "string" ? it.link : it.link?.["#text"] ?? null,
        };
      });
    },
  },
];

function xmlToItems(xml: string) {
  const items: any[] = [];
  const blocks = xml.split(/<item[\s>]/).slice(1);
  for (const b of blocks) {
    const pick = (tag: string) => {
      const m = b.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
      if (!m) return "";
      return m[1].replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "").trim();
    };
    items.push({ title: pick("title"), description: pick("description"), link: pick("link"), pubDate: pick("pubDate"), geo: pick("georss:point") || pick("geo:lat") });
  }
  return items;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const now = new Date().toISOString();
    const inserts: any[] = [];

    for (const feed of FEEDS) {
      try {
        const r = await fetch(feed.url, { signal: AbortSignal.timeout(9000), headers: { accept: "application/rss+xml, application/xml, text/xml, application/json" } });
        if (!r.ok) continue;
        const text = await r.text();
        let parsed: any[] = [];
        if (text.trimStart().startsWith("<")) {
          // Convert XML item structure to the same shape the JSON parser expects.
          const items = xmlToItems(text);
          parsed = feed.parse({ rss: { channel: { item: items } } });
        } else {
          parsed = feed.parse(JSON.parse(text));
        }
        for (const a of parsed.slice(0, 10)) {
          if (a.latitude == null || a.longitude == null) continue;
          // Keep only alerts plausibly near Thailand.
          if (a.latitude < 5 || a.latitude > 21 || a.longitude < 97 || a.longitude > 106) continue;
          inserts.push({
            alert_type: /flood/i.test(a.title) ? "flood" : /fire/i.test(a.title) ? "fire" : /accident|crash/i.test(a.title) ? "accident" : "other",
            title: a.title,
            latitude: a.latitude,
            longitude: a.longitude,
            source: "news_feed",
            source_url: a.source_url ?? null,
            expires_at: new Date(Date.now() + 24 * 3600e3).toISOString(),
          });
        }
      } catch (_) { /* skip dead feed */ }
    }

    if (inserts.length) {
      const { data: existing } = await supabase.from("city_alerts").select("title").gt("expires_at", now);
      const seen = new Set((existing ?? []).map((e: any) => e.title));
      const fresh = inserts.filter(a => !seen.has(a.title));
      if (fresh.length) await supabase.from("city_alerts").insert(fresh);
    }

    return new Response(JSON.stringify({ ok: true, inserted: inserts.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
