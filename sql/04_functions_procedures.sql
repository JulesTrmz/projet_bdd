drop function if exists moyenne_eleve(int);
drop procedure if exists saisir_note(int, int, numeric);
drop procedure if exists planifier_seance(int, int, int, int, int, date, time, time, varchar);
drop procedure if exists rafraichir_synthese();

create or replace function moyenne_eleve(eleve_id int)
returns numeric(4,2)
language plpgsql
as $$
declare
    moyenne numeric(4,2);
begin
    select round(sum(n.valeur_note * ev.coefficient) / nullif(sum(ev.coefficient), 0), 2)
    into moyenne
    from noter n
    join evaluation ev on ev.id_evaluation = n.id_evaluation
    where n.id_utilisateur = eleve_id
      and ev.est_publiee = true;

    return moyenne;
end;
$$;

create or replace procedure saisir_note(
    eleve_id int,
    eval_id int,
    note_val numeric
)
language plpgsql
as $$
declare
    role_user varchar(20);
    max_note numeric(4,2);
    cours_id int;
    est_inscrit boolean;
begin
    select u.role into role_user
    from utilisateur u
    where u.id_utilisateur = eleve_id;

    if not found then
        raise exception 'utilisateur % introuvable', eleve_id;
    end if;

    if role_user <> 'eleve' then
        raise exception 'seul un eleve peut recevoir une note (role actuel : %)', role_user;
    end if;

    select ev.note_max, ev.id_cours into max_note, cours_id
    from evaluation ev
    where ev.id_evaluation = eval_id;

    if not found then
        raise exception 'evaluation % introuvable', eval_id;
    end if;

    if note_val < 0 or note_val > max_note then
        raise exception 'note invalide : % doit etre comprise entre 0 et %', note_val, max_note;
    end if;

    select exists (
        select 1
        from grouper gr
        join s_inscrire si on si.id_groupe = gr.id_groupe
        where gr.id_utilisateur = eleve_id
          and si.id_cours = cours_id
    ) into est_inscrit;

    if not est_inscrit then
        raise exception 'l eleve % n appartient a aucun groupe inscrit au cours %', eleve_id, cours_id;
    end if;

    insert into noter (id_utilisateur, id_evaluation, valeur_note, date_saisie)
    values (eleve_id, eval_id, note_val, current_timestamp)
    on conflict (id_utilisateur, id_evaluation)
    do update set
        valeur_note = excluded.valeur_note,
        date_saisie = current_timestamp;
end;
$$;

create or replace procedure planifier_seance(
    seance_id int,
    cours_id int,
    salle_id int,
    prof_id int,
    groupe_id int,
    date_s date,
    debut time,
    fin time,
    type_s varchar
)
language plpgsql
as $$
declare
    ecole_cours int;
    ecole_salle int;
    ecole_prof int;
    ecole_groupe int;
    role_prof varchar(20);
    conflit boolean;
begin
    if debut >= fin then
        raise exception 'horaires invalides : heure_debut (%) doit etre inferieure a heure_fin (%)', debut, fin;
    end if;

    select c.id_ecole into ecole_cours from cours c where c.id_cours = cours_id;
    if not found then
        raise exception 'cours % introuvable', cours_id;
    end if;

    select sa.id_ecole into ecole_salle from salle sa where sa.id_salle = salle_id;
    if not found then
        raise exception 'salle % introuvable', salle_id;
    end if;

    select u.id_ecole, u.role into ecole_prof, role_prof from utilisateur u where u.id_utilisateur = prof_id;
    if not found then
        raise exception 'enseignant % introuvable', prof_id;
    end if;

    if role_prof <> 'prof' then
        raise exception 'l utilisateur % n a pas le role prof', prof_id;
    end if;

    select g.id_ecole into ecole_groupe from groupe g where g.id_groupe = groupe_id;
    if not found then
        raise exception 'groupe % introuvable', groupe_id;
    end if;

    if ecole_cours <> ecole_salle or ecole_cours <> ecole_prof or ecole_cours <> ecole_groupe then
        raise exception 'incoherence multi-ecoles : cours, salle, prof et groupe doivent appartenir a la meme ecole';
    end if;

    select exists (
        select 1
        from seance se
        where se.date_seance = date_s
          and debut < se.heure_fin
          and fin > se.heure_debut
          and (se.id_salle = salle_id or se.id_utilisateur = prof_id or se.id_groupe = groupe_id)
    ) into conflit;

    if conflit then
        raise exception 'conflit d emploi du temps : salle, enseignant ou groupe deja occupe sur ce creneau';
    end if;

    insert into seance (id_seance, id_cours, id_salle, id_utilisateur, date_seance, heure_debut, heure_fin, type_seance, id_groupe)
    values (seance_id, cours_id, salle_id, prof_id, date_s, debut, fin, type_s, groupe_id);

    insert into emarger (id_utilisateur, id_seance, statut_presence, heure_absence)
    select gr.id_utilisateur, seance_id, 'present', 0.00
    from grouper gr
    join utilisateur u on u.id_utilisateur = gr.id_utilisateur
    where gr.id_groupe = groupe_id
      and u.role = 'eleve';
end;
$$;

create or replace procedure rafraichir_synthese()
language plpgsql
security definer
as $$
begin
    refresh materialized view mv_synthese_academique;
end;
$$;
