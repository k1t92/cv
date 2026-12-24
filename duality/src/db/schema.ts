import {
  bigserial, boolean, date, index, integer, jsonb, pgTable, primaryKey, real, text, timestamp, uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

// RLS is enabled everywhere without policies: on Supabase the `public` schema is exposed
// through its REST API, and this shuts that door. The app connects as the table owner.

export const adminUsers = pgTable("admin_users", {
  id: id(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
}).enableRLS();

export const adminSessions = pgTable("admin_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => adminUsers.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
}).enableRLS();

export const passwordResets = pgTable("password_resets", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => adminUsers.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}).enableRLS();

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  data: jsonb("data").notNull().default({}),
}).enableRLS();

export const artists = pgTable("artists", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull().default(""),
  description: text("description").notNull().default(""),
  coverPhotoId: uuid("cover_photo_id"),
  position: integer("position").notNull().default(0),
  published: boolean("published").notNull().default(true),
  demo: boolean("demo").notNull().default(false),
  createdAt: createdAt(),
}).enableRLS();

/**
 * One container for everything that holds photos, so upload, sorting and moving work the same everywhere.
 *  event    – concert / backstage / portraits, belongs to an artist
 *  work     – photography without an artist ("Other work")
 *  modeling – portfolio category
 *  digitals – polaroids
 *  private  – password-protected client gallery
 */
export const ALBUM_KINDS = ["event", "work", "modeling", "digitals", "private"] as const;
export type AlbumKind = (typeof ALBUM_KINDS)[number];

export const albums = pgTable("albums", {
  id: id(),
  slug: text("slug").notNull().unique(),
  kind: text("kind", { enum: ALBUM_KINDS }).notNull(),
  artistId: uuid("artist_id").references(() => artists.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  category: text("category").notNull().default(""),
  description: text("description").notNull().default(""),
  date: date("date", { mode: "string" }),
  place: text("place").notNull().default(""),
  coverPhotoId: uuid("cover_photo_id"),
  position: integer("position").notNull().default(0),
  published: boolean("published").notNull().default(true),
  passwordHash: text("password_hash"),
  expiresAt: date("expires_at", { mode: "string" }),
  allowDownload: boolean("allow_download").notNull().default(true),
  demo: boolean("demo").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("albums_artist_idx").on(t.artistId), index("albums_kind_idx").on(t.kind)]).enableRLS();

export const photos = pgTable("photos", {
  id: id(),
  albumId: uuid("album_id").notNull().references(() => albums.id, { onDelete: "cascade" }),
  title: text("title").notNull().default(""),
  description: text("description").notNull().default(""),
  alt: text("alt").notNull().default(""),
  date: date("date", { mode: "string" }),
  place: text("place").notNull().default(""),
  position: integer("position").notNull().default(0),
  published: boolean("published").notNull().default(true),
  featured: boolean("featured").notNull().default(false),
  featuredPosition: integer("featured_position").notNull().default(0),
  allowDownload: boolean("allow_download").notNull().default(false),
  originalKey: text("original_key").notNull(),
  originalName: text("original_name").notNull(),
  mime: text("mime").notNull(),
  bytes: integer("bytes").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  version: text("version").notNull(),
  widths: integer("widths").array().notNull(),
  blur: text("blur").notNull(),
  hasGps: boolean("has_gps").notNull().default(false),
  likes: integer("likes").notNull().default(0),
  demo: boolean("demo").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("photos_album_idx").on(t.albumId, t.position), index("photos_featured_idx").on(t.featured)]).enableRLS();

export const photoLikes = pgTable("photo_likes", {
  photoId: uuid("photo_id").notNull().references(() => photos.id, { onDelete: "cascade" }),
  visitorHash: text("visitor_hash").notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.photoId, t.visitorHash] })]).enableRLS();

export const favoriteCollections = pgTable("favorite_collections", {
  id: text("id").primaryKey(),
  createdAt: createdAt(),
}).enableRLS();

export const favoriteCollectionItems = pgTable("favorite_collection_items", {
  collectionId: text("collection_id").notNull().references(() => favoriteCollections.id, { onDelete: "cascade" }),
  photoId: uuid("photo_id").notNull().references(() => photos.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
}, (t) => [primaryKey({ columns: [t.collectionId, t.photoId] })]).enableRLS();

export const BOOKING_STATUSES = ["new", "in_progress", "completed"] as const;

export const bookingRequests = pgTable("booking_requests", {
  id: id(),
  role: text("role", { enum: ["photographer", "model", "other"] }).notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  company: text("company").notNull().default(""),
  /** Role-specific answers: { label: value } in display order. */
  details: jsonb("details").$type<Record<string, string>>().notNull(),
  message: text("message").notNull(),
  status: text("status", { enum: BOOKING_STATUSES }).notNull().default("new"),
  emailStatus: text("email_status", { enum: ["sent", "failed", "not_configured"] }),
  consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
}, (t) => [index("booking_created_idx").on(t.createdAt)]).enableRLS();

/** Uploaded before the form is submitted; rows with no booking are removed after a day. */
export const bookingAttachments = pgTable("booking_attachments", {
  id: id(),
  bookingId: uuid("booking_id").references(() => bookingRequests.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  bytes: integer("bytes").notNull(),
  createdAt: createdAt(),
}).enableRLS();

export const EVENT_TYPES = ["pageview", "leave", "photo_open", "favorite", "like", "download"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** No IP address or user agent is ever stored. visitorId/sessionId exist only after consent. */
export const analyticsEvents = pgTable("analytics_events", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  type: text("type", { enum: EVENT_TYPES }).notNull(),
  path: text("path").notNull().default(""),
  world: text("world", { enum: ["photography", "modeling", "other"] }).notNull().default("other"),
  photoId: uuid("photo_id").references(() => photos.id, { onDelete: "cascade" }),
  artistId: uuid("artist_id").references(() => artists.id, { onDelete: "set null" }),
  albumId: uuid("album_id").references(() => albums.id, { onDelete: "set null" }),
  visitorId: text("visitor_id"),
  sessionId: text("session_id"),
  returning: boolean("returning").notNull().default(false),
  seconds: real("seconds"),
  source: text("source").notNull().default(""),
  device: text("device").notNull().default(""),
  browser: text("browser").notNull().default(""),
  country: text("country").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [
  index("analytics_created_idx").on(t.createdAt),
  index("analytics_type_idx").on(t.type, t.createdAt),
]).enableRLS();

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
}).enableRLS();

