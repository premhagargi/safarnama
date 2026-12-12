"use client";

/**
 * The days of an itinerary, one card per day, and the two short lists
 * (included / not included). Everything edits the document in place; the
 * editor's autosave picks the change up.
 */
import { useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/admin/ui/Button";
import { Menu } from "@/components/admin/ui/Menu";
import { Icon } from "@/components/admin/ui/Icon";
import { cn } from "@/lib/admin/ui/cn";
import { ITINERARY_LIMITS, blankDay, newId, type PlanDay, type PlanRow } from "@/lib/itinerary/days";
import type { ItineraryRowKind } from "@/data/types";

const KIND_LABEL: Record<ItineraryRowKind, string> = {
  experience: "Experience",
  logistics: "Getting around",
  meal: "Meal",
  free: "Free time",
};

const move = <T,>(list: T[], from: number, to: number) => {
  if (to < 0 || to >= list.length) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

/** "Thu 15 Jan" for day n of a trip starting on `start` (YYYY-MM-DD). */
export function dayDate(start: string, n: number): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return null;
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

const focusLater = (selector: string) =>
  requestAnimationFrame(() => document.querySelector<HTMLInputElement>(selector)?.focus());

const bare =
  "w-full min-w-0 rounded-md border border-transparent bg-transparent px-2 outline-none transition-colors placeholder:text-stone-400 hover:border-stone-200 focus:border-stone-300 focus:bg-white read-only:hover:border-transparent";

export function PlanEditor({
  plan,
  setPlan,
  startDate,
  readOnly,
  issueFor,
}: {
  plan: PlanDay[];
  setPlan: (fn: (p: PlanDay[]) => PlanDay[]) => void;
  startDate: string;
  readOnly: boolean;
  issueFor: (field: string) => string | undefined;
}) {
  const setDay = (id: string, patch: Partial<PlanDay> | ((d: PlanDay) => Partial<PlanDay>)) =>
    setPlan((p) => p.map((d) => (d.id === id ? { ...d, ...(typeof patch === "function" ? patch(d) : patch) } : d)));

  const removeDay = (index: number) => {
    const removed = plan[index];
    setPlan((p) => p.filter((d) => d.id !== removed.id));
    toast(`Day ${index + 1} removed`, {
      description: removed.title || undefined,
      action: { label: "Undo", onClick: () => setPlan((p) => [...p.slice(0, index), removed, ...p.slice(index)]) },
    });
  };

  const addDay = () => {
    const day = blankDay(plan.length + 1);
    setPlan((p) => [...p, day]);
    focusLater(`[data-day-title="${day.id}"]`);
  };

  return (
    <section aria-label="Days" className="grid gap-3">
      {plan.map((day, i) => (
        <DayCard
          key={day.id}
          day={day}
          index={i}
          count={plan.length}
          date={dayDate(startDate, i)}
          readOnly={readOnly}
          titleIssue={issueFor(`day:${day.id}`)}
          onChange={(patch) => setDay(day.id, patch)}
          onMove={(to) => setPlan((p) => move(p, i, to))}
          onRemove={() => removeDay(i)}
        />
      ))}
      {!readOnly && plan.length < ITINERARY_LIMITS.days && (
        <button
          type="button"
          onClick={addDay}
          className="flex h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 text-[13px] font-medium text-stone-600 transition-colors hover:border-stone-400 hover:bg-white hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson"
        >
          <Icon name="plus" size={14} />
          Add day {plan.length + 1}
        </button>
      )}
    </section>
  );
}

function DayCard({
  day,
  index,
  count,
  date,
  readOnly,
  titleIssue,
  onChange,
  onMove,
  onRemove,
}: {
  day: PlanDay;
  index: number;
  count: number;
  date: string | null;
  readOnly: boolean;
  titleIssue?: string;
  onChange: (patch: Partial<PlanDay> | ((d: PlanDay) => Partial<PlanDay>)) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const last = index === count - 1;
  const setRows = (fn: (rows: PlanRow[]) => PlanRow[]) => onChange((d) => ({ rows: fn(d.rows) }));
  const addRow = () => {
    const row: PlanRow = { id: newId(), time: "", title: "", line: "", kind: "experience" };
    setRows((rows) => [...rows, row]);
    focusLater(`[data-row-title="${row.id}"]`);
  };

  return (
    <article data-day-id={day.id} className="rounded-xl border border-stone-200 bg-white">
      <header className="flex items-start gap-2 px-3 pt-3 sm:px-4">
        <div className="w-16 shrink-0 pt-2">
          <p className="text-[13px] font-semibold text-stone-900">Day {index + 1}</p>
          <p className="oxd-num h-4 text-xs text-stone-500">{date ?? ""}</p>
        </div>
        <div className="min-w-0 flex-1">
          <input
            data-day-title={day.id}
            aria-label={`Day ${index + 1} title`}
            value={day.title}
            readOnly={readOnly}
            maxLength={ITINERARY_LIMITS.dayTitle}
            placeholder="What this day is about"
            aria-invalid={titleIssue ? true : undefined}
            onChange={(e) => onChange({ title: e.target.value })}
            className={cn(bare, "h-9 text-[15px] font-medium text-stone-900", titleIssue && "border-red-300")}
          />
          <p className="h-4 px-2 text-xs font-medium text-red-700">{titleIssue ?? ""}</p>
        </div>
        {!readOnly && (
          <Menu
            label={`Day ${index + 1} actions`}
            actions={[
              { key: "up", label: "Move up", icon: "arrowUp", disabled: index === 0, onSelect: () => onMove(index - 1) },
              { key: "down", label: "Move down", icon: "arrowDown", disabled: last, onSelect: () => onMove(index + 1) },
              { key: "remove", label: "Remove day", icon: "trash", tone: "danger", disabled: count === 1, hint: count === 1 ? "A plan needs one day" : undefined, onSelect: onRemove },
            ]}
          />
        )}
      </header>

      <ol className="grid gap-1 px-3 sm:px-4" aria-label={`Day ${index + 1} plan`}>
        {day.rows.map((row, ri) => (
          <RowEditor
            key={row.id}
            row={row}
            readOnly={readOnly}
            first={ri === 0}
            last={ri === day.rows.length - 1}
            onChange={(patch) => setRows((rows) => rows.map((r) => (r.id === row.id ? { ...r, ...patch } : r)))}
            onMove={(dir) => setRows((rows) => move(rows, ri, ri + dir))}
            onRemove={() => setRows((rows) => rows.filter((r) => r.id !== row.id))}
          />
        ))}
      </ol>

      <footer className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-stone-100 px-3 py-2.5 sm:px-4">
        {!readOnly && day.rows.length < ITINERARY_LIMITS.rowsPerDay ? (
          <Button variant="ghost" size="sm" icon="plus" onClick={addRow}>
            Add a stop
          </Button>
        ) : (
          <span />
        )}
        <label className="ml-auto flex min-w-0 flex-1 basis-56 items-center gap-2 text-xs text-stone-500 sm:max-w-xs">
          <span className="shrink-0">{last ? "Last day" : "Night at"}</span>
          <input
            value={day.stay}
            readOnly={readOnly}
            maxLength={ITINERARY_LIMITS.stay}
            placeholder={last ? "Usually no stay" : "Where they sleep"}
            onChange={(e) => onChange({ stay: e.target.value })}
            className={cn(bare, "h-8 text-[13px] text-stone-800")}
          />
        </label>
      </footer>
    </article>
  );
}

function RowEditor({
  row,
  readOnly,
  first,
  last,
  onChange,
  onMove,
  onRemove,
}: {
  row: PlanRow;
  readOnly: boolean;
  first: boolean;
  last: boolean;
  onChange: (patch: Partial<PlanRow>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <li className="group grid grid-cols-[5.75rem_minmax(0,1fr)_auto] items-start gap-x-2 rounded-lg py-1.5 focus-within:bg-stone-50/70">
      <div className="grid gap-1">
        <input
          type="time"
          aria-label="Time"
          value={row.time}
          readOnly={readOnly}
          onChange={(e) => onChange({ time: e.target.value })}
          className={cn(bare, "oxd-num h-8 px-1.5 text-[13px] text-stone-700")}
        />
        <select
          aria-label="Kind"
          value={row.kind}
          disabled={readOnly}
          onChange={(e) => onChange({ kind: e.target.value as ItineraryRowKind })}
          className={cn(bare, "h-7 cursor-pointer appearance-none px-1.5 text-xs text-stone-500 disabled:cursor-default")}
        >
          {(Object.keys(KIND_LABEL) as ItineraryRowKind[]).map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-0.5">
        <input
          data-row-title={row.id}
          aria-label="What happens"
          value={row.title}
          readOnly={readOnly}
          maxLength={ITINERARY_LIMITS.rowTitle}
          placeholder="What happens"
          onChange={(e) => onChange({ title: e.target.value })}
          className={cn(bare, "h-8 text-[13px] font-medium text-stone-900")}
        />
        <input
          aria-label="Detail for the guest"
          value={row.line}
          readOnly={readOnly}
          maxLength={ITINERARY_LIMITS.rowLine}
          placeholder="A line of detail for the guest"
          onChange={(e) => onChange({ line: e.target.value })}
          className={cn(bare, "h-7 text-[13px] text-stone-600")}
        />
      </div>
      {readOnly ? (
        <span />
      ) : (
        <div className="flex items-center gap-0.5 pt-0.5 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
          <Button variant="ghost" size="sm" icon="arrowUp" aria-label="Move up" disabled={first} onClick={() => onMove(-1)} />
          <Button variant="ghost" size="sm" icon="arrowDown" aria-label="Move down" disabled={last} onClick={() => onMove(1)} />
          <Button variant="ghost" size="sm" icon="close" aria-label="Remove this stop" onClick={onRemove} />
        </div>
      )}
    </li>
  );
}

/** Lines like "Breakfast every day". Enter adds the next line; Backspace on an empty line removes it. */
export function ListEditor({
  label,
  items,
  onChange,
  readOnly,
  placeholder,
}: {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  readOnly: boolean;
  placeholder: string;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const focus = (i: number) => requestAnimationFrame(() => refs.current[i]?.focus());
  const rows = items.length ? items : readOnly ? [] : [""];

  return (
    <section aria-label={label} className="rounded-xl border border-stone-200 bg-white p-3 sm:p-4">
      <h3 className="px-2 text-[13px] font-semibold text-stone-900">{label}</h3>
      {rows.length === 0 && <p className="px-2 pt-2 text-[13px] text-stone-500">Nothing listed.</p>}
      <ul className="mt-1 grid gap-0.5">
        {rows.map((item, i) => (
          <li key={i} className="group flex items-center gap-1">
            <span aria-hidden="true" className="ml-2 h-1 w-1 shrink-0 rounded-full bg-stone-400" />
            <input
              ref={(el) => {
                refs.current[i] = el;
              }}
              aria-label={`${label}, line ${i + 1}`}
              value={item}
              readOnly={readOnly}
              maxLength={ITINERARY_LIMITS.listItem}
              placeholder={i === 0 ? placeholder : ""}
              onChange={(e) => onChange(rows.map((v, j) => (j === i ? e.target.value : v)))}
              onKeyDown={(e) => {
                if (readOnly) return;
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (rows.length >= ITINERARY_LIMITS.listItems) return;
                  onChange([...rows.slice(0, i + 1), "", ...rows.slice(i + 1)]);
                  focus(i + 1);
                } else if (e.key === "Backspace" && item === "" && rows.length > 1) {
                  e.preventDefault();
                  onChange(rows.filter((_, j) => j !== i));
                  focus(Math.max(0, i - 1));
                }
              }}
              className={cn(bare, "h-8 flex-1 text-[13px] text-stone-800")}
            />
            {!readOnly && rows.length > 1 && (
              <span className="transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                <Button variant="ghost" size="sm" icon="close" aria-label={`Remove line ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))} />
              </span>
            )}
          </li>
        ))}
      </ul>
      {!readOnly && rows.length < ITINERARY_LIMITS.listItems && (
        <div className="mt-1">
          <Button
            variant="ghost"
            size="sm"
            icon="plus"
            onClick={() => {
              onChange([...rows, ""]);
              focus(rows.length);
            }}
          >
            Add a line
          </Button>
        </div>
      )}
    </section>
  );
}
