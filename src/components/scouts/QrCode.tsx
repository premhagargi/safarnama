"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

/**
 * A real, scannable QR code for a Scout's link, drawn in the browser (no
 * image service, nothing leaves the device). High error-correction so it
 * survives being screenshotted, printed small, or pinned on a noticeboard.
 */
export function QrCode({ value, size = 220, name = "onex-scout-qr" }: { value: string; size?: number; name?: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let off = false;
    QRCode.toDataURL(value, {
      errorCorrectionLevel: "H",
      margin: 2,
      width: size * 3, // render large, display small: crisp on retina
      color: { dark: "#16140f", light: "#fffdf8" },
    }).then((u) => !off && setSrc(u));
    return () => {
      off = true;
    };
  }, [value, size]);

  if (!src) return <div style={{ width: size, height: size }} className="animate-pulse bg-paper-100" aria-hidden />;
  return (
    <div className="grid justify-items-start gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} width={size} height={size} alt={`QR code for ${value}`} className="border border-paper-line" />
      <a href={src} download={`${name}.png`} className="link-arrow !text-[0.75rem]">Download QR</a>
    </div>
  );
}
