"use client";

/**
 * Shows rendered email HTML the way an inbox would: in an isolated iframe at
 * the real width (640 for desktop, 375 for a phone), scaled down to fit the
 * space it's given. The frame fills a box whose size the parent fixes, so
 * nothing around it moves while the email loads or changes.
 */
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/admin/ui/cn";

export type PreviewDevice = "desktop" | "phone";
const WIDTH: Record<PreviewDevice, number> = { desktop: 640, phone: 375 };

export function EmailFrame({ html, device = "desktop", title, className }: { html: string; device?: PreviewDevice; title: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const width = WIDTH[device];
  const scale = size ? Math.min(1, size.w / width) : 1;
  const left = size ? Math.max(0, (size.w - width * scale) / 2) : 0;

  return (
    <div ref={box} className={cn("relative overflow-hidden", className)}>
      {size && (
        <iframe
          title={title}
          srcDoc={html}
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          className="absolute top-0 origin-top-left border-0 bg-transparent"
          style={{ left, width, height: size.h / scale, transform: `scale(${scale})` }}
        />
      )}
    </div>
  );
}
