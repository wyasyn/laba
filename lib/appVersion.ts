import * as Application from "expo-application";
import Constants from "expo-constants";

/**
 * The installed version as "1.0.0 (7)": the version name from app.json and
 * the build number EAS raises on every build. Read from the native app, so
 * it names the exact build on the phone. Web has no build number.
 */
export function appVersionLabel(): string {
  const version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? "1.0.0";
  const build = Application.nativeBuildVersion;
  return build ? `${version} (${build})` : version;
}
