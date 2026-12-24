---
module: hr
domain: staff-appraisals
content_type: Reference
status: canonical
updated_on: 2026-12-16
owner: frontend-team
audience: humans-and-agents
---

# Staff Appraisals workflow checks

Use the Staff Appraisals workspace in Performance Management.
The page scopes all requests to the current session owner.
Changing academic years resets the review list and closes the previous detail.

## Launch and library

- Open New cycle and select one to four approval levels including publication.
- Choose School rubric library to fetch shared templates on demand.
- Save valid criteria under a unique name, or apply a saved rubric to an empty draft.
- Confirm archive by name and check the current draft retains its criteria.
- Choose a reviewer and Assign in bulk to preview eligible staff one page at a time.
- Check the updated assignment count and remove exceptions before launch.
- Expand 360° feedback to select relationships and invite contributors per assignment.
- Launch with up to 100 staff and open an eligible review as an independent manager.
- Choose Add staff to cycle to assign another batch without changing dates, criteria or approval levels.
- Check that existing subjects are omitted from individual and bulk searches but can still be selected as reviewers where eligible.
- On an assignment conflict, remove duplicate entries from the draft and check the refreshed staff list before retrying.
- Confirm a concurrent change to the opened review does not reset the batch while the manager still has access.
- Check that eligible managers can open read-only reviews for staff who left or retired without seeing review actions.

## Assessment and follow-up

- Contributors submit Strengths and Suggestions before assessment and lose access when submitted.
- The reviewer can read feedback and add an objective, success measure, school support and target date.
- Filter by Awaiting approval to locate intermediate decisions.
- An eligible manager enters an approval note at each intermediate level.
- A different manager publishes after the last intermediate approval.
- For an active improvement plan, record a progress note and a future check-in or mark the plan complete.
- Confirm stale revisions are rejected and the latest record must be reviewed before retrying.

Run the [HR test commands](../testing.md) against disposable school accounts.
The mocked scenarios verify client behavior only.

## Reports, print and reminders

Use Reports beside Academic year with appraisal management access.
Compare completion, disputes and overdue counts by department and cycle, then review competency scores and development activity across up to three years.
Download CSV exports the report aggregates, including school CPD minutes where permitted.
Print evaluation appears on eligible published reviews.
The print view includes corrections and plan follow-ups and omits internal contributions and approval notes.

The notification bell refreshes personal appraisal actions every five minutes while the application is active.
Open an academic year in the reminder to see its reviews.
Actions disappear after completion or loss of access.
Verify the current account cannot reuse another account’s cached data.
