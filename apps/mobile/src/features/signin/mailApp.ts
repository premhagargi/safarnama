/** Opens the guest's mail, in the app it most likely landed in. */
import * as IntentLauncher from "expo-intent-launcher";
import * as Linking from "expo-linking";
import { Platform } from "react-native";
import { toast } from "~/ui/toast";

const APPS = [
  { url: "googlegmail://", fits: /@gmail\.com$/ },
  { url: "ms-outlook://", fits: /@(outlook|hotmail|live|msn)\./ },
  { url: "ymail://", fits: /@yahoo\./ },
];

export const canOpenMail = Platform.OS !== "web";

export async function openMail(email: string) {
  try {
    if (Platform.OS === "android") {
      await IntentLauncher.startActivityAsync("android.intent.action.MAIN", { category: "android.intent.category.APP_EMAIL", flags: 0x10000000 });
      return;
    }
    const own = APPS.find((a) => a.fits.test(email));
    if (own && (await Linking.canOpenURL(own.url))) await Linking.openURL(own.url);
    else await Linking.openURL("message://");
  } catch {
    toast("We couldn’t open your mail from here. Open it yourself, we’ll wait.");
  }
}
