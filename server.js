const express = require('express');
const cors = require('cors');
const path = require('path');
const TelegramBot = require('node-telegram-bot-api');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Tokenni Render -> Environment -> BOT_TOKEN dan oladi
const BOT_TOKEN = process.env.BOT_TOKEN;
const WEB_APP_URL = process.env.RENDER_EXTERNAL_URL || 'https://uy-taom.onrender.com';

if (BOT_TOKEN) {
  const bot = new TelegramBot(BOT_TOKEN, { polling: true });

  bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(
      chatId,
      '🍽 *Uy Taom*ga xush kelibsiz!\n\nBuyurtma berish yoki taom qo‘shish uchun pastdagi tugmani bosing:',
      {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [{ text: '🛒 Mini Appni ochish', web_app: { url: WEB_APP_URL } }]
          ]
        }
      }
    );
  });

  console.log('Telegram bot ishga tushdi!');
} else {
  console.log('BOT_TOKEN topilmadi. Render Environment bo‘limida BOT_TOKEN qo‘shing.');
}

// O'zbekiston viloyat markazlari koordinatalari (taxminiy)
const VILOYAT_KOORDINATALARI = [
  { viloyat: "Toshkent", lat: 41.2995, lon: 69.2401 },
  { viloyat: "Samarqand", lat: 39.6542, lon: 66.9597 },
  { viloyat: "Buxoro", lat: 39.7681, lon: 64.4556 },
  { viloyat: "Farg'ona", lat: 40.3842, lon: 71.7843 },
  { viloyat: "Andijon", lat: 40.7821, lon: 72.3442 },
  { viloyat: "Namangan", lat: 41.0011, lon: 71.6683 },
  { viloyat: "Xorazm", lat: 41.5500, lon: 60.6333 },
  { viloyat: "Qashqadaryo", lat: 38.8606, lon: 65.7891 },
  { viloyat: "Surxondaryo", lat: 37.2242, lon: 67.2783 },
  { viloyat: "Navoiy", lat: 40.0844, lon: 65.3792 },
  { viloyat: "Jizzax", lat: 40.1158, lon: 67.8422 },
  { viloyat: "Sirdaryo", lat: 40.8436, lon: 68.6617 }
];

function masofaKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

function engYaqinViloyat(lat, lon) {
  let engYaqin = VILOYAT_KOORDINATALARI[0];
  let minMasofa = Infinity;
  for (const v of VILOYAT_KOORDINATALARI) {
    const d = masofaKm(lat, lon, v.lat, v.lon);
    if (d < minMasofa) {
      minMasofa = d;
      engYaqin = v;
    }
  }
  return { viloyat: engYaqin.viloyat, masofa: minMasofa };
}

// Vaqtinchalik baza
let taomlar = [
  { id: 1, nomi: "Uy mantisi (10 dona)", narx: 45000, oshpaz: "Madina opa", viloyat: "Toshkent", lat: 41.3111, lon: 69.2797 },
  { id: 2, nomi: "Medovik torti (1 kg)", narx: 120000, oshpaz: "Nilufar", viloyat: "Samarqand", lat: 39.6542, lon: 66.9597 },
  { id: 3, nomi: "Somsa (qovoqli, 5 dona)", narx: 25000, oshpaz: "Gulnora", viloyat: "Farg'ona", lat: 40.3842, lon: 71.7843 }
];

let buyurtmalar = [];

app.post('/api/lokatsiya', (req, res) => {
  const { lat, lon } = req.body;
  if (typeof lat !== 'number' || typeof lon !== 'number') {
    return res.status(400).json({ xato: "Koordinatalar noto'g'ri" });
  }

  const yaqinViloyat = engYaqinViloyat(lat, lon);
  const boyitilganTaomlar = taomlar
    .map((t) => {
      const d = masofaKm(lat, lon, t.lat || yaqinViloyat.lat, t.lon || yaqinViloyat.lon);
      return { ...t, masofaKm: d };
    })
    .sort((a, b) => a.masofaKm - b.masofaKm);

  const aiTavsiya = boyitilganTaomlar[0]
    ? `AI tavsiyasi (${yaqinViloyat.viloyat} hududi): eng yaqin variant — "${boyitilganTaomlar[0].nomi}" (~${boyitilganTaomlar[0].masofaKm} km), narxi ${boyitilganTaomlar[0].narx.toLocaleString()} so'm.`
    : "Hozircha taomlar mavjud emas.";

  res.json({
    aniqlanganViloyat: yaqinViloyat.viloyat,
    aiTavsiya,
    taomlar: boyitilganTaomlar
  });
});

app.get('/api/taomlar', (req, res) => res.json(taomlar));

app.post('/api/taomlar', (req, res) => {
  const { nomi, narx, oshpaz, viloyat, lat, lon } = req.body;
  if (!nomi || !narx || !oshpaz) {
    return res.status(400).json({ xato: "Barcha maydonlarni to'ldiring" });
  }
  const viloyatObj =
    VILOYAT_KOORDINATALARI.find((v) => v.viloyat === viloyat) || VILOYAT_KOORDINATALARI[0];

  const yangiTaom = {
    id: Date.now(),
    nomi,
    narx: Number(narx),
    oshpaz,
    viloyat: viloyat || viloyatObj.viloyat,
    lat: typeof lat === 'number' ? lat : viloyatObj.lat,
    lon: typeof lon === 'number' ? lon : viloyatObj.lon
  };
  taomlar.unshift(yangiTaom);
  res.status(201).json(yangiTaom);
});

app.post('/api/buyurtma', (req, res) => {
  const { taomNomi, narx, mijozIsmi, telefon, manzil, lat, lon } = req.body;
  const yangiBuyurtma = {
    id: Date.now(),
    taomNomi,
    narx,
    mijozIsmi,
    telefon,
    manzil,
    koordinata: lat && lon ? `${lat.toFixed(4)}, ${lon.toFixed(4)}` : "Ko'rsatilmagan",
    holat: "Yangi"
  };
  buyurtmalar.unshift(yangiBuyurtma);
  res.status(201).json({ xabar: "Buyurtma qabul qilindi!", buyurtma: yangiBuyurtma });
});

app.get('/api/buyurtmalar', (req, res) => res.json(buyurtmalar));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server ${PORT}-portda ishlamoqda...`);
});
