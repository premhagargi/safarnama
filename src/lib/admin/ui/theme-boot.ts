/** Shared by the root layout (server) and the CRM theme store (client). Kept free of "use client" so the layout gets the real string. */
export const KEY = "oxd-crm-theme";
export const ATTR = "data-oxd-theme";
export const SYSTEM_DARK = "(prefers-color-scheme: dark)";

/** Runs in <head> before first paint: the saved CRM theme, else the device's setting. */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem("${KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("${SYSTEM_DARK}").matches?"dark":"light";document.documentElement.setAttribute("${ATTR}",t)}catch(e){}})();`;
