``markdown
<div align="center">

  📦 StockPulse

  Full-Stack Inventory Management & Atomic Order Desk  

Production-minded inventory control and order processing workspace engineered with **Django REST Framework** and **Next.js (App Router)**.

[![Django](https://img.shields.io/badge/Django-092E20?style=for-the-badge&logo=django&logoColor=white)](https://www.djangoproject.com/)
[![DRF](https://img.shields.io/badge/DRF-Token%20Auth-ff1709?style=for-the-badge&logo=django&logoColor=white)](https://www.django-rest-framework.org/)
[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)

</div>

---

   ✨ Key Highlights

- **Atomic Order Execution** — Wraps checkout in `@transaction.atomic` with row-level `select_for_update()` locks so concurrent orders cannot oversell stock.
- **Idempotent Checkout** — Honors `Idempotency-Key` headers to safely deduplicate retries after timeouts or flaky connections.
- **Token-Gated Mutations** — Protects `POST` and `PATCH` workflows with DRF `TokenAuthentication`, surfacing `401` states cleanly via `AuthModal` and `authHeaders()`.
- **Audit-Ready Ledger** — Records every `IN`, `OUT`, and `ADJUST` movement with deltas, timestamps, and notes.
- **Operator-First Workspace** — Desktop-wide teal/cyan UI with dark mode, instant `+10` restocks, SKU/name search, low-stock filtering (`≤ 5`), and inline price/delta editing.
- **Excel-Friendly Export** — Downloads UTF-8 BOM CSV order summaries directly from the API.

---

   🏗️ Tech Stack

| Layer | Stack |
| :--- | :--- |
| **Backend** | Python, Django, Django REST Framework, `rest_framework.authtoken`, `django-cors-headers`, SQLite (dev) |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS |
| **Reliability** | Atomic DB transactions, row-level locking, idempotency keys, explicit CORS headers |

---

   📁 Repository Layout

```text
stockpulse/
├── backend/
│   ├── backend/          # Settings, URL routing, CORS & DRF auth config
│   ├── inventory/        # Models, serializers, views, auth_views, migrations
│   └── manage.py
└── frontend/
    ├── public/           # Static assets
    └── src/app/
        ├── components/   # AuthModal, SiteHeader, SiteFooter, StockPulseWorkspace, ThemeToggle
        ├── lib/          # auth.ts (localStorage helpers & Authorization header builder)
        ├── globals.css
        ├── layout.tsx
        ├── page.tsx
        └── types.ts

```

---

   🚀 Quick Start

    Prerequisites

* Python 3.10+
* Node.js 18+

    1. Backend

```bash
cd backend
python -m venv .venv

# Windows (PowerShell)
.venv\Scripts\Activate.ps1
# macOS / Linux
# source .venv/bin/activate

pip install django djangorestframework django-cors-headers
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver

```

API base URL: `http://127.0.0.1:8000`

### 2. Frontend

```bash
cd frontend
npm install
npm run dev

```

App URL: `http://localhost:3000`

Create `frontend/.env.local` if your API runs elsewhere:

```env
NEXT_PUBLIC_API_URL=[http://127.0.0.1:8000](http://127.0.0.1:8000)

```

---

   🔌 API Endpoints

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login/` | No | Exchange credentials for a DRF token |
| `POST` | `/api/auth/logout/` | Yes | Revoke the active token |
| `GET` | `/api/products/` | No | List active products (`?q=`, `?low_stock=1`) |
| `POST` | `/api/products/` | Yes | Create a product and log initial `IN` movement |
| `PATCH` | `/api/products/<id>/` | Yes | Update product fields (e.g., `price`) |
| `PATCH` | `/api/products/<id>/stock/` | Yes | Apply an atomic stock `delta` with a note |
| `GET` | `/api/orders/` | No | Fetch recent orders with line items |
| `POST` | `/api/orders/` | Yes | Place an atomic order (`Idempotency-Key` supported) |
| `GET` | `/api/orders/export.csv` | No | Export orders as UTF-8 BOM CSV |
| `GET` | `/api/movements/` | No | Query stock movement history (`?sku=`) |

---

   🔒 Production Notes

* Move `SECRET_KEY`, `DEBUG = False`, and `ALLOWED_HOSTS` to environment variables before deploying.
* Restrict `CORS_ALLOW_ALL_ORIGINS` to your production frontend origin(s) and serve over HTTPS.
* Swap SQLite for PostgreSQL when scaling write concurrency.

---

   👨‍💻 Author

  Mohammadali Sanginabadi   — [@sanginabadim](https://github.com/sanginabadim)

