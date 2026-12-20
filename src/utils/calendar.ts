/**
 * calendar.ts
 *
 * Build-Zeit-Zugriff auf Google Calendar (Termine).
 * Wird nur in Astro-Frontmatter verwendet (statischer Build), nie im Browser.
 *
 * Die Termine werden pro Build nur einmal geladen und zwischengespeichert.
 * Aktualität: Der Build läuft per GitHub Actions `schedule` (siehe firebase-hosting-merge.yml).
 */
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import 'dayjs/locale/de';

dayjs.extend(utc);
dayjs.extend(timezone);

const CALENDAR_ID = '095lkf9ujgaa4u1qmi4e2vf00k@group.calendar.google.com';
// Der Key ist ein Browser-Key (HTTP-Referrer-Einschränkung) -> Referer beim Build mitsenden.
const REFERER = 'https://evang9.wien/';
const TIMEZONE = 'Europe/Vienna';
const TIMEOUT_MS = 15000;

export interface StaticCalendarItem {
  summary: string;
  description?: string;
  /** Bereits formatiert, z.B. "Sonntag, 3. Mai  2026, 10:00 " */
  startDate: string;
  /** ISO-8601 mit Zeitzonen-Offset, z.B. "2027-01-10T19:00:00+01:00" (für JSON-LD) */
  start: string;
  end?: string;
}

interface GoogleEvent {
  summary: string;
  description?: string;
  start: { dateTime: string };
  end?: { dateTime?: string };
}

async function getJson(url: string, label: string): Promise<any> {
  const res = await fetch(url, {
    headers: { Referer: REFERER },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // URL enthält den API-Key und wird deshalb nicht geloggt.
  if (!res.ok) throw new Error(`${label}: HTTP ${res.status}`);
  return res.json();
}

let calendarPromise: Promise<StaticCalendarItem[]> | null = null;

async function loadCalendarItems(): Promise<StaticCalendarItem[]> {
  const key = import.meta.env.PUBLIC_GOOGLE_API_KEY;
  if (!key) {
    console.warn('[calendar] PUBLIC_GOOGLE_API_KEY fehlt – keine Termine geladen.');
    return [];
  }
  try {
    const data = await getJson(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(CALENDAR_ID)}/events` +
        `?key=${encodeURIComponent(key)}&timeMin=${encodeURIComponent(new Date().toISOString())}`,
      'Google Calendar'
    );
    const events: GoogleEvent[] = data.items ?? [];
    return events
      .sort((a, b) => new Date(a.start.dateTime).getTime() - new Date(b.start.dateTime).getTime())
      .map((e) => ({
        summary: e.summary,
        description: e.description,
        startDate: dayjs(new Date(e.start.dateTime))
          .tz(TIMEZONE)
          .locale('de')
          .format('dddd, D. MMMM  YYYY, H:mm '),
        start: e.start.dateTime,
        end: e.end?.dateTime,
      }));
  } catch (error) {
    // Im Produktions-Build abbrechen, damit nicht eine leere Terminliste veröffentlicht wird.
    if (import.meta.env.PROD) throw error;
    console.warn('[calendar] Termine konnten nicht geladen werden:', (error as Error).message);
    return [];
  }
}

/** Alle künftigen Termine, optional gefiltert (Teilstring in der Zusammenfassung, case-insensitive). */
export async function getCalendarItems(filter?: string): Promise<StaticCalendarItem[]> {
  calendarPromise ??= loadCalendarItems();
  const items = await calendarPromise;
  if (!filter) return items;
  return items.filter((i) => i.summary.toLowerCase().includes(filter.toLowerCase()));
}
