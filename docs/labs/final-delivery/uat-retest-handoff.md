# QuickOrder Final Delivery (`v3.0.0-final`) — Independent UAT Re-Test Pack

> **Course:** CPE 334 Introduction to Software Engineering in the Age of AI Agents (Semester 1/2026)  
> **Assessment:** Final Project Delivery (Due 13 December 2026)  
> **Product Team:** Section 31 • Team **PDF** (`Panyakorn Lohaviboonsap`, `Ivan Luwongsupakit`)  
> **Target Environment:** `https://quickorder-wcdixtgbxq-as.a.run.app` (Release `v3.0.0-final` on `main`)  
> **Synthetic Accounts:** `customer1@example.com` (`CUSTOMER`) and `operator1@example.com` (`OPERATOR`)  
> *(Password shared privately via course handoff — never commit real passwords or tokens.)*

---

## 1. Purpose of Final UAT Re-Test
Per **Section 3.4 Part D** of the Final Project Delivery guidelines, please **reuse the Lab 6 UAT baseline cases** (`UAT-QO-01`–`UAT-QO-05` + resolved defect `DEF-QO-01`) and execute short independent verification checks on the **Sprint 2–3 workflows** (`F-06`–`F-11`) after `v3.0.0-final` deploys to Cloud Run.

---

## 2. Re-Test & New Workflow Checklist

| Case ID | Scope / Feature | Role | Steps & Inputs | Expected Outcome |
| :--- | :--- | :--- | :--- | :--- |
| **UAT-QO-01** *(Re-Test)* | `F-01..F-03` Normal Order | `CUSTOMER` | Log in, add `2x Iced Matcha Latte` ($4.50) + `1x Artisan Croissant` ($3.25), submit order. | Order created as `SUBMITTED` + `UNPAID` totaling `$12.25`; stock decreases. |
| **UAT-QO-02** *(Re-Test + `DEF-QO-01`)* | `F-02` Stock Clamp | `CUSTOMER` | Click `+` repeatedly until quantity equals remaining stock. | Cart clamps at live stock limit; `+` button disables; server enforces limits. |
| **UAT-QO-03..05** *(Re-Test)* | `F-04..F-05` RBAC, Persistence & Accept | Both | Reload My Order History, verify order persists; log in as `OPERATOR` and click **Accept Order**. | Orders survive hard reload; Customer cannot access operator queue (`403`); status becomes `ACCEPTED`. |
| **UAT-FINAL-06** | `F-06` Catalog CRUD & Snapshots | `OPERATOR` | Open **Manage Catalog**, reject negative price (`-5`), add test item or update price, reload, then confirm old order keeps old snapshot price. | Negative price rejected (`400`); new price persists on reload while existing orders retain purchase snapshot prices. |
| **UAT-FINAL-07** | `F-07` Cancel & Reject + Stock Restore | Both | Customer cancels a `SUBMITTED` order; Operator tries blank Reject Reason on another `SUBMITTED` order, then rejects with `"Out of stock"`. | Blank rejection blocked; cancel & reject restore catalog stock cleanly and customer sees rejection reason. |
| **UAT-FINAL-08** | `F-08` Payment & Auto-Refund | Both | Customer clicks **Pay Now** on active `UNPAID` order; verify `PAID` receipt; cancel/reject a `PAID` order and check status. | Receipt `PAY-*` + timestamp displayed; cancelling/rejecting a `PAID` order transitions badge to `REFUNDED`. |
| **UAT-FINAL-09** | `F-09` Sequential Fulfillment | `OPERATOR` | Click **Mark Ready** (`ACCEPTED` -> `READY_FOR_PICKUP`) then **Complete Order** (`-> COMPLETED`), reload Customer History. | Timestamps (`Ready for Pickup`, `Completed`) persist in both UIs. |
| **UAT-FINAL-10** | `F-10` Sales Analytics Dashboard | `OPERATOR` | Open **Analytics** tab, inspect KPIs & top items, also test invalid inverted date range (`from > to`). | Displays realized revenue & top items (excluding cancelled/rejected/refunded); inverted dates return validation error. |
| **UAT-FINAL-11** | `F-11` Favorites & Quick Re-Order | `CUSTOMER` | Click star toggle on a past order, reload page, then click **Re-Order** on an in-stock past order. | Star state persists after reload; **Re-Order** creates a new `SUBMITTED` order billed at current live catalog prices. |

---

## 3. Independent Tester Sign-Off Record *(Fill After Running on `v3.0.0-final`)*

- **Independent Tester(s) & Team Name:** `[To be completed by independent UAT team]`
- **Tested Cloud Run URL & Final `main` Commit / Tag:** `[e.g., https://quickorder-wcdixtgbxq-as.a.run.app — v3.0.0-final (<commit-sha>)]`
- **Test Date & Outcome Summary:** `[Pass / Fail notes per UAT-QO-01..05 and UAT-FINAL-06..11]`
