> **Out of date:** this describes the first version, on Supabase. For the PHP and MySQL version follow [docs/SETUP.md](docs/SETUP.md).

# Umurage Hub — New Laptop Continuation Guide

This document provides all necessary details to seamlessly resume development of **Umurage Hub** on a new computer.

---

## 1. Repository & Branch Information
- **Repository URL**: `https://github.com/isimbi-samia/umurage`
- **Branch**: `master`
- **Latest Checkpoint Commit**: `218e0a89602e45faedf7574b22f903c854c73811`
- **Supabase Live Project Ref**: `vsewamjoaojkgwjdzjvu`

---

## 2. Project Setup & Setup Commands

### Step 1: Clone Repository
```bash
git clone https://github.com/isimbi-samia/umurage.git
cd umurage
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Recreate Local Environment Variables
Create a local `.env` or `.env.local` file in the root directory. **Never commit `.env` files.**

Required Environment Variable Names:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_VAPID_PUBLIC_KEY` (Optional)
- `VITE_PUSH_SERVER_URL` (Optional)

*Note: Edge Function secrets (`GEMINI_API_KEY`, `RESEND_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) are stored remotely on Supabase.*

### Step 4: Validate Build & Types
```bash
npx tsc --noEmit
npm run build
```

### Step 5: Start Local Development Server
```bash
npm run dev
```

---

## 3. Database & Migration Status

- **Applied Live Migration**: `supabase/migrations/20260906_phase4b_cultural_map_foundation.sql` (Version: `20260906000000`)
- **CRITICAL**: This migration has **already been applied to live Supabase**. **DO NOT manually re-run this migration.**
- **Live Cultural Map Data Counts**: 0 places / 0 sources (Production starts empty for truthful verification; zero fake/demo data created).

---

## 4. Current Phase & Next Development Steps

- **Completed Phases**:
  - Phase 1: Foundation, Security & Authentication
  - Phase 2: Cultural Library & Oral History Recording
  - Phase 3: Social Feed, Messaging, Community Discussions & Notifications
  - Phase 4A: Cultural Events & Made-in-Rwanda Marketplace
  - Phase 4B.1: Cultural Map Database Schema, Provenance & Public Safe Views
  - Phase 4B.2: Interactive Leaflet Map Integration & Place Detail Panel
- **Current Development Position**: Phase 4B.3 (Cultural Map Search, Filtering & Geographical Navigation)
- **Next Work Items (Phase 4B.3 Completion)**:
  1. Real-place search suggestions dropdown UI with keyboard navigation (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`) and outside-click closing.
  2. Category filtering UI (Museum, Heritage Site, Historical Site, Cultural Institution, Cultural Landscape).
  3. Search query synchronization with URL (`?q=`) and direct place link support (`?place=<uuid>`).
  4. `fitBounds` behavior for filtered results.

---

## 5. Tooling & Authentication Checklist on New Laptop
- [ ] Connect/Authenticate GitHub access for repository push/pull.
- [ ] Reconnect Supabase CLI / MCP tooling to project ref `vsewamjoaojkgwjdzjvu`.
- [ ] Ensure local Node.js (v18+) and npm are installed.
