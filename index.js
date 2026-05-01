/**
 * Wedding RSVP WhatsApp Bot
 * Omar Khattab & Nadin Ahmed — Swiss Inn Pyramids Hotel, August 1st
 * Uses: WhatsApp Business Cloud API + Google Sheets
 */

const express = require('express');
const axios = require('axios');
const { GoogleSpreadsheet } = require('google-spreadsheet');
const { JWT } = require('google-auth-library');
require('dotenv').config();

const app = express();
app.use(express.json());

// ─── Config ───────────────────────────────────────────────────────────────────
const {
  WHATSAPP_TOKEN,
  WHATSAPP_PHONE_ID,
  VERIFY_TOKEN,
  GOOGLE_SHEET_ID,
  GOOGLE_SERVICE_EMAIL,
  GOOGLE_PRIVATE_KEY,
} = process.env;

// In-memory session state per phone number
// { phoneNumber: { step: 'awaiting_name'|'awaiting_attendance'|'done', name: '' } }
const sessions = {};

// ─── Wedding Details ───────────────────────────────────────────────────────────
const WEDDING = {
  groom: 'عمر خطاب',
  bride: 'نادين أحمد',
  date: 'الجمعة، ١ أغسطس ٢٠٢٥',
  time: '٦:٣٠ مساءً',
  venue: 'فندق سويس إن بيراميدز',
};

// ─── Google Sheets ─────────────────────────────────────────────────────────────
async function getSheet() {
  const auth = new JWT({
    email: GOOGLE_SERVICE_EMAIL,
    key: GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  const doc = new GoogleSpreadsheet(GOOGLE_SHEET_ID, auth);
  await doc.loadInfo();
  let sheet = doc.sheetsByTitle['RSVP'];
  if (!sheet) {
    sheet = await doc.addSheet({
      title: 'RSVP',
      headerValues: ['الاسم', 'الحضور', 'رقم الهاتف', 'التاريخ والوقت'],
    });
  }
  return sheet;
}

async function logToSheet(name, attending, phone) {
  try {
    const sheet = await getSheet();
    const now = new Date().toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' });
    await sheet.addRow({
      'الاسم': name,
      'الحضور': attending ? '✅ حاضر' : '❌ معتذر',
      'رقم الهاتف': phone,
      'التاريخ والوقت': now,
    });
    console.log(`✅ Logged: ${name} — ${attending ? 'Attending' : 'Not attending'}`);
  } catch (err) {
    console.error('❌ Sheet error:', err.message);
  }
}

// ─── WhatsApp Messaging ────────────────────────────────────────────────────────
async function sendMessage(to, text) {
  await axios.post(
    `https://graph.facebook.com/v19.0/${WHATSAPP_PHONE_ID}/messages`,
    {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body: text },
    },
    { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } }
  );
}

async function sendButtons(to, body, buttons) {
  // buttons: [{ id, title }]
  await axios.post(
    `https://graph.facebook.com/v19.0/${WHATSAPP_PHONE_ID}/messages`,
    {
      messaging_product: 'whatsapp',
      to,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: body },
        action: {
          buttons: buttons.map(b => ({
            type: 'reply',
            reply: { id: b.id, title: b.title },
          })),
        },
      },
    },
    { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } }
  );
}

