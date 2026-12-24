import { z } from "zod";

const text = (d = "") => z.string().max(8000).catch(d).default(d);
const photo = z.string().uuid().nullable().catch(null).default(null);
const url = z.string().max(500).refine((v) => v === "" || /^https?:\/\//i.test(v));

/** Everything editable that is not an artist, album or photo. Bracketed values are placeholders to replace. */
export const settingsSchema = z.object({
  name: text("Erik"),
  surname: text("[Surname]"),
  tagline: text("Two worlds. One perspective."),
  seoDescription: text("Concert photography and modeling portfolio of Erik. Two worlds, one perspective."),
  photoHero: photo,
  photoIntro: text("Concerts, backstage and the minutes in between."),
  photoAbout: text("[Short text about you as a photographer: who you shoot, how you work, where you are based.]"),
  modelHero: photo,
  modelIntro: text("Editorial, fashion and commercial."),
  modelAbout: text("[Short biography for brands and agencies.]"),
  height: text("[Height]"),
  chest: text("[Chest]"),
  waist: text("[Waist]"),
  hips: text("[Hips]"),
  clothing: text("[Clothing size]"),
  shoes: text("[Shoe size]"),
  eyes: text("[Eye colour]"),
  hair: text("[Hair colour]"),
  agency: text("[Agency]"),
  agencyContact: text(""),
  basedIn: text("[City]"),
  contactEmail: text("[email@example.com]"),
  contactPhone: text(""),
  pressBio: text("[Third-person biography that press and organisers can copy.]"),
  pressPhotos: z.array(z.string().uuid()).max(24).catch([]).default([]),
  socials: z.array(z.object({ label: z.string().max(40), url })).max(12).catch([]).default([]),
  downloads: z.enum(["all", "selected", "none"]).catch("selected").default("selected"),
  mediaKit: z.object({ key: z.string(), name: z.string(), bytes: z.number() }).nullable().catch(null).default(null),
  legalName: text("[Full legal name]"),
  legalContact: text("[Contact for privacy requests]"),
});
export type Settings = z.infer<typeof settingsSchema>;
export const fullName = (s: Settings) => [s.name, s.surname].filter(Boolean).join(" ");

const PLACEHOLDER = /^\s*\[[^\]]*\]\s*$/;
const NOTE = / ?Replace this line in the admin panel\.?/;
/** What visitors may see: fields still holding a bracketed placeholder count as empty. */
export const withoutPlaceholders = (s: Settings): Settings =>
  Object.fromEntries(Object.entries(s).map(([k, v]) => [k, typeof v !== "string" ? v : PLACEHOLDER.test(v) ? "" : v.replace(NOTE, "")])) as Settings;
