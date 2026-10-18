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

    // If script already ran via initial HTML parsing, avoid duplicate execution
    const win = window as unknown as {
      __onexScriptsRan?: boolean;
      __onexAudioController?: { cleanup?: () => void };
    };

    if (win.__onexScriptsRan) {
      return () => {
        win.__onexScriptsRan = false;
        if (typeof win.__onexAudioController?.cleanup === "function") {
          win.__onexAudioController.cleanup();
        }
      };
    }

    try {
      // Execute the scripts extracted from public/index.html
      const runScripts = new Function(scriptJs);
      runScripts();
      win.__onexScriptsRan = true;
    } catch (err) {
      console.warn("[HomeScriptLoader] Error executing page script:", err);
    }

    return () => {
      win.__onexScriptsRan = false;
      if (typeof win.__onexAudioController?.cleanup === "function") {
        win.__onexAudioController.cleanup();
      }
    };
  }, [scriptJs]);

  return null;
}
