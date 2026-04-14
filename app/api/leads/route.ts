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

  if (!token || token === "REPLACE_WITH_YOUR_CLICKUP_API_TOKEN") {
    return NextResponse.json({ error: "CLICKUP_API_TOKEN not configured." }, { status: 500 });
  }
  if (!listId || listId === "REPLACE_WITH_YOUR_CLICKUP_LIST_ID") {
    return NextResponse.json({ error: "CLICKUP_LIST_ID not configured." }, { status: 500 });
  }

  try {
    const res = await fetch(
      `https://api.clickup.com/api/v2/list/${listId}/task?include_closed=false&page=0`,
      {
        headers: {
          Authorization: token,
          "Content-Type": "application/json",
        },
        next: { revalidate: 60 }, // cache 1 min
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

    // Map ClickUp tasks → lead objects
    // Tries common field names; adjust to match your list's custom field names
    const leads: Lead[] = tasks
      .map((task) => {
        const cf = (name: string) =>
          task.custom_fields?.find(
            (f: { name: string }) => f.name.toLowerCase() === name.toLowerCase()
          )?.value ?? "";

        // ClickUp name is usually "First Last" — try splitting first
        const nameParts = (task.name ?? "").trim().split(/\s+/);
        const firstFromName = nameParts[0] ?? "";
        const lastFromName = nameParts.slice(1).join(" ");

        return {
          id: task.id,
          first_name: cf("first name") || cf("firstname") || firstFromName,
          last_name: cf("last name") || cf("lastname") || lastFromName,
          email: cf("email") || cf("work email") || cf("email address") || "",
          company: cf("company") || cf("company name") || cf("organization") || "",
          title: cf("title") || cf("job title") || cf("position") || task.name || "",
        };
      })
      .filter((l) => l.email); // only keep leads with an email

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
