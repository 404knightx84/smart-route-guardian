
DROP POLICY IF EXISTS "Authenticated insert alerts" ON public.alerts;
DROP POLICY IF EXISTS "Authenticated update alerts" ON public.alerts;
DROP POLICY IF EXISTS "Authenticated insert logs" ON public.action_logs;

CREATE POLICY "Admins insert alerts" ON public.alerts FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins update alerts" ON public.alerts FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins insert logs" ON public.action_logs FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
