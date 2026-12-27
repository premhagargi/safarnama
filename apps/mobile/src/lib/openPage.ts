import * as WebBrowser from "expo-web-browser";
import { toast } from "~/ui/toast";
import { report } from "./report";
import { sitePage } from "./site";

/** Opens a web page over the app. When the phone can't, the guest is told instead of nothing happening. */
export async function openUrl(url: string) {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch (e) {
    report(e, { where: "openUrl" });
    toast("We couldn’t open that page. Check your connection and try again.");
  }
}

/** A page on the site, like the terms. */
export const openPage = (path: string) => openUrl(sitePage(path));
