drop trigger if exists trig_verifier_collision_seance on seance;
drop trigger if exists trig_verifier_note on noter;

drop function if exists verifier_collision_seance();
drop function if exists verifier_note();

create or replace function verifier_collision_seance()
returns trigger
language plpgsql
as $$
declare
    conflit boolean;
begin
    select exists (
        select 1
        from seance se
        where se.id_seance <> new.id_seance
          and se.date_seance = new.date_seance
          and new.heure_debut < se.heure_fin
          and new.heure_fin > se.heure_debut
          and (
              se.id_salle = new.id_salle
              or se.id_utilisateur = new.id_utilisateur
              or se.id_groupe = new.id_groupe
          )
    ) into conflit;

    if conflit then
        raise exception 'conflit detecte : la salle, le prof ou le groupe est deja occupe sur ce creneau';
    end if;

    return new;
end;
$$;

create trigger trig_verifier_collision_seance
before insert or update on seance
for each row
execute function verifier_collision_seance();

create or replace function verifier_note()
returns trigger
language plpgsql
as $$
declare
    max_note numeric(4,2);
    role_user varchar(20);
begin
    select u.role into role_user
    from utilisateur u
    where u.id_utilisateur = new.id_utilisateur;

    if role_user <> 'eleve' then
        raise exception 'seul un eleve peut etre note (role : %)', role_user;
    end if;

    select ev.note_max into max_note
    from evaluation ev
    where ev.id_evaluation = new.id_evaluation;

    if new.valeur_note > max_note then
        raise exception 'note % superieure au bareme maximal %', new.valeur_note, max_note;
    end if;

    return new;
end;
$$;

create trigger trig_verifier_note
before insert or update on noter
for each row
execute function verifier_note();
