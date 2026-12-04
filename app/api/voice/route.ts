import { NextResponse } from "next/server"

const DEFAULT_VOICE_ID = "21m00Tcm4TlvDq8ikWAM"
const ELEVENLABS_API = "https://api.elevenlabs.io/v1/text-to-speech"

export async function POST(request: Request) {
  try {
    const { text, language = "en" } = await request.json()
    const apiKey = process.env.ELEVENLABS_API_KEY || process.env.ELEVENLABS
    const voiceId = process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID

    if (!apiKey) {
      return NextResponse.json({ error: "Voice is not configured." }, { status: 503 })
    }
    if (typeof text !== "string" || !text.trim()) {
      return NextResponse.json({ error: "Text is required." }, { status: 400 })
    }

    const response = await fetch(`${ELEVENLABS_API}/${voiceId}?output_format=mp3_44100_64`, {
      method: "POST",
      headers: {
        accept: "audio/mpeg",
        "content-type": "application/json",
        "xi-api-key": apiKey,
      },
      body: JSON.stringify({
        text: text.trim().slice(0, 500),
        model_id: language === "th" ? "eleven_multilingual_v2" : "eleven_flash_v2_5",
        voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true },
      }),
      // Add timeout to prevent hanging
      signal: AbortSignal.timeout(10000),
    })

    if (!response.ok) {
      return NextResponse.json({ error: "ElevenLabs could not generate audio." }, { status: 502 })
    }

    return new Response(response.body, {
      headers: {
        "content-type": "audio/mpeg",
        "cache-control": "private, max-age=3600",
      },
    })
  } catch {
    return NextResponse.json({ error: "Voice is temporarily unavailable." }, { status: 503 })
  }
}

export const runtime = "edge"