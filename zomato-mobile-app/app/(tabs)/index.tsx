import { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import * as Location from "expo-location";
import MapView, { Marker } from "react-native-maps";
import * as Linking from "expo-linking";

type Restaurant = {
  "Restaurant Name": string;
  Address: string;
  City: string;
  Cuisines: string;
  "Average Cost for two": number;
  Predicted_Rating: string;
  Distance_km: number;
  Latitude: number;
  Longitude: number;
};

export default function HomeScreen() {
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [cuisine, setCuisine] = useState("");
  const [budget, setBudget] = useState("");
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(false);

  // 📍 Get user GPS
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      const loc = await Location.getCurrentPositionAsync({});
      setLocation(loc);
    })();
  }, []);

  // 🔍 Fetch restaurants
  const findRestaurants = async () => {
    if (!cuisine || !budget || !location) return;

    setLoading(true);
    try {
      const res = await fetch("http://10.251.110.111:5000/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          cuisine,
          budget: Number(budget),
        }),
      });

      const data = await res.json();
      setRestaurants(data);
    } catch (err) {
      console.log("Network error", err);
    }
    setLoading(false);
  };

  const openRoute = (lat: number, lon: number) => {
    Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={{ flex: 1 }}>
        {/* MAP */}
        {location && (
          <MapView
            style={styles.map}
            region={{
              latitude: location.coords.latitude,
              longitude: location.coords.longitude,
              latitudeDelta: 0.03,
              longitudeDelta: 0.03,
            }}
          >
            {/* User marker */}
            <Marker
              coordinate={{
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
              }}
              title="You are here"
              pinColor="blue"
            />

            {/* Restaurant markers */}
            {restaurants.map((r, i) => (
              <Marker
                key={i}
                coordinate={{
                  latitude: r.Latitude,
                  longitude: r.Longitude,
                }}
                title={r["Restaurant Name"]}
                description={`${r.Predicted_Rating} • ${r.Distance_km.toFixed(
                  2
                )} km`}
              />
            ))}
          </MapView>
        )}

        {/* FORM */}
        <View style={styles.form}>
          <Text style={styles.label}>Cuisine</Text>
          <TextInput
            style={styles.input}
            placeholder="Eg: Chinese"
            value={cuisine}
            onChangeText={setCuisine}
          />

          <Text style={styles.label}>Budget (for two)</Text>
          <TextInput
            style={styles.input}
            placeholder="Eg: 800"
            keyboardType="numeric"
            value={budget}
            onChangeText={setBudget}
          />

          <TouchableOpacity style={styles.button} onPress={findRestaurants}>
            <Text style={styles.buttonText}>
              {loading ? "Searching..." : "Find Restaurants"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* LIST */}
        <FlatList
          data={restaurants}
          keyExtractor={(item, index) => index.toString()}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.name}>{item["Restaurant Name"]}</Text>
              <Text>{item.Address}</Text>
              <Text>🍽 {item.Cuisines}</Text>
              <Text>⭐ {item.Predicted_Rating}</Text>
              <Text>📍 {item.Distance_km.toFixed(2)} km away</Text>

              <TouchableOpacity
                style={styles.routeBtn}
                onPress={() => openRoute(item.Latitude, item.Longitude)}
              >
                <Text style={{ color: "white" }}>Get Route</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  map: { height: 300 },
  form: { padding: 12, backgroundColor: "white" },
  label: { fontWeight: "bold", marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    padding: 10,
    borderRadius: 8,
    marginTop: 5,
  },
  button: {
    backgroundColor: "#e23744",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 12,
  },
  buttonText: { color: "white", fontWeight: "bold" },
  card: {
    backgroundColor: "white",
    margin: 10,
    padding: 12,
    borderRadius: 10,
    elevation: 2,
  },
  name: { fontWeight: "bold", fontSize: 16 },
  routeBtn: {
    marginTop: 8,
    backgroundColor: "#1e90ff",
    padding: 8,
    borderRadius: 8,
    alignItems: "center",
  },
});
