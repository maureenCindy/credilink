Build EventAlertService — central dispatcher for EVENT_* triggers

Wire existing event firings: LOAN_CREATED, LOAN_STATUS_CHANGED, REPAYMENT_RECEIVED

Add 5 new event types: LOAN_SUBMITTED, LOAN_APPROVED, LOAN_REJECTED, TASK_AUTO_CREATED, TASK_COMPLETED

Cascade role rename/delete into task_automation_rules.assignee_role

Task automation: assigneeRole → assigneeAudience (token + role list)

Frontend: merge Reminders + Event Alerts into one Notifications surface


========

now i want us to reason about the Loan Task rules, reminders and  event alerts -> what is clear , scalable and best approach review the current and identify gaps and room for improvemnts -
The three concepts today
Surface	Table	Trigger style	Output
Loan Task Rules	task_automation_rules	Time + event	Creates a Task entity (persistent, has lifecycle)
Reminders	portfolio_reminder_rules (REPAYMENT_, TASK_)	Time-based	Sends a notification (transient)
Event Alerts	portfolio_reminder_rules (EVENT_*)	Event-driven	Sends a notification (transient)
Reminders and Event Alerts already share a table, same audience/channel model, same dispatcher concerns. They only differ in when they fire. Task Automation produces a persistent thing (a row with assignee, due date, status); fundamentally different in kind.

Gaps and overlaps
Overlap 1 — duplicate triggers across surfaces
Three trigger pairs do almost the same job in different places:

REPAYMENT_APPROACHING (task rule) ↔ REPAYMENT_BEFORE_DUE (reminder)
LOAN_MATURITY_APPROACHING (task) ↔ REPAYMENT_BEFORE_MATURITY (reminder)
LOAN_STATUS_CHANGED (task) ↔ EVENT_LOAN_STATUS_CHANGED (event alert)
Each pair watches the same condition; one creates a todo, the other pings. That's a real distinction (a task lives until completed; a reminder is fire-and-forget), but a user configuring "warn me 3 days before due" has to think across two surfaces to decide which mechanism fits.

Overlap 2 — task rules and event alerts both react to LOAN_STATUS_CHANGED
Same event source, two configuration sites. Inevitable when one creates tasks and the other notifies, but worth surfacing in UI copy.

Gap 1 — events the workflow needs but doesn't have
The approval workflow we just built fires no events:

No EVENT_LOAN_SUBMITTED_FOR_APPROVAL
No EVENT_LOAN_APPROVED
No EVENT_LOAN_REJECTED
If I'm an approver, I don't know a loan is waiting unless I check. If I'm a creator, I don't know my loan was approved unless I check. The whole approval feature is silent by design today.

Other missing events:

EVENT_TASK_AUTO_CREATED — when a task rule fires, the assignee gets nothing.
EVENT_TASK_OVERDUE — distinct from "task deadline reminder," this is "this task is now past due."
Gap 2 — task rules don't support audience tokens
Task rules use assigneeRole: String (single role). Reminders use audienceRoles: List<String> (tokens + roles). So:

✅ A reminder can target @loan_creator + @portfolio_owner
❌ A task rule cannot auto-assign to the loan creator. Only to a named role.
This is the same coupling-by-name problem we just fixed for approvals — and task_automation_rules.assignee_role has the same cascade bug: rename/delete a role and rules silently break.

Gap 3 — three surfaces, one mental model
A user thinking "when X happens, do Y" must figure out which of three places to configure. The categorisation isn't load-bearing for the user; it's load-bearing for the schema.

Recommendation
Option C: merge Reminders + Event Alerts into one "Notifications" surface; keep Task Automation separate.

Why merge notifications
They already share a table. Today the UI splits them by trigger prefix (REPAYMENT_*/TASK_* → Reminders, EVENT_* → Event Alerts). That's an artificial split — to a user, "notify me 3 days before a payment is due" and "notify me when a loan is created" are both just notifications with a trigger.

One tab, two subgroups (Scheduled / Event-driven), filter chips. Schema unchanged. ~half a day of frontend work.

Why keep Task Automation separate
A task is a persistent obligation with assignee, due date, status, completion. A notification is a transient ping. Trying to express both as "actions" of a unified automation rule creates awkward DTOs and unhelpful flexibility. Different surfaces is honest.

What to fix in Task Automation
assigneeRole: String → assigneeAudience: List<String> — supports tokens (@loan_creator, @portfolio_owner, @loan_assignee) plus role names. Tasks auto-assigned to the loan creator becomes possible.
Cascade rename/delete into task_automation_rules.assignee_role (same fix we just did for approvals/reminders).
Add notifyOnCreate: List<String> — optional audience to ping when a task auto-creates. Closes the "I have new work and don't know it" hole.
What to add to Notifications
Five new event types, fired from the corresponding code paths:

Event	Fired from
EVENT_LOAN_SUBMITTED_FOR_APPROVAL	LoanService submit
EVENT_LOAN_APPROVED	LoanApprovalService on quorum reached
EVENT_LOAN_REJECTED	LoanApprovalService on rejection
EVENT_TASK_AUTO_CREATED	RuleBasedScheduler after task save
EVENT_TASK_COMPLETED	TaskService on status → COMPLETED
Each is a small EventAlertService.fire(...) call at the source. The Notifications surface picks them up via existing dispatcher.

Tradeoff
Option A (status quo + fixes): just close the gaps and add missing events. ~1 day. Three surfaces forever.
Option C (recommended): merge notifications UI + add task tokens + cascade fix + 5 new events. ~2 days. One mental model for notifications.
Option B (full unification into "Automations"): cleanest in theory, biggest blast radius. Migration of two tables, complete UI rewrite. ~1 week. Worth it only if the multi-action use case is real and frequent — I haven't seen evidence of that yet.
I'd default to C. Want me to proceed with that, or do you want to go further (B) or narrower (A)?


