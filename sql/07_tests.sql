-- requete complexe : classement des eleves par ecole (cte, group by/having, fenetrage, filter, case)
with moyennes_eleves as (
    select
        u.id_ecole,
        e.nom as nom_ecole,
        u.id_utilisateur,
        u.nom,
        u.prenom,
        count(n.valeur_note) as nb_notes,
        round(sum(n.valeur_note * ev.coefficient) / nullif(sum(ev.coefficient), 0), 2) as moyenne_ponderee
    from utilisateur u
    join ecole e on e.id_ecole = u.id_ecole
    join noter n on n.id_utilisateur = u.id_utilisateur
    join evaluation ev on ev.id_evaluation = n.id_evaluation
    where u.role = 'eleve'
      and ev.est_publiee = true
    group by u.id_ecole, e.nom, u.id_utilisateur, u.nom, u.prenom
    having count(n.valeur_note) >= 3
),
absences_eleves as (
    select
        em.id_utilisateur,
        count(*) filter (where em.statut_presence in ('absent', 'justifie')) as nb_absences,
        coalesce(sum(em.heure_absence), 0) as total_heures_absence
    from emarger em
    group by em.id_utilisateur
)
select
    me.nom_ecole,
    dense_rank() over (partition by me.id_ecole order by me.moyenne_ponderee desc) as rang_ecole,
    me.id_utilisateur,
    me.nom,
    me.prenom,
    me.nb_notes,
    me.moyenne_ponderee,
    round(avg(me.moyenne_ponderee) over (partition by me.id_ecole), 2) as moyenne_ecole,
    round(me.moyenne_ponderee - avg(me.moyenne_ponderee) over (partition by me.id_ecole), 2) as ecart_ecole,
    case
        when me.moyenne_ponderee >= 16 then 'tres bien'
        when me.moyenne_ponderee >= 14 then 'bien'
        when me.moyenne_ponderee >= 12 then 'assez bien'
        when me.moyenne_ponderee >= 10 then 'passable'
        else 'insuffisant'
    end as mention,
    coalesce(ae.nb_absences, 0) as nb_absences,
    coalesce(ae.total_heures_absence, 0) as total_heures_absence
from moyennes_eleves me
left join absences_eleves ae on ae.id_utilisateur = me.id_utilisateur
order by me.id_ecole, rang_ecole, me.nom
limit 20;

-- explain analyze : verification de l'index idx_seance_collision sur seance
explain analyze
select *
from seance
where id_salle = 1
  and date_seance = date '2026-09-07'
  and heure_debut < time '11:30:00'
  and heure_fin > time '08:30:00';

-- explain analyze : verification de l'index idx_noter_evaluation sur noter
explain analyze
select id_utilisateur, valeur_note
from noter
where id_evaluation = 1;

-- explain analyze : verification de l'index idx_emarger_seance sur emarger
explain analyze
select id_utilisateur, statut_presence, heure_absence
from emarger
where id_seance = 1;

-- test de la fonction moyenne_eleve sur un eleve de chaque ecole
select moyenne_eleve(43) as moyenne_lucas_efrei;
select moyenne_eleve(283) as moyenne_eleonore_institute;

-- test de lecture de la vue materialisee mv_synthese_academique
select * from mv_synthese_academique order by id_ecole, id_groupe, id_cours limit 10;

-- test procedure saisir_note : cas valide
do $$
begin
    call saisir_note(43, 1, 18.50);
    raise notice 'ok procedure saisir_note valide';
end
$$;

-- test procedure saisir_note : erreur attendue si note > note_max
do $$
begin
    call saisir_note(43, 1, 25.00);
exception when others then
    raise notice 'ok erreur attendue saisir_note hors bareme : %', sqlerrm;
end
$$;

-- test procedure saisir_note : erreur attendue si l'utilisateur n'est pas un eleve
do $$
begin
    call saisir_note(3, 1, 15.00);
exception when others then
    raise notice 'ok erreur attendue saisir_note sur prof : %', sqlerrm;
end
$$;

-- test procedure planifier_seance : cas valide + generation atomique des emargements
do $$
begin
    delete from seance where id_seance = 9999;
    call planifier_seance(9999, 1, 1, 3, 1, date '2027-06-15', time '09:00:00', time '12:00:00', 'tp');
    raise notice 'ok procedure planifier_seance valide et emargements generes';
    delete from seance where id_seance = 9999;
end
$$;

-- test procedure planifier_seance : erreur attendue sur conflit d'horaire
do $$
begin
    call planifier_seance(9998, 1, 1, 3, 1, date '2026-09-07', time '09:00:00', time '11:00:00', 'cm');
exception when others then
    raise notice 'ok erreur attendue planifier_seance conflit : %', sqlerrm;
