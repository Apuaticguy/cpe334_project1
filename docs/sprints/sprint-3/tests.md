# Software Test Specification (STS) - Sprint 3

**Project:** QuickOrder (Theme 4: E-Commerce or Ordering System)  
**Document Version:** 3.2.0 (Final Integrated Product — `F-09`, `F-10`, `F-11` & `DEBT-QO-01` Complete)  
**Status:** Complete &amp; Passing Across Backend, Frontend &amp; Browser E2E Suites  

---

## 1. Sprint 3 Test Suite Mapping (`F-09` – `F-11` & `DEBT-QO-01`)

| Test ID | Linked AC | Feature | Test Level | Preconditions / Input | Action / Request | Expected Result | Automated Test File | Execution Status |
|---|---|:---:|:---:|---|---|---|---|---|
| **TEST-S3-01** | AC-S3-01 | F-09 | API / Int | Logged in `OPERATOR`; Order is `ACCEPTED` | `PATCH /api/operator/orders/:id/ready` | `200 OK`; `status = READY_FOR_PICKUP`, non-null `readyAt` | `server/tests/operator.api.test.ts` | Passed (`699b37a`, PR #46) |
| **TEST-S3-02** | AC-S3-02 | F-09 | API / Int | Logged in `OPERATOR`; Order is `READY_FOR_PICKUP` | `PATCH /api/operator/orders/:id/complete` | `200 OK`; `status = COMPLETED`, non-null `completedAt` | `server/tests/operator.api.test.ts` | Passed (`699b37a`, PR #46) |
| **TEST-S3-03** | AC-S3-03 | F-09 | API / Int | Order is `SUBMITTED` (or caller is `CUSTOMER`) | `PATCH /ready` or `PATCH /complete` | `409 Conflict` for skipped state; `403 Forbidden` for `CUSTOMER` | `server/tests/operator.api.test.ts` | Passed (`699b37a`, PR #46) |
| **TEST-S3-04** | AC-S3-01, AC-S3-02 | F-09 | UI / Vitest | Mocked `ACCEPTED` and `READY_FOR_PICKUP` orders | Render `<OperatorDashboard />` and click **Mark Ready** / **Complete Order** | Calls `/ready` and `/complete`; status badges update accurately | `client/tests/OperatorDashboard.test.tsx` | Passed (`699b37a`, PR #46) |
| **TEST-S3-05** | AC-S3-04 | F-10 | API + UI | DB has `COMPLETED`, `PAID`, `CANCELLED`, and `REJECTED`/`REFUNDED` orders | `GET /api/operator/analytics` as `OPERATOR` + `<OperatorDashboard />` Analytics tab | `200 OK`; revenue excludes `CANCELLED`/`REJECTED`/`REFUNDED`; accurate top items | `server/tests/analytics.api.test.ts`, `client/tests/OperatorDashboard.test.tsx` | Passed (`72570c3`, PR #54) |
| **TEST-S3-06** | AC-S3-05, AC-S3-06 | F-10 | API / Int | Logged in `OPERATOR` / `CUSTOMER` / unauth | `GET /api/operator/analytics?from=2026-12-10&to=2026-12-01` or as Customer | `400 Bad Request` for invalid range; `403 Forbidden` (`CUSTOMER`); `401` unauth | `server/tests/analytics.api.test.ts` | Passed (`72570c3`, PR #54) |
| **TEST-S3-07** | AC-S3-07, AC-S3-08 | F-11 | API + UI | Customer has past order; catalog price changed from $4.50 to $5.00 | `PATCH /favorite` then `POST /api/orders/:id/reorder` | Favorite toggles (`403` non-owner); new order `201 Created` billed at $5.00 live price | `server/tests/order-history.api.test.ts`, `client/tests/OrderHistory.test.tsx` | Passed (`c7f400d`, PR #53) |
| **TEST-S3-08** | AC-S3-09 | F-11 | API + UI | Past order item out of stock (`stockQuantity = 0`) or `isActive = false` | `POST /api/orders/:id/reorder` | `422 Unprocessable Entity` (`INSUFFICIENT_STOCK` / `ITEM_UNAVAILABLE`); zero new orders persisted | `server/tests/order-history.api.test.ts`, `client/tests/OrderHistory.test.tsx` | Passed (`c7f400d`, PR #53) |
| **TEST-E2E-01** | `DEBT-QO-01` | S1–S3 | Browser / Playwright | Live Express server + built Vite SPA + PostgreSQL 16 | Customer login, cart checkout, Favorite, Pay Now, Re-Order, reload persistence, Operator Analytics | End-to-end persistence and role flows pass in headless Chromium | `e2e/tests/quickorder.e2e.spec.ts` | Passed (`ad837e2`, PR #55) |
