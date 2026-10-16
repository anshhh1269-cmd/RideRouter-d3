import { generateText, gateway } from "ai"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  let askedQuestion = ""
  try {
    const { question, context, history } = await request.json()
    askedQuestion = typeof question === "string" ? question : ""
    if (typeof question !== "string" || !question.trim()) {
      return NextResponse.json({ error: "A question is required." }, { status: 400 })
    }

    const result = await generateText({
      model: gateway("openai/gpt-4.1-mini"),
      system: `You are Joe, RideRouter's practical Bangkok cycling copilot. Answer broad rider questions clearly and briefly, in the user's language when possible (English or Thai). You can explain routes, weather, traffic, flooding, shade, road rules, bike safety, telemetry, accessibility, and how to use this app. Never invent live weather or traffic: say when data is unavailable and recommend checking official local alerts. Give actionable advice, prioritize rider safety, and do not claim a road is guaranteed safe. Use the supplied app context when it is relevant.`,
      prompt: `APP CONTEXT:\n${String(context ?? "No route context available.")}\n\nRECENT CHAT:\n${String(history ?? "No previous chat.")}\n\nRIDER QUESTION:\n${question.trim()}`,
      maxOutputTokens: 500,
    })

    return NextResponse.json({ answer: result.text })
  } catch {
    const q = askedQuestion.toLowerCase()
    const fallback = q.includes("safe") || q.includes("helmet")
      ? "Ride with a helmet and lights, use the safest available lane, slow down near junctions, and treat every route score as guidance—not a guarantee."
      : q.includes("weather") || q.includes("rain")
        ? "I cannot access a live forecast right now. Allow location access and check the Weather & flood panel before riding."
        : "I’m having trouble reaching my AI service right now. I can still help with directions, ETA, weather, route safety, bike rules, flooding, telemetry, and rewards—try asking one of those."
    return NextResponse.json({ answer: fallback, fallback: true })
  }
}

export const runtime = "edge"
