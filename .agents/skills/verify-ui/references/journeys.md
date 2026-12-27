# Reusable regression journeys

Follow existing project conventions. Otherwise keep one Markdown file per coherent feature under `docs/verification/journeys/<feature>.md`. Scan existing titles, paths and related behaviours first. Reuse stable IDs and update the smallest relevant section. Prefer several named paths sharing setup to several near-identical files.

Keep the application route relative to its configured base URL. Include prerequisites, test role and data, reset, visible actions and an observable expected checkpoint for each meaningful change. State any required mock and how to remove it. Use visible control names and stable fixture values or a calculation. Avoid selectors, temporary ports, secrets, timestamps, screenshots, implementation details and run results.

For a dismissed change to a temporary item, include what happens after undoing the initial addition. Start from a known baseline and remove that same item through the UI before any new edits. Compare the final state and derived totals with the original baseline. A new edit could overwrite hidden state. Use only disposable data. If removal would be unsafe or is unsupported, use another downstream operation.

## Example

```md
# Saved lists · LIST-01

Start at /lists with an empty test account. Reset by deleting only the list created here.

1. Create "Weekend". One Weekend row appears.
2. Open Rename and enter "Monday".
3. Follow one path from the fresh setup.

| Path | Action | Expected immediately | Next action and expected result |
| --- | --- | --- | --- |
| Dismiss | Choose Cancel | Weekend remains | Delete Weekend. The account is empty with all list slots available again. |
| Save | Choose Save | Monday replaces Weekend | Reload. Only Monday appears. |

Replay after changes to list editing or persistence.
```

For a new feature, persist only verified paths and intentional requirements. A confirmed defect may add a regression path with the *intended* checkpoint if supported by requirements. Put the observed failure and exact reproduction in the run report. Never bless a regression by rewriting the expectation to match it.

Replay relevant existing paths after changes. If a prerequisite is unavailable, record the blocked checkpoint. For an unchanged feature leave the file untouched. Update outdated instructions when verified against an intentional change. Preserve unrelated paths and user edits. If no durable path exists, the task is read-only or intent is uncertain, explain the gap in the report instead of guessing.
