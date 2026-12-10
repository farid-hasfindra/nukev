import { NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/backend";

export async function POST(request: Request) {
  try {
    const { video_context, comment_text } = await request.json();

    const response = await fetch(`${getBackendBaseUrl()}/api/v1/ai/validate-spoiler`, {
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
      throw new Error(`Backend responded with status: ${response.status}`);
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
