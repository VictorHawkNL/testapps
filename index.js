#!/usr/bin/env node
/**
 * WhatsApp Weather Bot for Rotterdam
 *
 * Uses whatsapp-web.js (your own WhatsApp account via QR scan) +
 * Open-Meteo (free weather API, no key needed).
 *
 * First run: scan the QR code shown in the terminal with WhatsApp.
 * After that the session is saved and it runs headlessly.
 */

"use strict";

const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");
const cron = require("node-cron");
const https = require("https");

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

// The WhatsApp number to send the message TO (international format, no + or spaces)
// e.g. "31612345678" for a Dutch number
const TARGET_PHONE = process.env.TARGET_PHONE || "";

// Cron schedule — default: every day at 07:00 (Amsterdam time)
const CRON_SCHEDULE = process.env.CRON_SCHEDULE || "0 7 * * *";

// Rotterdam coordinates
const LAT = 51.9225;
const LON = 4.4792;
const TZ = "Europe%2FAmsterdam";

// ---------------------------------------------------------------------------
// WMO weather code descriptions
// ---------------------------------------------------------------------------
const WMO = {
  0: "Clear sky ☀️",
  1: "Mainly clear 🌤️", 2: "Partly cloudy ⛅", 3: "Overcast ☁️",
  45: "Foggy 🌫️", 48: "Icy fog 🌫️",
  51: "Light drizzle 🌦️", 53: "Moderate drizzle 🌦️", 55: "Dense drizzle 🌧️",
  61: "Slight rain 🌧️", 63: "Moderate rain 🌧️", 65: "Heavy rain 🌧️",
  71: "Slight snow 🌨️", 73: "Moderate snow ❄️", 75: "Heavy snow ❄️",
  77: "Snow grains 🌨️",
  80: "Slight showers 🌦️", 81: "Moderate showers 🌧️", 82: "Violent showers ⛈️",
  85: "Snow showers 🌨️", 86: "Heavy snow showers ❄️",
  95: "Thunderstorm ⛈️", 96: "Thunderstorm + hail ⛈️", 99: "Thunderstorm + heavy hail ⛈️",
};

const COMPASS = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];

function toCompass(deg) {
  return COMPASS[Math.round(deg / 22.5) % 16];
}

function beaufort(kmh) {
  const scale = [
    [1, "Calm"], [6, "Light air"], [12, "Light breeze"], [20, "Gentle breeze"],
    [29, "Moderate breeze"], [39, "Fresh breeze"], [50, "Strong breeze"],
    [62, "Near gale"], [75, "Gale"], [89, "Severe gale"], [103, "Storm"],
    [117, "Violent storm"],
  ];
  for (const [limit, label] of scale) if (kmh < limit) return label;
  return "Hurricane";
}

// ---------------------------------------------------------------------------
// Weather fetching
// ---------------------------------------------------------------------------
function fetchWeather() {
  return new Promise((resolve, reject) => {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${LAT}&longitude=${LON}` +
      `&daily=weathercode,temperature_2m_max,temperature_2m_min,` +
      `apparent_temperature_max,precipitation_sum,precipitation_probability_max,` +
      `windspeed_10m_max,windgusts_10m_max,winddirection_10m_dominant,sunrise,sunset` +
      `&timezone=${TZ}&forecast_days=1`;

    https.get(url, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(e); }
      });
    }).on("error", reject);
  });
}

function buildMessage(data) {
  const d = data.daily;
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-NL", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
    timeZone: "Europe/Amsterdam",
  });

  const code      = d.weathercode[0];
  const condition = WMO[code] ?? `Unknown (code ${code})`;
  const tMax      = Math.round(d.temperature_2m_max[0]);
  const tMin      = Math.round(d.temperature_2m_min[0]);
  const tFeel     = Math.round(d.apparent_temperature_max[0]);
  const rainMm    = d.precipitation_sum[0].toFixed(1);
  const rainPct   = Math.round(d.precipitation_probability_max[0]);
  const windKmh   = Math.round(d.windspeed_10m_max[0]);
  const gustsKmh  = Math.round(d.windgusts_10m_max[0]);
  const windDir   = toCompass(d.winddirection_10m_dominant[0]);
  const windLabel = beaufort(windKmh);
  const sunrise   = d.sunrise[0].split("T")[1];
  const sunset    = d.sunset[0].split("T")[1];

  const rainWarning = (rainPct >= 70 || parseFloat(rainMm) >= 5)
    ? "\n☂️ *Bring an umbrella!*" : "";
  const windWarning = windKmh >= 50
    ? "\n⚠️ *Strong winds — be careful outdoors!*" : "";

  return (
    `*🌧️ Weather Rotterdam — ${dateStr}*\n\n` +
    `*Conditions:* ${condition}\n` +
    `*Temperature:* ${tMin}°C – ${tMax}°C (feels like up to ${tFeel}°C)\n\n` +
    `*🌧 Rain:* ${rainPct}% chance, ${rainMm} mm expected${rainWarning}\n\n` +
    `*💨 Wind:* ${windLabel} from ${windDir} at ${windKmh} km/h\n` +
    `*Gusts:* up to ${gustsKmh} km/h${windWarning}\n\n` +
    `*🌅 Sunrise:* ${sunrise}   *🌇 Sunset:* ${sunset}`
  );
}

// ---------------------------------------------------------------------------
// WhatsApp client
// ---------------------------------------------------------------------------
const client = new Client({
  authStrategy: new LocalAuth(),   // saves session in .wwebjs_auth/
  puppeteer: { args: ["--no-sandbox", "--disable-setuid-sandbox"] },
});

client.on("qr", (qr) => {
  console.log("\nScan this QR code with WhatsApp (Linked Devices → Link a Device):\n");
  qrcode.generate(qr, { small: true });
});

client.on("authenticated", () => console.log("✅ Authenticated — session saved."));
client.on("auth_failure", (msg) => console.error("❌ Auth failed:", msg));

client.on("ready", () => {
  console.log(`✅ WhatsApp client ready. Scheduled: ${CRON_SCHEDULE}`);

  // Run once immediately on startup (useful for testing)
  if (process.env.SEND_NOW === "1") {
    sendWeather();
  }

  // Schedule daily messages
  cron.schedule(CRON_SCHEDULE, sendWeather, { timezone: "Europe/Amsterdam" });
});

async function sendWeather() {
  if (!TARGET_PHONE) {
    console.error("❌ Set TARGET_PHONE env variable (e.g. 31612345678)");
    return;
  }
  try {
    console.log(`[${new Date().toISOString()}] Fetching weather…`);
    const data = await fetchWeather();
    const message = buildMessage(data);

    console.log("--- Message preview ---\n" + message + "\n-----------------------");

    const chatId = `${TARGET_PHONE}@c.us`;
    await client.sendMessage(chatId, message);
    console.log("✅ Message sent!");
  } catch (err) {
    console.error("❌ Error sending weather:", err.message);
  }
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
if (!TARGET_PHONE) {
  console.error("❌ TARGET_PHONE is not set. Export it before running:\n");
  console.error('   export TARGET_PHONE="31612345678"  # no + or spaces\n');
  process.exit(1);
}

console.log("Starting WhatsApp Weather Bot…");
client.initialize();
