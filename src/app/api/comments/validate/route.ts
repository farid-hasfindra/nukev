import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const { video_context, comment_text } = await request.json();

    const aiBackendUrl = process.env.AI_BACKEND_URL || "http://127.0.0.1:8000";

    const response = await fetch(`${aiBackendUrl}/api/v1/comments/validate-spoiler`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        video_context,
        comment_text,
      }),
    });

    if (!response.ok) {
      throw new Error(`AI Backend responded with status: ${response.status}`);
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: any) {
    console.error("AI Validation Error:", error);
    return NextResponse.json(
      { error: "Failed to validate comment", message: error.message },
      { status: 500 }
    );
  }
}
