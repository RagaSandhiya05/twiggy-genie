# 🍽️ Twiggy Genie

### An MCP-Powered AI Food Ordering Agent

**Twiggy Genie** is an AI-assisted food discovery and ordering platform that transforms natural-language conversations into actionable food-ordering workflows.

Users can explore restaurants, discover dishes, manage carts, and place orders through a web interface or Genie, the integrated AI assistant. Powered by **Gemini function calling** and an authenticated **Model Context Protocol (MCP) server**, Twiggy Genie can also connect with AI clients such as Claude and Cursor.

Its key differentiator is that critical commerce rules are enforced by the backend—not left to the AI model. Dietary and allergen checks, cart validation, order previews, and explicit confirmation requirements are handled through server-side logic.

> **Safety first:** Dietary and allergen filters are best-effort checks against the available dataset, not guarantees against cross-contamination. Always verify allergen information directly with the restaurant. Orders require an order preview and explicit confirmation before placement.


<p align="center">
  <a href="https://twiggy-genie-hvqd.vercel.app">
    <img src="https://img.shields.io/badge/Live%20Demo-Explore-F97316?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo">
  </a>
</p>


---

## 📑 Table of Contents

- [✨ Features](#-features)
  - [🍕 Smart Food Discovery](#-smart-food-discovery)
  - [🤖 AI-Powered Genie](#-ai-powered-genie)
  - [🛒 Secure Commerce Workflow](#-secure-commerce-workflow)
  - [👤 User Management](#-user-management)
  - [🛠️ Admin Management](#️-admin-management)
  - [🎨 Web Application](#-web-application)
- [🏗️ Architecture](#️-architecture)
- [📸 Application Screenshots](#-application-screenshots)
- [📁 Project Structure](#-project-structure)
- [🚀 Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [1. Clone the repository](#1-clone-the-repository)
  - [2. Configure environment variables](#2-configure-environment-variables)
  - [3. Set up the backend](#3-set-up-the-backend)
  - [4. Set up the frontend](#4-set-up-the-frontend)
- [🔌 API Overview](#-api-overview)
- [🧠 Gemini AI Configuration](#-gemini-ai-configuration)
- [🔗 Model Context Protocol (MCP)](#-model-context-protocol-mcp)
- [🔐 Admin Provisioning](#-admin-provisioning)
- [🐳 Docker Compose](#-docker-compose)
- [🧪 Testing](#-testing)
- [⚙️ Environment Variables](#️-environment-variables)
- [📸 Food Photography](#-food-photography)
- [⚠️ Limitations](#️-limitations)
- [🌱 Future Scope](#-future-scope)
- [👩‍💻 Project](#project)


---

## ✨ Features

### 🍕 Smart Food Discovery
- Explore a dataset of **120 restaurants and 3,000 dishes**.
- Search restaurants and dishes.
- Filter by city, cuisine, rating, price, delivery time, dietary preferences, and allergens.
- Browse restaurant menus with dish-level information.
- Receive personalized food recommendations.

### 🤖 AI-Powered Genie
- Natural-language food discovery and ordering.
- Gemini-powered function calling.
- MCP-based access to authenticated commerce operations.
- Eight MCP tools for restaurant discovery, menus, carts, and order workflows.
- Persistent conversations and chat history.
- Server-side tool execution and order-confirmation safeguards.
- Protection against prompt injection from untrusted restaurant text.

### 🛒 Secure Commerce Workflow
- Add, update, and remove cart items.
- One restaurant per cart.
- Automatic tax and delivery-fee calculations.
- Order preview before placement.
- Time-limited order confirmation.
- Additional confirmation for high-value orders.
- Order history, cancellation, and status tracking.
- Simulated delivery status progression.

### 👤 User Management
- Email/password registration and login.
- JWT authentication and token revocation on logout.
- Personalized dietary preferences.
- Saved delivery addresses.
- Default address selection.
- Checkout address snapshots stored with orders.

### 🛠️ Admin Management
- Explicit administrator provisioning.
- Role-based authorization.
- Admin dashboard and overview.
- Restaurant and menu management.
- Order listing and status management.

### 🎨 Web Application
- Responsive Next.js interface.
- Restaurant browsing and menu discovery.
- Integrated AI chat experience.
- Cart and checkout pages.
- Order history and tracking.
- Profile and address management.
- Admin dashboard.
- Food photography with graceful fallback behavior.

---

## 🏗️ Architecture


<p align = center>
<img width="2172" height="724" alt="Modern AI Commerce Architecture Flowchart" src="https://github.com/user-attachments/assets/411894f1-7d0f-480f-80c1-03c89ee490e3" />
</p>


### Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Backend | Python, FastAPI |
| Database | SQLite, PostgreSQL configuration |
| ORM & Migrations | SQLAlchemy, Alembic |
| AI Integration | Google Gemini API, Function Calling |
| Agent Communication | Model Context Protocol (MCP) |
| Authentication | JWT |
| Frontend Styling | CSS, Tailwind-based utility classes |
| Deployment | Docker, Docker Compose |
| Testing | Pytest |


---


## 📸 Application Screenshots

### 1. Onboarding & Account Creation

<em>Split-screen sign-up experience capturing user preferences—city, diet, allergies, and default budget—alongside the Twiggy Genie value proposition.</em>  


<p align = center>
  <img width="1917" height="866" alt="Screenshot 2026-12-27 130224" src="https://github.com/user-attachments/assets/4dc416e8-9be0-4f23-a681-5a8f17aa4855" />
</p>

---

  
### 2. AI Craving Assistant (Genie)

<em>Conversational meal-discovery interface with quick prompt chips, a live cart sidebar, and natural-language ordering support.</em>


<p align = center>
  <img width="1917" height="866" alt="Screenshot 2026-12-27 130539" src="https://github.com/user-attachments/assets/900f9924-852a-44f6-8874-69c6dffa6d9a" />
</p>

---


### 3. Restaurant Discovery & Filtering

<em>Catalog view featuring cuisine tags, ratings, delivery estimates, price tiers, and filters for sorting restaurants.</em>


<p align = center>
  <img width="1407" height="607" alt="Screenshot 2026-12-27 130704" src="https://github.com/user-attachments/assets/4d0b7042-5881-4a5a-a077-11e774d84f26" />
</p>

---

### 4. Restaurant Menu View

<em>Itemized menu layout displaying dish imagery, dietary tags, ratings, prep/delivery times, allergen notes, and cart actions.</em>


<p align = center>
  <img width="1405" height="793" alt="Screenshot 2026-12-27 132029" src="https://github.com/user-attachments/assets/8d0375c6-7559-4356-ab49-53ff23fe377a" />
</p>

---


### 5. Menu Variations & Combos

<em>Extended menu catalog showcasing combo meals, regional specials, ratings, and allergen transparency.</em>


<p align = center>
  <img width="1402" height="868" alt="Screenshot 2026-12-27 132125" src="https://github.com/user-attachments/assets/6ccd4fa2-b493-45aa-8746-6a911966eeb3" />
</p>

---

### 6. Cart Summary & Pricing Breakdown

<em>Slide/card cart view calculating subtotal, delivery fee, taxes, total payable amount, and order preview trigger.</em>


<p align = center>
  <img width="497" height="517" alt="Screenshot 2026-12-27 132227" src="https://github.com/user-attachments/assets/df5a193e-be23-4b20-a2fd-e7beb76d4771" />
</p>

---


### 7. Conversational Order Preview & Confirmation

<em>Assistant-guided checkout flow summarizing cart totals, requiring explicit confirmation, and returning a generated order ID.</em>


<p align = center>
  <img width="1516" height="805" alt="Screenshot 2026-12-27 132424" src="https://github.com/user-attachments/assets/bf865e2a-34bd-4b4e-b5c7-654b94b8be75" />
</p>

---


### 8. Order History

<em>Chronological list of past and active orders with status badges, timestamps, item counts, and quick tracking links.</em>


<p align = center>
  <img width="925" height="613" alt="Screenshot 2026-12-27 132456" src="https://github.com/user-attachments/assets/5da0be3c-d77d-4879-a3a0-6601cf5c0df4" />
</p>

---

### 9. Live Order Tracking

<em>Milestone timeline tracking an order from placement through acceptance, preparation, dispatch, and delivery.</em>


<p align = center>
  <img width="772" height="747" alt="Screenshot 2026-12-27 132543" src="https://github.com/user-attachments/assets/75038866-4acb-45e2-bd3f-414176ccd670" />
</p>

---


### 10. Development Environment & Server Execution


<em>Terminal output showing the Next.js 15 frontend running locally with route compilation and API/page request logs.</em>

<p align = center>
  <img width="880" height="807" alt="Screenshot 2026-12-27 132757" src="https://github.com/user-attachments/assets/01103eb3-b48e-498b-b04b-dac22ff09b6b" />
</p>


---

## 📁 Project Structure

```text
twiggy-genie/
│
├── backend/
│   ├── alembic/
│   │   ├── versions/
│   │   │   └── 0001_initial_schema.py
│   │   ├── env.py
│   │   └── script.py.mako
│   │
│   ├── app/
│   │   ├── __init__.py
│   │   ├── core.py
│   │   ├── genie.py
│   │   ├── main.py
│   │   └── mcp_server.py
│   │
│   ├── scripts/
│   │   ├── create_admin.py
│   │   └── evaluate.py
│   │
│   ├── tests/
│   │   ├── test_api.py
│   │   ├── test_core.py
│   │   ├── test_genie.py
│   │   └── test_mcp.py
│   │
│   ├── Dockerfile
│   ├── alembic.ini
│   └── requirements.txt
│
├── dataset/
│   ├── README.md
│   ├── dishes.json
│   ├── intents.json
│   └── restaurants.json
│
├── docs/
│   ├── EVALUATION.md
│   ├── IMAGE_ATTRIBUTION.md
│   └── MCP_SETUP.md
│
├── frontend/
│   ├── app/
│   │   ├── admin/
│   │   │   └── page.tsx
│   │   │
│   │   ├── checkout/
│   │   │   └── page.tsx
│   │   │
│   │   ├── orders/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   │
│   │   ├── profile/
│   │   │   └── page.tsx
│   │   │
│   │   ├── browse.tsx
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   │
│   ├── lib/
│   │   ├── Photo.tsx
│   │   └── images.ts
│   │
│   ├── Dockerfile
│   ├── next-env.d.ts
│   ├── next.config.mjs
│   ├── package-lock.json
│   ├── package.json
│   ├── postcss.config.mjs
│   ├── tsconfig.json
│   └── tsconfig.tsbuildinfo
│
├── .dockerignore
├── .env.example
├── .gitignore
├── PROJECT_STATUS.md
├── README.md
└── docker-compose.yml
```

---

## 🚀 Getting Started

### Prerequisites

- Python 3.12+
- Node.js 22+
- npm
- Git
- A Google Gemini API key for AI-powered chat

SQLite is sufficient for local development. PostgreSQL is available through the Docker Compose configuration.

### 1. Clone the repository

```bash
git clone https://github.com/RagaSandhiya05/twiggy-genie.git
cd twiggy-genie
```

### 2. Configure environment variables

Create your local environment file:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Update the configuration:

```env
JWT_SECRET=your-strong-random-secret
DATABASE_URL=sqlite:///twiggy.db

GEMINI_API_KEY=your-gemini-api-key
AI_MODEL=gemini-3.5-flash-lite

MCP_PUBLIC_URL=http://127.0.0.1:8000/mcp
API_URL=http://127.0.0.1:8000

SIMULATOR_INTERVAL_SECONDS=15
DELIVERY_AVERAGE_SPEED_KMPH=20
ORDER_CONFIRMATION_TTL_SECONDS=300

ENABLE_EVAL_TOKEN=false

ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your-strong-admin-password
```

Generate a JWT secret:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Keep `.env` private. Never commit API keys, passwords, or signing secrets to GitHub.

**Database note:** The SQLite URL above is an example for a fresh local setup. If you are using an existing database, preserve its actual path rather than creating a new empty database.

### 3. Set up the backend

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv .venv
```

Activate it on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

On macOS/Linux:

```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Run database migrations:

```bash
alembic upgrade head
```

Start FastAPI:

```bash
uvicorn app.main:app --reload
```

Backend:

- API: http://127.0.0.1:8000
- Interactive API documentation: http://127.0.0.1:8000/docs

The application seeds missing bundled restaurant and dish records at startup without overwriting existing administrative changes.

### 4. Set up the frontend

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm ci
```

Start the development server:

```bash
npm run dev
```

Open:

**http://localhost:3000**

The frontend forwards `/api/*` requests to the backend using `API_URL`, which defaults to `http://127.0.0.1:8000`.

---

## 🔌 API Overview

User endpoints require:

```http
Authorization: Bearer <JWT>
```

Registration and login are public.

| Module | Endpoint | Description |
|---|---|---|
| Auth | `POST /api/auth/register` | Register a user |
| Auth | `POST /api/auth/login` | Authenticate a user |
| Auth | `POST /api/auth/logout` | Revoke the current token |
| Profile | `GET/PUT /api/profile` | Read and update preferences |
| Addresses | `GET/POST /api/addresses` | List and create addresses |
| Addresses | `PUT/DELETE /api/addresses/{id}` | Update and delete addresses |
| Restaurants | `GET /api/restaurants` | Discover restaurants |
| Menu | `GET /api/restaurants/{id}/menu` | Retrieve restaurant menus |
| Dishes | `GET /api/dishes` | Search dishes |
| Cart | `GET /api/cart` | Retrieve cart |
| Cart | `PUT /api/cart/items` | Update cart items |
| Orders | `POST /api/orders/preview` | Preview an order |
| Orders | `POST /api/orders` | Place a confirmed order |
| Orders | `GET /api/orders` | Retrieve order history |
| Orders | `GET /api/orders/{id}` | Track an order |
| Orders | `POST /api/orders/{id}/cancel` | Cancel an eligible order |
| Genie | `POST /api/genie/chat` | AI chat with SSE events |
| Genie | `GET /api/genie/conversations` | Retrieve saved conversations |
| Admin | `/api/admin/*` | Administrator-only operations |

For the complete interactive API schema, visit `/docs` while the backend is running.

---

## 🧠 Gemini AI Configuration

Twiggy Genie uses the Gemini API for natural-language interactions and function calling.

1. Visit [Google AI Studio](https://aistudio.google.com/apikey).
2. Create an API key.
3. Add it to your `.env` file:

```env
GEMINI_API_KEY=your-gemini-api-key
AI_MODEL=gemini-3.5-flash-lite
```

Genie uses Gemini's function-calling capabilities to interact with the commerce operations exposed through the MCP integration.

Without a valid API key, the core application can still operate, but AI chat requires a configured provider.

---

## 🔗 Model Context Protocol (MCP)

Twiggy Genie exposes an authenticated MCP endpoint:

```text
http://localhost:8000/mcp
```

The MCP server exposes eight tools for food discovery and commerce workflows.

Supported capabilities include:

- Restaurant discovery.
- Menu retrieval.
- Dish search.
- Cart operations.
- Order preview and placement.
- Order tracking.
- Order cancellation.

MCP requests use the same JWT authentication as the REST API.

See [docs/MCP_SETUP.md](docs/MCP_SETUP.md) for client configuration and integration instructions.

---

## 🔐 Admin Provisioning

Administrator access must be explicitly provisioned.

Configure:

```env
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your-strong-admin-password
```

Run the provisioning script:

```bash
cd backend
python scripts/create_admin.py
```

The script creates or promotes the specified account and resets its password.

Admin APIs require the administrator role. Keep admin credentials private and never commit them to the repository.

---

## 🐳 Docker Compose

Twiggy Genie also includes a Docker Compose configuration with a PostgreSQL service.

This is an optional deployment path; it is separate from the default SQLite local-development setup.

Configure the PostgreSQL environment variables in `.env`, including:

```env
POSTGRES_PASSWORD=your-strong-postgres-password
DATABASE_URL=postgresql+psycopg://twiggy:your-strong-postgres-password@localhost:5432/twiggy
JWT_SECRET=your-strong-random-secret
```

Run from the repository root:

```bash
docker compose up --build
```

Services:

| Service | Local URL |
|---|---|
| Web application | http://localhost:3000 |
| FastAPI backend | http://localhost:8000 |
| API documentation | http://localhost:8000/docs |

PostgreSQL data is stored in the `twiggy_postgres` named volume. The backend container runs Alembic migrations before starting FastAPI.

---

## 🧪 Testing

Run the backend test suite:

```bash
cd backend
pip install -r requirements.txt
python -m pytest -q
```

Build the frontend:

```bash
cd frontend
npm ci
npm run build
```

The project includes tests covering commerce rules, authentication, API isolation, MCP workflows, and Genie confirmation gating.

Live Gemini tests require a valid API key and network access. PostgreSQL and Docker integration should be validated in the target environment.

---

## ⚙️ Environment Variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLAlchemy database connection |
| `JWT_SECRET` | JWT signing secret |
| `GEMINI_API_KEY` | Google Gemini API key |
| `AI_MODEL` | Gemini model identifier |
| `MCP_PUBLIC_URL` | MCP endpoint used by Genie |
| `API_URL` | Backend URL used by the frontend |
| `ADMIN_EMAIL` | Administrator account email |
| `ADMIN_PASSWORD` | Administrator account password |
| `POSTGRES_PASSWORD` | PostgreSQL password for Docker deployment |
| `ORDER_CONFIRMATION_TTL_SECONDS` | Order-preview expiry duration |
| `SIMULATOR_INTERVAL_SECONDS` | Simulated delivery progression interval |
| `DELIVERY_AVERAGE_SPEED_KMPH` | Delivery ETA simulator assumption |
| `ENABLE_EVAL_TOKEN` | Enables the evaluation-token helper; disabled by default |

---

## 📸 Food Photography

Dish and cuisine cards use remote Unsplash food photographs through a centralized image mapping module:

```text
frontend/lib/images.ts
```

Images include descriptive alternative text, lazy loading, and fallback handling.

Image sources and photographer credits are documented in:

[docs/IMAGE_ATTRIBUTION.md](docs/IMAGE_ATTRIBUTION.md)

These images are illustrative. Restaurant records are synthetic demonstration data and do not represent verified photographs of actual restaurant establishments.

---

## ⚠️ Limitations

Twiggy Genie is a functional demonstration platform, not a live commercial food-delivery network.

- Restaurant and dish records are bundled synthetic demonstration data.
- Dietary and allergen checks cannot guarantee the absence of cross-contamination.
- Real payment gateway processing is not implemented.
- Live restaurant inventory synchronization is not implemented.
- Delivery progression is simulated and is not connected to a courier provider.
- Production deployment requires environment-specific security, database, and integration validation.
- Food photography relies on remote CDN availability.

---

## 🌱 Future Scope

Potential extensions include:

- Real payment gateway integration.
- Live restaurant inventory and availability synchronization.
- Courier partner integration and GPS-based tracking.
- Restaurant onboarding and self-service management.
- More advanced recommendation and personalization models.
- Production-grade monitoring and observability.

---

<a id="project"></a>
## 👩‍💻 Project

**Twiggy Genie — An MCP-powered AI food-ordering agent that turns natural-language requests into secure, personalized food-ordering workflows.**

Built with a focus on AI-agent interoperability, server-side business-rule enforcement, and practical conversational commerce.

---

<p align = center>
<b><i>Turning conversations into smarter food experiences.</b></i>
</p>

---

Twiggy Genie was developed as part of the [India AI Open Hackathon](https://indiaaiopen.acciojob.com/aiopen/), an opportunity to explore innovative applications of Artificial Intelligence and build practical AI-powered solutions.

---
