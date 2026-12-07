truncate table noter, emarger, evaluation, seance, s_inscrire, cours, salle_fonction, salle, fonction, grouper, groupe, utilisateur, ecole cascade;

insert into ecole (id_ecole, nom, domaine_dns, logo_url, couleur_primaire, couleur_secondaire) values
(1, 'the_efrei', 'efrei.the-ent.fr', 'assets/images/logo-efrei.png', '#003b71', '#00b5e2'),
(2, 'the_institute', 'institute.the-ent.fr', 'assets/images/logo-institute.png', '#7c1d2d', '#d4af37');

insert into fonction (id_fonction, nom) values
(1, 'amphitheatre'),
(2, 'salle informatique'),
(3, 'salle td'),
(4, 'laboratoire physique'),
(5, 'laboratoire svt'),
(6, 'salle de sport'),
(7, 'salle evaluation'),
(8, 'cdi mediatheque');

insert into salle (id_salle, id_ecole, nom_salle, capacite, batiment)
select
    s,
    ((s - 1) / 20) + 1,
    'salle-' || (((s - 1) % 20) + 1),
    20 + ((s * 17) % 180),
    'batiment-' || chr(97 + ((s - 1) % 4))
from generate_series(1, 40) as s;

insert into salle_fonction (id_salle, id_fonction)
select
    s,
    ((s - 1) % 8) + 1
from generate_series(1, 40) as s
union
select
    s,
    ((s + 2) % 8) + 1
from generate_series(1, 40) as s
where s % 2 = 0;

insert into groupe (id_groupe, nom, id_ecole) values
(1, 'classe-1', 1),
(2, 'classe-2', 1),
(3, 'classe-3', 1),
(4, 'classe-4', 1),
(5, 'classe-5', 1),
(6, 'classe-6', 1),
(7, 'spe-info', 1),
(8, 'spe-maths', 1),
(9, 'spe-physique', 1),
(10, 'spe-eco', 1),
(11, 'classe-1', 2),
(12, 'classe-2', 2),
(13, 'classe-3', 2),
(14, 'classe-4', 2),
(15, 'classe-5', 2),
(16, 'classe-6', 2),
(17, 'spe-info', 2),
(18, 'spe-maths', 2),
(19, 'spe-physique', 2),
(20, 'spe-eco', 2);

insert into utilisateur (id_utilisateur, id_ecole, nom, prenom, email, mot_de_passe, role) values
(1, 1, 'morel', 'catherine', 'admin@efrei.fr', 'hash_admin_efrei', 'admin'),
(2, 2, 'vance', 'richard', 'direction@institute.edu', 'hash_admin_institute', 'admin'),
(3, 1, 'valette', 'marc', 'marc.valette@efrei.fr', 'hash_prof_3', 'prof'),
(4, 1, 'mercier', 'helene', 'helene.mercier@efrei.fr', 'hash_prof_4', 'prof'),
(23, 2, 'sterling', 'arthur', 'a.sterling@institute.edu', 'hash_prof_23', 'prof'),
(24, 2, 'aubry', 'viviane', 'v.aubry@institute.edu', 'hash_prof_24', 'prof');

insert into utilisateur (id_utilisateur, id_ecole, nom, prenom, email, mot_de_passe, role)
select
    u,
    ((u - 3) / 20) + 1,
    'professeur_' || u,
    'prenom_' || u,
    'prof' || u || '@the-ent.fr',
    'hash_prof_' || u,
    'prof'
from generate_series(3, 42) as u
where u not in (3, 4, 23, 24);

insert into utilisateur (id_utilisateur, id_ecole, nom, prenom, email, mot_de_passe, role) values
(43, 1, 'bernard', 'lucas', 'lucas.bernard@efrei.net', 'hash_eleve_43', 'eleve'),
(44, 1, 'benali', 'sarah', 'sarah.benali@efrei.net', 'hash_eleve_44', 'eleve'),
(45, 1, 'roy', 'alexandre', 'alexandre.roy@efrei.net', 'hash_eleve_45', 'eleve'),
(283, 2, 'de courcy', 'eleonore', 'e.decourcy@institute.edu', 'hash_eleve_283', 'eleve'),
(284, 2, 'saint-germain', 'hugo', 'h.saintgermain@institute.edu', 'hash_eleve_284', 'eleve');

insert into utilisateur (id_utilisateur, id_ecole, nom, prenom, email, mot_de_passe, role)
select
    u,
    ((u - 43) / 240) + 1,
    'etudiant_' || u,
    'prenom_' || u,
    'eleve' || u || '@the-ent.fr',
    'hash_eleve_' || u,
    'eleve'
from generate_series(43, 522) as u
where u not in (43, 44, 45, 283, 284);

insert into grouper (id_groupe, id_utilisateur)
select
    (((u - 43) / 240) * 10) + ((u - 43) % 6) + 1,
    u
from generate_series(43, 522) as u
union
select
    (((u - 43) / 240) * 10) + 7 + ((((u - 43) % 240) / 6) % 4),
    u
from generate_series(43, 522) as u
union
select
    (((u - 43) / 240) * 10) + 7 + (((((u - 43) % 240) / 6) + 1) % 4),
    u
from generate_series(43, 522) as u
where u % 2 = 0;

