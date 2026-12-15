"use server";

/**
 * Admin server actions. Each one checks editor rights first: server actions are
 * public HTTP endpoints, so the proxy and page guards are not enough on their own.
 * All input is validated again here, whatever the client did.
 */
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { errorState, zodFieldErrors, type FormState } from "@/lib/form-state";
import {
  categoryInputSchema,
  idSchema,
  lookupInputSchema,
  tagInputSchema,
  videoStatusChangeSchema,
} from "@/lib/validation/taxonomy";
import { channelInputSchema, videoInputSchema } from "@/lib/validation/video";
import { checkbox, text, toErrorState } from "@/server/admin/action-utils";
import * as taxonomy from "@/server/admin/taxonomy";
import * as videos from "@/server/admin/videos";
import { requireEditor } from "@/server/auth/session";
import { getDb } from "@/server/db";

// ---------------------------------------------------------------------------
// Videos
// ---------------------------------------------------------------------------

/** The video form posts its full state as JSON in `payload` (chapters, tags etc. are dynamic lists). */
export async function saveVideoAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const rawId = text(formData, "videoId");
  const videoId = rawId ? idSchema.safeParse(rawId) : null;
  if (videoId && !videoId.success) return errorState("Invalid video.");
  await requireEditor(videoId ? `/admin/videos/${videoId.data}` : "/admin/videos/new");

  let payload: unknown;
  try {
    payload = JSON.parse(text(formData, "payload"));
  } catch {
    return errorState("The form could not be read. Reload the page and try again.");
  }
  const parsed = videoInputSchema.safeParse(payload);
  if (!parsed.success) {
    return errorState("Please fix the highlighted fields.", zodFieldErrors(parsed.error));
  }

  let id: string;
  try {
    id = await videos.saveVideo(getDb(), parsed.data, videoId?.data);
  } catch (error) {
    return toErrorState(error);
  }
  redirect(`/admin/videos/${id}?saved=1`);
}

export async function changeVideoStatusAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireEditor();
  const parsed = videoStatusChangeSchema.safeParse({
    videoId: text(formData, "videoId"),
    status: text(formData, "status"),
  });
  if (!parsed.success) return errorState("Invalid status change.");
  try {
    await videos.setVideoStatus(getDb(), parsed.data.videoId, parsed.data.status);
  } catch (error) {
    return toErrorState(error);
  }
  refresh();
  return { status: "success", message: "Status updated." };
}

export async function markReviewedAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireEditor();
  const id = idSchema.safeParse(text(formData, "videoId"));
  if (!id.success) return errorState("Invalid video.");
  try {
    await videos.markVideoReviewed(getDb(), id.data);
  } catch (error) {
    return toErrorState(error);
  }
  refresh();
  return { status: "success", message: "Marked as reviewed today." };
}

// ---------------------------------------------------------------------------
// Channels
// ---------------------------------------------------------------------------

function readChannel(formData: FormData) {
  return channelInputSchema.safeParse({
    name: text(formData, "name"),
    channelUrl: text(formData, "channelUrl"),
    youtubeChannelId: text(formData, "youtubeChannelId"),
    description: text(formData, "description"),
  });
}

export async function createChannelAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireEditor("/admin/channels");
  const parsed = readChannel(formData);
  if (!parsed.success) return errorState("Please fix the highlighted fields.", zodFieldErrors(parsed.error));
  try {
    await taxonomy.createChannel(getDb(), parsed.data);
  } catch (error) {
    return toErrorState(error);
  }
  refresh();
  return { status: "success", message: `Added “${parsed.data.name}”.` };
}

export async function updateChannelAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireEditor("/admin/channels");
  const id = idSchema.safeParse(text(formData, "id"));
  const parsed = readChannel(formData);
  if (!id.success) return errorState("Invalid channel.");
  if (!parsed.success) return errorState("Please fix the highlighted fields.", zodFieldErrors(parsed.error));
  try {
    if (text(formData, "intent") === "delete") {
      await taxonomy.deleteChannel(getDb(), id.data);
    } else {
      await taxonomy.updateChannel(getDb(), id.data, parsed.data);
    }
  } catch (error) {
    return toErrorState(error);
  }
  refresh();
  return { status: "success", message: "Saved." };
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

function readCategory(formData: FormData) {
  return categoryInputSchema.safeParse({
    name: text(formData, "name"),
    description: text(formData, "description"),
    groupKey: text(formData, "groupKey"),
    sortOrder: text(formData, "sortOrder"),
    isActive: checkbox(formData, "isActive"),
  });
}

export async function saveCategoryAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireEditor("/admin/taxonomy");
  const parsed = readCategory(formData);
  if (!parsed.success) return errorState("Please fix the highlighted fields.", zodFieldErrors(parsed.error));
  const rawId = text(formData, "id");
  try {
    if (rawId) {
      const id = idSchema.parse(rawId);
      await taxonomy.updateCategory(getDb(), id, parsed.data);
    } else {
      await taxonomy.createCategory(getDb(), parsed.data);
    }
  } catch (error) {
    return toErrorState(error);
  }
  refresh();
  return { status: "success", message: rawId ? "Saved." : `Added “${parsed.data.name}”.` };
}

// ---------------------------------------------------------------------------
// Tags, DAWs and plugins
// ---------------------------------------------------------------------------

export async function saveTagAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireEditor("/admin/taxonomy");
  const rawId = text(formData, "id");
  try {
    if (rawId && text(formData, "intent") === "delete") {
      await taxonomy.deleteTag(getDb(), idSchema.parse(rawId));
    } else {
      const parsed = tagInputSchema.safeParse({
        name: text(formData, "name"),
        description: text(formData, "description"),
      });
      if (!parsed.success) return errorState("Please fix the highlighted fields.", zodFieldErrors(parsed.error));
      if (rawId) await taxonomy.updateTag(getDb(), idSchema.parse(rawId), parsed.data);
      else await taxonomy.createTag(getDb(), parsed.data);
    }
  } catch (error) {
    return toErrorState(error);
  }
  refresh();
  return { status: "success", message: "Saved." };
}

export async function saveLookupAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireEditor("/admin/taxonomy");
  const kind = text(formData, "kind");
  if (kind !== "daw" && kind !== "plugin") return errorState("Invalid list.");
  const rawId = text(formData, "id");
  try {
    if (rawId && text(formData, "intent") === "delete") {
      await taxonomy.deleteLookup(getDb(), kind, idSchema.parse(rawId));
    } else {
      const parsed = lookupInputSchema.safeParse({
        name: text(formData, "name"),
        sortOrder: text(formData, "sortOrder"),
      });
      if (!parsed.success) return errorState("Please fix the highlighted fields.", zodFieldErrors(parsed.error));
      if (rawId) await taxonomy.updateLookup(getDb(), kind, idSchema.parse(rawId), parsed.data);
      else await taxonomy.createLookup(getDb(), kind, parsed.data);
    }
  } catch (error) {
    return toErrorState(error);
  }
  refresh();
  return { status: "success", message: "Saved." };
}
