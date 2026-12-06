import { NextResponse } from "next/server"

const MODEL = "gemini-2.5-flash"
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`
const cache = new Map<string, { answer: string; ts: number }>()
const CACHE_TTL = 5 * 60 * 1000
const SYSTEM = `You are Joe, RideRouter's AI cycling copilot for Bangkok. You are knowledgeable, practical, and concise. Answer questions about bicycles, cycling, route planning, bike maintenance, gear, safety, Bangkok roads, traffic, weather, flooding, road rules, and how to use RideRouter. Reply in the rider's language (English or Thai). Use the supplied app context when relevant. Never invent live weather, traffic, prices, shop stock, laws, or route facts. If current information is unavailable, say so and give a safe next step. Do not claim any road is guaranteed safe. Keep answers under 120 words, plain text, no markdown.`

type GeminiResponse = {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
  error?: { message?: string }
}

export async function POST(request: Request) {
  const key = process.env.GEMINI_API_KEY || process.env.GEMINI_KEY
  if (!key) {
    return NextResponse.json(
      { error: "Gemini key is missing on the server. Set GEMINI_API_KEY (or GEMINI_KEY) in the environment used by this deployment, then restart or redeploy the app." },
      { status: 503 },
    )
  }

  let body: { question?: unknown; context?: unknown; history?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }

  if (typeof body.question !== "string" || !body.question.trim()) {
    return NextResponse.json({ error: "A question is required." }, { status: 400 })
  }

  const question = body.question.trim()
  const cacheKey = question.toLowerCase()
  const cached = cache.get(cacheKey)
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return NextResponse.json({ answer: cached.answer, cached: true })
  }
  cache.delete(cacheKey)

  let response: Response
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: "user", parts: [{ text: `APP CONTEXT:\n${String(body.context ?? "No route context available.")}\n\nRECENT CHAT:\n${String(body.history ?? "No previous chat.")}\n\nRIDER QUESTION:\n${question}` }] }],
        generationConfig: { maxOutputTokens: 400, temperature: 0.7 },
      }),
      signal: AbortSignal.timeout(30000),
    })
  } catch (error) {
    console.error("[joe] Gemini request failed:", error)
    return NextResponse.json({ error: "RideRouter could not reach Gemini. Check the server's outbound connection and try again." }, { status: 503 })
  }

  const result = (await response.json().catch(() => ({}))) as GeminiResponse
  if (!response.ok) {
    const providerMessage = result.error?.message || "No details were returned by Gemini."
    console.error("[joe] Gemini API error:", response.status, providerMessage)
    if (response.status === 400 || response.status === 401) {
      return NextResponse.json({ error: `Gemini rejected the API key or request: ${providerMessage} Check that the key is valid and the Generative Language API is enabled.` }, { status: response.status })
    }
    if (response.status === 403) {
      return NextResponse.json({ error: `Gemini denied access: ${providerMessage} Check the key's API restrictions and project permissions.` }, { status: 403 })
    }
    if (response.status === 429) {
      return NextResponse.json({ error: `Gemini rate limit reached: ${providerMessage} Try again later or check the project's quota.` }, { status: 429 })
    }
    return NextResponse.json({ error: `Gemini request failed (${response.status}): ${providerMessage}` }, { status: 503 })
  }

  const answer = result.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim()
  if (!answer) {
    console.error("[joe] Gemini returned no text:", JSON.stringify(result).slice(0, 1200))
    return NextResponse.json({ error: "Gemini connected but returned no text. Check the model's availability and try again." }, { status: 502 })
  }

  cache.set(cacheKey, { answer, ts: Date.now() })
  if (cache.size > 200) cache.delete(cache.keys().next().value!)
  return NextResponse.json({ answer })
}

export const runtime = "nodejs"
