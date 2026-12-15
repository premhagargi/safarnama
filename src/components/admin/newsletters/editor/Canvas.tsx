"use client";

/**
 * The writing surface: blocks on a sheet that matches the email's column.
 *
 * Reordering:
 * - Drag the grip. The block follows the pointer; the others slide aside to
 *   show where it will land. On release the new order is committed in the
 *   same frame the transforms are cleared, so nothing jumps.
 * - Near the top or bottom of the window the page scrolls while dragging.
 * - Keyboard: focus the grip and press the up or down arrow. The new
 *   position is announced.
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/admin/ui/cn";
import { emptyBlock, newBlockId, type BlockType, type NewsletterBlock } from "@/lib/newsletter/blocks";
import { Icon, type AdminIconName } from "@/components/admin/ui/Icon";
import { ButtonEditor, DividerEditor, HeadingEditor, ImageEditor, TextEditor, TripEditor } from "./BlockEditors";
import { insertAt, wrapSelection } from "./fields";

const ADDABLE: Array<{ type: BlockType; label: string; icon: AdminIconName }> = [
  { type: "heading", label: "Heading", icon: "heading" },
  { type: "text", label: "Text", icon: "text" },
  { type: "image", label: "Photo", icon: "image" },
  { type: "button", label: "Button", icon: "button" },
  { type: "trip", label: "Trip", icon: "compass" },
  { type: "divider", label: "Divider", icon: "divider" },
];
const TYPE_LABEL: Record<BlockType, string> = { heading: "Heading", text: "Text", image: "Photo", button: "Button", trip: "Trip", divider: "Divider" };

type Issue = { blockId?: string; message: string };

export function Canvas({
  blocks,
  setBlocks,
  onPickImage,
  uploadsReady,
  issues,
  readOnly,
}: {
  blocks: NewsletterBlock[];
  setBlocks: (fn: (b: NewsletterBlock[]) => NewsletterBlock[]) => void;
  onPickImage: (blockId: string) => void;
  uploadsReady: boolean;
  issues: Issue[];
  readOnly?: boolean;
}) {
  const items = useRef(new Map<string, HTMLDivElement>());
  const texts = useRef(new Map<string, HTMLTextAreaElement | null>());
  const [announce, setAnnounce] = useState("");
  // Where focus should land after the next change to the list (add, move, delete).
  const focusNext = useRef<{ id: string; target: "grip" | "field" } | null>(null);
  const [inserting, setInserting] = useState<number | null>(null);

  useEffect(() => {
    const next = focusNext.current;
    if (!next) return;
    focusNext.current = null;
    const el = items.current.get(next.id);
    const target =
      next.target === "grip"
        ? el?.querySelector<HTMLElement>("[data-grip]")
        : el?.querySelector<HTMLElement>("textarea, input, select, button:not([data-grip])") ?? el;
    target?.focus({ preventScroll: false });
  }, [blocks]);

  const patch = useCallback(
    (id: string, p: Partial<NewsletterBlock>) => setBlocks((bs) => bs.map((b) => (b.id === id ? ({ ...b, ...p } as NewsletterBlock) : b))),
    [setBlocks]
  );

  const move = useCallback(
    (from: number, to: number, viaKeyboard = false) => {
      if (to < 0 || to >= blocks.length || from === to) return;
      const id = blocks[from].id;
      setBlocks((bs) => {
        const next = bs.slice();
        const [it] = next.splice(from, 1);
        next.splice(to, 0, it);
        return next;
      });
      setAnnounce(`${TYPE_LABEL[blocks[from].type]} moved to position ${to + 1} of ${blocks.length}`);
      if (viaKeyboard) focusNext.current = { id, target: "grip" };
    },
    [blocks, setBlocks]
  );

  const add = (type: BlockType, at: number) => {
    const b = emptyBlock(type);
    setBlocks((bs) => [...bs.slice(0, at), b, ...bs.slice(at)]);
    setInserting(null);
    focusNext.current = { id: b.id, target: "field" };
    if (type === "image") onPickImage(b.id);
  };

  const duplicate = (i: number) => {
    const copy = { ...blocks[i], id: newBlockId() } as NewsletterBlock;
    setBlocks((bs) => [...bs.slice(0, i + 1), copy, ...bs.slice(i + 1)]);
    focusNext.current = { id: copy.id, target: "field" };
  };

  const remove = (i: number) => {
    const neighbour = blocks[i + 1] ?? blocks[i - 1];
    setBlocks((bs) => bs.filter((_, j) => j !== i));
    setAnnounce(`${TYPE_LABEL[blocks[i].type]} removed`);
    if (neighbour) focusNext.current = { id: neighbour.id, target: "grip" };
  };

  /* ── Pointer drag ─────────────────────────────────────────────────── */
  const drag = useRef<{
    index: number;
    pointerId: number;
    startY: number;
    startScroll: number;
    lastY: number;
    tops: number[];
    heights: number[];
    shift: number;
    target: number;
    raf: number;
  } | null>(null);

  const layout = useCallback(() => {
    const d = drag.current;
    if (!d) return;
    const dy = d.lastY - d.startY + (window.scrollY - d.startScroll);
    const centre = d.tops[d.index] + d.heights[d.index] / 2 + dy;
    let target = d.index;
    blocks.forEach((b, j) => {
      const el = items.current.get(b.id);
      if (!el) return;
      if (j === d.index) {
        el.style.transform = `translate3d(0, ${dy}px, 0)`;
        return;
      }
      const mid = d.tops[j] + d.heights[j] / 2;
      let offset = 0;
      if (j < d.index && centre < mid) {
        offset = d.shift;
        target = Math.min(target, j);
      } else if (j > d.index && centre > mid) {
        offset = -d.shift;
        target = Math.max(target, j);
      }
      el.style.transform = offset ? `translate3d(0, ${offset}px, 0)` : "";
    });
    d.target = target;
  }, [blocks]);

  const autoScroll = useCallback(() => {
    const step = () => {
    const d = drag.current;
    if (!d) return;
    const edge = 72;
    const v = d.lastY < edge ? -Math.ceil((edge - d.lastY) / 6) : d.lastY > window.innerHeight - edge ? Math.ceil((d.lastY - (window.innerHeight - edge)) / 6) : 0;
    if (v) {
      window.scrollBy(0, v);
      layout();
    }
    d.raf = requestAnimationFrame(step);
    };
    step();
  }, [layout]);

  const onGripDown = (e: ReactPointerEvent<HTMLButtonElement>, index: number) => {
    if (readOnly || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rects = blocks.map((b) => items.current.get(b.id)!.getBoundingClientRect());
    const scroll = window.scrollY;
    const gap = rects.length > 1 ? rects[1].top - rects[0].bottom : 0;
    drag.current = {
      index,
      pointerId: e.pointerId,
      startY: e.clientY,
      startScroll: scroll,
      lastY: e.clientY,
      tops: rects.map((r) => r.top + scroll),
      heights: rects.map((r) => r.height),
      shift: rects[index].height + gap,
      target: index,
      raf: 0,
    };
    blocks.forEach((b, j) => {
      const el = items.current.get(b.id)!;
      el.style.transition = j === index ? "none" : "transform 220ms var(--ease-emphasis, cubic-bezier(.2,.8,.2,1))";
      if (j === index) el.dataset.dragging = "true";
    });
    autoScroll();
  };

  const onGripMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    d.lastY = e.clientY;
    layout();
  };

  const endDrag = (commit: boolean) => {
    const d = drag.current;
    if (!d) return;
    cancelAnimationFrame(d.raf);
    drag.current = null;
    const els = blocks.map((b) => items.current.get(b.id)).filter(Boolean) as HTMLDivElement[];
    els.forEach((el) => {
      el.style.transition = "none";
      el.style.transform = "";
      delete el.dataset.dragging;
    });
    if (commit && d.target !== d.index) flushSync(() => move(d.index, d.target));
    requestAnimationFrame(() => els.forEach((el) => (el.style.transition = "")));
  };

  /* ── Text formatting (acts on the focused paragraph) ──────────────── */
  const format = (id: string, kind: "bold" | "italic" | "link" | "name") => {
    const el = texts.current.get(id);
    if (!el) return;
    let r: { value: string; start: number; end: number };
    if (kind === "bold") r = wrapSelection(el, "**", "**", "bold text");
    else if (kind === "italic") r = wrapSelection(el, "*", "*", "italic text");
    else if (kind === "name") r = insertAt(el, "{{first_name}}");
    else {
      const w = wrapSelection(el, "[", "](https://)", "link text");
      const urlStart = w.end + 2;
      r = { value: w.value, start: urlStart, end: urlStart + "https://".length };
    }
    patch(id, { text: r.value } as Partial<NewsletterBlock>);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(r.start, r.end);
    });
  };

  if (blocks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 px-6 py-12 text-center">
        <p className="text-[15px] font-medium text-stone-800">This letter is empty</p>
        <p className="mt-1 text-[13px] text-stone-500">Start with a heading, or drop in a trip.</p>
        <AddRow onAdd={(t) => add(t, 0)} className="mt-5 justify-center" />
      </div>
    );
  }

  return (
    <div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      <ol className="flex flex-col gap-1" aria-label="Blocks">
        {blocks.map((b, i) => {
          const issue = issues.find((x) => x.blockId === b.id);
          return (
            <li data-block-id={b.id}
              key={b.id}
              ref={(el) => {
                if (el) items.current.set(b.id, el as unknown as HTMLDivElement);
                else items.current.delete(b.id);
              }}
              className="oxd-block group/block relative rounded-lg data-[dragging=true]:z-20"
            >
              <InsertGap open={inserting === i} onOpen={() => setInserting(i)} onClose={() => setInserting(null)} onAdd={(t) => add(t, i)} disabled={readOnly} />
              <div
                tabIndex={b.type === "divider" ? 0 : -1}
                className={cn(
                  "relative rounded-lg px-3 py-2 outline-none transition-[box-shadow,background-color] duration-quick sm:pl-9",
                  "focus-within:bg-white focus-within:shadow-[0_0_0_1px_var(--color-stone-300)] hover:shadow-[0_0_0_1px_var(--color-stone-200)]",
                  "group-data-[dragging=true]/block:bg-white group-data-[dragging=true]/block:shadow-[0_12px_32px_-8px_rgb(28_25_23/0.25),0_0_0_1px_var(--color-stone-300)]",
                  issue && "shadow-[0_0_0_1.5px_rgb(220_38_38)]"
                )}
              >
                {!readOnly && (
                  <button
                    type="button"
                    data-grip
                    aria-label={`Move ${TYPE_LABEL[b.type].toLowerCase()} block, position ${i + 1} of ${blocks.length}. Use arrow keys.`}
                    onPointerDown={(e) => onGripDown(e, i)}
                    onPointerMove={onGripMove}
                    onPointerUp={() => endDrag(true)}
                    onPointerCancel={() => endDrag(false)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                        e.preventDefault();
                        move(i, e.key === "ArrowUp" ? i - 1 : i + 1, true);
                      }
                    }}
                    className="absolute left-1 top-2 hidden h-7 w-6 cursor-grab touch-none place-items-center rounded text-stone-500 opacity-0 transition-opacity duration-quick hover:bg-stone-100 hover:text-stone-700 focus-visible:opacity-100 active:cursor-grabbing group-focus-within/block:opacity-100 group-hover/block:opacity-100 sm:grid"
                  >
                    <Icon name="grip" size={16} />
                  </button>
                )}

                {!readOnly && (
                  <Toolbar>
                    {b.type === "text" && (
                      <>
                        <Tool icon="bold" label="Bold" onClick={() => format(b.id, "bold")} />
                        <Tool icon="italic" label="Italic" onClick={() => format(b.id, "italic")} />
                        <Tool icon="link" label="Link" onClick={() => format(b.id, "link")} />
                        <Tool icon="user" label="Insert first name" onClick={() => format(b.id, "name")} />
                        <Sep />
                      </>
                    )}
                    {b.type === "heading" && (
                      <>
                        <Toggle on={b.size === "large"} label="Large" onClick={() => patch(b.id, { size: "large" } as Partial<NewsletterBlock>)} />
                        <Toggle on={b.size === "small"} label="Small" onClick={() => patch(b.id, { size: "small" } as Partial<NewsletterBlock>)} />
                        <Tool icon="user" label="Insert first name" onClick={() => patch(b.id, { text: `${b.text}{{first_name}}` } as Partial<NewsletterBlock>)} />
                        <Sep />
                      </>
                    )}
                    {b.type === "button" && (
                      <>
                        <Toggle on={b.tone === "solid"} label="Solid" onClick={() => patch(b.id, { tone: "solid" } as Partial<NewsletterBlock>)} />
                        <Toggle on={b.tone === "outline"} label="Outline" onClick={() => patch(b.id, { tone: "outline" } as Partial<NewsletterBlock>)} />
                        <Tool icon="alignLeft" label="Align left" pressed={b.align === "left"} onClick={() => patch(b.id, { align: "left" } as Partial<NewsletterBlock>)} />
                        <Tool icon="alignCenter" label="Centre" pressed={b.align === "center"} onClick={() => patch(b.id, { align: "center" } as Partial<NewsletterBlock>)} />
                        <Sep />
                      </>
                    )}
                    <Tool icon="arrowUp" label="Move up" disabled={i === 0} onClick={() => move(i, i - 1)} className="sm:hidden" />
                    <Tool icon="arrowDown" label="Move down" disabled={i === blocks.length - 1} onClick={() => move(i, i + 1)} className="sm:hidden" />
                    <Tool icon="plus" label="Add a block below" onClick={() => setInserting(i + 1)} />
                    <Tool icon="copy" label="Duplicate" onClick={() => duplicate(i)} />
                    <Tool icon="trash" label="Delete" tone="danger" onClick={() => remove(i)} />
                  </Toolbar>
                )}

                <fieldset disabled={readOnly} className="min-w-0">
                  {b.type === "heading" && <HeadingEditor block={b} onChange={(p) => patch(b.id, p)} textRef={{ current: null }} />}
                  {b.type === "text" && (
                    <TextEditor
                      block={b}
                      onChange={(p) => patch(b.id, p)}
                      textRef={{
                        get current() {
                          return texts.current.get(b.id) ?? null;
                        },
                        set current(el: HTMLTextAreaElement | null) {
                          texts.current.set(b.id, el);
                        },
                      }}
                    />
                  )}
                  {b.type === "image" && <ImageEditor block={b} onChange={(p) => patch(b.id, p)} onPick={() => onPickImage(b.id)} uploadsReady={uploadsReady} />}
                  {b.type === "button" && <ButtonEditor block={b} onChange={(p) => patch(b.id, p)} />}
                  {b.type === "trip" && <TripEditor block={b} onChange={(p) => patch(b.id, p)} />}
                  {b.type === "divider" && <DividerEditor />}
                </fieldset>

                {issue && <p className="mt-1.5 text-xs font-medium text-red-700">{issue.message}</p>}
              </div>
            </li>
          );
        })}
      </ol>

      {!readOnly && (
        <div className="mt-4 border-t border-stone-200 pt-4">
          <p className="mb-2 text-xs font-medium text-stone-500">Add to the end</p>
          <AddRow onAdd={(t) => add(t, blocks.length)} />
        </div>
      )}
    </div>
  );
}

