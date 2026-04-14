import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const webhookUrl = process.env.N8N_WEBHOOK_URL;

  if (!webhookUrl) {
    return NextResponse.json(
      { error: "Webhook URL is not configured." },
      { status: 500 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { lead_type, country, num_leads } = body as {
    lead_type?: string;
    country?: string;
    num_leads?: number;
  };

  if (!lead_type || !country || !num_leads) {
    return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
  }

  try {
    const n8nRes = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lead_type, country, num_leads }),
      signal: AbortSignal.timeout(120_000), // 2 min timeout for full campaign creation
    });

    const data = await n8nRes.json();

    if (!n8nRes.ok) {
      return NextResponse.json(
        { error: data?.message || "Workflow returned an error." },
        { status: n8nRes.status }
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `Failed to reach workflow: ${message}` },
      { status: 502 }
    );
  }
}
