from flask import Flask, request, jsonify
import pandas as pd
from math import radians, cos, sin, asin, sqrt
from sklearn.preprocessing import LabelEncoder
from sklearn.ensemble import RandomForestClassifier

app = Flask(__name__)

@app.route("/")
def home():
    return "Restaurant Recommendation API is running"

# ---------------- LOAD DATA ----------------
df = pd.read_csv("zomato.csv", encoding="latin1")

df = df[
    [
        'Restaurant Name',
        'Address',
        'City',
        'Latitude',
        'Longitude',
        'Cuisines',
        'Average Cost for two',
        'Aggregate rating',
        'Votes',
        'Has Online delivery',
        'Has Table booking'
    ]
].dropna()

# ---------------- CLEAN DATA ----------------
df = df[df['Aggregate rating'] > 0]

df['City_clean'] = df['City'].str.lower().str.strip()
df['Cuisines_clean'] = df['Cuisines'].str.lower().str.strip()

df['Has Online delivery'] = df['Has Online delivery'].map({'Yes': 1, 'No': 0})
df['Has Table booking'] = df['Has Table booking'].map({'Yes': 1, 'No': 0})

# ---------------- RATING CATEGORY ----------------
def rating_category(r):
    if r >= 4.2:
        return "Excellent"
    elif r >= 3.5:
        return "Good"
    else:
        return "Decent"

df['Predicted_Rating'] = df['Aggregate rating'].apply(rating_category)

rating_order = {"Excellent": 3, "Good": 2, "Decent": 1}
df['Rating_Score'] = df['Predicted_Rating'].map(rating_order)

# ---------------- DISTANCE FUNCTION ----------------
def haversine(lat1, lon1, lat2, lon2):
    lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
    c = 2 * asin(sqrt(a))
    return 6371 * c  # km

# ---------------- API ENDPOINT ----------------
@app.route("/recommend", methods=["POST"])
def recommend():
    data = request.json

    user_lat = float(data.get("latitude"))
    user_lon = float(data.get("longitude"))
    budget = int(data.get("budget"))
    cuisine = data.get("cuisine", "").lower().strip()

    # Calculate distance for all restaurants
    df['Distance_km'] = df.apply(
        lambda r: haversine(
            user_lat,
            user_lon,
            r['Latitude'],
            r['Longitude']
        ),
        axis=1
    )

    # 🔹 Increase radius to 25 km (important)
    filtered = df[
        (df['Distance_km'] <= 25) &
        (df['Average Cost for two'] <= budget)
    ]

    # 🔹 Robust cuisine match (NO regex issues)
    if cuisine:
        filtered = filtered[
            filtered['Cuisines_clean'].apply(
                lambda x: cuisine in x
            )
        ]

    if filtered.empty:
        # fallback: show nearest restaurants anyway
        filtered = df.sort_values("Distance_km").head(10)

    # 🔹 Sort properly
    filtered = filtered.sort_values(
        by=['Rating_Score', 'Distance_km', 'Votes'],
        ascending=[False, True, False]
    )

    return jsonify(
        filtered[
            [
                'Restaurant Name',
                'Address',
                'City',
                'Cuisines',
                'Average Cost for two',
                'Predicted_Rating',
                'Distance_km',
                'Latitude',
                'Longitude'
            ]
        ].head(20).to_dict(orient="records")
    )

# ---------------- RUN SERVER ----------------
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
