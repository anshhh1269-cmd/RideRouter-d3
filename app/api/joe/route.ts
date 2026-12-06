import { NextResponse } from "next/server"

// Joe's brain runs on Google Gemini (free tier via Google AI Studio).
// The key is read from the GEMINI_API_KEY environment variable and never
// reaches the browser. If the free quota is hit, Joe says so honestly.

const MODEL = "gemini-2.5-flash"
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}`

// Small in-memory cache for repeated questions (5 minute TTL).
const cache = new Map<string, { answer: string; ts: number }>()
const CACHE_TTL = 5 * 60 * 1000

function cacheGet(key: string): string | null {
  const entry = cache.get(key)
  if (entry && Date.now() - entry.ts < CACHE_TTL) return entry.answer
  cache.delete(key)
  return null
}

function cacheSet(key: string, answer: string) {
  cache.set(key, { answer, ts: Date.now() })
  if (cache.size > 200) {
    const firstKey = cache.keys().next().value
    if (firstKey !== undefined) cache.delete(firstKey)
  }
}

const SYSTEM = `You are Joe, RideRouter's AI cycling copilot for Bangkok. You are knowledgeable, practical, and concise. Answer ANY question about bicycles, cycling, route planning, bike maintenance, gear, safety, Bangkok roads, traffic, weather, flooding, road rules, and how to use RideRouter. Reply in the rider's language (English or Thai). Use the supplied app context when relevant. Never invent live weather, traffic, prices, shop stock, laws, or route facts. If current information is unavailable, say so and give a safe next step. Do not claim any road is guaranteed safe. Keep answers under 120 words, plain text, no markdown.`

type GeminiPart = { text?: string }
type GeminiCandidate = { content?: { parts?: GeminiPart[] } }
type GeminiChunk = { candidates?: GeminiCandidate[] }

function extractText(chunk: GeminiChunk): string {
  const parts = chunk.candidates?.[0]?.content?.parts
  if (!Array.isArray(parts)) return ""
  return parts.map((p) => p.text ?? "").join("")
}

export async function POST(request: Request) {
  const key = process.env.GEMINI_API_KEY || process.env.GEMINI_KEY
  if (!key) {
    return NextResponse.json(
      {
        error:
          "Joe's AI brain is not connected. The server cannot see GEMINI_API_KEY or GEMINI_KEY. Confirm the variable is set for this deployment environment and redeploy.",
      },
      { status: 503 },
    )
  }

  let body: { question?: unknown; context?: unknown; history?: unknown; stream?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }

  const { question, context, history, stream = false } = body
  if (typeof question !== "string" || !question.trim()) {
    return NextResponse.json({ error: "A question is required." }, { status: 400 })
  }

  const q = question.trim()
  const cacheKey = q.toLowerCase()
  const cached = cacheGet(cacheKey)
  if (cached) {
    return stream
      ? new Response(cached, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-cache" } })
      : NextResponse.json({ answer: cached, cached: true })
  }

  const prompt = `APP CONTEXT:\n${String(context ?? "No route context available.")}\n\nRECENT CHAT:\n${String(history ?? "No previous chat.")}\n\nRIDER QUESTION:\n${q}`

  const payload = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: 400, temperature: 0.7 },
  }

  const url = stream ? `${ENDPOINT}:streamGenerateContent?alt=sse&key=${key}` : `${ENDPOINT}:generateContent?key=${key}`

  let res: Response
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    })
  } catch (error) {
    console.error("[joe] network error:", error)
    return NextResponse.json({ error: "Joe could not reach the AI service. Check your connection." }, { status: 503 })
  }

  if (res.status === 429) {
    return NextResponse.json(
      { error: "Joe has hit the free daily limit for now. Please try again later — everything else in RideRouter still works." },
      { status: 429 },
    )
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => "")
    console.error("[joe] gemini error:", res.status, detail)
    return NextResponse.json({ error: "Joe is temporarily unavailable. Please try again in a moment." }, { status: 503 })
  }

  if (!stream) {
    try {
      const json = (await res.json()) as GeminiChunk
      const answer = extractText(json).trim()
      if (!answer) throw new Error("empty answer")
      cacheSet(cacheKey, answer)
      return NextResponse.json({ answer })
    } catch (error) {
      console.error("[joe] parse error:", error)
      return NextResponse.json({ error: "Joe returned an empty answer. Please try again." }, { status: 503 })
    }
  }

  // Stream Gemini's SSE response straight through to the client as plain text.
  const encoder = new TextEncoder()
  const decoder = new TextDecoder()
  const out = new ReadableStream({
    async start(controller) {
      const reader = res.body?.getReader()
      if (!reader) {
        controller.close()
        return
      }
      let buffer = ""
      let full = ""
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split("\n")
          buffer = lines.pop() ?? ""
          for (const line of lines) {
            const trimmed = line.trim()
            if (!trimmed.startsWith("data:")) continue
            const data = trimmed.slice(5).trim()
            if (!data || data === "[DONE]") continue
            try {
              const chunk = JSON.parse(data) as GeminiChunk
              const text = extractText(chunk)
              if (text) {
                full += text
                controller.enqueue(encoder.encode(text))
              }
            } catch {
              // ignore partial JSON fragments
            }
          }
        }
      } catch (error) {
        console.error("[joe] stream error:", error)
      } finally {
        controller.close()
        if (full.trim()) cacheSet(cacheKey, full.trim())
      }
    },
  })

  return new Response(out, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-cache",
    },
  })
}

export const runtime = "edge"
