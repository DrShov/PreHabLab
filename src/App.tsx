import {
  Manrope_400Regular,
  Manrope_600SemiBold,
  Manrope_700Bold,
  useFonts as useManropeFonts,
} from "@expo-google-fonts/manrope";
import {
  SchibstedGrotesk_700Bold,
  useFonts as useSchibstedGroteskFonts,
} from "@expo-google-fonts/schibsted-grotesk";
import { NavigationContainer } from "@react-navigation/native";
import { StatusBar } from "react-native";
import { Provider } from "react-redux";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { store } from "@/app/store";
import { RootNavigator } from "@/navigation/RootNavigator";
import { colors, navigationTheme } from "@/theme";

export default function App() {
  const [manropeLoaded, manropeError] = useManropeFonts({
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });
  const [schibstedGroteskLoaded, schibstedGroteskError] =
    useSchibstedGroteskFonts({
      SchibstedGrotesk_700Bold,
    });
  const fontsAreLoading =
    (!manropeLoaded && !manropeError) ||
    (!schibstedGroteskLoaded && !schibstedGroteskError);

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <StatusBar
          barStyle="dark-content"
          backgroundColor={colors.canvasStart}
        />
        <NavigationContainer theme={navigationTheme}>
          <RootNavigator fontsAreLoading={fontsAreLoading} />
        </NavigationContainer>
      </SafeAreaProvider>
    </Provider>
  );
}
