import { generateText } from "ai"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { question, context, history } = await request.json()
    if (typeof question !== "string" || !question.trim()) {
      return NextResponse.json({ error: "A question is required." }, { status: 400 })
    }

    const result = await generateText({
      model: "openai/o4-mini",
      system: `You are Joe, RideRouter's practical Bangkok cycling copilot. Answer broad rider questions clearly and briefly, in the user's language when possible (English or Thai). You can explain routes, weather, traffic, flooding, shade, road rules, bike safety, telemetry, accessibility, and how to use this app. Never invent live weather or traffic: say when data is unavailable and recommend checking official local alerts. Give actionable advice, prioritize rider safety, and do not claim a road is guaranteed safe. Use the supplied app context when it is relevant.`,
      prompt: `APP CONTEXT:\n${String(context ?? "No route context available.")}\n\nRECENT CHAT:\n${String(history ?? "No previous chat.")}\n\nRIDER QUESTION:\n${question.trim()}`,
      maxOutputTokens: 500,
    })

    return NextResponse.json({ answer: result.text })
  } catch {
    return NextResponse.json({ error: "Joe is temporarily unavailable." }, { status: 503 })
  }
}

export const runtime = "edge"
