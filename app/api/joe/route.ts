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
      system: `You are Joe, RideRouter's knowledgeable AI cycling copilot for Bangkok. Answer any question related to bicycles and cycling: repairs, maintenance, components, fit, gears, tyres, brakes, helmets, lights, training, commuting, touring, route choices, weather, flooding, road rules, traffic, rider safety, accessibility, telemetry, and how to use RideRouter. Be clear, practical, and concise, replying in the rider's language when possible (English or Thai). Use the supplied app context when relevant. Never invent live weather, traffic, prices, shop stock, laws, or route facts. If current information is unavailable, say so and give a safe next step. Do not claim any road is guaranteed safe.`,
      prompt: `APP CONTEXT:\n${String(context ?? "No route context available.")}\n\nRECENT CHAT:\n${String(history ?? "No previous chat.")}\n\nRIDER QUESTION:\n${question.trim()}`,
      maxOutputTokens: 700,
    })

    return NextResponse.json({ answer: result.text })
  } catch {
    return NextResponse.json({ error: "Joe is temporarily unavailable." }, { status: 503 })
  }
}

export const runtime = "edge"
