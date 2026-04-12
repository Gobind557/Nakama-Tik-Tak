# 🎮 Multiplayer Tic-Tac-Toe (Server-Authoritative with Nakama)

A realtime multiplayer Tic-Tac-Toe system built using **Nakama, PostgreSQL, React, and TypeScript**, designed with a **server-authoritative architecture** to guarantee consistency, prevent cheating, and handle race conditions reliably.

> The client never owns state — it only expresses intent. The server is the single source of truth.

---

## 🚀 Why This Project Stands Out

Most multiplayer demos stop at “it works locally.”

This system is designed like a **real production multiplayer backend**:

* **Server-authoritative match engine** (no client trust)
* **Deterministic state synchronization**
* **Idempotent move processing**
* **Versioned state to prevent race conditions**
* **Separation of concerns (engine, service, handler)**
* **Resilient against duplicate, stale, and invalid moves**

---

## ⚡ Core Features

* Real-time multiplayer via WebSockets
* Quick Match, Create Match, Join via Match ID
* Server-validated move execution
* Snapshot-based state synchronization
* Versioning to prevent stale updates
* Leaderboard + persistent player stats
* Win / Draw / Forfeit handling
* Smooth, animated frontend experience

---

## 🧠 Architecture Overview

```text
React Client
   ↓
Nakama Gateway (WebSocket + RPC)
   ↓
Authoritative Match Handler
   ↓
Game Engine (Pure Logic)
   ↓
PostgreSQL (Persistence)
```

### Key Principles

* **Client sends intent → Server validates → Server updates → Broadcast state**
* **No optimistic state mutation without server confirmation**
* **Every state update is versioned and authoritative**

---

## 🏗️ Tech Stack

### Frontend

* React + TypeScript
* Vite
* Zustand (state management)
* Tailwind CSS
* Framer Motion
* Nakama JS SDK

### Backend

* Nakama (JavaScript runtime)
* TypeScript
* PostgreSQL
* Docker Compose

---

## 📁 Project Structure

```text
frontend/
  src/
    app/
    features/
      auth/
      leaderboard/
      lobby/
      match/
    shared/

backend/
  src/
    core/        # game engine (pure logic)
    features/
      match/     # orchestration
      leaderboard/
      stats/
  scripts/
```

---

## ⚙️ Local Setup

### Prerequisites

* Node.js 18+
* Docker Desktop

---

### 1. Clone

```bash
git clone 
cd lila
```

---

### 2. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

---

### 3. Configure Environment

Create `frontend/.env`:

```env
VITE_NAKAMA_HOST=127.0.0.1
VITE_NAKAMA_PORT=7350
VITE_NAKAMA_SERVER_KEY=defaultkey
VITE_NAKAMA_USE_SSL=false
VITE_MATCH_NAME=tic_tac_toe
```

---

### 4. Build Backend Runtime

```bash
cd backend
npm run build
```

---

### 5. Start Backend Services

```bash
docker compose up --build
```

Services:

* PostgreSQL → `5432`
* Nakama API → `7349`
* WebSocket → `7350`
* Console → `7351`

---

### 6. Start Frontend

```bash
cd frontend
npm run dev
```

Open → http://localhost:5173

---

## 🔁 Realtime Protocol

### Outgoing Move

```json
{
  "type": "move",
  "payload": {
    "requestId": "uuid",
    "position": 4,
    "expectedVersion": 3
  }
}
```

### Incoming Snapshot

```json
{
  "board": ["X", null, "O", ...],
  "currentTurn": "X",
  "status": "playing",
  "version": 3
}
```

---

## 🛡️ Server Validation Guarantees

Every move is checked for:

* Valid request ID (idempotency)
* Correct turn
* Matching version (anti-stale)
* Valid board position
* Empty cell
* Active match state

Invalid moves are safely rejected without mutating state.

---

## 🧩 Key Design Decisions

### 1. Server-Authoritative Model

* Prevents cheating
* Eliminates desync
* Handles concurrency safely

---

### 2. Versioned State

Each snapshot includes a `version`:

* Rejects stale moves
* Guarantees ordering
* Enables deterministic updates

---

### 3. Idempotency

* Each move carries a `requestId`
* Duplicate packets are ignored safely

---

### 4. Separation of Concerns

* **engine.ts** → pure game rules
* **service.ts** → orchestration
* **handler.ts** → lifecycle

This keeps logic testable and scalable.

---

## 📡 RPC Endpoints

### `createMatch`

```json
{ "matchId": "..." }
```

---

### `getLeaderboard`

```json
{
  "records": [
    {
      "rank": 1,
      "username": "player",
      "score": 800
    }
  ]
}
```

---

### `getPlayerStats`

```json
{
  "wins": 4,
  "losses": 1,
  "draws": 0
}
```

---

## 🧪 Testing Multiplayer

1. Run backend + frontend
2. Open two browser sessions
3. Join same match
4. Verify:

   * moves sync instantly
   * turn switching is correct
   * duplicate clicks don’t duplicate moves
   * win/draw detection works
   * leaderboard updates




## ⚠️ Limitations

* No automated E2E tests yet
* Render free tier may sleep
* Reconnect handling can be improved

---

## 🔮 Future Improvements

* Spectator mode
* Match history
* Reconnection recovery
* E2E multiplayer tests
* Infrastructure automation


