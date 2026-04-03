#!/usr/bin/env python3
"""
WhatsApp Weather Bot for Rotterdam
Fetches daily weather from Open-Meteo and sends it via CallMeBot WhatsApp API.
"""

import os
import sys
import urllib.request
import urllib.parse
import json
from datetime import datetime, date

# ---------------------------------------------------------------------------
# Configuration — set these via environment variables or edit directly below
# ---------------------------------------------------------------------------
PHONE_NUMBER = os.environ.get("WHATSAPP_PHONE", "")   # e.g. "+31612345678"
CALLMEBOT_APIKEY = os.environ.get("CALLMEBOT_APIKEY", "")  # from CallMeBot activation

# Rotterdam coordinates
LATITUDE = 51.9225
LONGITUDE = 4.4792
TIMEZONE = "Europe/Amsterdam"

# ---------------------------------------------------------------------------
# WMO weather code descriptions
# https://open-meteo.com/en/docs#weathervariables
# ---------------------------------------------------------------------------
WMO_CODES = {
    0: "Clear sky",
    1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Foggy", 48: "Icy fog",
    51: "Light drizzle", 53: "Moderate drizzle", 55: "Dense drizzle",
    61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
    71: "Slight snow", 73: "Moderate snow", 75: "Heavy snow",
    77: "Snow grains",
    80: "Slight showers", 81: "Moderate showers", 82: "Violent showers",
    85: "Slight snow showers", 86: "Heavy snow showers",
    95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with heavy hail",
}

WIND_DIRECTIONS = [
    "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
    "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"
]


def degrees_to_compass(degrees: float) -> str:
    index = round(degrees / 22.5) % 16
    return WIND_DIRECTIONS[index]


def beaufort(kmh: float) -> str:
    """Return Beaufort scale description."""
    thresholds = [
        (1,   "Calm"),
        (6,   "Light air"),
        (12,  "Light breeze"),
        (20,  "Gentle breeze"),
        (29,  "Moderate breeze"),
        (39,  "Fresh breeze"),
        (50,  "Strong breeze"),
        (62,  "Near gale"),
        (75,  "Gale"),
        (89,  "Severe gale"),
        (103, "Storm"),
        (117, "Violent storm"),
    ]
    for limit, label in thresholds:
        if kmh < limit:
            return label
    return "Hurricane"


def fetch_weather() -> dict:
    params = urllib.parse.urlencode({
        "latitude": LATITUDE,
        "longitude": LONGITUDE,
        "daily": ",".join([
            "weathercode",
            "temperature_2m_max",
            "temperature_2m_min",
            "apparent_temperature_max",
            "precipitation_sum",
            "precipitation_probability_max",
            "windspeed_10m_max",
            "windgusts_10m_max",
            "winddirection_10m_dominant",
            "sunrise",
            "sunset",
        ]),
        "timezone": TIMEZONE,
        "forecast_days": 1,
    })
    url = f"https://api.open-meteo.com/v1/forecast?{params}"
    with urllib.request.urlopen(url, timeout=15) as resp:
        return json.loads(resp.read())


def build_message(data: dict) -> str:
    d = data["daily"]
    today = date.today().strftime("%A, %d %B %Y")

    code = d["weathercode"][0]
    condition = WMO_CODES.get(code, f"Unknown (code {code})")

    temp_max = d["temperature_2m_max"][0]
    temp_min = d["temperature_2m_min"][0]
    feels_max = d["apparent_temperature_max"][0]

    rain_mm = d["precipitation_sum"][0]
    rain_pct = d["precipitation_probability_max"][0]

    wind_kmh = d["windspeed_10m_max"][0]
    gusts_kmh = d["windgusts_10m_max"][0]
    wind_dir_deg = d["winddirection_10m_dominant"][0]
    wind_dir = degrees_to_compass(wind_dir_deg)
    wind_label = beaufort(wind_kmh)

    sunrise = d["sunrise"][0].split("T")[1]
    sunset = d["sunset"][0].split("T")[1]

    rain_warning = ""
    if rain_pct >= 70 or rain_mm >= 5:
        rain_warning = "\n*Bring an umbrella!*"

    wind_warning = ""
    if wind_kmh >= 50:
        wind_warning = "\n*Strong winds — be careful outdoors!*"

    msg = (
        f"*Weather Rotterdam — {today}*\n"
        f"\n"
        f"*Conditions:* {condition}\n"
        f"*Temperature:* {temp_min:.0f}°C — {temp_max:.0f}°C "
        f"(feels like up to {feels_max:.0f}°C)\n"
        f"\n"
        f"*Rain:* {rain_pct:.0f}% chance, {rain_mm:.1f} mm expected"
        f"{rain_warning}\n"
        f"\n"
        f"*Wind:* {wind_label} from {wind_dir} at {wind_kmh:.0f} km/h\n"
        f"*Gusts:* up to {gusts_kmh:.0f} km/h"
        f"{wind_warning}\n"
        f"\n"
        f"*Sunrise:* {sunrise}  *Sunset:* {sunset}"
    )
    return msg


def send_whatsapp(message: str, phone: str, apikey: str) -> None:
    encoded = urllib.parse.quote(message)
    url = (
        f"https://api.callmebot.com/whatsapp.php"
        f"?phone={phone}&text={encoded}&apikey={apikey}"
    )
    with urllib.request.urlopen(url, timeout=15) as resp:
        body = resp.read().decode()
        if resp.status != 200:
            raise RuntimeError(f"CallMeBot error {resp.status}: {body}")
        print(f"Message sent. Response: {body[:200]}")


def main():
    if not PHONE_NUMBER or not CALLMEBOT_APIKEY:
        print(
            "Error: set WHATSAPP_PHONE and CALLMEBOT_APIKEY environment variables.\n"
            "See README.md for setup instructions.",
            file=sys.stderr,
        )
        sys.exit(1)

    print(f"[{datetime.now().strftime('%Y-%m-%d %H:%M')}] Fetching weather for Rotterdam...")
    weather = fetch_weather()
    message = build_message(weather)

    print("--- Message preview ---")
    print(message)
    print("-----------------------")

    send_whatsapp(message, PHONE_NUMBER, CALLMEBOT_APIKEY)


if __name__ == "__main__":
    main()
