import { formatDateTime } from "@/lib/admin/ui/format";
import { cn } from "@/lib/admin/ui/cn";
import { Icon } from "@/components/admin/ui/Icon";
import type { TicketMessage } from "./types";

function senderLabel(msg: TicketMessage, customerName: string): string {
  if (msg.senderRole === "CONCIERGE") return msg.senderName ? `${msg.senderName} · Team` : "Team";
  if (msg.senderRole === "SYSTEM") return "System";
  return msg.senderName || customerName;
}

/** The ticket thread: customer on the left, team on the right, internal notes in amber, system events inline. */
export function TicketConversation({ messages, customerName }: { messages: TicketMessage[]; customerName: string }) {
  if (messages.length === 0) {
    return <p className="text-[13px] text-stone-500">No messages yet.</p>;
  }
  return (
    <ol className="space-y-3">
      {messages.map((msg) => {
        if (msg.senderRole === "SYSTEM" && !msg.isInternalNote) {
          return (
            <li key={msg.id} className="flex items-center gap-2 px-1 text-xs text-stone-500">
              <span className="h-px flex-1 bg-stone-200" aria-hidden="true" />
              <span>{msg.message}</span>
              <time dateTime={msg.createdAt} className="text-stone-400">
                {formatDateTime(msg.createdAt)}
              </time>
              <span className="h-px flex-1 bg-stone-200" aria-hidden="true" />
            </li>
          );
        }
        const fromTeam = msg.senderRole !== "CUSTOMER";
        return (
          <li key={msg.id} className={cn("flex", fromTeam ? "justify-end pl-8" : "pr-8")}>
            <article
              className={cn(
                "w-full rounded-xl border px-3.5 py-2.5",
                msg.isInternalNote
                  ? "border-amber-200 bg-amber-50"
                  : fromTeam
                    ? "border-stone-200 bg-stone-50"
                    : "border-stone-200 bg-white"
              )}
            >
              <header className="mb-1 flex items-center justify-between gap-3 text-xs">
                <span className={cn("flex items-center gap-1.5 font-medium", msg.isInternalNote ? "text-amber-900" : "text-stone-700")}>
                  {msg.isInternalNote && <Icon name="lock" size={12} />}
                  {msg.isInternalNote ? `Internal note · ${msg.senderName || "Team"}` : senderLabel(msg, customerName)}
                </span>
                <time dateTime={msg.createdAt} className="shrink-0 text-stone-400">
                  {formatDateTime(msg.createdAt)}
                </time>
              </header>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-stone-800">{msg.message}</p>
            </article>
          </li>
        );
      })}
    </ol>
  );
}
