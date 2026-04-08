# Nakama Tic-Tac-Toe

A production-ready multiplayer Tic-Tac-Toe game built with a server-authoritative Nakama backend and a modern React frontend.

This project demonstrates a complete realtime game flow with authoritative match logic, websocket-based updates, leaderboard integration, persistent player stats, and a polished multiplayer UI.

## Highlights

- Server-authoritative gameplay powered by a Nakama TypeScript runtime
- Realtime multiplayer over Nakama WebSockets with no polling
- React + Zustand frontend that renders server state only
- Dark, minimal, futuristic UI built with Tailwind CSS and Framer Motion
- Persistent player stats stored in Nakama storage
- Competitive leaderboard powered by Nakama leaderboard APIs
- Docker-based local development setup for Nakama + PostgreSQL

## Tech Stack

### Frontend

- React
- TypeScript
- Zustand
- Tailwind CSS
- Framer Motion
- Nakama JavaScript client

### Backend

- Nakama
- TypeScript runtime bundle
- Nakama RPCs
- Nakama authoritative matches
- PostgreSQL

## Architecture

The game follows a strict server-authoritative model:

- The client only sends intent, such as a requested move
- The Nakama match handler owns all game state and validation
- The frontend renders authoritative snapshots received from the server
- Win detection, draw detection, turn validation, duplicate-request handling, and disconnect forfeits are all enforced server-side

### Backend responsibilities

- Create and manage authoritative multiplayer matches
- Assign players to `X` and `O`
- Validate moves and reject invalid actions
- Detect wins, draws, and forfeits
- Broadcast updated match state to connected clients
- Update leaderboard scores for winners
- Persist wins, losses, draws, and cumulative score per player
- Expose RPCs for match creation, leaderboard retrieval, and player stats

### Frontend responsibilities

- Authenticate the player with a nickname
- Connect to Nakama through a realtime socket
- Create, join, or auto-match into a game
- Render the latest server snapshot
- Disable invalid interactions when it is not the player's turn
- Show match result, personal stats, and leaderboard standings

## Project Structure

```text
.
|- backend/
|  |- build/                      # Generated Nakama runtime bundle
|  |- scripts/                    # Build helpers
|  |- src/
|  |  |- core/                    # Config, contracts, runtime declarations
|  |  |- features/
|  |  |  |- leaderboard/          # Leaderboard creation and RPCs
|  |  |  |- match/                # Authoritative match engine and handler
|  |  |  |- stats/                # Persistent player stats service
|  |  |- index.ts                 # Nakama module bootstrap
|  |- local.yml                   # Local Nakama configuration
|- frontend/
|  |- src/
|  |  |- app/                     # App shell and routing
|  |  |- features/
|  |  |  |- auth/                 # Username modal and auth store
|  |  |  |- lobby/                # Lobby and matchmaking flows
|  |  |  |- match/                # Realtime game UI and match store
|  |  |  |- leaderboard/          # Leaderboard UI and store
|  |  |- shared/                  # Shared frontend components, config, types, utils
|- docker-compose.yml             # Local Nakama + PostgreSQL stack
|- .env.example                   # Frontend environment variables
```

## Game Features

- Create a private authoritative match
- Join a match by match ID
- Auto-match into an open game
- Realtime board updates through Nakama socket events
- Winner and draw detection
- Invalid move prevention
- Duplicate move idempotency using request IDs
- Disconnect handling where the remaining player wins by forfeit
- Game over state with replay flow
- Leaderboard with rank, username, stats, and score
- Highlighting for the current player on the leaderboard

## Backend APIs

### Match handler lifecycle

Implemented in the authoritative Nakama match handler:

- `matchInit`
- `matchJoinAttempt`
- `matchJoin`
- `matchLeave`
- `matchLoop`
- `matchSignal`
- `matchTerminate`

### RPCs

- `createMatch`
  - Creates a new authoritative Tic-Tac-Toe match
- `getLeaderboard`
  - Returns leaderboard records from `tic_tac_toe_leaderboard`
- `getPlayerStats`
  - Returns wins, losses, draws, and score for the authenticated player

## Leaderboard and Stats

The project uses Nakama's built-in leaderboard system and storage APIs.

- Leaderboard ID: `tic_tac_toe_leaderboard`
- Win reward: `+200`
- Draw reward: `+50`
- Loss reward: `+0`

Player stats are stored in Nakama storage and updated at the end of each match:

- wins
- losses
- draws
- score
- updatedAt

## UI Overview

The frontend uses a dark neon visual style with:

- Deep slate background
- Teal and cyan accents
- Glassmorphism panels
- Rounded cards and soft shadows
- Motion feedback for modal transitions, matchmaking, and piece placement

Screens included:

- Username modal
- Lobby
- Matchmaking state
- Game screen
- Game over card
- Leaderboard page

## Local Development

### Prerequisites

- Node.js 20+
- npm
- Docker Desktop or a compatible Docker runtime

### 1. Install dependencies

```bash
cd backend
npm install

cd ../frontend
npm install
```

### 2. Configure environment variables

Create `frontend/.env` from `frontend/.env.example` or use the defaults.

Example:

```env
VITE_NAKAMA_HOST=127.0.0.1
VITE_NAKAMA_PORT=7350
VITE_NAKAMA_SERVER_KEY=defaultkey
VITE_NAKAMA_USE_SSL=false
VITE_MATCH_NAME=tic_tac_toe
```

### 3. Build the Nakama runtime bundle

```bash
cd backend
npm run build
```

### 4. Start Nakama and PostgreSQL

```bash
docker compose up
```

### 5. Start the frontend

```bash
cd frontend
npm run dev
```

Open the application at `http://localhost:5173`.

## Scripts

### Backend

```bash
npm run build
npm run typecheck
```

### Frontend

```bash
npm run dev
npm run build
npm run lint
```

## Verification

The following checks pass in the current workspace:

```bash
cd backend && npm run typecheck
cd backend && npm run build
cd frontend && npm run lint
cd frontend && npm run build
```

`docker compose config` also validates successfully. Full container startup still requires a running Docker daemon on the host machine.

## Notes

- The current implementation is optimized for two-player authoritative matches
- The frontend intentionally does not calculate game outcomes locally
- Match state is driven entirely by server broadcasts
- The repository is structured using a feature-based frontend architecture and a modular backend feature layout

## Future Improvements

- Add authenticated replay or rematch matchmaking flows
- Add spectating support
- Add reconnect grace periods instead of immediate forfeit
- Add automated integration tests against a running Nakama instance
- Add CI for build, lint, and runtime verification
