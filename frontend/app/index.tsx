import { Redirect } from "expo-router";
import { View, ActivityIndicator, StyleSheet, Text } from "react-native";
import { useAuth } from "@/src/context/AuthContext";
import { colors, fonts, type } from "@/src/theme";

export default function Index() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.container} testID="splash-loading">
        <Text style={styles.logo}>I KNOW A GUY</Text>
        <ActivityIndicator color={colors.brand} style={{ marginTop: 16 }} />
      </View>
    );
  }

  if (!user) return <Redirect href="/welcome" />;
  if (!user.role) return <Redirect href="/select-role" />;
  if (!user.terms_accepted) return <Redirect href="/terms" />;
  return <Redirect href="/(tabs)" />;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceInverse, alignItems: "center", justifyContent: "center" },
  logo: { fontFamily: fonts.displayBold, fontSize: type["3xl"], color: colors.brand, letterSpacing: 2 },
});
