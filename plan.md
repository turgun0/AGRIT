# AGRIT (PWA) — MVP reja (Uzbek default)

## Tanlovlar (siz bergan)
- AI: **OpenAI** (Emergent universal kalit — **EMERGENT_LLM_KEY**)
- Demo mode: **A** (birinchi kirishda avtomatik demo ma’lumotlar)
- Offline: **A** (oldindan ochilgan sahifalar + ma’lumotlar kesh — o‘qish)
- Weather: **A** (Open‑Meteo + oxirgi kesh)
- Market & Ijara: **B** (fermer e’lon qo‘shadi, admin tasdiqlaydi)

---

## Arxitektura
### Frontend (React + Tailwind + shadcn)
- Mobil-first, katta tugmalar, minimal matn.
- Pastki **Bottom Nav** (tartib qat’iy):
  1) 🏡 Mening Xo‘jaliklarim
  2) 📈 Market
  3) 🤖 AI Yordamchi
  4) 📦 Ijara Bozori
  5) 🌐 Fermerlar Hamjamiyati
  6) 📚 Darsliklar
  7) 📰 Yangiliklar
  8) ⚙️ Sozlamalar
- Har sahifa: offline/online indikator, katta kartalar.
- `device_id` (localStorage) orqali identifikatsiya: barcha API chaqiriqlarda header `X-AGRIT-DEVICE-ID`.
- Role: Sozlamada “Admin rejim” (demo) — header `X-AGRIT-ROLE: admin|farmer`.

### Backend (FastAPI + MongoDB)
- Modulli routerlar: farms/assets/tasks, market, rentals, community, lessons, news, settings, weather, ai.
- Demo seed: `/api/demo/seed` birinchi kirishda avtomatik chaqiriladi.
- Weather: Open‑Meteo’dan olinadi, Mongo’da cache (30 min).
- AI: `emergentintegrations` orqali OpenAI chat (gpt‑5.1 default).

### Offline (PWA)
- `public/service-worker.js`:
  - Static asset cache (app shell)
  - API GET cache (Network-first, fallback cache)
- Frontendda “Oxirgi kesh” ma’lumotlarini ko‘rsatish.

---

## DB sxema (Mongo kolleksiyalar)
> Hamma `id` = UUID string

- `profiles`: {id, device_id, name, region, role, language, notification_prefs, created_at}
- `farms`: {id, device_id, name, region, lat, lon, created_at}
- `assets`: {id, device_id, farm_id, type, data, computed, status, created_at, updated_at}
  - type: field|greenhouse|livestock|equipment
  - data: kiritilgan form ma’lumotlari
  - computed: yield_prediction, water_needs, pest_risk, agro_risk_index, etc.
- `tasks`: {id, device_id, farm_id, asset_id, title, due_date, status, source(auto|manual), created_at, completed_at}
- `market_listings`: {id, device_id, status(pending|approved|rejected), category, name, price, location, region, image_base64?, price_history[], created_at}
- `rental_listings`: {id, device_id, status, type(machine|land|building), ownership(private|state), description, price, availability, region, media_base64?, created_at}
- `users_directory`: {id, name, region, profile_photo_base64?, farm_type?, crop_type?}
- `chats`: {id, type(private|group), member_ids[], name?, photo_base64?, created_at}
- `messages`: {id, chat_id, sender_id, type(text|image|video), text?, media_base64?, created_at, likes[], bookmarks[]}
- `lessons`: {id, category, title, kind(video|pdf), url, description?, created_at}
- `lesson_bookmarks`: {id, device_id, lesson_id, created_at}
- `news`: {id, title, body, category, created_at}
- `weather_cache`: {id, region, lat, lon, temp_c, icon, alerts[], fetched_at}

---

## API ro‘yxati (asosiy)
### Bootstrap / Demo
- `GET /api/bootstrap` — app config + demo profil + farm summary
- `POST /api/demo/seed` — demo ma’lumotlar yaratish
- `POST /api/demo/reset` — demo ma’lumotlarni tozalash

