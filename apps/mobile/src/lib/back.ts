import { router, type Href } from "expo-router";

/** Back, or to somewhere sensible when a link opened this screen on its own. */
export const goBack = (home: Href) => () => (router.canGoBack() ? router.back() : router.replace(home));
