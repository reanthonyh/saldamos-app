SET local check_function_bodies = off;

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "service_role";

CREATE SCHEMA "private";

CREATE TABLE "public"."expense_shares" (
  "expense_id"     uuid    NOT NULL,
  "participant_id" uuid    NOT NULL,
  "share_cents"    integer NOT NULL,
  CONSTRAINT "expense_shares_pkey" PRIMARY KEY (expense_id, participant_id),
  CONSTRAINT "expense_shares_share_cents_non_negative" CHECK ((share_cents >= 0))
);

ALTER TABLE "public"."expense_shares"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."expenses" (
  "id"           uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "group_id"     uuid                     NOT NULL,
  "paid_by"      uuid                     NOT NULL,
  "description"  text                     NOT NULL,
  "amount_cents" integer                  NOT NULL,
  "expense_date" date                     NOT NULL DEFAULT CURRENT_DATE,
  "created_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "expenses_amount_cents_positive" CHECK ((amount_cents > 0)),
  CONSTRAINT "expenses_description_not_blank" CHECK ((description <> ''::text)),
  CONSTRAINT "expenses_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."expenses"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."groups" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "code"       text                     NOT NULL,
  "name"       text                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "groups_code_key" UNIQUE (code),
  CONSTRAINT "groups_code_not_blank" CHECK ((code <> ''::text)),
  CONSTRAINT "groups_name_not_blank" CHECK ((name <> ''::text)),
  CONSTRAINT "groups_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."groups"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."participants" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "group_id"   uuid                     NOT NULL,
  "name"       text                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "participants_name_not_blank" CHECK ((btrim(name) <> ''::text)),
  CONSTRAINT "participants_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."participants"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."settlements" (
  "id"                  uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "group_id"            uuid                     NOT NULL,
  "from_participant_id" uuid                     NOT NULL,
  "to_participant_id"   uuid                     NOT NULL,
  "amount_cents"        integer                  NOT NULL,
  "created_at"          timestamp with time zone NOT NULL DEFAULT now(),
  "image_url"           text,
  "status"              text                     NOT NULL DEFAULT 'OWE'::text,
  CONSTRAINT "settlements_amount_cents_positive" CHECK ((amount_cents > 0)),
  CONSTRAINT "settlements_participants_differ" CHECK ((from_participant_id <> to_participant_id)),
  CONSTRAINT "settlements_pkey" PRIMARY KEY (id),
  CONSTRAINT "settlements_status_check" CHECK ((status = ANY (ARRAY['OWE'::text, 'PAID'::text])))
);

ALTER TABLE "public"."settlements"
  ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION private.expense_writer_allowed (
  p_group_id uuid,
  p_paid_by  uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.groups AS g
    JOIN public.participants AS p ON p.group_id = g.id
    WHERE g.id = p_group_id
      AND p.id = p_paid_by
      AND g.code = private.request_group_code()
  )
$function$;

CREATE OR REPLACE FUNCTION private.group_code_matches (
  p_group_id uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.groups AS g
    WHERE g.id = p_group_id AND g.code = private.request_group_code()
  )
$function$;

CREATE OR REPLACE FUNCTION private.request_group_code()
  RETURNS text
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  SELECT NULLIF(pg_catalog.current_setting('request.headers', true)::jsonb ->> 'x-group-code', '')
$function$;

CREATE OR REPLACE FUNCTION private.settlement_writer_allowed (
  p_group_id uuid,
  p_from     uuid,
  p_to       uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.groups AS g
    JOIN public.participants AS participant_from ON participant_from.group_id = g.id AND participant_from.id = p_from
    JOIN public.participants AS participant_to ON participant_to.group_id = g.id AND participant_to.id = p_to
    WHERE g.id = p_group_id
      AND g.code = private.request_group_code()
  )
$function$;

CREATE OR REPLACE FUNCTION private.share_writer_allowed (
  p_expense_id     uuid,
  p_participant_id uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.expenses AS e
    JOIN public.groups AS g ON g.id = e.group_id
    JOIN public.participants AS p ON p.group_id = e.group_id
    WHERE e.id = p_expense_id
      AND p.id = p_participant_id
      AND g.code = private.request_group_code()
  )
$function$;

ALTER TABLE "public"."expense_shares"
  ADD CONSTRAINT "expense_shares_expense_id_fkey" FOREIGN KEY (expense_id) REFERENCES public.expenses(id) ON DELETE CASCADE;

