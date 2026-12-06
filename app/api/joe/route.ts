import { generateText, streamText } from "ai"
import { NextResponse } from "next/server"

// Simple in-memory cache for common questions (5 minute TTL)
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

export async function POST(request: Request) {
  try {
    const { question, context, history, stream = false } = await request.json()
    if (typeof question !== "string" || !question.trim()) {
      return NextResponse.json({ error: "A question is required." }, { status: 400 })
    }

    const q = question.trim()
    const cacheKey = q.toLowerCase()
    const cached = cacheGet(cacheKey)
    if (cached) {
      return NextResponse.json({ answer: cached, cached: true })
    }

    const system = `You are Joe, RideRouter's AI cycling copilot for Bangkok. You are knowledgeable, practical, and concise. Answer ANY question about bicycles, cycling, route planning, bike maintenance, gear, safety, Bangkok roads, traffic, weather, flooding, road rules, and how to use RideRouter. Reply in the rider's language (English or Thai). Use the supplied app context when relevant. Never invent live weather, traffic, prices, shop stock, laws, or route facts. If current information is unavailable, say so and give a safe next step. Do not claim any road is guaranteed safe. Keep answers under 120 words, plain text, no markdown.`

    const prompt = `APP CONTEXT:\n${String(context ?? "No route context available.")}\n\nRECENT CHAT:\n${String(history ?? "No previous chat.")}\n\nRIDER QUESTION:\n${q}`

    if (stream) {
      const result = await streamText({
        model: "openai/o4-mini",
        system,
        prompt,
        maxOutputTokens: 400,
      })

      const encoder = new TextEncoder()
      const stream = new ReadableStream({
        async start(controller) {
          let full = ""
          for await (const chunk of result.textStream) {
            full += chunk
            controller.enqueue(encoder.encode(chunk))
          }
          controller.close()
          if (full.trim()) cacheSet(cacheKey, full.trim())
        },
      })

      return new Response(stream, {
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "no-cache",
        },
      })
    }

    const result = await generateText({
      model: "openai/o4-mini",
      system,
      prompt,
      maxOutputTokens: 400,
    })

    const answer = result.text.trim()
    cacheSet(cacheKey, answer)

    return NextResponse.json({ answer })
  } catch (error) {
    console.error("[joe] request failed:", error)
    return NextResponse.json({ error: "Joe is temporarily unavailable." }, { status: 503 })
  }
}

export const runtime = "edge"