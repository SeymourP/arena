/// <reference types="https://esm.sh/v135/@supabase/functions-js@2.4.1/src/edge-runtime.d.ts" />

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

async function fetchPage(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
  });
  if (!res.ok) throw new Error(`Fetch failed: ${url} (${res.status})`);
  return res.text();
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function extractLinks(html: string, pattern: string): string[] {
  const links: string[] = [];
  const regex = new RegExp(`href="([^"]*${pattern}[^"]*)"`, "g");
  let m;
  while ((m = regex.exec(html)) !== null) {
    if (!links.includes(m[1])) links.push(m[1]);
  }
  return links;
}

// Extract all b-fight-details__table-text paragraph values from a cell
// Returns array of text values, one per <p> tag
function getCellValues(cellHtml: string): string[] {
  const values: string[] = [];
  const regex = /<p class="b-fight-details__table-text">([\s\S]*?)<\/p>/g;
  let m;
  while ((m = regex.exec(cellHtml)) !== null) {
    const text = stripTags(m[1]).trim();
    if (text) values.push(text);
  }
  return values;
}

async function scrapeRecentEvents() {
  const html = await fetchPage("http://www.ufcstats.com/statistics/events/completed?page=1");
  const events: { name: string; date: string; url: string }[] = [];
  const links = extractLinks(html, "event-details");

  for (const url of links.slice(0, 5)) {
    const escaped = url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const nameMatch = html.match(new RegExp(`href="${escaped}"[^>]*>\\s*([^<]+)\\s*<`));
    const name = nameMatch ? nameMatch[1].trim() : "";
    if (!name || name.length < 3) continue;

    const linkPos = html.indexOf(url);
    const surrounding = html.slice(Math.max(0, linkPos - 800), linkPos + 200);
    const dateMatch = surrounding.match(/([A-Z][a-z]+ \d{2}, \d{4})/);
    const date = dateMatch ? dateMatch[1] : new Date().toISOString().split("T")[0];

    events.push({ name, date, url });
  }
  return events;
}

async function scrapeFights(eventUrl: string) {
  const html = await fetchPage(eventUrl);
  const fights = [];

  // Split the tbody into individual rows
  const tbodyMatch = html.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/);
  if (!tbodyMatch) return [];

  const tbody = tbodyMatch[1];

  // Split on <tr — each fight is one tr block
  const rows = tbody.split(/<tr\s/);

  let rowIndex = 0;

  for (const rawRow of rows) {
    if (!rawRow.includes("b-fight-details__table-row")) continue;
    rowIndex++;

    try {
      // Extract each <td>...</td> block — use non-greedy
      const tdMatches = [...rawRow.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)];
      if (tdMatches.length < 9) continue;

      // Cell indices based on the HTML we inspected:
      // 0: W/L flag
      // 1: Fighters (two <p> tags, one per fighter)
      // 2: KD
      // 3: STR
      // 4: TD
      // 5: SUB
      // 6: Weight class
      // 7: Method (two <p> tags: method type + detail)
      // 8: Round
      // 9: Time
      const fighterCell = tdMatches[1][1];
      const cellCount = tdMatches.length;
      const weightCell = tdMatches[cellCount - 4][1];
      const methodCell = tdMatches[cellCount - 3][1];
      const roundCell = tdMatches[cellCount - 2][1];
      const timeCell = tdMatches[cellCount - 1][1];

      // Get fighter names — each is in its own <p class="b-fight-details__table-text">
      const fighterValues = getCellValues(fighterCell);
      if (fighterValues.length < 2) continue;

      const fighter1 = fighterValues[0];
      const fighter2 = fighterValues[1];

      // Weight class — first <p> value, strip <br> artifacts
      const weightValues = getCellValues(weightCell);
      const weight_class = weightValues[0]?.replace(/\s+/g, " ").trim() || "Unknown";

      // Method — first <p> is the type (U-DEC, KO/TKO, SUB), second is detail (Punch, Anaconda Choke)
      const methodValues = getCellValues(methodCell);
      const methodType = methodValues[0] || "Unknown";
      const methodDetail = methodValues[1] || "";
      const ending_method = methodDetail ? `${methodType} (${methodDetail})` : methodType;

      // Round
      const roundValues = getCellValues(roundCell);
      const ending_round = parseInt(roundValues[0] || "1") || 1;

      // Time
      const timeValues = getCellValues(timeCell);
      const ending_time = timeValues[0] || "0:00";

      // Title fight — check weight class for "Championship" or row for "title"
      const is_title_fight =
        weight_class.toLowerCase().includes("championship") ||
        rawRow.toLowerCase().includes("title");

      fights.push({
        fighter1,
        fighter2,
        winner: fighter1, // UFCStats always lists winner first
        weight_class,
        ending_method,
        ending_round,
        ending_time,
        is_title_fight,
        is_main_event: rowIndex === 1,
        bout_order: rowIndex,
      });
    } catch (e) {
      console.error(`Row ${rowIndex} error:`, e);
    }
  }

  return fights;
}