// ─── Message Flows ─────────────────────────────────────────────────────────────
async function handleIncoming(phone, messageType, text, buttonId) {
  const session = sessions[phone] || { step: 'start' };

  // First contact or reset
  if (session.step === 'start' || !session.step) {
    sessions[phone] = { step: 'awaiting_name' };
    await sendMessage(
      phone,
      `🌸 أهلاً وسهلاً! 🌸\n\nيسعدنا دعوتك لحضور حفل زفاف\n\n💍 *${WEDDING.groom}* و *${WEDDING.bride}* 💍\n\n📅 ${WEDDING.date}\n🕡 ${WEDDING.time}\n📍 ${WEDDING.venue}\n\nعشان نقدر نحجزلك مكانك، ممكن تقولنا اسمك الكامل؟ 😊`
    );
    return;
  }

  // Waiting for name
  if (session.step === 'awaiting_name') {
    if (!text || text.trim().length < 2) {
      await sendMessage(phone, '😊 لو سمحت اكتب اسمك الكامل عشان نعرف مين الضيف الكريم!');
      return;
    }
    const name = text.trim();
    sessions[phone] = { step: 'awaiting_attendance', name };
    await sendButtons(
      phone,
      `أهلاً *${name}*! 🤍\n\nهل هتشرفونا بحضوركم في حفل الفرح؟`,
      [
        { id: 'attending', title: '✅ هحضر' },
        { id: 'not_attending', title: '❌ معتذر' },
      ]
    );
    return;
  }

  // Waiting for attendance button
  if (session.step === 'awaiting_attendance') {
    const { name } = session;
    const attending = buttonId === 'attending';

    // Handle if they typed instead of tapped
    if (!buttonId) {
      const lower = (text || '').toLowerCase();
      if (/حضر|هحضر|أيوه|ايوه|yes|attending/.test(lower)) {
        // treat as attending
      } else if (/معتذر|لا|مش|no|not/.test(lower)) {
        // treat as not attending — handled below via buttonId fallthrough
      } else {
        await sendButtons(
          phone,
          `${name}، استخدم الأزرار اللي تحت عشان نسجلك صح 😊`,
          [
            { id: 'attending', title: '✅ هحضر' },
            { id: 'not_attending', title: '❌ معتذر' },
          ]
        );
        return;
      }
    }

    const isAttending = buttonId === 'attending' ||
      (text && /حضر|هحضر|أيوه|ايوه|yes/.test(text.toLowerCase()));

    sessions[phone] = { step: 'done', name, attending: isAttending };
    await logToSheet(name, isAttending, phone);

    if (isAttending) {
      await sendMessage(
        phone,
        `يييه! 🎉🎊\n\nيسعدنا جداً حضورك يا *${name}*!\n\nاتشرفنا بيك وبنستناك في حفل *${WEDDING.groom}* و *${WEDDING.bride}* 🌸\n\n📅 ${WEDDING.date}\n🕡 ${WEDDING.time}\n📍 ${WEDDING.venue}\n\nمتأخرش علينا! 😄❤️`
      );
    } else {
      await sendMessage(
        phone,
        `ربنا يكرمك يا *${name}* 🤍\n\nهيفضل مكانك في قلوبنا دايماً، وإن شاء الله نتهنى بيك في مناسبة قادمة 🌸\n\nشكراً لردك الكريم! 💌`
      );
    }
    return;
  }

  // Already done
  if (session.step === 'done') {
    const { name, attending: wasAttending } = session;
    await sendButtons(
      phone,
      `${name} أنت عملت التسجيل بالفعل كـ "${wasAttending ? 'حاضر ✅' : 'معتذر ❌'}"\n\nعايز تغير ردك؟`,
      [
        { id: 'attending', title: '✅ هحضر' },
        { id: 'not_attending', title: '❌ معتذر' },
      ]
    );
    sessions[phone].step = 'awaiting_attendance';
    return;
  }
}

// ─── Webhook Routes ────────────────────────────────────────────────────────────
// Verification
app.get('/webhook', (req, res) => {
  const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;
  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('✅ Webhook verified');
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// Incoming messages
app.post('/webhook', async (req, res) => {
  res.sendStatus(200); // Always respond quickly

  try {
    const entry = req.body?.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;
    const message = value?.messages?.[0];
    if (!message) return;

    const phone = message.from;
    const messageType = message.type;
    let text = null;
    let buttonId = null;

    if (messageType === 'text') {
      text = message.text?.body;
    } else if (messageType === 'interactive') {
      buttonId = message.interactive?.button_reply?.id;
      text = message.interactive?.button_reply?.title;
    }

    console.log(`📨 From ${phone}: type=${messageType} text="${text}" buttonId="${buttonId}"`);
    await handleIncoming(phone, messageType, text, buttonId);
  } catch (err) {
    console.error('❌ Webhook error:', err.message);
  }
});

app.get('/', (req, res) => res.send('🌸 Wedding RSVP Bot is running!'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Bot running on port ${PORT}`));
