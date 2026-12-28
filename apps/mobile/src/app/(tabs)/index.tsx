import { Redirect } from "expo-router";
import HomeTab from "~/features/home/HomeTab";
import { welcomedStore } from "~/lib/prefs";

export default function Explore() {
  const welcomed = welcomedStore.useValue();
  return welcomed ? <HomeTab /> : <Redirect href="/welcome" />;
}
