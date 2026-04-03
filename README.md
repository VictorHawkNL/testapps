# WhatsApp Weather Bot — Rotterdam

Sends a daily WhatsApp message with Rotterdam's weather forecast: temperature, rain chance, wind speed, and more.

**No paid services or API keys required** — uses [Open-Meteo](https://open-meteo.com) (free weather API) and [CallMeBot](https://www.callmebot.com/blog/free-api-whatsapp-messages/) (free WhatsApp delivery).

---

## Setup

### 1. Activate CallMeBot (one-time)

1. Save the number **+34 644 59 21 83** as a WhatsApp contact (name it "CallMeBot" or anything).
2. Send this exact message to that contact on WhatsApp:
   ```
   I allow callmebot to send me messages
   ```
3. You'll receive a reply with your personal **API key** — save it.

### 2. Configure the bot

```bash
cp .env.example .env
# Edit .env with your phone number (international format) and API key
```

Or export directly:
```bash
export WHATSAPP_PHONE="+31612345678"
export CALLMEBOT_APIKEY="123456"
```

### 3. Install dependencies

The bot only uses Python standard library — **no pip install needed**.

Requires Python 3.7+.

### 4. Test it

```bash
python3 weather_bot.py
```

You should receive a WhatsApp message within a few seconds.

---

## Schedule daily messages (Linux/macOS)

Use cron to run the bot every morning at 07:00:

```bash
crontab -e
```

Add this line (adjust the path):
```
0 7 * * * WHATSAPP_PHONE="+31612345678" CALLMEBOT_APIKEY="123456" /usr/bin/python3 /path/to/weather_bot.py >> /tmp/weather_bot.log 2>&1
```

Or if you use a `.env` file:
```
0 7 * * * export $(cat /path/to/.env | xargs) && /usr/bin/python3 /path/to/weather_bot.py >> /tmp/weather_bot.log 2>&1
```

---

## Example message

```
Weather Rotterdam — Thursday, 03 April 2026

Conditions: Partly cloudy
Temperature: 8°C — 14°C (feels like up to 12°C)

Rain: 30% chance, 1.2 mm expected

Wind: Fresh breeze from SW at 35 km/h
Gusts: up to 52 km/h

Sunrise: 07:12  Sunset: 20:31
```

---

## Weather data

Powered by [Open-Meteo](https://open-meteo.com) — free, open-source, no account needed.