/* ── Small parts ─────────────────────────────────────────────────────── */

function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div
      role="toolbar"
      aria-label="Block tools"
      onMouseDown={(e) => e.preventDefault()}
      className="pointer-events-none absolute -top-4 right-2 z-10 flex items-center gap-0.5 rounded-lg border border-stone-200 bg-white p-0.5 opacity-0 shadow-sm transition-opacity duration-quick group-focus-within/block:pointer-events-auto group-focus-within/block:opacity-100 [@media(hover:hover)]:group-hover/block:pointer-events-auto [@media(hover:hover)]:group-hover/block:opacity-100"
    >
      {children}
    </div>
  );
}

function Tool({
  icon,
  label,
  onClick,
  disabled,
  pressed,
  tone,
  className,
}: {
  icon: AdminIconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  tone?: "danger";
  className?: string;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid h-7 w-7 place-items-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-35",
        pressed ? "bg-stone-900 text-white" : tone === "danger" ? "text-stone-600 hover:bg-red-50 hover:text-red-700" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900",
        className
      )}
    >
      <Icon name={icon} size={15} />
    </button>
  );
}

function Toggle({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn("h-7 rounded-md px-2 text-xs font-medium transition-colors", on ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-100")}
    >
      {label}
    </button>
  );
}

const Sep = () => <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-stone-200" />;

function AddRow({ onAdd, className }: { onAdd: (t: BlockType) => void; className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)} role="group" aria-label="Add a block">
      {ADDABLE.map((a) => (
        <button
          key={a.type}
          type="button"
          onClick={() => onAdd(a.type)}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 text-[13px] font-medium text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900"
        >
          <Icon name={a.icon} size={14} />
          {a.label}
        </button>
      ))}
    </div>
  );
}

