import { z } from "zod";
import { CATEGORY_GROUP_LABELS, type CategoryGroup } from "../taxonomy/categories";
import { VIDEO_STATUSES } from "../taxonomy/controlled-values";
import { slugify } from "../slug";

/** Validation for editor-managed taxonomy and status actions. Run on the server. */

const name = (max: number) =>
  z
    .string()
    .trim()
    .min(1, { error: "Name is required" })
    .max(max)
    .refine((v) => slugify(v) !== "", { error: "Name needs at least one letter or digit" });

const sortOrder = z.coerce
  .number({ error: "Order must be a number" })
  .int({ error: "Order must be a whole number" })
  .min(0)
  .max(100_000);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

const GROUP_KEYS = Object.keys(CATEGORY_GROUP_LABELS) as [CategoryGroup, ...CategoryGroup[]];

export const categoryInputSchema = z.object({
  name: name(80),
  description: z.string().trim().min(10, { error: "Add a short description (10+ characters)" }).max(400),
  groupKey: z
    .union([z.enum(GROUP_KEYS), z.literal("")])
    .nullish()
    .transform((v) => (v ? v : null)),
  sortOrder,
  isActive: z.boolean(),
});
export type CategoryInput = z.output<typeof categoryInputSchema>;

export const tagInputSchema = z.object({
  name: name(60),
  description: optionalText(300),
});
export type TagInput = z.output<typeof tagInputSchema>;

/** DAWs and plugins. */
export const lookupInputSchema = z.object({
  name: name(60),
  sortOrder,
});
export type LookupInput = z.output<typeof lookupInputSchema>;

export const videoStatusChangeSchema = z.object({
  videoId: z.uuid(),
  status: z.enum(VIDEO_STATUSES),
});

export const idSchema = z.uuid({ error: "Invalid record" });
