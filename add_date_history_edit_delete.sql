-- Run in Supabase SQL Editor AFTER add_application_date_history.sql (and add_audit_trail.sql if used).
-- Lets superadmin edit or delete individual Doc Sent / Follow-up history records.
--  * Delete is a soft delete: the row is hidden from the history view but kept in the table.
--  * Every edit/delete is written to audit_events (when the audit trail is installed).
--  * Editing/deleting the LATEST record for a date also syncs the application's current date + note.
-- Safe to rerun.
BEGIN;

ALTER TABLE public.application_date_history ADD COLUMN IF NOT EXISTS edited_at timestamptz;
ALTER TABLE public.application_date_history ADD COLUMN IF NOT EXISTS edited_by uuid;
ALTER TABLE public.application_date_history ADD COLUMN IF NOT EXISTS edited_by_email text;
ALTER TABLE public.application_date_history ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.application_date_history ADD COLUMN IF NOT EXISTS deleted_by uuid;
ALTER TABLE public.application_date_history ADD COLUMN IF NOT EXISTS deleted_by_email text;

-- History stays immutable for everyone; only the functions below may update it (rows are never deleted).
CREATE OR REPLACE FUNCTION public.prevent_application_date_history_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND current_setting('app.date_history_edit', true) = 'on' THEN
    RETURN NULL;
  END IF;
  RAISE EXCEPTION 'Application date history cannot be edited or deleted';
END;
$$;

-- Same as before, but skipped while a history edit syncs the application's current date.
CREATE OR REPLACE FUNCTION public.capture_application_date_history()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  field text;
  prior date;
  subsequent date;
  prior_note text;
  subsequent_note text;
BEGIN
  IF current_setting('app.skip_date_history', true) = 'on' THEN RETURN NULL; END IF;
  FOREACH field IN ARRAY ARRAY['date_doc_sent', 'date_followup'] LOOP
    prior := NULL;
    prior_note := NULL;
    IF TG_OP = 'UPDATE' THEN
      prior := (to_jsonb(OLD) ->> field)::date;
      prior_note := to_jsonb(OLD) ->> (field || '_note');
    END IF;
    subsequent := (to_jsonb(NEW) ->> field)::date;
    subsequent_note := to_jsonb(NEW) ->> (field || '_note');
    IF prior IS DISTINCT FROM subsequent OR prior_note IS DISTINCT FROM subsequent_note THEN
      INSERT INTO public.application_date_history(application_id, field_name, previous_date,
        new_date, recorded_by, recorded_by_email, source, note)
      VALUES (NEW.id, field, prior, subsequent, auth.uid(), auth.jwt() ->> 'email', 'change', subsequent_note);
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.capture_application_date_history() FROM PUBLIC;

CREATE OR REPLACE FUNCTION public._date_history_audit(p_action text, p_before public.application_date_history, p_after public.application_date_history)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE actor jsonb;
BEGIN
  IF to_regclass('public.audit_events') IS NULL THEN RETURN; END IF;
  SELECT to_jsonb(p) INTO actor FROM public.profiles p WHERE p.id = auth.uid();
  INSERT INTO public.audit_events(actor_id, actor_email, actor_name, actor_role, source_table, entity,
    record_id, action, summary, field_changes, before_snapshot, after_snapshot)
  SELECT auth.uid(), COALESCE(auth.jwt() ->> 'email', actor ->> 'email'),
    COALESCE(actor ->> 'full_name', actor ->> 'display_name'), COALESCE(actor ->> 'role', 'unknown'),
    'application_date_history', 'date_history', p_before.application_id, p_action,
    CASE p_before.field_name WHEN 'date_doc_sent' THEN 'Doc Sent' ELSE 'Follow-up' END || ' history record',
    COALESCE((SELECT jsonb_object_agg(k, jsonb_build_object('before', b -> k, 'after', a -> k,
      'before_present', true, 'after_present', true))
      FROM jsonb_object_keys(b) k WHERE b -> k IS DISTINCT FROM a -> k), '{}'::jsonb),
    b, a
  FROM (SELECT to_jsonb(p_before) AS b, to_jsonb(p_after) AS a) s;
END;
$$;
REVOKE ALL ON FUNCTION public._date_history_audit(text, public.application_date_history, public.application_date_history) FROM PUBLIC, authenticated;

