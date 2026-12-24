import { z } from "zod";

export type Role = "photographer" | "model" | "other";
type Field = { name: string; label: string; type?: "text" | "email" | "date"; required?: boolean; options?: string[]; autoComplete?: string };

const name: Field = { name: "name", label: "Full name", required: true, autoComplete: "name" };
const email: Field = { name: "email", label: "Email", type: "email", required: true, autoComplete: "email" };

/** Drives the form, the validation, the e-mail and the admin view, so they can never disagree. */
export const ROLES: Record<Role, { label: string; fields: Field[]; message: string }> = {
  photographer: {
    label: "Photographer", message: "Tell me about the show",
    fields: [
      name, { name: "company", label: "Company or organization", autoComplete: "organization" }, email,
      { name: "artist", label: "Artist or event", required: true }, { name: "date", label: "Event date", type: "date" }, { name: "location", label: "Event location", required: true },
      { name: "collaboration", label: "Type of collaboration", options: ["Single concert", "Tour", "Festival", "Backstage", "Portraits or promo", "Something else"] },
      { name: "budget", label: "Budget (optional)" },
    ],
  },
  model: {
    label: "Model", message: "Tell me about the project",
    fields: [
      name, { name: "company", label: "Brand or agency", autoComplete: "organization" }, email,
      { name: "project", label: "Project type", options: ["Editorial", "Campaign", "Commercial", "Lookbook or e-commerce", "Show", "Test shoot", "Something else"] },
      { name: "date", label: "Shooting date", type: "date" }, { name: "location", label: "Location", required: true },
      { name: "usage", label: "Usage and campaign details" },
    ],
  },
  other: {
    label: "Both / other", message: "What do you have in mind?",
    fields: [name, { name: "company", label: "Company or organization", autoComplete: "organization" }, email, { name: "date", label: "Date", type: "date" }, { name: "location", label: "Location" }],
  },
};
export const isRole = (v: unknown): v is Role => typeof v === "string" && v in ROLES;
export const MAX_FILES = 5;
export const MAX_FILE_BYTES = 4 * 1024 * 1024;

export function bookingSchema(role: Role) {
  const shape: Record<string, z.ZodType<string>> = {};
  for (const f of ROLES[role].fields) {
    const base = z.string().trim().max(300, "Please keep this shorter.");
    shape[f.name] =
      f.type === "email" ? z.string().trim().max(200).pipe(z.email("Enter an email address like name@example.com."))
      : f.type === "date" ? base.refine((v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v))), "Choose a valid date.")
      : f.options ? base.refine((v) => v === "" || f.options!.includes(v), "Choose one of the options.")
      : f.required ? base.min(1, `${f.label} is needed.`) : base;
  }
  shape.message = z.string().trim().min(10, "A sentence or two is enough, but please write something.").max(5000, "Please keep this under 5000 characters.");
  return z.object(shape) as unknown as z.ZodType<Record<string, string>>;
}
