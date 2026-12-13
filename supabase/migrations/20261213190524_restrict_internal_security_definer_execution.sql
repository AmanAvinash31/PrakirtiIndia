-- Restrict execution of SECURITY DEFINER functions that do not need to be
-- callable by browser roles. The postgres owner retains execution rights.
--
-- Policy helper functions remain executable by authenticated users because
-- they are referenced by authenticated-role RLS policies and trigger guards.
REVOKE ALL ON FUNCTION public.can_edit_content(text, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_edit_content(text, boolean, text) TO authenticated;

REVOKE ALL ON FUNCTION public.can_manage_submissions() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_submissions() TO authenticated;

REVOKE ALL ON FUNCTION public.can_read_admin_data() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_read_admin_data() TO authenticated;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

REVOKE ALL ON FUNCTION public.is_owner_or_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_owner_or_admin() TO authenticated;

-- These functions are invoked by PostgreSQL triggers, an event trigger, or a
-- postgres-owned cron job; browser roles must not invoke them through PostgREST.
REVOKE ALL ON FUNCTION public.expire_stale_public_data() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_content_roles() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_sensitive_publish() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_submission_status_only() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
