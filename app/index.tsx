import { Redirect } from "expo-router";

/** The app opens straight onto the home tab. */
export default function RootIndex() {
  return <Redirect href="/(tabs)" />;
}
