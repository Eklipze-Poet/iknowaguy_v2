# I Know A Guy — PRD

## Original Problem Statement
Mobile app (iOS + Android) connecting people in Garland, Pulaski, White, Saline and Woodruff County, Arkansas with contractors that work on homes and cars. Clients post jobs; small businesses/individuals bid. The app collects 10% of the total bill. The client sets how long the bidding window stays open. The contractor uploads before & after photos of the job.

## Architecture
- Frontend: Expo (React Native) + expo-router, brutalist "I Know A Guy" design (Space Grotesk / JetBrains Mono, warning-yellow + black).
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
- Auth: register/login/me/logout/role, Emergent Google OAuth session exchange.
- Jobs: create (client), list w/ filters, detail, bidding-window enforcement (bid_close_at / bids_open).
- Bids: place (contractor), list, accept (client) with auto-reject of others.
- Payments: payment-quote + pay with 10%/90% split; contractor earnings & jobs_done.
- Dashboards: my jobs / my bids / earnings.
- Before/After photos: contractor-only upload to Object Storage, token-authed serving, gallery on job detail.
- Renamed app to "I Know A Guy"; camera/photo permissions in app.json.
- Verified: 39/39 backend tests pass.

## Backlog / Remaining
- P1: Live Stripe Connect card payments + contractor payout onboarding (needs Stripe keys).
- P1: Ratings & reviews after job completion.
- P2: In-app messaging between client and contractor.
- P2: Push notifications for new bids / accepted bids (needs deploy + build + google-services.json).
- P2: Mark job "completed" after after-photos + client confirmation.

## Next Tasks
- Gather Stripe keys and wire real checkout via Stripe Connect destination charges.
