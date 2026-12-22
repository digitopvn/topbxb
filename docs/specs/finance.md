# Internal finance and purchasing

The `finance` feature is enabled by default. Only active owners and administrators with `org:admin` can use it. Use a private conversation and keep statements and supporting documents inside the organization. The service records internal activity in whole VND. It does not move funds, send purchase orders or issue official invoices.

## Check what is due

In a private conversation, ask “What is overdue or due in the next seven days?” or “Khoản nào đã quá hạn hoặc đến hạn trong 7 ngày tới?” Call `finance_due` with no arguments, or filter by project or cost center name using `project_ref` or `center_ref`. The list starts with the oldest overdue invoice from any month. It includes invoices due today and on each of the next seven days in Vietnam time.

`remaining` is the invoice amount less payments plus refunds effective through `as_of`. The list excludes invoices whose issue date is still ahead and those already voided or settled. A refund can bring an invoice back. Each row shows the party, center, due date and a private next step. Check actual receipts or payment records before following up. Nothing is sent or paid.

`receivable` and `payable` are separate whole-VND totals for all visible matches before pagination. The `through` field gives the last due date included. Pass `next_cursor` as `cursor` with the same filters until it is null. Each page checks current access and balances. If the cursor is stale, start again without it.

In the workspace, **Finance** opens on **Action needed**. It lists the same invoices beside purchase requests awaiting approval and this month's spending by center. An administrator sees why a request over the limit needs the owner. The service checks the limit again on approval.

## Record a month

1. Create a cost center with `cost_centers_create`. Optionally select a project by name. Use `vendors_create` for suppliers or partners. Link a company using `customer_ref`. Changing contact or terms through `vendors_update` preserves the terms version on existing purchases.
2. Set the monthly expense budget, planned inflow and assumptions with `budgets_set`. A new plan starts at version zero. To revise it, supply the current version and the full replacement plan. The prior versions remain in the database.
3. Request an expense or service with `purchases_create`. Use `purchases_update` to approve it, record the order, then record each receipt with the delivery date, reference and VND value. Omit the value for the remaining balance. The default effective date is the previous step's date. A purchase can be cancelled until its first receipt.
4. Use `invoices_create` to register each installment with its due date. A receivable may reference an active sales order. A supplier bill may reference the purchase, up to the received value on its date. The service checks cumulative invoicing before commit. Void an unpaid or fully refunded document with `invoices_void`, a reason and an effective `date` in an open period. The date defaults to the latest cash movement or the original invoice date. A later void preserves closed months. For an order refund, record the cash refund, void its invoice, then update the order.
5. Record actual receipts and expenses once using `cash_record` with the statement line's unique reference. For payments and refunds, include the invoice and current invoice version. Enter them in date order. A refund reduces the amount paid. For a standalone transaction supply one center or two to ten allocations whose values sum to the exact amount. One-center entries can link to an already uploaded project file with `file_ref` and `work:read`.

To correct a standalone entry, call `cash_record` with `direction=refund`, the original `cash_ref`, current version, full amount, a new reference, date and reason in `note`. It posts a single offsetting movement in the chosen open period with the original allocations. The original month keeps its recorded totals. Enter any replacement separately.

The owner can set an administrator approval limit using `finance_policy_set`. The initial limit is 5,000,000 VND. Higher purchase requests need owner approval. The same limit applies to standalone expenses, standalone supplier bills and customer refunds. It uses the full request or invoice amount before any split.

## Reconcile

Use `finance_report` for a calendar month such as `2026-12`. The default month follows Vietnam time. Filter by project or center if needed. The report distinguishes these figures.

- `cash_in` and `cash_out` show actual cash movements. `inflow` and `expenses` deduct customer and supplier refunds from their respective categories. Either pair gives the same `net` after subtraction.
- `billed_in` and `billed_out` count invoices dated in the month that were still valid at month end. `voided_in` and `voided_out` show the value of invoices voided during that month. `receivable` and `payable` are cumulative unpaid balances at month end. Later receipts do not change an earlier month's balances.
- `remaining` is the monthly budget less net expenses. `committed` is the unpaid part of all approved, uncancelled purchases at month end, including earlier commitments. `uncommitted` subtracts those commitments from the remaining budget. Do not subtract supplier bills again.
- Pass the statement's signed net change as `statement_net`. A positive `difference` means the recorded net exceeds the statement. Inspect individual sources with `finance_list`, filtering by document number or original month. Lists show current versions. For supporting data, save the CLI JSON pages through the final null cursor, including earlier documents for carried balances.

The workspace shows these blocks under **Monthly report**, compares the statement as you type and suggests entries that could explain a difference. It can save the month's entries as CSV on your device. A project or center filter hides the statement check, because closing covers the whole organization.

An owner closes the whole organization with `finance_period_set` after the signed total agrees. A close protects that month and all earlier activity. Reopen the most recent closed month first with its version and reason. Check the [live tool catalog](../../src/catalog.ts) for all fields, use unique request keys for writes and reuse the same key on an identical retry.

Denied or paused source records disappear from lists and totals. Losing access to any center hides the entire split. A partial view cannot close the books. Validate at least two periods against each company's approved statements before relying on this workflow operationally.
