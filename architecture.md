# Twiggy Genie — Architecture

Twiggy Genie exposes a food-ordering backend across two surfaces backed by the same commerce rules and PostgreSQL database: a remote Streamable HTTP MCP server (`/mcp`) and a streaming LangGraph web assistant (**Genie**).

## System Overview

```mermaid
flowchart LR
    U["Browser / Next.js App"] -->|"Clerk Bearer JWT"| API["FastAPI Backend"]
    M["MCP Client: Inspector / Claude / Cursor"] -->|"Eval or User Bearer JWT"| MCP["MCP Streamable HTTP"]
    API --> G["Genie LangGraph Agent"]
    G --> SAN["sanitizer.py"]
    G --> SVC["services/commerce.py"]
    MCP --> SVC
    SVC --> GRD["services/guardrails.py"]
    SVC --> DB[("PostgreSQL")]
    SVC --> SIM["services/simulator.py"]
    SIM -->|"SSE events"| U
```

## Core Components

### 1. Auth & Per-User Isolation

- **Web users:** Authenticated via Clerk Core 3 (`useAuth().getToken()`), verified in FastAPI against `CLERK_JWKS_URL`.
- **Automated tests & MCP clients:** `POST /api/eval/token` creates a fresh isolated `User` row with the requested `diet`, `allergens`, `city`, and `budget`, returning a signed JWT accepted by `/mcp` and REST endpoints.
- **Scoping:** Every cart, order, preference memory row, and confirmation token is keyed to `user.id`, preventing cross-user reads or cancellations.

### 2. Commerce Service & Simulator

- Filters restaurants and menus by city, cuisine, price, rating, diet (`veg`, `jain`, `eggetarian`, `nonveg`), allergens, spice level, and open status.
- Delivery ETA combines dish prep time with distance-based travel time.
- Order lifecycle runs asynchronously via `simulator.py`: `PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED` (stopping immediately if `CANCELLED`). Updates publish over an in-memory `event_bus` streamed through `GET /api/orders/{order_id}/events` (SSE).

### 3. Why `confirmation_id` Lives in Code (Not the Prompt)

Relying solely on system prompt instructions fails under ambiguous follow-ups, model hallucination, or prompt injection. Keeping `confirmation_id` creation and validation in backend code enforces three guarantees:

1. `preview_order` mints a short-lived, server-side `confirmation_id` bound to the user and cart snapshot.
2. `place_order` refuses execution unless a valid, unexpired `confirmation_id` is supplied.
3. In the chat agent (`genie.py`), a per-turn flag (`turn_state["previewed_this_turn"]`) prevents the model from calling `preview_order` and `place_order` within the same assistant turn, ensuring a human explicitly confirms before charging. Direct MCP callers remain unaffected across sequential tool calls as long as they provide a valid `confirmation_id`.

### 4. How Genie Decides to Ask vs. Act

- **Ask once:** Ambiguous requests (missing dish, cuisine, spice level, or budget) trigger one concise clarifying question instead of guessing and mutating the cart.
- **Preview then wait:** After building a valid cart, Genie calls `preview_order`, displays the itemized total in ₹, ETA, and `confirmation_id`, and stops for explicit user confirmation.
- **High-value gate:** Any order above ₹2,000 triggers an explicit warning and requires `confirm_high_value=True`.
- **Act directly:** Specific read queries (`search_restaurants`, `get_menu`, `view_cart`, `track_order`, `get_past_preferences`) and clear cart mutations (`add_to_cart`, `update_cart_quantity`, `remove_from_cart`) execute immediately under backend guardrails.

### 5. Defense-in-Depth Guardrails

1. **Database / Service code:** Blocks allergens, diet violations, closed restaurants, missing/expired `confirmation_id`, and orders above ₹2,000 without explicit high-value confirmation.
2. **Input/output sanitization (`app/services/sanitizer.py`):** Neutralizes prompt-injection directives embedded in restaurant or dish descriptions before they reach the LLM context.
3. **Agent system prompt & recursion limit:** Caps LangGraph loops (`recursion_limit=12`) and instructs Genie to stop on tool errors or completed mutations.

### 6. Good-to-Have & Bonus Features

- **G1 Streaming + Tool Trace:** `POST /api/chat/stream` emits `tool_start`, `tool_end`, `order_placed`, and `token` SSE frames rendered live in `MessageList.tsx`.
- **G2 Preference Memory:** `UserPreferenceMemory` updates on order placement and feeds both `get_past_preferences` and `GET /api/suggestions`.
- **G3 Live Order Tracking in Chat:** `HomePage` opens a fetch-based SSE reader on `GET /api/orders/{order_id}/events` when `order_placed` fires.
- **Voice & Hinglish:** Browser Web Speech API (`useVoice.ts`) with `en-IN` / `hi-IN` toggle plus per-message `speechSynthesis` read-aloud (`Listen` / `Stop`).
- **Group Orders (`/group/[code]`):** Friends add dishes without signing in via a polled share link; the host pulls merged quantities through `POST /api/group/{code}/sync-cart`, where standard cart guardrails still apply. *(Trade-off: `_GROUP_SESSIONS` is stored in RAM for low latency and resets on server restart; move to the Postgres group tables for persistent multi-instance hosting.)*