drop table if exists ecole cascade;
drop table if exists utilisateur cascade;
drop table if exists fonction cascade;
drop table if exists salle cascade;
drop table if exists salle_fonction cascade;
drop table if exists cours cascade;
drop table if exists s_inscrire cascade;
drop table if exists seance cascade;
drop table if exists emarger cascade;
drop table if exists evaluation cascade;
drop table if exists noter cascade;
drop table if exists groupe cascade;
drop table if exists grouper cascade;

create table ecole (
    id_ecole int primary key,
    nom varchar(100) not null,
    domaine_dns varchar(100) not null unique,
    logo_url varchar(255),
    couleur_primaire varchar(7) not null,
    couleur_secondaire varchar(7) not null
);

create table utilisateur (
    id_utilisateur int primary key,
    id_ecole int not null references ecole(id_ecole) on delete cascade,
    nom varchar(50) not null,
    prenom varchar(50) not null,
    email varchar(100) not null unique,
    mot_de_passe varchar(255) not null,
    role varchar(20) not null,
    date_creation timestamp not null default current_timestamp
);

create table groupe (
	id_groupe int primary key,
    nom varchar(50) not null,
    id_ecole int not null references ecole(id_ecole) on delete cascade
);

create table grouper(
	id_groupe int not null references groupe(id_groupe) on delete cascade,
    id_utilisateur int not null references utilisateur(id_utilisateur) on delete cascade,
    primary key (id_groupe, id_utilisateur)
);

create table fonction (
    id_fonction int primary key,
    nom varchar(50) not null unique
);

create table salle (
    id_salle int primary key,
    id_ecole int not null references ecole(id_ecole) on delete cascade,
    nom_salle varchar(50) not null,
    capacite int not null,
    batiment varchar(50) not null
);

create table salle_fonction (
    id_salle int not null references salle(id_salle) on delete cascade,
    id_fonction int not null references fonction(id_fonction) on delete cascade,
    primary key (id_salle, id_fonction)
);

create table cours (
    id_cours int primary key,
    id_ecole int not null references ecole(id_ecole) on delete cascade,
    nom varchar(100) not null,
    code_cours varchar(20) not null
);

create table s_inscrire (
    id_groupe int not null references groupe(id_groupe) on delete cascade,
    id_cours int not null references cours(id_cours) on delete cascade,
    date_inscription date not null,
    primary key (id_groupe, id_cours)
);

create table seance (
    id_seance int primary key,
    id_cours int not null references cours(id_cours) on delete cascade,
    id_salle int not null references salle(id_salle) on delete cascade,
    id_utilisateur int not null references utilisateur(id_utilisateur) on delete cascade,
    date_seance date not null,
    heure_debut time not null,
    heure_fin time not null,
    type_seance varchar(50) not null,
    id_groupe int not null references groupe(id_groupe) on delete cascade 
);

create table emarger (
    id_utilisateur int not null references utilisateur(id_utilisateur) on delete cascade,
    id_seance int not null references seance(id_seance) on delete cascade,
    statut_presence varchar(20) not null default 'present',
    heure_absence numeric(5,2),
    primary key (id_utilisateur, id_seance)
);

create table evaluation (
    id_evaluation int primary key,
    id_cours int not null references cours(id_cours) on delete cascade,
    titre varchar(100) not null,
    coefficient numeric(4,2) not null default 1.00,
    note_max numeric(4,2) not null default 20.00,
    date_evaluation date not null,
    est_publiee boolean not null default false
);

create table noter (
    id_utilisateur int not null references utilisateur(id_utilisateur) on delete cascade,
    id_evaluation int not null references evaluation(id_evaluation) on delete cascade,
    valeur_note numeric(4,2) not null,
    date_saisie timestamp not null default current_timestamp,
    primary key (id_utilisateur, id_evaluation)
);

alter table ecole
    add constraint ecole_couleur_primaire check (couleur_primaire like '#______'),
    add constraint ecole_couleur_secondaire check (couleur_secondaire like '#______');

alter table utilisateur
    add constraint utilisateur_role check (role in ('admin', 'prof', 'eleve'));

alter table salle
    add constraint salle_ecole unique (id_ecole, nom_salle),
    add constraint salle_capacite check (capacite > 0);

alter table cours
    add constraint cours_code_ecole unique (id_ecole, code_cours);

alter table seance
    add constraint seance_type check (type_seance in ('cm', 'td', 'tp', 'conference', 'examen')),
    add constraint seance_horaires check (heure_debut < heure_fin);

alter table emarger
    add constraint emarger_statut check (statut_presence in ('present', 'absent', 'retard', 'justifie')),
    add constraint emarger_heure_absence check (heure_absence >= 0);

alter table evaluation
    add constraint evaluation_coefficient check (coefficient > 0),
    add constraint evaluation_note_max check (note_max > 0);

alter table noter
    add constraint noter_valeur_note check (valeur_note >= 0);

alter table groupe 
	add constraint groupe_ecole unique (id_ecole, nom);

create index idx_seance_collision
on seance (id_salle, date_seance, heure_debut, heure_fin);

create index idx_seance_groupe_date
on seance (id_groupe, date_seance);

create index idx_seance_utilisateur_date
on seance (id_utilisateur, date_seance);

create index idx_noter_evaluation
on noter (id_evaluation);

create index idx_emarger_seance
on emarger (id_seance);

create index idx_utilisateur_ecole_role
on utilisateur (id_ecole, role);



