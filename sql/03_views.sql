drop materialized view if exists mv_synthese_academique cascade;
drop view if exists v_bulletin_notes cascade;
drop view if exists v_emploi_du_temps cascade;

create view v_emploi_du_temps
with (security_invoker = true) as
select
    se.id_seance,
    e.id_ecole,
    e.nom as nom_ecole,
    g.id_groupe,
    g.nom as nom_groupe,
    c.id_cours,
    c.code_cours,
    c.nom as nom_cours,
    sa.id_salle,
    sa.nom_salle,
    sa.batiment,
    u.id_utilisateur as id_prof,
    u.nom as nom_prof,
    u.prenom as prenom_prof,
    se.date_seance,
    se.heure_debut,
    se.heure_fin,
    se.type_seance
from seance se
join cours c on c.id_cours = se.id_cours
join ecole e on e.id_ecole = c.id_ecole
join groupe g on g.id_groupe = se.id_groupe
join salle sa on sa.id_salle = se.id_salle
join utilisateur u on u.id_utilisateur = se.id_utilisateur;

create view v_bulletin_notes
with (security_invoker = true) as
select
    u.id_utilisateur,
    u.id_ecole,
    u.nom as nom_eleve,
    u.prenom as prenom_eleve,
    c.id_cours,
    c.code_cours,
    c.nom as nom_cours,
    ev.id_evaluation,
    ev.titre as titre_evaluation,
    ev.date_evaluation,
    ev.est_publiee,
    ev.coefficient,
    ev.note_max,
    n.valeur_note,
    n.date_saisie
from noter n
join evaluation ev on ev.id_evaluation = n.id_evaluation
join cours c on c.id_cours = ev.id_cours
join utilisateur u on u.id_utilisateur = n.id_utilisateur;

create materialized view mv_synthese_academique as
with notes_stats as (
    select
        gr.id_groupe,
        ev.id_cours,
        count(n.valeur_note) as nb_notes,
        round(sum(n.valeur_note * ev.coefficient) / nullif(sum(ev.coefficient), 0), 2) as moyenne_ponderee,
        min(n.valeur_note) as note_min,
        max(n.valeur_note) as note_max_obtenue
    from noter n
    join evaluation ev on ev.id_evaluation = n.id_evaluation
    join grouper gr on gr.id_utilisateur = n.id_utilisateur
    where ev.est_publiee = true
    group by gr.id_groupe, ev.id_cours
),
absences_stats as (
    select
        se.id_groupe,
        se.id_cours,
        count(*) filter (where em.statut_presence in ('absent', 'justifie')) as nb_absences,
        coalesce(sum(em.heure_absence), 0) as total_heures_absence
    from emarger em
    join seance se on se.id_seance = em.id_seance
    group by se.id_groupe, se.id_cours
)
select
    e.id_ecole,
    e.nom as nom_ecole,
    g.id_groupe,
    g.nom as nom_groupe,
    c.id_cours,
    c.code_cours,
    c.nom as nom_cours,
    coalesce(ns.nb_notes, 0) as nb_notes,
    ns.moyenne_ponderee,
    ns.note_min,
    ns.note_max_obtenue,
    coalesce(ab.nb_absences, 0) as nb_absences,
    coalesce(ab.total_heures_absence, 0) as total_heures_absence
from s_inscrire si
join groupe g on g.id_groupe = si.id_groupe
join cours c on c.id_cours = si.id_cours
join ecole e on e.id_ecole = g.id_ecole
left join notes_stats ns on ns.id_groupe = si.id_groupe and ns.id_cours = si.id_cours
left join absences_stats ab on ab.id_groupe = si.id_groupe and ab.id_cours = si.id_cours;

create unique index idx_mv_synthese_pk
on mv_synthese_academique (id_ecole, id_groupe, id_cours);
