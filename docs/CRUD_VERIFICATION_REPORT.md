# CRUD Verification Report — Phase 1 (Admin CRM Rebuild)

- **Timestamp:** `2026-12-11T17:01:00+05:30` (`2026-12-11T11:31:00Z`)
- **Plan Phase:** Phase 1 — Admin CRM rebuild (`docs/ADMIN_CRM_REBUILD_PLAN.md`)
- **Target Server:** Next.js 16.5.0 dev server (`http://localhost:3001`, Turbopack) — note: port `3000` had a pre-existing `next start` process from prior to Phase 1 edits, so full verification ran against a live dev server on port `3001` with all Phase 1 code active.
- **Auth Account:** `admin@onexdestiny.com` (`SUPER_ADMIN`, authenticated via `POST /api/auth/login/` with `oxd_token` cookie jar)
- **Overall Result:** **41 / 41 passed (0 failed)**

## Discrepancies & Observations Flagged

1. **Scout Reward PATCH path discrepancy:** `docs/ADMIN_CRM_REBUILD_PLAN.md` lists `PATCH /api/admin/scouts/rewards/[id]/` in the verification table, whereas the live codebase route is `PATCH /api/admin/rewards/[id]/` (`src/app/api/admin/rewards/[id]/route.ts`). Per instructions, the live route was verified and passed (`HTTP 200`).
2. **Both Phase 1 gaps confirmed resolved:**
   - `/admin/members/lookup/` (`src/app/admin/members/lookup/page.tsx`) now renders (`HTTP 200`) and backs onto `POST /api/club/status/` (`HTTP 200`, `found: true`).
   - `PATCH /api/admin/scouts/[id]/` (`src/app/api/admin/scouts/[id]/route.ts`) now exists and updates scout `name` + `cohort` (`HTTP 200`).
3. **Ticket close button fix confirmed:** `PATCH /api/admin/tickets/[ticketNumber]/` transitions tickets to `CLOSED` with `closedAt` set (`HTTP 200`), and the old dead `POST /api/admin/tickets/[ticketNumber]/close/` path returns `HTTP 404` and is no longer called by the UI (`src/components/admin/tickets/TicketDrawer.tsx`).

---

## Entity × Mutation Verification Matrix