end
$$;

-- test procedure planifier_seance : erreur attendue sur incoherence multi-ecoles
do $$
begin
    call planifier_seance(9997, 1, 21, 3, 1, date '2027-06-16', time '09:00:00', time '11:00:00', 'cm');
exception when others then
    raise notice 'ok erreur attendue planifier_seance multi-ecoles : %', sqlerrm;
end
$$;

-- test trigger trig_verifier_collision_seance : blocage d'un insert direct en conflit
do $$
begin
    insert into seance (id_seance, id_cours, id_salle, id_utilisateur, date_seance, heure_debut, heure_fin, type_seance, id_groupe)
    values (9996, 1, 1, 3, date '2026-09-07', time '10:00:00', time '12:00:00', 'td', 2);
exception when others then
    raise notice 'ok erreur attendue trigger collision seance : %', sqlerrm;
end
$$;

-- test trigger trig_verifier_note : blocage d'un insert direct > note_max
do $$
begin
    insert into noter (id_utilisateur, id_evaluation, valeur_note)
    values (43, 1, 22.00)
    on conflict (id_utilisateur, id_evaluation) do update set valeur_note = excluded.valeur_note;
exception when others then
    raise notice 'ok erreur attendue trigger note > note_max : %', sqlerrm;
end
$$;

-- tests securite role_eleve (lucas bernard, id 43, ecole 1) : rls en lecture seule
set role role_eleve;
set app.current_user_id = '43';
set app.current_ecole_id = '1';

select count(*) as nb_notes_visibles_lucas from noter;
select count(*) as nb_notes_sarah_vues_par_lucas from noter where id_utilisateur = 44;
select count(*) as nb_notes_vue_bulletin_lucas from v_bulletin_notes;
select count(*) as nb_seances_visibles_lucas from v_emploi_du_temps;

-- role_eleve : erreur attendue sur ecriture dans noter
do $$
begin
    insert into noter (id_utilisateur, id_evaluation, valeur_note) values (43, 1, 20.00);
exception when others then
    raise notice 'ok erreur attendue eleve insert noter : %', sqlerrm;
end
$$;

-- role_eleve : erreur attendue sur lecture de mv_synthese_academique
do $$
begin
    perform * from mv_synthese_academique limit 1;
exception when others then
    raise notice 'ok erreur attendue eleve lecture vue materialisee : %', sqlerrm;
end
$$;

-- role_eleve : erreur attendue sur appel de rafraichir_synthese
do $$
begin
    call rafraichir_synthese();
exception when others then
    raise notice 'ok erreur attendue eleve rafraichir_synthese : %', sqlerrm;
end
$$;

reset role;

-- tests securite role_prof (marc valette, id 3, ecole 1) : rls sur ses cours
set role role_prof;
set app.current_user_id = '3';
set app.current_ecole_id = '1';

select count(*) as nb_notes_visibles_prof_valette from noter;
select count(*) as nb_seances_visibles_prof_valette from seance;

-- role_prof : saisie de note autorisee dans un cours qu'il enseigne
do $$
begin
    call saisir_note(43, 1, 17.50);
    raise notice 'ok prof saisie note dans son cours autorisee';
end
$$;

-- role_prof : erreur attendue (rls) sur saisie d'une note dans une autre ecole
do $$
begin
    insert into noter (id_utilisateur, id_evaluation, valeur_note) values (283, 81, 15.00);
exception when others then
    raise notice 'ok erreur attendue prof insert note autre ecole : %', sqlerrm;
end
$$;

-- role_prof : erreur attendue sur lecture de mv_synthese_academique
do $$
begin
    perform * from mv_synthese_academique limit 1;
exception when others then
    raise notice 'ok erreur attendue prof lecture vue materialisee : %', sqlerrm;
end
$$;

reset role;

-- tests securite role_admin (ecole 1) : rls cloisonnee a son ecole + acces vue materialisee
set role role_admin;
set app.current_user_id = '1';
set app.current_ecole_id = '1';

select count(*) as nb_notes_visibles_admin_efrei from noter;
select count(*) as nb_notes_institute_vues_par_admin_efrei from noter n join utilisateur u on u.id_utilisateur = n.id_utilisateur where u.id_ecole = 2;
select count(*) as nb_seances_visibles_admin_efrei from seance;
select count(*) as nb_lignes_mv_admin from mv_synthese_academique;

-- role_admin : rafraichissement autorise de mv_synthese_academique
do $$
begin
    call rafraichir_synthese();
    raise notice 'ok admin rafraichir_synthese executee';
end
$$;

-- reinitialisation du role et des variables de session
reset role;
reset app.current_user_id;
reset app.current_ecole_id;
