const express = require('express');
const cors = require('cors');
const path = require('path');
const TelegramBot = require('node-telegram-bot-api');

const app = express();
app.use(cors());
// Rasm (base64) yuklash uchun limitni oshiramiz
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const BOT_TOKEN = process.env.BOT_TOKEN;
const WEB_APP_URL = process.env.RENDER_EXTERNAL_URL || 'https://uy-taom.onrender.com';

if (BOT_TOKEN) {
  const bot = new TelegramBot(BOT_TOKEN, { polling: true });
  bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(
      chatId,
      '🍽 *Uy Taom*ga xush kelibsiz!\n\nEng mazali uy taomlarini buyurtma qiling yoki o‘z oshxonangizni oching:',
      {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [{ text: '🛍 Ilovani ochish', web_app: { url: WEB_APP_URL } }]
          ]
        }
      }
    );
  });
  console.log('Telegram bot ishga tushdi!');
} else {
  console.log('BOT_TOKEN topilmadi. Render Environment bo‘limida BOT_TOKEN qo‘shing.');
}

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
  return engYaqin;
}

// Boshlang'ich oshpazlar
let oshpazlar = [
  {
    id: 1,
    ism: "Madina opa",
    telefon: "+998901112233",
    mutaxassislik: "Milliy taomlar va manti",
    viloyat: "Toshkent",
    reyting: 4.9,
    lat: 41.3111,
    lon: 69.2797
  },
  {
    id: 2,
    ism: "Nilufar",
    telefon: "+998902223344",
    mutaxassislik: "Tortlar va shirinliklar",
    viloyat: "Samarqand",
    reyting: 4.8,
    lat: 39.6542,
    lon: 66.9597
  }
];

// Boshlang'ich taomlar (rasm maydoni bilan)
let taomlar = [
  {
    id: 1,
    nomi: "Uy mantisi (10 dona)",
    narx: 45000,
    kategoriya: "Milliy taomlar",
    tavsif: "Qo‘y go‘shti va piyozli issiq uy mantisi, qatiq bilan.",
    rasm: "https://images.unsplash.com/photo-1625220194771-7ebdea0b70b9?w=600&q=80",
    oshpazId: 1,
    oshpaz: "Madina opa",
    viloyat: "Toshkent",
    reyting: 4.9,
    lat: 41.3111,
    lon: 69.2797
  },
  {
    id: 2,
    nomi: "Medovik torti (1 kg)",
    narx: 120000,
    kategoriya: "Shirinliklar",
    tavsif: "Tabiiy asal va qaymoqli kremdan tayyorlangan yumshoq tort.",
    rasm: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&q=80",
    oshpazId: 2,
    oshpaz: "Nilufar",
    viloyat: "Samarqand",
    reyting: 5.0,
    lat: 39.6542,
    lon: 66.9597
  },
  {
    id: 3,
    nomi: "Tandir somsa (5 dona)",
    narx: 35000,
    kategoriya: "Somsa va xamirli",
    tavsif: "Qarsildoq qatlama xamir, mazali go‘shtli somsa.",
    rasm: "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&q=80",
    oshpazId: 1,
    oshpaz: "Madina opa",
    viloyat: "Toshkent",
    reyting: 4.8,
    lat: 41.3111,
    lon: 69.2797
  }
];

let buyurtmalar = [];

// Oshpaz ro'yxatdan o'tish
app.post('/api/oshpazlar/royxat', (req, res) => {
  const { ism, telefon, mutaxassislik, viloyat, lat, lon } = req.body;
  if (!ism || !telefon) {
    return res.status(400).json({ xato: "Ism va telefon raqamini kiriting" });
  }
  const mavjud = oshpazlar.find(
    (o) => o.ism.toLowerCase() === ism.trim().toLowerCase() || o.telefon === telefon.trim()
  );
  if (mavjud) return res.json(mavjud);

  const vObj = VILOYAT_KOORDINATALARI.find((v) => v.viloyat === viloyat) || VILOYAT_KOORDINATALARI[0];
  const yangiOshpaz = {
    id: Date.now(),
    ism: ism.trim(),
    telefon: telefon.trim(),
    mutaxassislik: (mutaxassislik || "Uy taomlari").trim(),
    viloyat: viloyat || vObj.viloyat,
    reyting: 5.0,
    lat: typeof lat === 'number' ? lat : vObj.lat,
    lon: typeof lon === 'number' ? lon : vObj.lon
  };
  oshpazlar.unshift(yangiOshpaz);
  res.status(201).json(yangiOshpaz);
});

