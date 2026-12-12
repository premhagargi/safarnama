import { cn } from "@/lib/admin/ui/cn";

function initials(name: string | null, email: string): string {
  const source = name?.trim() || email;
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

export function CustomerAvatar({
  name,
  email,
  size = "md",
}: {
  name: string | null;
  email: string;
  size?: "md" | "lg";
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-stone-100 to-stone-200 font-semibold text-stone-700 ring-1 ring-stone-200",
        size === "lg" ? "h-12 w-12 text-base" : "h-8 w-8 text-xs"
      )}
    >
      {initials(name, email)}
    </span>
  );
}