/** The thin gap above each block. Its + appears on hover or focus; the space is always there, so nothing moves. */
function InsertGap({ open, onOpen, onClose, onAdd, disabled }: { open: boolean; onOpen: () => void; onClose: () => void; onAdd: (t: BlockType) => void; disabled?: boolean }) {
  if (disabled) return null;
  return (
    <div className="group/gap absolute -top-1.5 left-0 right-0 z-[5] h-3">
      <button
        type="button"
        aria-label="Add a block here"
        aria-expanded={open}
        onClick={open ? onClose : onOpen}
        className="absolute left-1/2 top-1/2 grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-stone-300 bg-white text-stone-600 opacity-0 shadow-sm transition-opacity duration-quick focus-visible:opacity-100 [@media(hover:hover)]:group-hover/gap:opacity-100 aria-expanded:opacity-100"
      >
        <Icon name="plus" size={12} />
      </button>
      {open && (
        <div
          className="oxd-pop-in absolute left-1/2 top-4 z-30 w-[min(22rem,calc(100vw-3rem))] -translate-x-1/2 rounded-xl border border-stone-200 bg-white p-2 shadow-lg"
          onKeyDown={(e) => e.key === "Escape" && onClose()}
        >
          <AddRow onAdd={onAdd} />
        </div>
      )}
    </div>
  );
}
