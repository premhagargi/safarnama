"use client";

import { useEffect } from "react";

/**
 * Client component that ensures public/index.html scripts
 * (audio autoplay on mount, invite setup, jump links, etc.)
 * execute properly in Next.js client environment.
 */
export function HomeScriptLoader({ scriptJs }: { scriptJs: string }) {
  useEffect(() => {
    if (!scriptJs) return;

    try {
      const runScripts = new Function(scriptJs);
      runScripts();
    } catch (err) {
      console.warn("[HomeScriptLoader] Error executing page script:", err);
    }
  }, [scriptJs]);

  return null;
}
