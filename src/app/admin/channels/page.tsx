import type { Metadata } from "next";
import { Suspense } from "react";
import { RowField, rowInput } from "@/components/admin/row-fields";
import { ActionForm, SubmitButton } from "@/components/forms";
import { listChannelsAdmin } from "@/server/admin/taxonomy";
import { requireEditor } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { createChannelAction, updateChannelAction } from "../actions";

export const metadata: Metadata = { title: "Channels" };

export default function ChannelsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Channels</h1>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Channels />
      </Suspense>
    </div>
  );
}

function ChannelFields({
  channel,
}: {
  channel?: { name: string; channelUrl: string; youtubeChannelId: string | null; description: string | null };
}) {
  return (
    <>
      <RowField label="Name" className="min-w-48 flex-1">
        <input name="name" defaultValue={channel?.name} required maxLength={200} className={rowInput} />
      </RowField>
      <RowField label="YouTube channel URL" className="min-w-64 flex-[2]">
        <input
          name="channelUrl"
          type="url"
          defaultValue={channel?.channelUrl}
          required
          placeholder="https://www.youtube.com/@…"
          className={rowInput}
        />
      </RowField>
      <RowField label="Channel ID (optional)" className="min-w-56 flex-1">
        <input name="youtubeChannelId" defaultValue={channel?.youtubeChannelId ?? ""} placeholder="UC…" className={rowInput} />
      </RowField>
      <RowField label="Description (optional)" className="basis-full">
        <input name="description" defaultValue={channel?.description ?? ""} maxLength={2000} className={rowInput} />
      </RowField>
    </>
  );
}

async function Channels() {
  await requireEditor("/admin/channels");
  const channels = await listChannelsAdmin(getDb());

  return (
    <div className="space-y-8">
      <section aria-labelledby="add-channel" className="space-y-3 rounded-lg border border-white/8 bg-surface p-4">
        <h2 id="add-channel" className="text-sm font-semibold">
          Add channel
        </h2>
        <ActionForm resetOnSuccess action={createChannelAction} className="flex flex-wrap items-end gap-3">
          <ChannelFields />
          <SubmitButton>Add channel</SubmitButton>
        </ActionForm>
      </section>

      <section aria-labelledby="all-channels" className="space-y-3">
        <h2 id="all-channels" className="text-sm font-semibold">
          {channels.length} channel{channels.length === 1 ? "" : "s"}
        </h2>
        {channels.length === 0 ? <p className="text-sm text-muted">No channels yet.</p> : null}
        <ul className="space-y-3">
          {channels.map((channel) => (
            <li key={channel.id} className="rounded-lg border border-white/8 p-4">
              <ActionForm
                action={updateChannelAction}
                className="flex flex-wrap items-end gap-3"
                confirmDelete={`Delete “${channel.name}”? This cannot be undone.`}
              >
                <input type="hidden" name="id" value={channel.id} />
                <ChannelFields channel={channel} />
                <p className="text-xs text-muted">
                  {channel.videoCount} video{channel.videoCount === 1 ? "" : "s"}
                </p>
                <SubmitButton name="intent" value="save">
                  Save
                </SubmitButton>
                {channel.videoCount === 0 ? (
                  <SubmitButton name="intent" value="delete" variant="danger" pendingLabel="Deleting…">
                    Delete
                  </SubmitButton>
                ) : null}
              </ActionForm>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