-- Point the application's current date/note at the newest remaining record for that field.
CREATE OR REPLACE FUNCTION public._sync_application_date_from_history(p_application_id uuid, p_field text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE latest public.application_date_history;
BEGIN
  SELECT * INTO latest FROM public.application_date_history
    WHERE application_id = p_application_id AND field_name = p_field AND deleted_at IS NULL
    ORDER BY recorded_at DESC, id DESC LIMIT 1;
  PERFORM set_config('app.skip_date_history', 'on', true);
  EXECUTE format('UPDATE public.applications SET %I = $1, %I = $2, updated_at = now() WHERE id = $3
      AND (%I IS DISTINCT FROM $1 OR %I IS DISTINCT FROM $2)',
    p_field, p_field || '_note', p_field, p_field || '_note')
    USING latest.new_date, latest.note, p_application_id;
  PERFORM set_config('app.skip_date_history', 'off', true);
END;
$$;
REVOKE ALL ON FUNCTION public._sync_application_date_from_history(uuid, text) FROM PUBLIC, authenticated;

CREATE OR REPLACE FUNCTION public.edit_application_date_history(p_id bigint, p_new_date date, p_note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  before_row public.application_date_history;
  after_row public.application_date_history;
  next_id bigint;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Only superadmin can edit date history'; END IF;
  SELECT * INTO before_row FROM public.application_date_history WHERE id = p_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'History record not found or already deleted'; END IF;
  PERFORM 1 FROM public.applications WHERE id = before_row.application_id FOR UPDATE;
  PERFORM 1 FROM public.application_date_history WHERE id = p_id FOR UPDATE;
  p_note := NULLIF(btrim(p_note), '');
  IF before_row.new_date IS NOT DISTINCT FROM p_new_date AND before_row.note IS NOT DISTINCT FROM p_note THEN RETURN; END IF;

  PERFORM set_config('app.date_history_edit', 'on', true);
  UPDATE public.application_date_history SET new_date = p_new_date, note = p_note,
    edited_at = clock_timestamp(), edited_by = auth.uid(), edited_by_email = auth.jwt() ->> 'email'
    WHERE id = p_id RETURNING * INTO after_row;
  -- Keep the next record's "changed from" consistent with the corrected date.
  SELECT id INTO next_id FROM public.application_date_history
    WHERE application_id = before_row.application_id AND field_name = before_row.field_name
      AND deleted_at IS NULL AND (recorded_at, id) > (before_row.recorded_at, before_row.id)
    ORDER BY recorded_at, id LIMIT 1;
  IF next_id IS NOT NULL THEN
    UPDATE public.application_date_history SET previous_date = p_new_date WHERE id = next_id;
  END IF;
  PERFORM set_config('app.date_history_edit', 'off', true);

  IF next_id IS NULL THEN
    PERFORM public._sync_application_date_from_history(before_row.application_id, before_row.field_name);
  END IF;
  PERFORM public._date_history_audit('HISTORY_EDITED', before_row, after_row);
END;
$$;
REVOKE ALL ON FUNCTION public.edit_application_date_history(bigint, date, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.edit_application_date_history(bigint, date, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_application_date_history(p_id bigint)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  before_row public.application_date_history;
  after_row public.application_date_history;
  next_id bigint;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Only superadmin can delete date history'; END IF;
  SELECT * INTO before_row FROM public.application_date_history WHERE id = p_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'History record not found or already deleted'; END IF;
  PERFORM 1 FROM public.applications WHERE id = before_row.application_id FOR UPDATE;
  PERFORM 1 FROM public.application_date_history WHERE id = p_id FOR UPDATE;

  PERFORM set_config('app.date_history_edit', 'on', true);
  UPDATE public.application_date_history SET deleted_at = clock_timestamp(), deleted_by = auth.uid(),
    deleted_by_email = auth.jwt() ->> 'email' WHERE id = p_id RETURNING * INTO after_row;
  -- Bridge the gap: the next record now changed from the deleted record's previous date.
  SELECT id INTO next_id FROM public.application_date_history
    WHERE application_id = before_row.application_id AND field_name = before_row.field_name
      AND deleted_at IS NULL AND (recorded_at, id) > (before_row.recorded_at, before_row.id)
    ORDER BY recorded_at, id LIMIT 1;
  IF next_id IS NOT NULL THEN
    UPDATE public.application_date_history SET previous_date = before_row.previous_date WHERE id = next_id;
  END IF;
  PERFORM set_config('app.date_history_edit', 'off', true);

  IF next_id IS NULL THEN
    PERFORM public._sync_application_date_from_history(before_row.application_id, before_row.field_name);
  END IF;
  PERFORM public._date_history_audit('HISTORY_DELETED', before_row, after_row);
END;
$$;
REVOKE ALL ON FUNCTION public.delete_application_date_history(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_application_date_history(bigint) TO authenticated;

COMMIT;
