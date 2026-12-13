# Spending coach

[Back to project overview](../README.md)

## Weekly spending coach

Analytics starts with **Your next spending step**: a transparent recommendation based on the previous seven completed calendar days. It needs a spending record from at least seven days ago, spending on three distinct dates in the baseline, and at least two purchases marked as wants in one category. The highest qualifying wants total is selected; ties follow category order. Needs and savings deposits are excluded from the suggested adjustment.

The default suggested limit is 20% below that category's logged wants spending, rounded to centavos. Users may adjust it (including zero), confirm that the baseline reflects a usual week, or skip. One pending or active target is allowed. It starts tomorrow and covers seven full calendar days, regardless of the allowance's school-day setting. The same target and remaining limit appear in Analytics and the weekly view.

For a practical step, the coach matches repeated descriptions within the selected wants category, ignoring case, spacing, and punctuation. It needs at least two matching purchases on distinct dates. The largest matching group that can account for the chosen reduction supplies a suggested number of fewer purchases and an estimated effect based on its recorded average price. Other descriptions receive category-level guidance; brands, synonyms, and purchase types are never inferred. Adjusting the proposed limit recalculates the step. The accepted step is stored with the baseline.

Completed reviews compare category wants spending and overall spending with the accepted baseline. Users mark the target period's logging as complete, incomplete, or uncertain. Outcomes describe **logged spending**, not verified savings or a causal claim about behavior. Accepted baselines stay fixed; deleting, restoring, or backdating target-period expenses recalculates results. Stopping a target preserves its history without a success verdict.

Reviews also offer optional Easy, Manageable, or Too difficult feedback, saved independently of completeness. The most recent completed same-category target ending within 30 days can personalize the next suggestion only when both feedback and complete logging are present. Exceeding that target or marking it too difficult reduces its chosen percentage reduction by five points; meeting it and marking it easy increases it by five; meeting it and marking it manageable retains the percentage. Personalized suggestions stay within 5–30%. Unusable reviews retain the 20% default. The explanation names the reason, and accepted targets never change automatically.

**Can I afford it?** compares the balance after purchase per calendar day until refill with needs recorded over the previous seven completed calendar days. Its comparison requires history reaching the baseline start and needs on three distinct dates; savings deposits and wants are excluded. Below the recorded pace is flagged, a margin below 20% is narrow, and a larger margin is described as room against recorded needs. Insufficient records produce a neutral result while still showing the balance effect. School-day allowance rates remain separately labeled; both comparison amounts use calendar days. This is an estimate, not guaranteed affordability.

Targets use the existing owner-scoped cache and cloud JSON. Older budgets without `habitPlans` remain valid. Imports preserve target history and reject concurrent pending/active targets atomically. Recovery copies include targets. Clearing history also clears targets, and Undo restores both. Date-dependent calculations refresh at local midnight, focus, and visibility changes.

`tests/unit/spending-coach.test.ts` exercises the original target/review loop. `tests/unit/personal-guidance.test.ts` covers repeated descriptions, adjusted steps, every feedback/outcome combination, limits, history exclusions, calendar-day affordability, and compatibility/recovery. The emulator account flow also verifies coaching metadata through imports, feedback updates, owner isolation, and reload. Browser QA uses disposable records isolated from normal budget storage; never add demonstration records to a user's actual budget.

