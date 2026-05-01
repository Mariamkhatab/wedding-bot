# 🌸 Wedding RSVP Bot — Setup Guide
### Omar & Nadin | Swiss Inn Pyramids | August 1st

---

## What you get
- Guests receive a WhatsApp message in friendly Arabic
- They tap **✅ هحضر** or **❌ معتذر** (just like your screenshot)
- Their name + response auto-appears in your Google Sheet instantly
- You can share the bot's WhatsApp number with guests directly

---

## Step 1 — Get your WhatsApp API credentials

1. Go to **https://developers.facebook.com** and log in with Facebook
2. Click **My Apps → Create App → Business**
3. Add the **WhatsApp** product to your app
4. Go to **WhatsApp → API Setup**
5. Copy your:
   - **Phone Number ID** → paste into `.env` as `WHATSAPP_PHONE_ID`
   - **Temporary Access Token** (or generate a permanent one) → `WHATSAPP_TOKEN`
6. For a permanent token: go to **System Users** in Business Settings, create one, and assign your app

> 💡 The free tier gives you 1,000 conversations/month — more than enough for a wedding!

---

## Step 2 — Set up Google Sheets

1. Go to **https://console.cloud.google.com**
2. Create a new project (e.g. "Wedding Bot")
3. Enable **Google Sheets API** (search for it)
4. Go to **IAM & Admin → Service Accounts → Create**
5. Download the JSON key file
6. Copy from the JSON:
   - `client_email` → `GOOGLE_SERVICE_EMAIL` in `.env`
   - `private_key` → `GOOGLE_PRIVATE_KEY` in `.env`
7. Create a new **Google Sheet** at sheets.google.com
8. Copy the Sheet ID from the URL:
   `https://docs.google.com/spreadsheets/d/` **THIS_PART** `/edit`
   → paste as `GOOGLE_SHEET_ID`
9. **Share the sheet** with your service account email (give it Editor access)

---

## Step 3 — Deploy the bot (free hosting on Render)

1. Upload this folder to **GitHub** (free account)
2. Go to **https://render.com** → New Web Service → connect your GitHub repo
3. Set environment variables (copy from `.env.example` and fill in your values)
4. Deploy — you'll get a URL like `https://wedding-bot-xxxx.onrender.com`

---

## Step 4 — Connect WhatsApp webhook

1. Back in Facebook Developers → **WhatsApp → Configuration → Webhook**
2. Set **Callback URL** to: `https://your-render-url.onrender.com/webhook`
3. Set **Verify Token** to whatever you put in `.env` as `VERIFY_TOKEN`
4. Click **Verify and Save**
5. Subscribe to **messages** events

---

## Step 5 — Send invites!

Now just send guests a message from your WhatsApp Business number, or add them to a broadcast list. The moment they reply, the bot takes over automatically.

You can also send the initial greeting yourself as a template message through the API, but the simplest way is:
- Send guests a voice note or text introducing the bot number
- They message it → bot handles everything from there

---

## Your Google Sheet will look like this:

| الاسم | الحضور | رقم الهاتف | التاريخ والوقت |
|-------|--------|------------|----------------|
| سارة محمد | ✅ حاضر | 201xxxxxxxxx | ١ يوليو ٢٠٢٥، ٨:٣٠ م |
| أحمد علي | ❌ معتذر | 201xxxxxxxxx | ١ يوليو ٢٠٢٥، ٩:١٢ م |

---

## The conversation flow (what guests see)

```
Bot:  🌸 أهلاً وسهلاً! يسعدنا دعوتك لحضور حفل زفاف
      💍 عمر خطاب و نادين أحمد 💍
      📅 الجمعة، ١ أغسطس ٢٠٢٥
      🕡 ٦:٣٠ مساءً
      📍 فندق سويس إن بيراميدز
      ممكن تقولنا اسمك الكامل؟ 😊

Guest: سارة محمد

Bot:  أهلاً سارة! 🤍
      هل هتشرفونا بحضوركم؟
      [✅ هحضر]  [❌ معتذر]

Guest: [taps ✅ هحضر]

Bot:  يييه! 🎉 يسعدنا جداً حضورك يا سارة!
      بنستناك في حفل عمر ونادين 🌸
      متأخرش علينا! 😄❤️
```

---

## Need help?

Reach out to a developer or message us — setup takes about 30 minutes total.