insert into cours (id_cours, id_ecole, nom, code_cours) values
(1, 1, 'bases de donnees avancees', 'bdd2'),
(2, 1, 'genie logiciel et architecture', 'gla1'),
(3, 1, 'reseaux et securite', 'rs20'),
(4, 1, 'mathematiques et optimisation', 'mth3'),
(5, 1, 'systemes d exploitation', 'sys1'),
(6, 1, 'algorithmique avancee', 'alg2'),
(7, 1, 'programmation web', 'web1'),
(8, 1, 'intelligence artificielle', 'ia10'),
(9, 1, 'cryptographie appliquee', 'cry1'),
(10, 1, 'gestion de projet agile', 'gpa1'),
(11, 1, 'physique appliquee', 'phy1'),
(12, 1, 'electronique numerique', 'eln1'),
(13, 1, 'cloud computing', 'cld1'),
(14, 1, 'administration linux', 'lin1'),
(15, 1, 'developpement mobile', 'mob1'),
(16, 1, 'probabilites et statistiques', 'sta1'),
(17, 1, 'anglais technique', 'ang1'),
(18, 1, 'communication professionnelle', 'com1'),
(19, 1, 'droit du numerique', 'drt1'),
(20, 1, 'education physique et sportive', 'eps1'),
(21, 2, 'mathematiques superieures', 'mat201'),
(22, 2, 'macroeconomie internationale', 'eco202'),
(23, 2, 'droit des affaires et ethique', 'law203'),
(24, 2, 'anglais applique', 'eng204'),
(25, 2, 'physique generale', 'phy205'),
(26, 2, 'chimie organique', 'chi206'),
(27, 2, 'biologie cellulaire', 'bio207'),
(28, 2, 'informatique et python', 'inf208'),
(29, 2, 'bases de donnees', 'bdd209'),
(30, 2, 'statistiques appliquees', 'sta210'),
(31, 2, 'histoire economique', 'his211'),
(32, 2, 'geopolitique contemporaine', 'geo212'),
(33, 2, 'philosophie des sciences', 'phi213'),
(34, 2, 'gestion d entreprise', 'ges214'),
(35, 2, 'comptabilite generale', 'cpt215'),
(36, 2, 'marketing strategique', 'mkt216'),
(37, 2, 'communication orale', 'com217'),
(38, 2, 'methodologie de recherche', 'mth218'),
(39, 2, 'espagnol lv2', 'esp219'),
(40, 2, 'education physique et sportive', 'eps220');

insert into s_inscrire (id_groupe, id_cours, date_inscription)
select
    g,
    (((g - 1) / 10) * 20) + (((g - 1) + k * 3) % 20) + 1,
    date '2026-09-01' + ((g + k) % 10)
from generate_series(1, 20) as g
cross join generate_series(0, 5) as k;

insert into seance (id_seance, id_cours, id_salle, id_utilisateur, date_seance, heure_debut, heure_fin, type_seance, id_groupe)
select
    s,
    (((s - 1) % 2) * 20) + ((((s - 1) / 2) % 20) + 1),
    (((s - 1) % 2) * 20) + ((((s - 1) / 2) % 20) + 1),
    3 + (((s - 1) % 2) * 20) + (((s - 1) / 2) % 20),
    date '2026-09-07' + ((((s - 1) / 2) / 60) * 7) + (((((s - 1) / 2) % 60) / 12)),
    case when ((((s - 1) / 2) % 12) / 6) = 0 then time '08:30:00' else time '13:30:00' end,
    case when ((((s - 1) / 2) % 12) / 6) = 0 then time '11:30:00' else time '16:30:00' end,
    (array['cm', 'td', 'tp', 'conference', 'examen'])[((s - 1) % 5) + 1],
    (((s - 1) % 2) * 10) + ((((s - 1) / 2) % 10) + 1)
from generate_series(1, 2400) as s;

insert into evaluation (id_evaluation, id_cours, titre, coefficient, note_max, date_evaluation, est_publiee)
select
    ev,
    ((ev - 1) / 4) + 1,
    (array['controle continu', 'tp note', 'projet', 'examen final'])[((ev - 1) % 4) + 1] || ' ' || ev,
    (array[1.00, 1.50, 2.00, 3.00])[((ev - 1) % 4) + 1],
    20.00,
    date '2026-10-01' + (((ev - 1) % 4) * 20) + ((ev - 1) % 10),
    (ev % 5 <> 0)
from generate_series(1, 160) as ev;

insert into noter (id_utilisateur, id_evaluation, valeur_note, date_saisie)
select distinct
    gr.id_utilisateur,
    ev.id_evaluation,
    round((6 + (((gr.id_utilisateur * 37 + ev.id_evaluation * 13) % 56) * 0.25))::numeric, 2),
    timestamp '2026-10-05 10:00:00' + ((ev.id_evaluation % 45) || ' days')::interval
from evaluation ev
join s_inscrire si on si.id_cours = ev.id_cours
join grouper gr on gr.id_groupe = si.id_groupe;

insert into emarger (id_utilisateur, id_seance, statut_presence, heure_absence)
select
    gr.id_utilisateur,
    se.id_seance,
    case
        when (gr.id_utilisateur + se.id_seance) % 25 = 0 then 'justifie'
        when (gr.id_utilisateur + se.id_seance) % 15 = 0 then 'absent'
        when (gr.id_utilisateur + se.id_seance) % 11 = 0 then 'retard'
        else 'present'
    end,
    case
        when (gr.id_utilisateur + se.id_seance) % 25 = 0 then 3.00
        when (gr.id_utilisateur + se.id_seance) % 15 = 0 then 3.00
        when (gr.id_utilisateur + se.id_seance) % 11 = 0 then 0.50
        else 0.00
    end
from seance se
join grouper gr on gr.id_groupe = se.id_groupe
where se.id_seance <= 600;
