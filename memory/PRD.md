# I Know A Guy — PRD

## Original Problem Statement
Mobile app (iOS + Android) connecting people in Garland, Pulaski, White, Saline and Woodruff County, Arkansas with contractors that work on homes and cars. Clients post jobs; small businesses/individuals bid. The app collects 10% of the total bill. The client sets how long the bidding window stays open. The contractor uploads before & after photos of the job.

## Architecture
- Frontend: Expo SDK 57 (React Native 0.86) + expo-router, brutalist "I Know A Guy" design (Space Grotesk / JetBrains Mono, warning-yellow + black). Icons via @react-native-vector-icons/ionicons.
- Backend: FastAPI + MongoDB (motor). Session-token auth (email/password + Emergent Google OAuth).
- Storage: Emergent Managed Object Storage for job before/after photos.
- Payments: 10% platform-fee ledger (recorded). Live Stripe Connect card charging pending user keys.

## User Personas
- Client: homeowner/car owner posting a job and choosing a winning bid.
- Contractor: small business/individual bidding on and completing jobs, uploading before/after photos.

## Core Requirements (static)
- Two roles in one app; email/password + Google auth.
- County + category (Home/Auto) filtered job feed.
- Post job with client-defined bidding window (1/3/7/14/30 days).
- Bid, accept bid, 10% fee / 90% payout at checkout.
- Contractor uploads before & after job photos.

## Implemented (2026-08-24)
- Auth: register/login/me/logout/role, Emergent Google OAuth session exchange, terms acceptance gate.
- Jobs: create (client), list w/ filters, detail, bidding-window enforcement (bid_close_at / bids_open).
- Bids: place (contractor), list (sorted by contractor rating), accept (client) with auto-reject of others.
- Payments: payment-quote + pay with 10%/90% split; contractor earnings & jobs_done.
- Dashboards: my jobs / my bids / earnings.
- Before/After photos: contractor-only upload to Object Storage, token-authed serving, gallery on job detail.
- Photo-proof completion gate: client confirms complete only after an "after" photo exists.
- 10% fee collected AFTER completion: accept → work + photos → client confirms complete → client pays 10% fee (90% paid to contractor directly).
- Ratings & reviews: both parties rate each other after completion; ratings aggregate and rank contractors.
- In-app chat: client<->contractor thread per job, opens once a bid is placed; CHATS tab + conversations list.
- Role-aware onboarding walkthrough + dedicated "How It Works" screen with FOR CLIENTS / FOR CONTRACTORS toggle.
- Terms & Your Rights: forced accept at sign-up + viewable in Profile (app-not-responsible disclaimer).
- Diverse welcome hero imagery (a man and a woman, people of color).
- Renamed app to "I Know A Guy"; camera/photo permissions in app.json.
- Verified: 60/60 backend tests pass; full frontend E2E confirmed.

## Backlog / Remaining
- P1: Live payments — user wants Cash App / Apple Pay / PayPal. Needs Stripe (Apple Pay + Cash App Pay via Stripe) and/or PayPal keys; requires a native build to test wallets.
- P2: Push notifications for new bids / accepted bids / new messages (needs deploy + build + google-services.json).
- P2: Dispute reporting / flag a user.
- P2: Real-time chat (websockets) instead of polling.

## Next Tasks
- Gather Stripe (Apple Pay + Cash App Pay) and/or PayPal credentials and wire real checkout with automatic 90% payouts.
