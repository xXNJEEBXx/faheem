# 🚀 دليل النشر (Deployment Guide)

هذا المشروع جاهز للنشر على **Vercel** (للواجهة الأمامية) و **Railway** (للواجهة الخلفية `Laravel` + محرك «مختبر فهيم التطوري» `Python FastAPI + PyTorch`).

---

## 1️⃣ الواجهة الأمامية (Frontend) — Vercel

1. أنشئ مشروعاً أو استخدم مشروعك الحالي في [Vercel](https://vercel.com).
2. في إعدادات المشروع (Project Settings):
   - **Root Directory:** `src/frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. متغيرات البيئة (Environment Variables):
   - `VITE_API_URL`: رابط Laravel API على Railway (مثلاً `https://faheem-production.up.railway.app/api`).
   - *(لا يلزم إضافة متغير جديد لـ Vercel؛ لأن الواجهة تتصل بمحرك «مختبر فهيم التطوري» تلقائياً عبر Laravel Proxy على `/api/evolution/*`. كما يدعم اختيارياً `VITE_AI_ENGINE_URL` إذا رغبت بالاتصال المباشر).*

---

## 2️⃣ الواجهة الخلفية (Laravel Backend) — Railway

1. في مشروعك على [Railway](https://railway.app) للخدمة الحالية:
   - **Root Directory:** `src/backend`
   - يكتشف Railway ملف `src/backend/Dockerfile` تلقائياً.
2. في قسم **Variables** أضف/تأكد من المتغيرات التالية:
   - `APP_KEY`: مولّد عبر `php artisan key:generate --show`
   - `APP_DEBUG`: `false`
   - `APP_URL`: رابط خدمة Laravel على Railway
   - `OPENROUTER_API_KEY` أو `GEMINI_API_KEY`: لتشغيل **تحدي المحادثة الذكية** (النظام الكلاسيكي)
   - `AI_ENGINE_URL`: رابط خدمة محرك البايثون الجديدة على Railway لتشغيل **مختبر فهيم التطوري** (يفضّل الرابط الداخلي مثل `http://<ai-engine-service>.railway.internal:8001` أو الرابط العام للخدمة)
   - `AI_ENGINE_TIMEOUT`: `60` *(اختياري — الافتراضي 60 ثانية)*
   - `PORT`: يضيفه Railway تلقائياً.
3. **قاعدة البيانات:** اربط خدمة MySQL/PostgreSQL بمتغيرات `DB_HOST`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`.

---

## 3️⃣ محرك الذكاء الاصطناعي لـ «مختبر فهيم التطوري» (Python AI Engine) — Railway

1. داخل **نفس مشروع Railway** اضغط **`+ New`** ← **`GitHub Repo`** ← اختر نفس المستودع.
2. في إعدادات الخدمة الجديدة (**Settings**):
   - **Root Directory:** `src/ai_engine`
   - سيكتشف Railway ملف `src/ai_engine/Dockerfile` تلقائياً (يبني PyTorch CPU-only خفيف وسريع).
   - **Healthcheck Path (اختياري):** `/health`
3. **التخزين الدائم للأوزان (Volume — اختياري وموصى به):**
   - من إعدادات خدمة البايثون أضف **Volume** بمسار التثبيت: `/app/storage`
   - عند أول تشغيل، يقوم `docker-entrypoint.sh` تلقائياً بنسخ الأوزان الأولية الجاهزة من `seed_storage/` إلى `/app/storage` إذا كان فارغاً، وبعد ذلك يحتفظ بكل ما يتعلمه فهيم والمُخمّن عبر عمليات النشر.
4. انسخ الرابط الداخلي للخدمة (من تبويب **Settings ← Networking ← Private Networking**) وأضفه في متغير `AI_ENGINE_URL` داخل خدمة Laravel أعلاه (مثلاً `http://faheem-ai-engine.railway.internal:8001`).

---

## 💻 التشغيل المحلي (Local Development)

```bash
# 1. تشغيل محرك «مختبر فهيم التطوري» (Port 8001)
cd src/ai_engine
pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8001

# 2. تشغيل خادم Laravel (Port 8000)
cd src/backend
php artisan serve

# 3. تشغيل الواجهة الأمامية (Port 5173)
cd src/frontend
npm install
npm run dev
```

---

## 📁 ملفات التكوين الأساسية

- `src/frontend/vercel.json`: توجيه SPA في Vercel.
- `src/backend/Dockerfile` و `src/backend/docker-entrypoint.sh`: بناء وتشغيل PHP 8.2 + Apache لخدمة Laravel.
- `src/ai_engine/Dockerfile` و `src/ai_engine/docker-entrypoint.sh`: بناء وتشغيل Python 3.11 + FastAPI + CPU PyTorch مع التهيئة التلقائية من `seed_storage/`.
