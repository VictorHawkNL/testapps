# WhatsApp Weather Bot — Rotterdam

Sends a daily WhatsApp message with Rotterdam's weather: temperature, rain chance, wind speed/gusts, and more.

**Completely free** — uses your own WhatsApp account (no third-party service or API key needed).

- **[whatsapp-web.js](https://wwebjs.dev)** — controls WhatsApp Web via your own account
- **[Open-Meteo](https://open-meteo.com)** — free weather API, no key needed

---

## Requirements

- Node.js 18+
- A phone with WhatsApp installed (for the first-time QR scan)

---

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Set your phone number

The number that will **receive** the message (yours), in international format without `+` or spaces:

```bash
export TARGET_PHONE="31612345678"   # Dutch example
```

### 3. First run — scan the QR code

```bash
npm start
```

A QR code will appear in the terminal. Open WhatsApp on your phone → **Linked Devices** → **Link a Device** → scan the QR code.

The session is saved in `.wwebjs_auth/` — you only need to scan once.

### 4. Test: send the message immediately

```bash
SEND_NOW=1 npm start
```

You'll receive the weather message right away.

---

## Schedule daily messages

The bot runs on a cron schedule (default: **07:00 every day**, Amsterdam time).

Override with `CRON_SCHEDULE`:

```bash
# Send at 06:30 every day
export CRON_SCHEDULE="30 6 * * *"
npm start
```

### Run as a background service (Linux — systemd)

Create `/etc/systemd/system/weather-bot.service`:

```ini
[Unit]
Description=WhatsApp Weather Bot
After=network.target

[Service]
ExecStart=/usr/bin/node /path/to/index.js
Environment=TARGET_PHONE=31612345678
Environment=CRON_SCHEDULE=0 7 * * *
Restart=on-failure
User=your-username

[Install]
WantedBy=multi-user.target
```

Then:

```bash
systemctl enable --now weather-bot
```

### Or via cron (simpler, but less reliable for long-running process)

Keep the bot running with `pm2`:

```bash
npm install -g pm2
TARGET_PHONE=31612345678 pm2 start index.js --name weather-bot
pm2 save && pm2 startup
```

---

## Example message

```
🌧️ Weather Rotterdam — Thursday, 3 April 2026

Conditions: Partly cloudy ⛅
Temperature: 8°C – 14°C (feels like up to 12°C)

🌧 Rain: 30% chance, 1.2 mm expected

💨 Wind: Fresh breeze from SW at 35 km/h
Gusts: up to 52 km/h

🌅 Sunrise: 07:12   🌇 Sunset: 20:31
```