| Entity | Route | Method | HTTP Status | Result | Response Summary |
|---|---|---|---|---|---|
| Auth | `/api/auth/login/` | `POST` | `200` | PASS | Authenticated `admin@onexdestiny.com` (`role=SUPER_ADMIN`), issued `oxd_token` cookie |
| Inquiries | `/api/admin/inquiries/?status=NEW&kind=LEAD` | `GET` | `200` | PASS | Filter narrowed results: `total=272` vs unfiltered `554`; all 50 items matched `status=NEW` & `kind=LEAD` |
| Inquiries | `/api/inquiries/` | `POST` | `201` | PASS | Created test fixture inquiry `id=cmxiwl8k4000tgmcohcjxs16b` |
| Inquiries | `/api/admin/inquiries/[id]/` (`CONTACTED`) | `PATCH` | `200` | PASS | Transitioned inquiry to `status=CONTACTED` |
| Inquiries | `/api/admin/inquiries/[id]/` (`APPROVED`) | `PATCH` | `200` | PASS | Transitioned inquiry to `status=APPROVED` |
| Inquiries | `/api/admin/inquiries/[id]/` (`DECLINED`) | `PATCH` | `200` | PASS | Transitioned inquiry to `status=DECLINED` |
| Inquiries | `/api/admin/inquiries/[id]/` (`ARCHIVED`) | `PATCH` | `200` | PASS | Transitioned inquiry to `status=ARCHIVED` |
| Inquiries | `/api/admin/inquiries/[id]/` (`NEW`) | `PATCH` | `200` | PASS | Transitioned inquiry back to `status=NEW` |
| Bookings | `/api/admin/bookings/?status=CONFIRMED` | `GET` | `200` | PASS | Filter narrowed results: `total=8` vs unfiltered `237`; all items `status=CONFIRMED` |
| Bookings | `/api/bookings/` | `POST` | `201` | PASS | Created test booking `OXD-BK-2026-341768` (`seatsBefore=13`) |
| Bookings | `/api/admin/bookings/[bookingNumber]/` | `GET` | `200` | PASS | Returned booking detail (`status=PENDING`, package `seatsAvailable=12`) |
| Bookings | `/api/admin/bookings/[bookingNumber]/` | `PATCH` | `200` | PASS | Updated `status=CONFIRMED`, `leadName="Curl Matrix Booking Edited"`, and `adminNotes` |
| Bookings | `/api/admin/bookings/[bookingNumber]/` | `DELETE` | `200` | PASS | Cancelled booking (`status=CANCELLED`) and restored seat (`13 -> 12 -> 13`) |
| Bookings | `/api/admin/bookings/export/` | `GET` | `200` | PASS | Streamed sanitized CSV (`239` lines starting with `"Booking Number","Status",...`) |
| Refunds | `/api/admin/refunds/?status=PROCESSED` | `GET` | `200` | PASS | Filter returned `total=15` `PROCESSED` refunds |
| Refunds | `/api/admin/refunds/preview/` | `POST` | `200` | PASS | Returned policy quote (`remaining=76900`, `tier="Notice 30+ Days Prior: 100% Refund (minus processing)"`) after webhook-captured test payment (`wh=200`) |
| Refunds | `/api/admin/refunds/` | `POST` | `200` | PASS | Issued partial refund `OXD-RF-2026-49759` (`amount=500`, `bookingStatus=CONFIRMED`) |
| Refunds | `/api/admin/refunds/[id]/sync/` | `POST` | `200` | PASS | Reconciled refund `OXD-RF-2026-49759` (`status=PROCESSED`, `arn=ARN-SYNC-1796988600525`) |
| Scouts | `/api/admin/scouts/?cohort=COHORT-2026-ALPHA` | `GET` | `200` | PASS | Cohort filter narrowed results: `total=1` vs unfiltered `44` |
| Scouts | `/api/admin/scouts/create/` | `POST` | `201` | PASS | Created scout `id=cmxiwmiot0016gmcohzfnvewg`, `referralCode=OXD-CURLMA-YZZ3` |
| Scouts | `/api/admin/scouts/[id]/` | `PATCH` | `200` | PASS | New edit route updated `name="Curl Matrix Scout Updated"` and `cohort="CURL-COHORT-2"` |
| Scouts | `/api/admin/scouts/[id]/rewards/` | `POST` | `201` | PASS | Created reward `rewardId=cmxiwmpdr001agmcofpt5z542`, `status=PENDING` |
| Scouts | `/api/admin/rewards/[id]/` | `PATCH` | `200` | PASS | Live reward status route updated `rewardId=cmxiwmpdr001agmcofpt5z542` to `status=PAID` |
| Club Invitations | `/api/admin/club/invitations/?status=NEW` | `GET` | `200` | PASS | Status filter narrowed results: `total=75` vs unfiltered `82` |
| Club Invitations | `/api/admin/club/invitations/[id]/accept/` | `POST` | `200` | PASS | Approved invitation (`status=APPROVED`, issued `passSerial=OXD-FC-2639`) |
| Club Invitations | `/api/admin/club/invitations/[id]/accept/` (resend) | `POST` | `200` | PASS | Re-dispatched pass on approved invitation preserving `passSerial=OXD-FC-2639` |
| Club Invitations | `/api/admin/club/invitations/[id]/decline/` | `POST` | `200` | PASS | Declined test invitation `cmxiwmsso001cgmcofzd2jywf` (`status=DECLINED`) |
| Members Lookup | `/admin/members/lookup/` | `GET` | `200` | PASS | Standalone lookup page rendered (`31217` bytes HTML) |
| Members Lookup | `/api/club/status/` | `POST` | `200` | PASS | Verified accepted member phone (`found=true`, `memberNumber=OXD-FC-2639`, `statusLabel="Founding Cohort Batch Nº 001"`) |
| Tickets | `/api/admin/tickets/?status=CLOSED&priority=URGENT` | `GET` | `200` | PASS | Filter narrowed results: `total=7` vs unfiltered `14` |
| Tickets | `/api/support/tickets/` | `POST` | `200` | PASS | Created test ticket `OXD-TK-2026-17911` (`status=OPEN`) |
| Tickets | `/api/admin/tickets/[ticketNumber]/messages/` (reply) | `POST` | `200` | PASS | Logged customer-visible reply (`id=cmxiwn9nw001hgmcoq8ki5w4j`, `isInternalNote=false`) |
| Tickets | `/api/admin/tickets/[ticketNumber]/messages/` (note) | `POST` | `200` | PASS | Logged internal staff note (`id=cmxiwnb8z001jgmco6qpjfdb4`, `isInternalNote=true`) |
| Tickets | `/api/admin/tickets/[ticketNumber]/` (meta) | `PATCH` | `200` | PASS | Updated `priority=URGENT` and `status=IN_PROGRESS` |
| Tickets | `/api/admin/tickets/[ticketNumber]/` (close) | `PATCH` | `200` | PASS | Transitioned to `status=CLOSED` with `closedAt=2026-12-11T11:30:57.207Z` |
| Tickets | `/api/admin/tickets/[ticketNumber]/close/` | `POST` | `404` | PASS | Confirmed dead route is absent (`404`) and not invoked by UI |
| Submissions | `/api/admin/submissions/?campaign=founding-explorer-2026` | `GET` | `200` | PASS | Returned `total=25`, `items=25` for campaign filter |
| Submissions | `/api/admin/submissions/export/` | `GET` | `200` | PASS | Streamed Explorer Profiles CSV (`"ID","Full Name","Email",...`) |
| Submissions | `/admin/leads/` | `GET` | `200` | PASS | Page loads directly by URL (`30549` bytes HTML) even with sidebar entry hidden |
| Health | `/api/health/db/` | `GET` | `200` | PASS | `status=ok`, `latencyMs=349` |
| Health | `/api/health/payment/` | `GET` | `200` | PASS | `status=ok`, `mode=test`, `webhookSecretConfigured=true` |
