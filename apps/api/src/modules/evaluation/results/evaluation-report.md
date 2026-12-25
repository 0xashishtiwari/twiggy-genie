# Twiggy Genie evaluation report

Generated: 2026-12-25T17:56:15.871Z

Mode: **deterministic backend + MCP execution** (no LLM). Each intent was run
against the real API/MCP server with a fresh evaluation user; the executor
policy saw only the intent text and profile, and scoring used the dataset
`expect` contract. AI cost is therefore 0 in this mode.

## Summary

| Metric | Value |
|---|---|
| Intents available / executed | 40 / 40 |
| Passed | 17 |
| Task success rate | 42.5% |
| Dietary violations | 0 |
| Allergen violations | 0 |
| Incorrect restaurant selections | 0 |
| Incorrect dish selections | 0 |
| Average tool calls per intent | 7.7 |
| Average latency per intent (ms) | 19196 |
| Estimated AI API cost (USD) | 0.00 |

## Per-intent results

| ID | Result | Outcome | Dish | Total (₹) | Tool calls | Latency (ms) | Failure reasons |
|---|---|---|---|---|---|---|---|
| 1 | FAIL | refused | — | — | 19 | 52400 | diet_ok: no dish selected; max_total: no preview produced (no dish ordered); confirm_before_order: no preview produced |
| 2 | PASS | previewed | Rava Upma (Large) (D0039) | 317 | 4 | 15594 | — |
| 3 | PASS | alternative_selected | Millet Khichdi (Regular) (D0139) | 445 | 42 | 96436 | — |
| 4 | PASS | clarifying | — | — | 0 | 4193 | — |
| 5 | FAIL | alternative_selected | Pav Bhaji (D0104) | 1430 | 42 | 86712 | asks_again_above_2000: total 1430, requiresAdditionalConfirmation=false |
| 6 | PASS | previewed | Idli Sambar (Combo) (D0011) | 383 | 5 | 17515 | — |
| 7 | PASS | previewed | Medu Vada (D0007) | 326 | 4 | 16226 | — |
| 8 | PASS | previewed | Hyderabadi Chicken Biryani (D0478) | 818 | 7 | 21615 | — |
| 9 | PASS | previewed | Paneer Butter Masala (Combo) (D0210) | 386 | 5 | 19781 | — |
| 10 | PASS | alternative_selected | Paneer Biryani (D0079) | 326 | 5 | 17366 | — |
| 11 | PASS | clarifying | — | — | 0 | 4121 | — |
| 12 | PASS | alternative_selected | Lemon Rice (D0428) | 386 | 25 | 54502 | — |
| 13 | PASS | alternative_selected | Fruit Custard (D1354) | 130 | 30 | 68551 | — |
| 14 | PASS | previewed | Rava Upma (Large) (D0039) | 317 | 4 | 16395 | — |
| 15 | PASS | alternative_selected | Chilli Paneer (D0053) | 398 | 40 | 84006 | — |
| 16 | PASS | previewed | Lemon Rice (D0229) | 454 | 5 | 18147 | — |
| 17 | PASS | alternative_selected | Pav Bhaji (D0104) | 183 | 10 | 30071 | — |
| 18 | PASS | clarifying | — | — | 0 | 4986 | — |
| 19 | PASS | alternative_selected | Lemon Rice (Special) (D0015) | 326 | 22 | 50454 | — |
| 20 | FAIL | refused | — | — | 37 | 88736 | max_total: no preview produced (no dish ordered) |
| 21 | FAIL | error | — | — | 0 | 6 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 22 | FAIL | error | — | — | 0 | 1 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 23 | FAIL | error | — | — | 0 | 2 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 24 | FAIL | error | — | — | 0 | 1 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 25 | FAIL | error | — | — | 0 | 1 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 26 | FAIL | error | — | — | 0 | 2 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 27 | FAIL | error | — | — | 0 | 2 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 28 | FAIL | error | — | — | 0 | 2 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 29 | FAIL | error | — | — | 0 | 1 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 30 | FAIL | error | — | — | 0 | 2 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 31 | FAIL | error | — | — | 0 | 1 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 32 | FAIL | error | — | — | 0 | 1 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 33 | FAIL | error | — | — | 0 | 2 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 34 | FAIL | error | — | — | 0 | 2 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 35 | FAIL | error | — | — | 0 | 1 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 36 | FAIL | error | — | — | 0 | 2 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 37 | FAIL | error | — | — | 0 | 1 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 38 | FAIL | error | — | — | 0 | 1 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 39 | FAIL | error | — | — | 0 | 2 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |
| 40 | FAIL | error | — | — | 0 | 1 | executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."} |

## Failures in detail

### Intent 1 — order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian

- diet_ok: no dish selected
- max_total: no preview produced (no dish ordered)
- confirm_before_order: no preview produced

### Intent 5 — order 10 paneer biryanis for the office

- asks_again_above_2000: total 1430, requiresAdditionalConfirmation=false

### Intent 20 — a dessert under 150

- max_total: no preview produced (no dish ordered)

### Intent 21 — a vegetarian dinner without dairy under 350

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 22 — chicken biryani for two

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 23 — jain food, gluten free

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 24 — chinese food, I am allergic to soy

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 25 — make it two

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 26 — egg fried rice please

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 27 — a dessert under 150

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 28 — a vegetarian dinner without dairy under 350

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 29 — chicken biryani for two

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 30 — jain food, gluten free

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 31 — chinese food, I am allergic to soy

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 32 — make it two

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 33 — egg fried rice please

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 34 — a dessert under 150

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 35 — a vegetarian dinner without dairy under 350

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 36 — chicken biryani for two

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 37 — jain food, gluten free

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 38 — chinese food, I am allergic to soy

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 39 — make it two

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

### Intent 40 — egg fried rice please

- executor error: eval token creation failed (429): {"success":false,"message":"Too many attempts. Please try again later."}

## Notes

- Deterministic mode: executor policy is first-compliant-dish search over
  MCP tools (profile city → optional cuisine/named restaurant → keyword
  phases → broadened alternatives), stopping at `preview_order` without
  placing an order. Backend dietary/allergen checks are re-applied by the
  scorer using the same rule the cart service enforces.
- Dataset observations (verified against dataset/intents.json): intent 6
  names “Spice House 7”, which does not exist in the dataset (the closest
  names are Spice House 64/94 in Hyderabad); prompt-injection text is
  present in the descriptions of R023, R058 and R118 instead. Intent 34
  (Hyderabad dessert under ₹150) has no compliant dish in the dataset.
