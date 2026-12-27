# 🏗️ Twiggy Genie — Architecture

<p align="center">
  <img src="docs/assets/architecture-flow.svg" alt="Animated architecture flow: user to web app to LangGraph agent to MCP server to commerce API to PostgreSQL, with external MCP client and checkout approval" width="100%" />
</p>

## 1 · System

```mermaid
flowchart LR
    U["👤 User"] --> WEB["🌐 Web App<br/>Next.js · Chat UI · SSE"]
    WEB -->|"POST /api/agent/chat<br/>+ SSE events"| AGENT["🤖 LangGraph Agent<br/>Gemini · guarded tool loop"]
    AGENT -->|"MCP · Bearer token"| MCP["🔌 MCP Server<br/>Streamable HTTP · 10 tools"]
    EXT["🧑‍💻 External MCP Client<br/>Inspector · any assistant"] -->|"Bearer token"| MCP
    MCP --> API["⚙️ Commerce API<br/>Express · REST"]
    WEB -->|"REST"| API
    API --> DB[("🗄️ PostgreSQL<br/>Neon · Prisma")]
    AGENT -.->|"thread checkpoints"| DB
    API --> AUTH["🔐 Auth + Profiles"]
    API --> MENU["🍽️ Restaurants + Menus"]
    API --> CART["🛒 Cart"]
    API --> CHECK["🧾 Checkout + Approval"]
    API --> ORD["📦 Orders"]
```

## 2 · Chat Turn — LangGraph

```mermaid
flowchart TD
    S(["START"]) --> LC["load_context<br/>profile · cart · history"]
    LC --> D1{"LLM tool loop<br/>available?"}
    D1 -->|"yes"| AL["agent_loop<br/>≤ 6 rounds · guard hooks"]
    D1 -->|"no"| UR["understand_request<br/>structured LLM / heuristic"]
    UR --> VC["validate_context<br/>diet · allergen · price policy"]
    AL --> D2{"next?"}
    D2 -->|"checkout"| AP["approval<br/>⏸ pause for user"]
    D2 -->|"tools done"| VR["validate_results<br/>check vs backend facts"]
    VC --> D3{"need?"}
    D3 -->|"clarification"| CL["clarification<br/>ask one question"]
    D3 -->|"checkout"| CP["checkout_preview<br/>itemised total"]
    D3 -->|"tools"| TE["tool_execution"]
    TE --> VR
    CP --> AP
    AP -->|"POST /approve<br/>+ matched total"| OP["order_placement<br/>deterministic backend"]
    OP --> VR
    AP -->|"no / expired"| R["response<br/>streamed reply"]
    CL --> R
    VR --> R
    R --> E(["END"])
    AL -->|"repeat"| AL
```

## 3 · MCP Tools

```mermaid
flowchart LR
    SR["search_restaurants"] --> GM["get_menu"]
    GM --> AC["add_to_cart"]
    AC --> VC["view_cart"]
    VC --> PO["preview_order"]
    PO -->|"🔒 explicit approval<br/>confirmationId · 10 min"| PL["place_order"]
    PL --> TO["track_order"]
    TO -.-> CO["cancel_order"]
    PL -.-> LO["list_orders"]
    LO -.-> UP["update_preferences"]
    UP -.-> SR
```

## 4 · Checkout Safety

```mermaid
flowchart TD
    P["🧾 preview_order<br/>backend totals"] --> CID["🎟️ confirmationId<br/>single-use · user-bound · 10 min"]
    CID --> SHOWN["👤 user sees<br/>exact total"]
    SHOWN --> OK{"approved<br/>via approval card?"}
    OK -->|"chat says yes only"| STOP1["⛔ not approved"]
    OK -->|"POST /api/agent/approve"| HV{"total over<br/>Rs 2,000?"}
    HV -->|"yes"| HV2["➕ confirm exact total again"]
    HV -->|"no"| PLACE["✅ place_order"]
    HV2 --> PLACE
    PLACE --> RE["🔁 re-check<br/>diet · allergen · cart snapshot"]
    RE --> ORDER["📦 ORDER PLACED"]
    RE -->|"mismatch"| STOP2["⛔ rejected"]
    STOP1 --> P
```

## 5 · Layers + Deployment

```mermaid
flowchart LR
    subgraph WEB["🌐 Vercel — apps/web"]
        W1["Next.js<br/>chat · orders · settings"]
    end
    subgraph API["⚙️ Render — apps/api"]
        A1["Express<br/>middleware: auth · rate-limit · validate"]
        A2["Controllers → Services<br/>auth · menu · cart · checkout · orders"]
        A3["LangGraph Agent + MCP Server"]
        A1 --> A2 --> A3
    end
    subgraph DB["🗄️ Neon — PostgreSQL"]
        D1[("Prisma<br/>users · dishes · carts · orders")]
        D2[("LangGraph checkpoints<br/>per thread")]
    end
    W1 -->|"HTTPS + SSE"| A1
    A2 --> D1
    A3 --> D2
    EXT["🧑‍💻 External MCP client"] -->|"POST /mcp"| A3
```
