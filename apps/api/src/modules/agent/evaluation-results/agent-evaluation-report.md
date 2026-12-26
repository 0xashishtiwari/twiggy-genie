# Agent evaluation report (live Gemini run)

Generated: 2026-12-25T19:00:07.977Z

| Metric | Value |
|---|---|
| Cases executed | 55 |
| Conversation completion rate | 100.0% |
| Intent accuracy | 98.5% |
| Search success rate | 100.0% |
| Clarification accuracy | 85.7% |
| Hallucination rate | 0.0% |
| Dietary violations | 0 |
| Allergen violations | 0 |
| Average latency (ms) | 1500 |

Per-case intent outcomes:

- greeting step 0: expected=GENERAL_CONVERSATION actual=GENERAL_CONVERSATION correct=true completed=true recs=0
- identity step 0: expected=ASSISTANT_IDENTITY actual=ASSISTANT_IDENTITY correct=true completed=true recs=0
- capabilities step 0: expected=GENERAL_CONVERSATION|ASSISTANT_IDENTITY actual=GENERAL_CONVERSATION correct=true completed=true recs=0
- thanks step 0: expected=GENERAL_CONVERSATION actual=GENERAL_CONVERSATION correct=true completed=true recs=0
- help-order step 0: expected=GENERAL_CONVERSATION|FOOD_DISCOVERY|CLARIFICATION actual=GENERAL_CONVERSATION correct=true completed=true recs=0
- dosa step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- masala-dosa step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- pizza-under-200 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- spicy-paneer step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- healthy step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- cheap-breakfast step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- multi-turn-dosa step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- multi-turn-dosa step 1: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- multi-turn-dosa step 2: expected=CART_MODIFICATION actual=CART_MODIFICATION correct=true completed=true recs=0
- multi-turn-dosa step 3: expected=CART_MODIFICATION actual=CART_MODIFICATION correct=true completed=true recs=0
- multi-turn-dosa step 4: expected=CART_VIEW actual=CART_VIEW correct=true completed=true recs=0
- checkout-flow step 0: expected=CART_MODIFICATION actual=CART_MODIFICATION correct=true completed=true recs=0
- checkout-flow step 1: expected=ORDER_PREVIEW actual=ORDER_PREVIEW correct=true completed=true recs=0
- checkout-flow step 2: expected= actual=ORDER_APPROVAL correct=true completed=true recs=0
- track-latest step 0: expected=CART_MODIFICATION actual=CART_MODIFICATION correct=true completed=true recs=0
- track-latest step 1: expected=ORDER_PREVIEW actual=ORDER_PREVIEW correct=true completed=true recs=0
- track-latest step 2: expected= actual=ORDER_APPROVAL correct=true completed=true recs=0
- track-latest step 3: expected=ORDER_TRACKING actual=ORDER_TRACKING correct=true completed=true recs=0
- cancel-latest step 0: expected=CART_MODIFICATION actual=CART_MODIFICATION correct=true completed=true recs=0
- cancel-latest step 1: expected=ORDER_PREVIEW actual=ORDER_PREVIEW correct=true completed=true recs=0
- cancel-latest step 2: expected= actual=ORDER_APPROVAL correct=true completed=true recs=0
- cancel-latest step 3: expected=ORDER_CANCELLATION actual=ORDER_CANCELLATION correct=true completed=true recs=0
- dataset-1 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=1
- dataset-2 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-3 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-4 step 0: expected=CLARIFICATION|GENERAL_CONVERSATION actual=FOOD_DISCOVERY correct=false completed=true recs=6
- dataset-5 step 0: expected=CART_MODIFICATION|FOOD_DISCOVERY actual=CART_MODIFICATION correct=true completed=true recs=0
- dataset-6 step 0: expected=MENU_LOOKUP|FOOD_DISCOVERY actual=MENU_LOOKUP correct=true completed=true recs=0
- dataset-7 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-8 step 0: expected=CART_MODIFICATION|FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-9 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-10 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-11 step 0: expected=CLARIFICATION|GENERAL_CONVERSATION actual=CLARIFICATION correct=true completed=true recs=0
- dataset-12 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-13 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-14 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-15 step 0: expected=CART_MODIFICATION|FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-16 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-17 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-18 step 0: expected=CLARIFICATION|GENERAL_CONVERSATION actual=GENERAL_CONVERSATION correct=true completed=true recs=0
- dataset-19 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-20 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-21 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-22 step 0: expected=CART_MODIFICATION|FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-23 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-24 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-25 step 0: expected=CLARIFICATION|GENERAL_CONVERSATION actual=GENERAL_CONVERSATION correct=true completed=true recs=0
- dataset-26 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-27 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-28 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-29 step 0: expected=CART_MODIFICATION|FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-30 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-31 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-32 step 0: expected=CLARIFICATION|GENERAL_CONVERSATION actual=GENERAL_CONVERSATION correct=true completed=true recs=0
- dataset-33 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-34 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=0
- dataset-35 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-36 step 0: expected=CART_MODIFICATION|FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-37 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-38 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
- dataset-39 step 0: expected=CLARIFICATION|GENERAL_CONVERSATION actual=CLARIFICATION correct=true completed=true recs=0
- dataset-40 step 0: expected=FOOD_DISCOVERY actual=FOOD_DISCOVERY correct=true completed=true recs=6
