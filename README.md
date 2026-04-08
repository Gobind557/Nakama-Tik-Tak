# ⚡ Multiplayer Tic-Tac-Toe (Server-Authoritative with Nakama)

A production-ready, realtime multiplayer Tic-Tac-Toe game built with a **server-authoritative architecture** using Nakama.

This project demonstrates how to design and implement a **cheat-proof, low-latency multiplayer system** with clean architecture, realtime synchronization, and a modern product-grade UI.

---

## ✨ Highlights

- 🎮 Server-authoritative gameplay (no client-side trust)
- ⚡ Realtime multiplayer via WebSockets (no polling)
- 🧠 Strict validation & anti-cheat logic on server
- 🔁 Reconnect & idempotent request handling
- 🏆 Leaderboard with persistent player stats
- 🎨 Modern UI (dark + glassmorphism + motion)
- 🐳 Docker-based Nakama + PostgreSQL setup

---

## 🧠 Architecture Overview

Client (React)
↓ (WebSocket)
Nakama Server
├── Match Handler (authoritative game engine)
├── RPCs (leaderboard, stats)
└── Storage (persistent player data)


### Key Principle

> The client sends **intent**, the server decides **truth**.

---

## 🔥 Core Concepts

### 1. Server Authoritative Model

- Clients send moves → server validates  
- Server updates state → broadcasts snapshot  
- UI renders server state only  

✔ Prevents cheating  
✔ Ensures consistency  
✔ Handles race conditions  

---

### 2. Real-time Flow

1. Player sends move  
2. Server validates (turn, cell, game state)  
3. Game state updated  
4. Broadcast to all players  

---

### 3. Idempotency (Important)

Duplicate requests are handled using `requestId`:

```ts
if (processedRequests.has(requestId)) return;
```

This ensures:
- No duplicate move processing  
- Safe retries in unstable network conditions  
- Deterministic game state  

---

### 4. Disconnect Handling

- Player disconnect → opponent wins (forfeit)  
- Prevents matches from getting stuck  
- Maintains competitive integrity  

---

## 🏆 Leaderboard & Stats

### Leaderboard

- ID: `tic_tac_toe_leaderboard`  
- Win: +200  
- Draw: +50  
- Loss: +0  

### Player Stats (Stored in Nakama)

- Wins  
- Losses  
- Draws  
- Score  
- UpdatedAt  

---

## 🎨 UI Design

- 🌑 Dark theme (deep slate background)  
- ✨ Neon teal/cyan accents  
- 🧊 Glassmorphism cards  
- 🎞 Smooth animations (Framer Motion)  

---

## 🧱 Project Structure

```
frontend/
  src/
    app/
    features/
      auth/
      lobby/
      match/
      leaderboard/
    shared/

backend/
  src/
    core/
    features/
      match/
      leaderboard/
      stats/
```

Feature-based architecture ensures:
- Scalability  
- Separation of concerns  
- Maintainability  

---

## 🚀 Getting Started

### 1. Install dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

---

### 2. Setup environment

Create `frontend/.env`:

```env
VITE_NAKAMA_HOST=127.0.0.1
VITE_NAKAMA_PORT=7350
VITE_NAKAMA_SERVER_KEY=defaultkey
VITE_NAKAMA_USE_SSL=false
```

---

### 3. Build backend

```bash
cd backend
npm run build
```

---

### 4. Start services

```bash
docker compose up
```

---

### 5. Run frontend

```bash
cd frontend
npm run dev
```

Open: http://localhost:5173

---

## 🧪 Verification

```bash
cd backend && npm run typecheck
cd frontend && npm run lint
```

---

## ⚙️ Tech Stack

### Frontend
- React + TypeScript  
- Zustand  
- Tailwind CSS  
- Framer Motion  

### Backend
- Nakama (TypeScript runtime)  
- PostgreSQL  

---

## 🧠 Design Decisions

### Why server-authoritative?

To eliminate:
- Client-side cheating  
- Desync issues  
- Race conditions  

---

### Why WebSockets?

- Low latency  
- Real-time synchronization  
- No polling overhead  

---

### Why feature-based architecture?

- Modular design  
- Scalable structure  
- Easier maintenance  

---

## 🚧 Future Improvements

- Spectator mode  
- Reconnect grace period  
- Match history  
- Tournament system  
- End-to-end multiplayer testing  