### Farms / Assets / Tasks
- `GET /api/farms` `POST /api/farms`
- `GET /api/farms/{farm_id}` `PUT /api/farms/{farm_id}` `DELETE /api/farms/{farm_id}`
- `GET /api/assets` (farm_id, type)
- `POST /api/assets/field|greenhouse|livestock|equipment`
- `PUT /api/assets/{asset_id}` `DELETE /api/assets/{asset_id}`
- `GET /api/tasks` (farm_id)
- `POST /api/tasks` (manual)
- `POST /api/tasks/{task_id}/complete`

### Intelligence (Nazorat)
- `GET /api/risks` (farm_id) — Agro‑Risk index, pest alert, weather warning, moliyaviy risk (heuristic)

### Weather
- `GET /api/weather/current` (region) — temp + icon + cache
- `GET /api/weather/alerts` (region)

### Market
- `GET /api/market/listings` (tabs, filters)
- `POST /api/market/listings` (pending)
- `POST /api/market/listings/{id}/approve` (admin)
- `POST /api/market/listings/{id}/reject` (admin)
- `GET /api/market/insights` (region, category) — trend + “Sell now / wait”

### Rentals
- `GET /api/rentals/listings` (tabs)
- `POST /api/rentals/listings` (pending)
- `POST /api/rentals/listings/{id}/approve|reject` (admin)

### AI (faqat: Xo‘jalik + AI yordamchi)
- `POST /api/ai/chat` — {session_id, text}
- `POST /api/ai/photo` — {session_id, image_base64}

### Community (AI yo‘q)
- `GET /api/community/users`
- `POST /api/community/chats/private` (contact_id)
- `POST /api/community/chats/group` (name, member_ids, photo_base64)
- `GET /api/community/chats`
- `GET /api/community/messages` (chat_id)
- `POST /api/community/messages` (chat_id, type, text?, media_base64?)
- `POST /api/community/messages/{id}/like`
- `POST /api/community/messages/{id}/bookmark`
- `DELETE /api/community/messages/{id}` (admin)
- `POST /api/community/chats/{id}/remove_member` (admin)

### Lessons / News
- `GET /api/lessons` (category)
- `POST /api/lessons/bookmark`
- `GET /api/lessons/bookmarks`
- `GET /api/news`

### Settings / Export
- `GET/PUT /api/profile`
- `GET /api/export/csv` (scope=farm|assets|tasks|market|rentals)

---

## Frontend Flowlar
1) Ilk ochilish:
- `device_id` yaratish → `/api/demo/seed` → `/api/bootstrap`

2) Mening Xo‘jaliklarim:
- Farm tanlash → asset kartalari → “+ Qo‘shish” flow
- Saqlashdan so‘ng backend avtomatik: prediction + calendar + risk

3) Photo AI:
- Rasm yuklash → natija (kasallik/zararkunanda, o‘sish bosqichi, severity, action) → “Kalendarga vazifa qo‘shish”

4) Agro‑Kalendar:
- Auto + manual tasklar, status, (ixtiyoriy) browser notification

5) Market/Ijara:
- Filtrlar → e’lon card → trend → “Aloqa” → Community chatga o‘tish
- “E’lon qo‘shish” (pending) + admin tasdiqlash (Sozlamada admin rejim)

6) Community:
- Shaxsiy/Guruh toggle → chat → like/bookmark
- “AGRIT Kontakt” (floating) → kontakt → private chat
- “Guruh ochish” → nom + rasm + a’zolar

7) Darsliklar:
- Kategoriya → video/pdf → bookmark → offline download (cache)

8) Yangiliklar:
- Feed + weather alert banner

9) Sozlamalar:
- Profil, til, bildirishnomalar, offline status, export CSV/PDF (PDF frontendda)

---

## Test yondashuv
- Backend: CRUD (farms/assets/tasks), demo seed, community chat (like/bookmark/delete), AI endpoints, weather cache.
- Frontend: Bottom nav tartibi, asosiy flowlar (asset qo‘shish, calendar, market listing yaratish, chat yuborish), offline indikator.
- E2E: `testing_agent_v3` + Playwright screenshot.
