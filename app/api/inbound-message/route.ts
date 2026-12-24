import { NextResponse } from "next/server";
import { classifyMessage } from "@/lib/aiClassifier";
import { classificationErrorResponse, readJsonBody } from "@/lib/apiRequest";
import { validateMessageInput } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await readJsonBody(request);
  if (!body.success) {
    return body.response;
  }

  const validation = validateMessageInput(body.payload);
  if (!validation.success) {
    return NextResponse.json({ error: "Validation failed.", details: validation.errors }, { status: 400 });
  }

  try {
    const result = await classifyMessage(validation.data);
    console.info("[inbound-webhook] message classified successfully");
    return NextResponse.json(result);
  } catch (error) {
    return classificationErrorResponse(error);
  }
}
