import { VIDEO_STATUS_LABELS, type VideoStatus } from "@/lib/taxonomy/controlled-values";

const STYLES: Record<VideoStatus, string> = {
  draft: "border-white/20 text-muted",
  published: "border-accent/50 text-accent",
  needs_review: "border-amber-400/50 text-amber-300",
  unavailable: "border-red-400/50 text-red-300",
  archived: "border-white/10 text-muted/70",
};

/** Status is always written out, never conveyed by colour alone. */
export function StatusBadge({ status }: { status: VideoStatus }) {
  return (
    <span className={`inline-block rounded-full border px-2 py-0.5 text-xs whitespace-nowrap ${STYLES[status]}`}>
      {VIDEO_STATUS_LABELS[status]}
    </span>
  );
}