function buildSummary(f: {
  fighter1: string; fighter2: string; winner: string;
  ending_method: string; ending_round: number;
  ending_time: string; weight_class: string;
}): string {
  const loser = f.winner === f.fighter1 ? f.fighter2 : f.fighter1;
  const m = f.ending_method.toUpperCase();
  if (m.startsWith("U-DEC")) return `${f.winner} defeated ${loser} by unanimous decision in a ${f.weight_class} bout.`;
  if (m.startsWith("S-DEC")) return `${f.winner} defeated ${loser} by split decision in a ${f.weight_class} bout.`;
  if (m.startsWith("M-DEC")) return `${f.winner} defeated ${loser} by majority decision in a ${f.weight_class} bout.`;
  if (m.startsWith("KO") || m.startsWith("TKO")) return `${f.winner} finished ${loser} by ${f.ending_method} at ${f.ending_time} of round ${f.ending_round}.`;
  if (m.startsWith("SUB")) return `${f.winner} submitted ${loser} via ${f.ending_method} at ${f.ending_time} of round ${f.ending_round}.`;
  if (m.includes("NC") || m.includes("NO CONTEST")) return `${f.fighter1} vs ${f.fighter2} ended as a No Contest.`;
  return `${f.winner} defeated ${loser} by ${f.ending_method} at ${f.ending_time} of round ${f.ending_round}.`;
}

Deno.serve(async (_req) => {
  try {
    const events = await scrapeRecentEvents();
    if (events.length === 0) {
      return new Response(JSON.stringify({ success: false, error: "No events found" }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    let totalFights = 0;

    for (const event of events) {
      const { data: existing } = await supabase
        .from("events").select("id").eq("name", event.name).maybeSingle();

      let eventId: string;

      if (existing) {
        eventId = existing.id;
      } else {
        const { data: newEvent, error } = await supabase
          .from("events")
          .insert({ name: event.name, date: event.date, promotion: "UFC", event_url: event.url })
          .select("id").single();
        if (error || !newEvent) { console.error("Event insert error:", error); continue; }
        eventId = newEvent.id;
      }

      const fights = await scrapeFights(event.url);
      console.log(`${event.name}: found ${fights.length} fights`);

      for (const fight of fights) {
        const { data: ef } = await supabase.from("fights").select("id")
          .eq("event_id", eventId).eq("fighter1", fight.fighter1).eq("fighter2", fight.fighter2)
          .maybeSingle();
        if (ef) continue;

        const { error } = await supabase.from("fights").insert({
          event_id: eventId,
          fighter1: fight.fighter1,
          fighter2: fight.fighter2,
          winner: fight.winner,
          weight_class: fight.weight_class,
          ending_method: fight.ending_method,
          ending_round: fight.ending_round,
          ending_time: fight.ending_time,
          is_title_fight: fight.is_title_fight,
          is_main_event: fight.is_main_event,
          bout_order: fight.bout_order,
          full_summary: buildSummary(fight),
        });
        if (!error) totalFights++;
        else console.error("Fight insert error:", error);
      }

      await new Promise((r) => setTimeout(r, 1500));
    }

    return new Response(
      JSON.stringify({ success: true, events: events.length, fights_added: totalFights }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, error: String(err) }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});