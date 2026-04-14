import { NextResponse } from "next/server";

export type Lead = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;       // empty string = not yet populated
  company: string;
  title: string;
};

export async function GET() {
  const token = process.env.CLICKUP_API_TOKEN;
  const listId = process.env.CLICKUP_LIST_ID;

  if (!token || token.startsWith("REPLACE_")) {
    return NextResponse.json({ error: "CLICKUP_API_TOKEN not configured." }, { status: 500 });
  }
  if (!listId || listId.startsWith("REPLACE_")) {
    return NextResponse.json({ error: "CLICKUP_LIST_ID not configured." }, { status: 500 });
  }

  try {
    const res = await fetch(
      `https://api.clickup.com/api/v2/list/${listId}/task?include_closed=false&page=0`,
      {
        headers: { Authorization: token },
        next: { revalidate: 60 },
      }
    );

    if (!res.ok) {
      const body = await res.text();
      return NextResponse.json(
        { error: `ClickUp API error ${res.status}: ${body}` },
        { status: res.status }
      );
    }

    const data = await res.json();
    const tasks: ClickUpTask[] = data.tasks ?? [];

    const leads: Lead[] = tasks
      .map((task) => {
        // Helper to find a custom field value by name (case-insensitive)
        const cf = (name: string): string => {
          const field = task.custom_fields?.find(
            (f) => f.name.toLowerCase() === name.toLowerCase()
          );
          return field?.value ?? "";
        };

        // Task name is typically "Company Name — City, State" for this list
        // Use the full name as the display name; split on em-dash if present
        const rawName = (task.name ?? "").replace(/^[⚡❄️✅🔥]\s*/, "").trim();
        const dashParts = rawName.split(/\s*[—–-]\s*/);
        const first_name = dashParts[0]?.trim() ?? rawName;
        const last_name = dashParts[1]?.trim() ?? "";

        // Email: try all common field names
        const email =
          cf("email") ||
          cf("Lead email") ||
          cf("work email") ||
          cf("email address") ||
          "";

        const company =
          cf("company") ||
          cf("company name") ||
          cf("organization") ||
          first_name; // fall back to the name itself (business name)

        const title =
          cf("title") ||
          cf("job title") ||
          cf("position") ||
          cf("role") ||
          cf("Lead Status Update") ||
          "";

        return { id: task.id, first_name, last_name, email, company, title };
      });
      // No email filter — show all leads; email is required only at launch time

    return NextResponse.json({ leads, total: leads.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

interface ClickUpTask {
  id: string;
  name: string;
  custom_fields?: { name: string; value: string }[];
}
