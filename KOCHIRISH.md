# Boshqa serverga ko'chirish

Bu yo'riqnoma IT Live'ni bir serverdan boshqasiga (masalan, Render'dan Railway'ga yoki o'z VPS serveringizga) ma'lumotlarni yo'qotmasdan ko'chirish uchun.

Ko'chiriladigan ikki narsa bor:

| Nima | Qayerda | Qanday ko'chadi |
|---|---|---|
| **Kod** (sayt fayllari) | GitHub yoki zip arxiv | Yangi serverga shu fayllarni qo'yasiz |
| **Ma'lumot** (noutbuklar, berish tarixi, xodimlar, ta'mir, hisobotlar, kutubxona, rasmlar) | Bazada (Postgres) | Bitta `.json` fayl bilan: eski serverdan yuklab olinadi, yangisiga tiklanadi |

---

## 1-qadam. Eski serverdan to'liq zaxira oling

1. Eski saytga kiring → **Sozlamalar** → **Zaxira va serverga ko'chirish**.
2. **"To'liq zaxira (.json)"** tugmasini bosing.
3. `itlive-kochirish-YYYY-MM-DD.json` fayli yuklanadi. Uni xavfsiz joyda saqlang (ichida xodim va o'quvchi ismlari bor, lekin **parol yo'q**).

> Zaxirani ko'chirishdan **oldingi oxirgi kuni**, hamma ish tugagach oling. Shundan keyin eski saytda yangi yozuv kiritmang.

## 2-qadam. Yangi serverni ishga tushiring

Talablar: **Node.js 18 yoki yangiroq**, Postgres bazasi (tavsiya etiladi).

Yangi serverda quyidagi muhit o'zgaruvchilarini kiriting:

| Nomi | Majburiymi | Vazifasi |
|---|---|---|
| `DATABASE_URL` | **Ha** | Postgres manzili (`postgresql://...`). Bo'lmasa ma'lumot faylga yoziladi va bepul xostinglarda o'chib ketadi |
| `ADMIN_PASS` | **Ha** | Yangi serverdagi admin paroli (kuchli parol qo'ying) |
| `ADMIN_USER` | Yo'q | Login (sukut bo'yicha `admin`) |
| `SESSION_SECRET` | Tavsiya | Uzun tasodifiy matn (sessiya kaliti) |
| `PORT` | Yo'q | Ko'pchilik xostinglar o'zi beradi |

Ishga tushirish buyrug'i hamma joyda bir xil:

```
npm install
node server.js
```

### Variant A — Render
1. render.com → **New → Web Service** → GitHub repo'ni tanlang (yoki zip'dagi fayllarni yangi repo'ga yuklang).
2. Build: `npm install`, Start: `node server.js`.
3. **Environment** bo'limida yuqoridagi o'zgaruvchilarni kiriting.
4. Pullik **Starter** tarifi saytni uxlab qolishdan saqlaydi.

### Variant B — Railway
1. railway.app → **New Project → Deploy from GitHub repo**.
2. **+ New → Database → PostgreSQL** qo'shing, so'ng servisning **Variables** bo'limida `DATABASE_URL` ga `${{Postgres.DATABASE_URL}}` qiymatini bering.
3. `ADMIN_PASS` va `SESSION_SECRET` ni qo'shing. **Settings → Networking → Generate Domain** bilan manzil oling.

### Variant C — O'z serveringiz (VPS, Ubuntu)
```
sudo apt install -y nodejs npm postgresql
git clone https://github.com/itlive38-png/itlive-noutbuk.git && cd itlive-noutbuk
npm install
export DATABASE_URL="postgresql://user:parol@localhost:5432/itlive"
export ADMIN_PASS="KuchliParol"
export SESSION_SECRET="$(openssl rand -hex 32)"
npx pm2 start server.js --name itlive && npx pm2 save
```
Kamera (QR skaner) faqat **HTTPS**da ishlaydi. Domen ulang va Nginx + Let's Encrypt (certbot) bilan HTTPS yoqing.

## 3-qadam. Ma'lumotni yangi serverga tiklang

**Brauzer orqali (eng oson):**
1. Yangi saytga `ADMIN_USER` / `ADMIN_PASS` bilan kiring.
2. **Sozlamalar → Zaxira va serverga ko'chirish → "Zaxiradan tiklash"**.
3. 1-qadamdagi `.json` faylni tanlang. Oynada fayldagi va hozirgi ma'lumotlar soni ko'rinadi (noutbuklar, berishlar, xodimlar, kitoblar…).
4. **"Tiklash"** ni bosing. Bir necha soniyada hamma ma'lumot joyiga tushadi, boshqa qurilmalar ham darhol ko'radi.

**Terminal orqali (VPS uchun):**
```
node server.js --import itlive-kochirish-2026-12-16.json
```
Shu buyruq bilan teskarisini ham qilish mumkin: `node server.js --export zaxira.json`.

> Tiklashdan oldingi holat avtomatik ravishda **"Server zaxiralari"** ro'yxatiga `-oldin` nomi bilan saqlanadi. Xato fayl tanlansa, o'sha zaxirani qaytarish mumkin.
> Eski formatdagi alohida "noutbuk-zaxira" va "kutubxona-zaxira" fayllari ham qabul qilinadi.

## 4-qadam. Tekshirish ro'yxati

- [ ] Telegram ishlatilgan bo'lsa: Sozlamalar → Telegram'da bot tokeni va chatni qayta kiriting (xavfsizlik uchun ular zaxira fayliga kirmaydi)

- [ ] Bosh sahifada noutbuklar soni eski saytdagi bilan bir xil
- [ ] **Kunlik tarix** va **Harakatlar jurnali**da eski yozuvlar bor
- [ ] **Kutubxona**da kitoblar va kimda ekani ko'rinadi
- [ ] Ilova ichidagi skaner bilan bitta noutbukni berib-qaytarib ko'ring
- [ ] **Sozlamalar**da login va parolni o'zingizga moslang
- [ ] Telefonlarda yangi manzilni oching va qayta **"Bosh ekranga qo'shish"** qiling

## QR yorliqlar haqida

- **Ilova ichidagi skaner** (pastdagi qizil tugma) domen o'zgarsa ham eski yorliqlarni taniydi. Yorliqlarni qayta chop etish **shart emas**.
- QR yorliq ichida sayt manzili ham bor. Telefonning oddiy kamerasi bilan skaner qilinsa, u **eski manzilni** ochadi. Agar shunday ishlatsangiz:
  - eski domenni yangi serverga yo'naltiring (domen sizniki bo'lsa, DNS orqali), **yoki**
  - yorliqlarni yangi saytdan qayta chop eting: **QR yorliqlar → PDF**, kitoblar uchun **Kutubxona → QR yorliqlar**.

## Eski serverni o'chirish

Yangi serverda hammasi tekshirilgach, kamida bir hafta kuting, so'ng eski servisni o'chiring. Shu vaqt ichida to'liq zaxira faylini saqlab qo'ying.
