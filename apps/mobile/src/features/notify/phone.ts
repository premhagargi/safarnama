/** The phone's own side of notifications. Everything that touches the system is here, so the rest can be tested. */
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Linking from "expo-linking";
import * as Notifications from "expo-notifications";
import { AndroidImportance, AndroidNotificationVisibility, IosAuthorizationStatus } from "expo-notifications";
import { Platform } from "react-native";
import { report } from "~/lib/report";

/** `ask`: never answered. `blocked`: only the phone's settings can change it now. */
export type Allowed = "yes" | "ask" | "blocked";
export interface Later {
  id: string;
  at: Date;
  title: string;
  body: string;
  path: string;
}
export interface Opened {
  path: string;
  /** "mute" when they pressed that button instead of the notification. */
  action: "open" | "mute";
}

/** One channel a kind, so Android's own settings read like ours. `hush` arrives with no sound. */
const CHANNELS: [id: string, name: string, loud: boolean][] = [
  ["bookings", "Your bookings", true],
  ["refunds", "Refunds", true],
  ["documents", "Passports and visas", true],
  ["travel", "Leaving, and each day of the trip", true],
  ["help", "Replies from us", true],
  ["looked", "Trips you looked at", false],
  ["hush", "Replies at night", false],
];

const read = (p: Notifications.NotificationPermissionsStatus): Allowed => (p.granted || p.ios?.status === IosAuthorizationStatus.PROVISIONAL ? "yes" : p.canAskAgain ? "ask" : "blocked");

export const allowed = async (): Promise<Allowed> => read(await Notifications.getPermissionsAsync());

export async function askPhone(): Promise<Allowed> {
  await channels();
  return read(await Notifications.requestPermissionsAsync());
}

export const openPhoneSettings = () => Linking.openSettings();

let made: Promise<unknown> | null = null;
/** Android shows nothing on a channel that doesn't exist, and asks for permission only once one does. */
function channels(): Promise<unknown> {
  made ??= Promise.all([
    ...(Platform.OS === "android"
      ? CHANNELS.map(([id, name, loud]) =>
          Notifications.setNotificationChannelAsync(id, {
            name,
            importance: loud ? AndroidImportance.HIGH : AndroidImportance.LOW,
            // Hidden on a locked screen when the guest hides private things there.
            lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
          })
        )
      : []),
    Notifications.setNotificationCategoryAsync("looked", [
      { identifier: "see", buttonTitle: "See the trip" },
      { identifier: "mute", buttonTitle: "Mute this trip", options: { opensAppToForeground: Platform.OS === "android" } },
    ]),
  ]).catch((e) => {
    made = null;
    report(e, { where: "notify.channels" });
  });
  return made;
}

/** Where to reach this phone. Null on a simulator, or before the app has its Expo project. */
export async function address(): Promise<{ token: string; platform: "ios" | "android" } | null> {
  const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ?? Constants.easConfig?.projectId;
  if (!Device.isDevice || !projectId) return null;
  await channels();
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return { token: data, platform: Platform.OS === "ios" ? "ios" : "android" };
}

/** Replaces every reminder the phone holds with these. */
export async function setReminders(list: Later[]) {
  await channels();
  const held = await Notifications.getAllScheduledNotificationsAsync();
  const wanted = new Set(list.map((l) => l.id));
  await Promise.all(held.filter((h) => !wanted.has(h.identifier)).map((h) => Notifications.cancelScheduledNotificationAsync(h.identifier)));
  for (const l of list) {
    await Notifications.scheduleNotificationAsync({
      identifier: l.id,
      content: { title: l.title, body: l.body, data: { path: l.path, kind: "travel" }, sound: "default" },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: l.at, channelId: "travel" },
    });
  }
}

/** Nothing of one guest's stays on the phone for the next. */
export async function clearPhone() {
  await Promise.all([Notifications.cancelAllScheduledNotificationsAsync(), Notifications.dismissAllNotificationsAsync()]);
}

const pathOf = (n: Notifications.Notification): string => String((n.request.content.data as { path?: unknown } | null)?.path ?? "");
const opened = (r: Notifications.NotificationResponse): Opened => ({ path: pathOf(r.notification), action: r.actionIdentifier === "mute" ? "mute" : "open" });

/** `arrived` while the app is open answers whether to show it. `tapped` also covers the tap that started the app. */
export function listen(on: { arrived: (path: string) => boolean; tapped: (o: Opened) => void }): () => void {
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const show = on.arrived(pathOf(n));
      return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
    },
  });
  const first = Notifications.getLastNotificationResponse();
  if (first) {
    Notifications.clearLastNotificationResponse();
    on.tapped(opened(first));
  }
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    Notifications.clearLastNotificationResponse();
    on.tapped(opened(r));
  });
  return () => sub.remove();
}