app.get('/api/oshpazlar', (req, res) => res.json(oshpazlar));
app.get('/api/taomlar', (req, res) => res.json(taomlar));

app.post('/api/lokatsiya', (req, res) => {
  const { lat, lon } = req.body;
  if (typeof lat !== 'number' || typeof lon !== 'number') {
    return res.status(400).json({ xato: "Koordinatalar noto'g'ri" });
  }
  const yaqinV = engYaqinViloyat(lat, lon);
  const saralanganTaomlar = taomlar
    .map((t) => ({ ...t, masofaKm: masofaKm(lat, lon, t.lat || yaqinV.lat, t.lon || yaqinV.lon) }))
    .sort((a, b) => a.masofaKm - b.masofaKm);
  const saralanganOshpazlar = oshpazlar
    .map((o) => ({ ...o, masofaKm: masofaKm(lat, lon, o.lat || yaqinV.lat, o.lon || yaqinV.lon) }))
    .sort((a, b) => a.masofaKm - b.masofaKm);

  res.json({ aniqlanganViloyat: yaqinV.viloyat, taomlar: saralanganTaomlar, oshpazlar: saralanganOshpazlar });
});

// Yangi taom qo'shish (rasm bilan)
app.post('/api/taomlar', (req, res) => {
  const { nomi, narx, kategoriya, tavsif, rasm, oshpazId, oshpaz, viloyat, lat, lon } = req.body;
  if (!nomi || !narx || !oshpaz) {
    return res.status(400).json({ xato: "Taom nomi, narxi va oshpazni kiriting" });
  }
  const vObj = VILOYAT_KOORDINATALARI.find((v) => v.viloyat === viloyat) || VILOYAT_KOORDINATALARI[0];
  const yangiTaom = {
    id: Date.now(),
    nomi: nomi.trim(),
    narx: Number(narx),
    kategoriya: kategoriya || "Milliy taomlar",
    tavsif: (tavsif || "Mazali uy taomi").trim(),
    rasm: rasm || "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&q=80",
    oshpazId: oshpazId || null,
    oshpaz: oshpaz.trim(),
    viloyat: viloyat || vObj.viloyat,
    reyting: 5.0,
    lat: typeof lat === 'number' ? lat : vObj.lat,
    lon: typeof lon === 'number' ? lon : vObj.lon
  };
  taomlar.unshift(yangiTaom);
  res.status(201).json(yangiTaom);
});

// Buyurtma berish (savatdan bittada bir nechta taom)
app.post('/api/buyurtma', (req, res) => {
  const { items, jamiSumma, chegirma, promokod, mijozIsmi, telefon, manzil, izoh, lat, lon } = req.body;
  const yangiBuyurtma = {
    id: Date.now(),
    items: items || [],
    jamiSumma: Number(jamiSumma) || 0,
    chegirma: Number(chegirma) || 0,
    promokod: promokod || "",
    mijozIsmi: mijozIsmi || "Mijoz",
    telefon,
    manzil,
    izoh: izoh || "",
    koordinata: typeof lat === 'number' && typeof lon === 'number' ? `${lat.toFixed(4)}, ${lon.toFixed(4)}` : "Yoqilmagan",
    holat: "Yangi"
  };
  buyurtmalar.unshift(yangiBuyurtma);
  res.status(201).json({ xabar: "Buyurtma qabul qilindi!", buyurtma: yangiBuyurtma });
});

app.get('/api/buyurtmalar', (req, res) => res.json(buyurtmalar));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server ${PORT}-portda ishlamoqda...`));
