import { NextResponse } from "next/server";

export type Lead = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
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

        // Split task name into first / last name
        const nameParts = (task.name ?? "").trim().split(/\s+/);
        const first_name = nameParts[0] ?? "";
        const last_name = nameParts.slice(1).join(" ");

        // Email: try "Lead email" first (Uppgoal CRM field), then common alternatives
        const email =
          cf("Lead email") ||
          cf("email") ||
          cf("work email") ||
          cf("email address") ||
          "";

        const company =
          cf("company") ||
          cf("company name") ||
          cf("organization") ||
          "";

        const title =
          cf("title") ||
          cf("job title") ||
          cf("position") ||
          cf("role") ||
          "";

        return { id: task.id, first_name, last_name, email, company, title };
      })
      .filter((l) => l.email); // only include leads that have an email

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
