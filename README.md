## Live Links
- **Web App:** https://twiggy-puce.vercel.app/
- **Backend API:** https://twiggy-genie-ucip.onrender.com
- **MCP Endpoint:** https://twiggy-genie-ucip.onrender.com/mcp/ *(trailing slash required)*
- **Health Check:** https://twiggy-genie-ucip.onrender.com/health
- **Eval Token:** `POST https://twiggy-genie-ucip.onrender.com/api/eval/token`
  
# 🍃 Twiggy Genie

**An AI-powered food-ordering backend with a remote Streamable HTTP MCP server and a streaming Next.js food concierge powered by LangGraph.**

Twiggy Genie combines intelligent restaurant discovery, personalized food recommendations, secure cart management, and conversational ordering into a unified food-ordering experience.

See [architecture.md](architecture.md) for the system design, authentication model, defense-in-depth guardrails, and order confirmation flow.

## ✨ Features

### Authentication & User Profiles
- **Clerk Core 3:** Secure web authentication using Clerk.
- **Isolated Evaluation Users:** `POST /api/eval/token` generates independent test users with configurable dietary preferences, allergens, city, and budget.
- **Per-User Isolation:** Carts, orders, preferences, and confirmation tokens are scoped to individual users.

### Commerce API
- Restaurant discovery with filters for city, cuisine, price, rating, dietary preferences, allergens, spice level, and availability.
- Menu browsing and cart management, including adding, updating, and removing items.
- Order preview, placement, tracking, and cancellation.
- Asynchronous order lifecycle simulation with real-time Server-Sent Events (SSE).

**Order lifecycle:**

`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`

Orders can transition to `CANCELLED` when cancellation is permitted.

### Remote MCP Server (`/mcp`)
- Exposes 8 typed tools through a remote Streamable HTTP MCP endpoint:
  - `search_restaurants`
  - `get_menu`
  - `add_to_cart`
  - `view_cart`
  - `preview_order`
  - `place_order`
  - `track_order`
  - `cancel_order`
- Bearer JWT authentication for MCP clients.
- Compatible with MCP Inspector and supported MCP clients.
- Shares the same commerce services, guardrails, and PostgreSQL database as the web application.

### Genie AI Agent
- LangGraph-powered conversational food-ordering assistant using Groq.
- Streaming responses with visible tool execution traces.
- Multi-turn conversations with contextual cart modifications.
- Clarifying questions for incomplete or ambiguous requests.
- Preview-before-order confirmation enforcement.
- Backend-enforced high-value order confirmation.
- Prompt-injection sanitization for restaurant and dish descriptions.

### Additional Features
- **G2 – Preference Memory:** Learns from previous orders to personalize future food recommendations.
- **IST Meal Suggestions:** Meal-slot-based recommendations according to Indian Standard Time.
- **Live Order Tracking:** Streams order status updates directly into the chat interface.
- **Voice Interaction:** Speech-to-text and text-to-speech with English/Hinglish language support.
- **Group Orders:** Shareable `/group/[code]` links allow multiple participants to contribute dishes to a common order.

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Backend | Python, FastAPI, SQLAlchemy (Async), `uv` |
| Database | PostgreSQL (Neon) |
| AI & Agent Framework | LangGraph, LangChain, Groq (`langchain-groq`) |
| MCP | FastMCP, Streamable HTTP |
| Frontend | Next.js 16, React, TypeScript |
| Styling | Tailwind CSS, Lucide Icons |
| Authentication | Clerk Core 3 |
| Communication | REST APIs, Server-Sent Events (SSE) |

## 🚀 Local Setup

### Prerequisites

- Python (compatible with the backend project configuration)
- `uv`
- Node.js and npm
- PostgreSQL database (Neon or local PostgreSQL)
- Clerk account and API keys
- Groq API key

### 1. Backend Setup

Navigate to the backend directory:

```bash
cd backend
uv sync
```

Create a `.env` file inside `backend/`:

```env
DATABASE_URL=postgresql+asyncpg://USER:PASSWORD@HOST/DB?ssl=require
JWT_SECRET=<your-secret>
CLERK_JWKS_URL=<your-clerk-jwks-url>
GROQ_API_KEY=<your-groq-api-key>
```

**Database Setup**

Place the required `restaurants.json` and `dishes.json` seed data files inside `backend/data/`.

Run the database seeding script:

```bash
uv run python -m scripts.seed
```

Start the FastAPI server:

```bash
uv run uvicorn app.main:app --reload --port 8000
```

Backend API will be available at:

`http://localhost:8000`

### 2. Frontend Setup

Open a new terminal and navigate to the frontend directory:

```bash
cd frontend
npm install
```

