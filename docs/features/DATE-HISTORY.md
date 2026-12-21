# Application date history

SQL files named here are in `database/migrations/`.

Run `add_application_date_history.sql` in Supabase SQL Editor before deploying this UI change, after the existing application/review setup. The script is transactional and safe to rerun; it does not change application dates.

Run the updated script again to enable dated notes, even if date history was installed previously. It adds `date_doc_sent_note` and `date_followup_note` to applications and `note` to history, and updates the submission function so a date and its note are reviewed together. This prevents a pending note correction from being applied to a different date if another update is approved first.

Each date has its own optional note in the application form. Changing a date clears that note input for the new event; existing notes remain in history. A same-date note correction also creates a history entry after approval. HOD sees notes in the Dates & Reviews section. Notes entered before this feature in the general Notes box are not automatically assigned to dates, and older history entries remain without notes.

Superadmin updates, including date and note changes, are saved immediately without HOD review. Their date history is recorded immediately by the same database trigger. The approval requirement below applies to other roles.

View Application has a "Follow-up & Documents" section with a card for the last follow-up and the doc sent date, each showing how many days ago it was, its latest note, and a shortcut that opens the history already filtered to that date. View History (in that section or in the HOD edit review) opens a popup timeline, newest first: All / Follow-up / Doc Sent tabs with counts, a search box for notes or user email, and for each record the date, what changed (e.g. "from 22 Nov 2026 +4d", "Note updated", "Cleared"), the note (long notes collapse with "Show more"), and who recorded it and when (SGT). History is fetched only when opened. Updating either date records its previous value, new value, recording time and the account that committed the change. For reviewed updates that account is the approving HOD. Pending and rejected proposals do not change this history. Clearing a date and restoring a previous date are recorded too.

The database trigger saves history in the same transaction as the application change. Clients cannot insert, alter or delete history directly; only the superadmin functions described below can edit or soft-delete a record. History reads follow the application's row access. Deleted applications retain their history in the database, but it is not exposed to clients while the application is absent.

At installation, existing committed date changes are imported from `audit_events` if available. Otherwise the current date is saved as an explicitly labelled baseline; its recording time is installation time, not a claimed meeting date. Dates overwritten before auditing started cannot be recovered by this migration.

Verify with two accounts: submit a follow-up change from 22 to 26, confirm the old date remains pending review, approve from the other account, then open Date History to see 22 → 26. Rejection must leave history unchanged.

## Edit / delete history records (superadmin)

Run `add_date_history_edit_delete.sql` in Supabase SQL Editor after `add_application_date_history.sql`. It is transactional and safe to rerun. Until it is run, the history popup will show "Date history is unavailable" because the app now hides deleted records using the new `deleted_at` column.

- Only superadmin sees the edit (pencil) and delete (bin) buttons on each record, and the database functions `edit_application_date_history` / `delete_application_date_history` reject everyone else. Other users still cannot change the table directly.
- Edit changes the record's date and note and marks it "edited" (who/when on hover). The next record's "from" date is adjusted to stay consistent.
- Delete is a soft delete: the record is hidden from history but kept in the table (`deleted_at`, `deleted_by_email`).
- If the edited/deleted record is the newest one for that date, the application's current Last Follow-up / Doc Sent date and note are synced to match (after delete: the previous record, or empty if none). This sync does not create a new history record.
- Every edit/delete is written to the Audit Trail (entity `date_history`, actions `HISTORY_EDITED` / `HISTORY_DELETED`) when the audit trail is installed.
