import "server-only";
import { lt, sql, type SQL } from "drizzle-orm";
import { analyticsEvents as e, albums, artists, db, photos } from "@/db";

const TZ = process.env.ANALYTICS_TZ || "Europe/Warsaw";
export type Range = { from: string; to: string; world: "" | "photography" | "modeling" };
export type Unit = "day" | "week" | "month";
const DAY = 86400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
export const shift = (d: string, days: number) => iso(new Date(Date.parse(d) + days * DAY));
export const daysIn = (r: Range) => Math.round((Date.parse(r.to) - Date.parse(r.from)) / DAY) + 1;
export const previous = (r: Range): Range => ({ ...r, from: shift(r.from, -daysIn(r)), to: shift(r.from, -1) });

const local = sql`(${e.createdAt} at time zone ${sql.raw(`'${TZ.replace(/[^\w/+-]/g, "")}'`)})`;
const within = (r: Range, ...more: SQL[]) =>
  sql.join([sql`${local}::date between ${r.from}::date and ${r.to}::date`, ...(r.world ? [sql`${e.world} = ${r.world}`] : []), ...more], sql` and `);
const rows = async <T>(q: SQL) => (await db.execute(q)) as unknown as T[];

export async function totals(r: Range) {
  const [t] = await rows<Record<string, number>>(sql`
    with x as (select *, ${local}::date as d from ${e} where ${within(r)})
    select count(*) filter (where type = 'pageview')::int as views,
      count(*) filter (where type = 'pageview' and visitor_id is null)::int as anonymous,
      count(distinct visitor_id)::int as uniques,
      count(distinct (visitor_id, d)) filter (where visitor_id is not null)::int as visitors,
      count(distinct session_id)::int as sessions,
      count(distinct visitor_id) filter (where "returning")::int as "returning",
      coalesce(sum(seconds) filter (where type = 'leave' and session_id is not null) / nullif(count(distinct session_id), 0), 0)::float as duration,
      count(*) filter (where type = 'photo_open')::int as opens, count(*) filter (where type = 'like')::int as likes,
      count(*) filter (where type = 'favorite')::int as favorites, count(*) filter (where type = 'download')::int as downloads
    from x`);
  return t;
}
export type Point = { d: string; photography: number; modeling: number; other: number };
export const series = (r: Range, unit: Unit) => rows<Point>(sql`
  with g as (select generate_series(date_trunc(${unit}, ${r.from}::timestamp), ${r.to}::timestamp, ${`1 ${unit}`}::interval) as d),
  v as (select date_trunc(${unit}, ${local}) as d, world, count(*)::int as n from ${e} where ${within(r, sql`type = 'pageview'`)} group by 1, 2)
  select g.d::date::text as d, coalesce(sum(n) filter (where world = 'photography'), 0)::int as photography,
    coalesce(sum(n) filter (where world = 'modeling'), 0)::int as modeling, coalesce(sum(n) filter (where world = 'other'), 0)::int as other
  from g left join v on v.d = g.d group by 1 order by 1`);

export type Count = { name: string; n: number };
const COLUMN = { path: e.path, source: e.source, device: e.device, browser: e.browser, country: e.country };
export const breakdown = (r: Range, by: keyof typeof COLUMN, limit = 8) => rows<Count>(sql`
  select ${COLUMN[by]} as name, count(*)::int as n from ${e}
  where ${within(r, sql`type = 'pageview'`, sql`${COLUMN[by]} <> ''`)} group by 1 order by 2 desc, 1 limit ${limit}`);

export const METRICS = { photo_open: "Просмотры", favorite: "В коллекции", like: "Лайки", download: "Скачивания" } as const;
export type Metric = keyof typeof METRICS;
export type TopPhoto = { id: string; title: string; version: string; widths: number[]; albumId: string; owner: string; n: number };
export const topPhotos = (r: Range, metric: Metric) => rows<TopPhoto>(sql`
  select p.id, p.title, p.version, p.widths, p.album_id as "albumId", coalesce(ar.name, al.title) as owner, t.n
  from (select photo_id, count(*)::int as n from ${e} where ${within(r, sql`type = ${metric}`, sql`photo_id is not null`)} group by 1 order by 2 desc limit 10) t
  join ${photos} p on p.id = t.photo_id join ${albums} al on al.id = p.album_id left join ${artists} ar on ar.id = al.artist_id order by t.n desc, p.title`);

/** Popularity of an artist = visits to the artist's page plus opened photos. */
export const topArtists = (r: Range) => rows<Count & { id: string; views: number; opens: number }>(sql`
  with x as (select type, path, artist_id from ${e} where ${within(r, sql`type in ('pageview', 'photo_open')`)})
  select a.id, a.name, count(*) filter (where x.type = 'pageview')::int as views, count(*) filter (where x.type = 'photo_open')::int as opens, count(*)::int as n
  from ${artists} a join x on (x.type = 'photo_open' and x.artist_id = a.id) or (x.type = 'pageview' and x.path = '/photography/artists/' || a.slug)
  group by 1, 2 order by n desc, a.name limit 10`);

export const dwell = (r: Range) => rows<Count>(sql`
  select path as name, round(sum(seconds)::numeric / greatest(count(*), 1))::int as n from ${e}
  where ${within(r, sql`type = 'leave'`, sql`(path like '/photography/artists/%' or path like '/photography/work/%' or path like '/modeling/portfolio%' or path = '/modeling/digitals')`)}
  group by 1 order by 2 desc limit 10`);

/** Keeps the promise made in the privacy policy. */
export const purgeOld = () => db.delete(e).where(lt(e.createdAt, new Date(Date.now() - 395 * DAY)));
