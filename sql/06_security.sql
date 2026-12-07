do $$
begin
    if not exists (select 1 from pg_roles where rolname = 'ent_owner') then
        create role ent_owner nologin;
    end if;
    if not exists (select 1 from pg_roles where rolname = 'role_eleve') then
        create role role_eleve login password 'eleve_pwd';
    end if;
    if not exists (select 1 from pg_roles where rolname = 'role_prof') then
        create role role_prof login password 'prof_pwd';
    end if;
    if not exists (select 1 from pg_roles where rolname = 'role_admin') then
        create role role_admin login password 'admin_pwd';
    end if;
end
$$;

alter table ecole owner to ent_owner;
alter table utilisateur owner to ent_owner;
alter table groupe owner to ent_owner;
alter table grouper owner to ent_owner;
alter table fonction owner to ent_owner;
alter table salle owner to ent_owner;
alter table salle_fonction owner to ent_owner;
alter table cours owner to ent_owner;
alter table s_inscrire owner to ent_owner;
alter table seance owner to ent_owner;
alter table emarger owner to ent_owner;
alter table evaluation owner to ent_owner;
alter table noter owner to ent_owner;

alter view v_emploi_du_temps owner to ent_owner;
alter view v_bulletin_notes owner to ent_owner;
alter materialized view mv_synthese_academique owner to ent_owner;

alter function moyenne_eleve(int) owner to ent_owner;
alter procedure saisir_note(int, int, numeric) owner to ent_owner;
alter procedure planifier_seance(int, int, int, int, int, date, time, time, varchar) owner to ent_owner;
alter procedure rafraichir_synthese() owner to ent_owner;
alter function verifier_collision_seance() owner to ent_owner;
alter function verifier_note() owner to ent_owner;

revoke all on schema public from public;
revoke all on all tables in schema public from public;
revoke all on all functions in schema public from public;
revoke all on all procedures in schema public from public;

revoke all on all tables in schema public from role_eleve, role_prof, role_admin;
revoke all on all functions in schema public from role_eleve, role_prof, role_admin;
revoke all on all procedures in schema public from role_eleve, role_prof, role_admin;

grant usage on schema public to ent_owner, role_eleve, role_prof, role_admin;

grant select on
    ecole, utilisateur, groupe, grouper, fonction, salle, salle_fonction,
    cours, s_inscrire, seance, emarger, evaluation, noter,
    v_emploi_du_temps, v_bulletin_notes
to role_eleve;

grant execute on function moyenne_eleve(int) to role_eleve;

grant select on
    ecole, utilisateur, groupe, grouper, fonction, salle, salle_fonction,
    cours, s_inscrire, seance, emarger, evaluation, noter,
    v_emploi_du_temps, v_bulletin_notes
to role_prof;

grant insert, update on noter, emarger to role_prof;
grant execute on function moyenne_eleve(int) to role_prof;
grant execute on procedure saisir_note(int, int, numeric) to role_prof;

grant select, insert, update, delete on
    ecole, utilisateur, groupe, grouper, fonction, salle, salle_fonction,
    cours, s_inscrire, seance, emarger, evaluation, noter
to role_admin;

grant select on v_emploi_du_temps, v_bulletin_notes, mv_synthese_academique to role_admin;
grant execute on function moyenne_eleve(int) to role_admin;
grant execute on procedure saisir_note(int, int, numeric) to role_admin;
grant execute on procedure planifier_seance(int, int, int, int, int, date, time, time, varchar) to role_admin;
grant execute on procedure rafraichir_synthese() to role_admin;

alter table noter enable row level security;
alter table noter force row level security;

drop policy if exists eleve_select_noter on noter;
drop policy if exists prof_select_noter on noter;
drop policy if exists prof_insert_noter on noter;
drop policy if exists prof_update_noter on noter;
drop policy if exists admin_all_noter on noter;

create policy eleve_select_noter on noter
for select to role_eleve
using (
    id_utilisateur = nullif(current_setting('app.current_user_id', true), '')::int
    and exists (
        select 1
        from evaluation ev
        where ev.id_evaluation = noter.id_evaluation
          and ev.est_publiee = true
    )
);

create policy prof_select_noter on noter
for select to role_prof
using (
    exists (
        select 1
        from evaluation ev
        join seance se on se.id_cours = ev.id_cours
        where ev.id_evaluation = noter.id_evaluation
          and se.id_utilisateur = nullif(current_setting('app.current_user_id', true), '')::int
    )
);

create policy prof_insert_noter on noter
for insert to role_prof
with check (
    exists (
        select 1
        from evaluation ev
        join seance se on se.id_cours = ev.id_cours
        where ev.id_evaluation = noter.id_evaluation
          and se.id_utilisateur = nullif(current_setting('app.current_user_id', true), '')::int
    )
);

create policy prof_update_noter on noter
for update to role_prof
using (
    exists (
        select 1
        from evaluation ev
        join seance se on se.id_cours = ev.id_cours
        where ev.id_evaluation = noter.id_evaluation
          and se.id_utilisateur = nullif(current_setting('app.current_user_id', true), '')::int
    )
)
with check (
    exists (
        select 1
        from evaluation ev
        join seance se on se.id_cours = ev.id_cours
        where ev.id_evaluation = noter.id_evaluation
          and se.id_utilisateur = nullif(current_setting('app.current_user_id', true), '')::int
    )
);

create policy admin_all_noter on noter
for all to role_admin
using (
    exists (
        select 1
        from utilisateur u
        where u.id_utilisateur = noter.id_utilisateur
          and u.id_ecole = nullif(current_setting('app.current_ecole_id', true), '')::int
    )
)
with check (
    exists (
        select 1
        from utilisateur u
        where u.id_utilisateur = noter.id_utilisateur
          and u.id_ecole = nullif(current_setting('app.current_ecole_id', true), '')::int
    )
);

alter table seance enable row level security;
alter table seance force row level security;

drop policy if exists eleve_select_seance on seance;
drop policy if exists prof_select_seance on seance;
drop policy if exists admin_all_seance on seance;

create policy eleve_select_seance on seance
for select to role_eleve
using (
    exists (
        select 1
        from grouper gr
        where gr.id_groupe = seance.id_groupe
          and gr.id_utilisateur = nullif(current_setting('app.current_user_id', true), '')::int
    )
);

create policy prof_select_seance on seance
for select to role_prof
using (
    id_utilisateur = nullif(current_setting('app.current_user_id', true), '')::int
    or exists (
        select 1
        from cours c
        join utilisateur u on u.id_ecole = c.id_ecole
        where c.id_cours = seance.id_cours
          and u.id_utilisateur = nullif(current_setting('app.current_user_id', true), '')::int
    )
);

create policy admin_all_seance on seance
for all to role_admin
using (
    exists (
        select 1
        from cours c
        where c.id_cours = seance.id_cours
          and c.id_ecole = nullif(current_setting('app.current_ecole_id', true), '')::int
    )
)
with check (
    exists (
        select 1
        from cours c
        where c.id_cours = seance.id_cours
          and c.id_ecole = nullif(current_setting('app.current_ecole_id', true), '')::int
    )
);
