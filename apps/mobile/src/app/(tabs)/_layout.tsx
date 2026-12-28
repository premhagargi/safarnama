import { Tabs } from "expo-router/js-tabs";
import { ACCOUNT, EXPLORE, PLACES } from "~/features/bar/places";
import { TabBar } from "~/features/TabBar";
import { color } from "~/theme/tokens";

/** Every page a guest can put on the bar is a tab. The bar shows the ones they picked, and a page is only built once it's opened. */
export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.surface } }}>
      {[EXPLORE, ...PLACES, ACCOUNT].map((p) => (
        <Tabs.Screen key={p.route} name={p.route} options={{ title: p.title }} />
      ))}
    </Tabs>
  );
}
