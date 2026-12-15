"use client";

import { useActionState } from "react";
import { changeVideoStatusAction, markReviewedAction } from "@/app/admin/actions";
import { FormMessage, SubmitButton } from "@/components/forms";
import { IDLE } from "@/lib/form-state";
import type { VideoStatus } from "@/lib/taxonomy/controlled-values";

const ACTIONS: { status: VideoStatus; label: string; variant: "primary" | "secondary" | "danger" }[] = [
  { status: "published", label: "Publish", variant: "primary" },
  { status: "draft", label: "Unpublish (draft)", variant: "secondary" },
  { status: "needs_review", label: "Needs review", variant: "secondary" },
  { status: "unavailable", label: "Mark unavailable", variant: "secondary" },
  { status: "archived", label: "Archive", variant: "danger" },
];

/** Quick editorial actions. Saving the main form is not required for these. */
export function StatusPanel({ videoId, status }: { videoId: string; status: VideoStatus }) {
  const [statusState, statusAction] = useActionState(changeVideoStatusAction, IDLE);
  const [reviewState, reviewAction] = useActionState(markReviewedAction, IDLE);

  return (
    <div className="space-y-3">
      <form action={statusAction} className="flex flex-wrap gap-2">
        <input type="hidden" name="videoId" value={videoId} />
        {ACTIONS.filter((a) => a.status !== status).map((a) => (
          <SubmitButton key={a.status} name="status" value={a.status} variant={a.variant} pendingLabel="Updating…">
            {a.label}
          </SubmitButton>
        ))}
      </form>
      <form action={reviewAction}>
        <input type="hidden" name="videoId" value={videoId} />
        <SubmitButton variant="secondary" pendingLabel="Saving…">
          Mark reviewed today
        </SubmitButton>
      </form>
      <FormMessage state={statusState} />
      <FormMessage state={reviewState} />
    </div>
  );
}
