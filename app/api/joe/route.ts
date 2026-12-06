import { NextResponse } from "next/server"

const MODEL = "gemini-2.5-flash"
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}`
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

const SYSTEM = `You are Joe, RideRouter's AI cycling copilot for Bangkok. Be knowledgeable, practical, and concise. Answer questions about bicycles, cycling, routing, maintenance, gear, safety, Bangkok roads, weather, flooding, and the app. Reply in English or Thai, matching the rider. Use app context when useful. Never invent live conditions, prices, stock, laws, or route facts. Say when current information is unavailable. No road is guaranteed safe. Keep replies under 120 words, plain text.`
type GeminiChunk = { candidates?: { content?: { parts?: { text?: string }[] } }[] }

function extractText(chunk: GeminiChunk): string {
  return chunk.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? ""
}

function geminiError(status: number, message: string) {
  const text = message.toLowerCase()
  if (status === 429 || text.includes("quota") || text.includes("rate limit")) {
    return "Joe has reached Gemini's current free-tier limit. Please try again later."
  }
  if (status === 400 && (text.includes("api key") || text.includes("key not valid"))) {
    return "Gemini rejected GEMINI_API_KEY. Check that the Vercel variable contains the full, active AI Studio key, then redeploy."
  }
  if (status === 403) {
    return "Gemini denied this key. Check its API restrictions and make sure the Generative Language API is enabled for its Google project."
  }
  if (status === 404) {
    return `Gemini model ${MODEL} was not found for this API key or API version.`
  }
  return "Gemini is temporarily unavailable. Please try again in a moment."
}

export async function POST(request: Request) {
  const key = process.env.GEMINI_API_KEY?.trim()
  if (!key) {
    return NextResponse.json({ error: "GEMINI_API_KEY is missing from this deployment's server environment. Add it to the active Vercel environment and redeploy." }, { status: 503 })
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
  if (cached) return stream
    ? new Response(cached, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-cache" } })
    : NextResponse.json({ answer: cached, cached: true })

  const prompt = `APP CONTEXT:\n${String(context ?? "No route context available.")}\n\nRECENT CHAT:\n${String(history ?? "No previous chat.")}\n\nRIDER QUESTION:\n${q}`
  const payload = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: 400, temperature: 0.7 },
  }
  const url = `${ENDPOINT}:${stream ? "streamGenerateContent?alt=sse" : "generateContent"}`
  let res: Response
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(payload),
    })
  } catch (error) {
    console.error("[joe] Gemini connection failed:", error)
    return NextResponse.json({ error: "RideRouter could not connect to Google's Gemini service. Check the deployment's outbound network and try again." }, { status: 503 })
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => "")
    console.error("[joe] Gemini request rejected:", res.status, detail)
    return NextResponse.json({ error: geminiError(res.status, detail) }, { status: res.status === 429 ? 429 : 503 })
  }

  if (!stream) {
    const json = await res.json() as GeminiChunk
    const answer = extractText(json).trim()
    if (!answer) return NextResponse.json({ error: "Gemini returned an empty answer. Please try again." }, { status: 503 })
    cacheSet(cacheKey, answer)
    return NextResponse.json({ answer })
  }

  const encoder = new TextEncoder()
  const decoder = new TextDecoder()
  const output = new ReadableStream({
    async start(controller) {
      const reader = res.body?.getReader()
      if (!reader) {
        controller.close()
        return
      }
      let buffer = ""
      let full = ""
      try {
        while (true) {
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
              const text = extractText(JSON.parse(data) as GeminiChunk)
              if (text) {
                full += text
                controller.enqueue(encoder.encode(text))
              }
            } catch {
              // Ignore incomplete SSE JSON frames.
            }
          }
        }
      } catch (error) {
        console.error("[joe] Gemini stream failed:", error)
      } finally {
        controller.close()
        if (full.trim()) cacheSet(cacheKey, full.trim())
      }
    },
  })

  return new Response(output, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-cache" },
  })
}

export const runtime = "edge"
