import { NextResponse } from "next/server";
import { ClassifierError } from "@/lib/aiClassifier";

// Fits all text fields at their maximum length, even when every character is JSON-escaped.
const MAX_BODY_BYTES = 400_000;

type JsonBodyResult = { success: true; payload: unknown } | { success: false; response: NextResponse };

export async function readJsonBody(request: Request): Promise<JsonBodyResult> {
  const decoder = new TextDecoder();
  let text = "";

  try {
    if (request.body) {
      const reader = request.body.getReader();
      let receivedBytes = 0;

      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
        receivedBytes += chunk.value.byteLength;
        // Discard the rest of an oversized body: stopping early resets the connection before the client sees the 413.
        if (receivedBytes <= MAX_BODY_BYTES) {
          text += decoder.decode(chunk.value, { stream: true });
        }
      }

      if (receivedBytes > MAX_BODY_BYTES) {
        return { success: false, response: NextResponse.json({ error: "Request body is too large." }, { status: 413 }) };
      }
    }

    return { success: true, payload: JSON.parse(text + decoder.decode()) };
  } catch {
    return { success: false, response: NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 }) };
  }
}

export function classificationErrorResponse(error: unknown): NextResponse {
  if (error instanceof ClassifierError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  console.error("[classifier] unexpected error", error);
  return NextResponse.json({ error: "Failed to classify message." }, { status: 500 });
}