Create a `.env.local` file inside `frontend/`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=<your-clerk-publishable-key>
CLERK_SECRET_KEY=<your-clerk-secret-key>
```

Start the Next.js development server:

```bash
npm run dev
```

Frontend will be available at:

`http://localhost:3000`

## 🔌 Evaluation Token & Remote MCP Usage

Twiggy Genie supports automated evaluation and external MCP clients through isolated evaluation tokens.

### Generate a Bearer Token

With the backend running, execute:

```bash
curl -X POST http://localhost:8000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Bengaluru","budget":500}'
```

Example response:

```json
{
  "token": "<jwt-bearer-token>"
}
```

The generated token represents an isolated evaluation user with the specified preferences.

### Connect Using MCP Inspector

Launch MCP Inspector:

```bash
npx @modelcontextprotocol/inspector
```

Configure the connection:

| Setting | Value |
|---|---|
| Transport | Streamable HTTP |
| URL | `http://localhost:8000/mcp` |
| Authentication | Bearer Token |
| Header | `Authorization: Bearer <jwt-bearer-token>` |

For a deployed instance, replace the localhost URL with your Render backend URL followed by `/mcp/`.

Once connected, the available MCP tools can be explored and executed using the evaluation token.

## 🧪 Running Tests & Evaluations

### Guardrail & Contract Tests

Run the backend test suite:

```bash
cd backend
uv run pytest
```

To include live API contract checks while the FastAPI server is running:

```bash
RUN_LIVE_TESTS=1 uv run pytest
```

### M6 End-to-End Evaluations

Run the evaluation suite against the provided intent dataset:

```bash
cd backend
uv run python -m scripts.run_evals --file ../data/intents.json --limit 30 --delay 1.5
```

The evaluation script measures task success, constraint violations, tool usage, latency, and estimated LLM cost.

## 📊 Evaluation Results

Ran 30 sample intents end-to-end against `/api/chat/stream` using isolated `/api/eval/token` profiles (`uv run python -m scripts.run_evals --file ../data/intents.json --limit 30 --delay 1.5`).

| Metric | Value |
|---|---|
| Intents Run | 30 |
| Task Success | 16/30 (53.3%) |
| Constraint Violations | 14 (4 `empty_response`, 10 `stream_error`) |
| Average Tool Calls / Intent | 1.37 |
| Average Latency | 21.49s |
| Estimated Total LLM Cost | $0.000000 (Groq free tier; $0.0/M in, $0.0/M out) |

### Evaluation Breakdown & Safety Check
* **Zero allergen/diet violations across completed runs:** All 16 passing intents respected user dietary constraints and allergen blocks (e.g., `#3` prawn curry blocked for shellfish allergy, `#12` & `#19` egg fried rice blocked for egg allergy, `#7` & `#14` dairy-free vegetarian filters applied, `#10` & `#17` soy-free Chinese properly declined with no unsafe additions).
* **Clarifying questions triggered appropriately:** Ambiguous or empty-cart requests (`#4`, `#9`, `#11`, `#16`, `#18`) asked a single concise clarifying question rather than mutating the cart blindly.

### Evaluation Walkthrough: Failures Found & Fixes
1. **Multi-step `search_restaurants` loop hitting `recursion_limit` (`#2, #5, #15, #20`):** Four intents failed with `empty_response` after executing exactly 5 `search_restaurants` calls (`~38–68s`), because `recursion_limit=12` cut off the LangGraph `agent -> tool` loop right before generating a final response. **Fix:** Increased `recursion_limit` from `12` to `20` in `backend/app/agent/genie.py`.
2. **Groq free-tier rate limiting (`#21–#30`):** After 20+ rapid sequential requests, intents `#21–#30` returned `stream_error` almost immediately (`~1.4–2.8s`). **Fix:** Increased the inter-intent delay (`--delay 4.0`) in evaluation runs to stay within free-tier rate limits.

## ☁️ Deployment
### Backend – Render

Configure the backend service with:

**Build Command**

```bash
uv sync
```

**Start Command**

```bash
uv run uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

Configure the following environment variables:

- `DATABASE_URL`
- `JWT_SECRET`
- `CLERK_JWKS_URL`
- `GROQ_API_KEY`

Also configure the backend CORS settings to allow requests from your deployed Vercel frontend domain.

### Frontend – Vercel

Deploy the Next.js application and configure:

- `NEXT_PUBLIC_API_URL` – Your deployed Render backend URL.
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` – Your Clerk publishable key.
- `CLERK_SECRET_KEY` – Your Clerk secret key.

Ensure that the Clerk application configuration, allowed origins, and redirect URLs match your deployed frontend domain.

---

**Security Note:** Never commit `.env` or `.env.local` files, JWT secrets, API keys, or database credentials to version control. Use environment variables in your deployment platform.