ALTER TABLE "public"."expenses"
  ADD CONSTRAINT "expenses_group_id_fkey" FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE "public"."participants"
  ADD CONSTRAINT "participants_group_id_fkey" FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE "public"."expense_shares"
  ADD CONSTRAINT "expense_shares_participant_id_fkey" FOREIGN KEY (participant_id) REFERENCES public.participants(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "public"."expenses"
  ADD CONSTRAINT "expenses_paid_by_fkey" FOREIGN KEY (paid_by) REFERENCES public.participants(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "public"."settlements"
  ADD CONSTRAINT "settlements_from_participant_id_fkey" FOREIGN KEY (from_participant_id) REFERENCES public.participants(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "public"."settlements"
  ADD CONSTRAINT "settlements_group_id_fkey" FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE "public"."settlements"
  ADD CONSTRAINT "settlements_to_participant_id_fkey" FOREIGN KEY (to_participant_id) REFERENCES public.participants(id) DEFERRABLE INITIALLY DEFERRED;

CREATE VIEW "public"."groups_public" AS  SELECT id,
    name,
    created_at
   FROM public.groups;

CREATE INDEX expense_shares_participant_id_idx ON public.expense_shares USING btree (participant_id);

CREATE INDEX expenses_group_id_idx ON public.expenses USING btree (group_id);

CREATE INDEX expenses_paid_by_idx ON public.expenses USING btree (paid_by);

CREATE INDEX participants_group_id_idx ON public.participants USING btree (group_id);

CREATE UNIQUE INDEX participants_group_id_name_key ON public.participants USING btree (group_id, lower(btrim(name)));

CREATE INDEX settlements_from_participant_id_idx ON public.settlements USING btree (from_participant_id);

CREATE INDEX settlements_group_id_idx ON public.settlements USING btree (group_id);

CREATE INDEX settlements_to_participant_id_idx ON public.settlements USING btree (to_participant_id);

CREATE POLICY "expense_shares_delete_by_code" ON "public"."expense_shares"
  FOR DELETE
  TO "anon", "authenticated"
  USING (private.share_writer_allowed(expense_id, participant_id));

CREATE POLICY "expense_shares_insert_by_code" ON "public"."expense_shares"
  FOR INSERT
  TO "anon", "authenticated"
  WITH CHECK (private.share_writer_allowed(expense_id, participant_id));

CREATE POLICY "expense_shares_select_public" ON "public"."expense_shares"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "expense_shares_update_by_code" ON "public"."expense_shares"
  FOR UPDATE
  TO "anon", "authenticated"
  USING (private.share_writer_allowed(expense_id, participant_id))
  WITH CHECK (private.share_writer_allowed(expense_id, participant_id));

CREATE POLICY "expenses_delete_by_code" ON "public"."expenses"
  FOR DELETE
  TO "anon", "authenticated"
  USING (private.expense_writer_allowed(group_id, paid_by));

CREATE POLICY "expenses_insert_by_code" ON "public"."expenses"
  FOR INSERT
  TO "anon", "authenticated"
  WITH CHECK (private.expense_writer_allowed(group_id, paid_by));

CREATE POLICY "expenses_select_public" ON "public"."expenses"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "expenses_update_by_code" ON "public"."expenses"
  FOR UPDATE
  TO "anon", "authenticated"
  USING (private.expense_writer_allowed(group_id, paid_by))
  WITH CHECK (private.expense_writer_allowed(group_id, paid_by));

CREATE POLICY "groups_delete_by_code" ON "public"."groups"
  FOR DELETE
  TO "anon", "authenticated"
  USING (private.group_code_matches(id));

CREATE POLICY "groups_insert_by_code" ON "public"."groups"
  FOR INSERT
  TO "anon", "authenticated"
  WITH CHECK (((char_length(code) >= 32) AND (char_length(btrim(name)) > 0)));

CREATE POLICY "groups_select_public" ON "public"."groups"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "groups_update_by_code" ON "public"."groups"
  FOR UPDATE
  TO "anon", "authenticated"
  USING (private.group_code_matches(id))
  WITH CHECK (private.group_code_matches(id));

CREATE POLICY "participants_delete_by_code" ON "public"."participants"
  FOR DELETE
  TO "anon", "authenticated"
  USING (private.group_code_matches(group_id));

CREATE POLICY "participants_insert_by_code" ON "public"."participants"
  FOR INSERT
  TO "anon", "authenticated"
  WITH CHECK (private.group_code_matches(group_id));

CREATE POLICY "participants_select_public" ON "public"."participants"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "participants_update_by_code" ON "public"."participants"
  FOR UPDATE
  TO "anon", "authenticated"
  USING (private.group_code_matches(group_id))
  WITH CHECK (private.group_code_matches(group_id));

CREATE POLICY "settlements_delete_by_code" ON "public"."settlements"
  FOR DELETE
  TO "anon", "authenticated"
  USING (private.settlement_writer_allowed(group_id, from_participant_id, to_participant_id));

CREATE POLICY "settlements_insert_by_code" ON "public"."settlements"
  FOR INSERT
  TO "anon", "authenticated"
  WITH CHECK (private.settlement_writer_allowed(group_id, from_participant_id, to_participant_id));

CREATE POLICY "settlements_select_public" ON "public"."settlements"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "settlements_update_by_code" ON "public"."settlements"
  FOR UPDATE
  TO "anon", "authenticated"
  USING (private.settlement_writer_allowed(group_id, from_participant_id, to_participant_id))
  WITH CHECK (private.settlement_writer_allowed(group_id, from_participant_id, to_participant_id));

CREATE POLICY "settlement_receipts_insert" ON "storage"."objects"
  FOR INSERT
  TO "anon", "authenticated"
  WITH CHECK ((bucket_id = 'settlement-receipts'::text));

CREATE POLICY "settlement_receipts_select" ON "storage"."objects"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((bucket_id = 'settlement-receipts'::text));

REVOKE ALL ON FUNCTION "private"."expense_writer_allowed"(uuid, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."expense_writer_allowed"(uuid, uuid) TO "anon", "authenticated";

REVOKE ALL ON FUNCTION "private"."group_code_matches"(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."group_code_matches"(uuid) TO "anon", "authenticated";

REVOKE ALL ON FUNCTION "private"."request_group_code"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."settlement_writer_allowed"(uuid, uuid, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."settlement_writer_allowed"(uuid, uuid, uuid) TO "anon", "authenticated";

REVOKE ALL ON FUNCTION "private"."share_writer_allowed"(uuid, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."share_writer_allowed"(uuid, uuid) TO "anon", "authenticated";

GRANT USAGE ON SCHEMA "private" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."expense_shares" FROM "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."expense_shares" TO "anon";

REVOKE ALL ON TABLE "public"."expense_shares" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."expense_shares" TO "authenticated";

REVOKE ALL ON TABLE "public"."expense_shares" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."expense_shares" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."expense_shares" TO "service_role";

REVOKE ALL ON TABLE "public"."expenses" FROM "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."expenses" TO "anon";

REVOKE ALL ON TABLE "public"."expenses" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."expenses" TO "authenticated";

REVOKE ALL ON TABLE "public"."expenses" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."expenses" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."expenses" TO "service_role";

REVOKE ALL ON TABLE "public"."groups" FROM "anon";

REVOKE ALL ("code") ON TABLE "public"."groups" FROM "anon";

GRANT INSERT ("code") ON TABLE "public"."groups" TO "anon";

REVOKE ALL ("created_at") ON TABLE "public"."groups" FROM "anon";

GRANT SELECT ("created_at") ON TABLE "public"."groups" TO "anon";

REVOKE ALL ("id") ON TABLE "public"."groups" FROM "anon";

GRANT SELECT ("id") ON TABLE "public"."groups" TO "anon";

REVOKE ALL ("name") ON TABLE "public"."groups" FROM "anon";

GRANT INSERT ("name"), SELECT ("name"), UPDATE ("name") ON TABLE "public"."groups" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."groups" TO "anon";

REVOKE ALL ON TABLE "public"."groups" FROM "authenticated";

REVOKE ALL ("code") ON TABLE "public"."groups" FROM "authenticated";

GRANT INSERT ("code") ON TABLE "public"."groups" TO "authenticated";

REVOKE ALL ("created_at") ON TABLE "public"."groups" FROM "authenticated";

GRANT SELECT ("created_at") ON TABLE "public"."groups" TO "authenticated";

REVOKE ALL ("id") ON TABLE "public"."groups" FROM "authenticated";

GRANT SELECT ("id") ON TABLE "public"."groups" TO "authenticated";

REVOKE ALL ("name") ON TABLE "public"."groups" FROM "authenticated";

GRANT INSERT ("name"), SELECT ("name"), UPDATE ("name") ON TABLE "public"."groups" TO "authenticated";

GRANT DELETE ON TABLE "public"."groups" TO "authenticated";

REVOKE ALL ON TABLE "public"."groups" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."groups" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."groups" TO "service_role";

REVOKE ALL ON TABLE "public"."participants" FROM "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."participants" TO "anon";

REVOKE ALL ON TABLE "public"."participants" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."participants" TO "authenticated";

REVOKE ALL ON TABLE "public"."participants" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."participants" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."participants" TO "service_role";

REVOKE ALL ON TABLE "public"."settlements" FROM "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."settlements" TO "anon";

REVOKE ALL ON TABLE "public"."settlements" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."settlements" TO "authenticated";

REVOKE ALL ON TABLE "public"."settlements" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."settlements" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."settlements" TO "service_role";

REVOKE ALL ON TABLE "public"."groups_public" FROM "anon";

GRANT SELECT ON TABLE "public"."groups_public" TO "anon";

REVOKE ALL ON TABLE "public"."groups_public" FROM "authenticated";

GRANT SELECT ON TABLE "public"."groups_public" TO "authenticated";

REVOKE ALL ON TABLE "public"."groups_public" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."groups_public" TO "postgres";

REVOKE ALL ON TABLE "public"."groups_public" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."groups_public" TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLES TO "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLES TO "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLES TO "service_role";

