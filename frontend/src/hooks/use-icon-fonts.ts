// Prewarms the Ionicons glyph font before any <Ionicons> mounts.
// @react-native-vector-icons/ionicons ships the .ttf; registering it via
// expo-font under the family the component queries ("Ionicons") guarantees
// glyphs render in Expo Go (Android) and the web preview, where the vendor
// font would otherwise not be registered in time.
// Usage: const [loaded, error] = useIconFonts();

import { useFonts } from "expo-font";

export const useIconFonts = (): readonly [boolean, Error | null] =>
  useFonts({
    Ionicons: require("@react-native-vector-icons/ionicons/fonts/Ionicons.ttf"),
  });
