const { Pool } = require('pg');

const DB_CONFIG = {
    host: process.env.PGHOST || 'localhost',
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || 'the_ent'
};

const ROLE_CREDENTIALS = {
    eleve: { user: 'role_eleve', password: process.env.PGPASSWORD_ELEVE || 'eleve_pwd' },
    prof: { user: 'role_prof', password: process.env.PGPASSWORD_PROF || 'prof_pwd' },
    admin: { user: 'role_admin', password: process.env.PGPASSWORD_ADMIN || 'admin_pwd' }
};

class ConnectionManager {
    static pools = {};

    static getPool(role) {
        const creds = ROLE_CREDENTIALS[role];
        if (!creds) {
            throw new Error(`role applicatif invalide : ${role}`);
        }
        if (!this.pools[role]) {
            this.pools[role] = new Pool({
                ...DB_CONFIG,
                user: creds.user,
                password: creds.password
            });
        }
        return this.pools[role];
    }

    static async withSession(session, callback) {
        const client = await this.getPool(session.role).connect();
        try {
            await client.query('begin');
            await client.query(
                "select set_config('app.current_user_id', $1, true), set_config('app.current_ecole_id', $2, true)",
                [String(session.userId ?? ''), String(session.ecoleId ?? '')]
            );
            const result = await callback(client);
            await client.query('commit');
            return result;
        } catch (err) {
            await client.query('rollback');
            throw err;
        } finally {
            client.release();
        }
    }

    static async closeAll() {
        await Promise.all(Object.values(this.pools).map(pool => pool.end()));
        this.pools = {};
    }
}

class Ecole {
    constructor(idEcole, nom, domaineDns, logoUrl, couleurPrimaire, couleurSecondaire) {
        this.idEcole = idEcole;
        this.nom = nom;
        this.domaineDns = domaineDns;
        this.logoUrl = logoUrl;
        this.couleurPrimaire = couleurPrimaire;
        this.couleurSecondaire = couleurSecondaire;
    }
}

class Utilisateur {
    constructor(idUtilisateur, idEcole, nom, prenom, email, motDePasse, role, dateCreation) {
        this.idUtilisateur = idUtilisateur;
        this.idEcole = idEcole;
        this.nom = nom;
        this.prenom = prenom;
        this.email = email;
        this.motDePasse = motDePasse;
        this.role = role;
        this.dateCreation = dateCreation;
    }
}

class Groupe {
    constructor(idGroupe, nom, idEcole) {
        this.idGroupe = idGroupe;
        this.nom = nom;
        this.idEcole = idEcole;
    }
}

class Cours {
    constructor(idCours, idEcole, nom, codeCours) {
        this.idCours = idCours;
        this.idEcole = idEcole;
        this.nom = nom;
        this.codeCours = codeCours;
    }
}

class Salle {
    constructor(idSalle, idEcole, nomSalle, capacite, batiment) {
        this.idSalle = idSalle;
        this.idEcole = idEcole;
        this.nomSalle = nomSalle;
        this.capacite = capacite;
        this.batiment = batiment;
    }
}

class Seance {
    constructor(idSeance, idCours, idSalle, idUtilisateur, dateSeance, heureDebut, heureFin, typeSeance, idGroupe) {
        this.idSeance = idSeance;
        this.idCours = idCours;
        this.idSalle = idSalle;
        this.idUtilisateur = idUtilisateur;
        this.dateSeance = dateSeance;
        this.heureDebut = heureDebut;
        this.heureFin = heureFin;
        this.typeSeance = typeSeance;
        this.idGroupe = idGroupe;
    }
}

class Evaluation {
    constructor(idEvaluation, idCours, titre, coefficient, noteMax, dateEvaluation, estPubliee) {
        this.idEvaluation = idEvaluation;
        this.idCours = idCours;
        this.titre = titre;
        this.coefficient = coefficient;
        this.noteMax = noteMax;
        this.dateEvaluation = dateEvaluation;
        this.estPubliee = estPubliee;
    }
}

class Note {
    constructor(idUtilisateur, idEvaluation, valeurNote, dateSaisie) {
        this.idUtilisateur = idUtilisateur;
        this.idEvaluation = idEvaluation;
        this.valeurNote = valeurNote;
        this.dateSaisie = dateSaisie;
    }
}

class EcoleDAO {
    async findAll(session) { throw new Error('methode non implementee'); }
    async findById(session, idEcole) { throw new Error('methode non implementee'); }
    async findByNom(session, nom) { throw new Error('methode non implementee'); }
    async save(session, ecole) { throw new Error('methode non implementee'); }
    async delete(session, idEcole) { throw new Error('methode non implementee'); }
}

class EcoleDAOImpl extends EcoleDAO {
    mapRow(row) {
        return new Ecole(
            row.id_ecole,
            row.nom,
            row.domaine_dns,
            row.logo_url,
            row.couleur_primaire,
            row.couleur_secondaire
        );
    }

    async findAll(session) {
        const sql = 'select id_ecole, nom, domaine_dns, logo_url, couleur_primaire, couleur_secondaire from ecole order by id_ecole';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql);
            return rows.map(row => this.mapRow(row));
        });
    }

    async findById(session, idEcole) {
        const sql = 'select id_ecole, nom, domaine_dns, logo_url, couleur_primaire, couleur_secondaire from ecole where id_ecole = $1';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idEcole]);
            return rows[0] ? this.mapRow(rows[0]) : null;
        });
    }

    async findByNom(session, nom) {
        const sql = 'select id_ecole, nom, domaine_dns, logo_url, couleur_primaire, couleur_secondaire from ecole where nom = $1';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [nom]);
            return rows[0] ? this.mapRow(rows[0]) : null;
        });
    }

    async save(session, ecole) {
        const sql = 'insert into ecole (id_ecole, nom, domaine_dns, logo_url, couleur_primaire, couleur_secondaire) values ($1, $2, $3, $4, $5, $6)';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [
                ecole.idEcole,
                ecole.nom,
                ecole.domaineDns,
                ecole.logoUrl,
                ecole.couleurPrimaire,
                ecole.couleurSecondaire
            ]);
        });
    }

    async delete(session, idEcole) {
        const sql = 'delete from ecole where id_ecole = $1';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [idEcole]);
        });
    }
}

class UtilisateurDAO {
    async findAll(session) { throw new Error('methode non implementee'); }
    async findById(session, idUtilisateur) { throw new Error('methode non implementee'); }
    async findByEcole(session, idEcole) { throw new Error('methode non implementee'); }
    async findByEcoleAndRole(session, idEcole, role) { throw new Error('methode non implementee'); }
    async findByEmail(session, email) { throw new Error('methode non implementee'); }
    async authenticate(identifiant, motDePasse) { throw new Error('methode non implementee'); }
    async save(session, utilisateur) { throw new Error('methode non implementee'); }
    async update(session, utilisateur) { throw new Error('methode non implementee'); }
    async delete(session, idUtilisateur) { throw new Error('methode non implementee'); }
}

class UtilisateurDAOImpl extends UtilisateurDAO {
    mapRow(row) {
        return new Utilisateur(
            row.id_utilisateur,
            row.id_ecole,
            row.nom,
            row.prenom,
            row.email,
            null,
            row.role,
            row.date_creation
        );
    }

    async findAll(session) {
        const sql = 'select id_utilisateur, id_ecole, nom, prenom, email, role, date_creation from utilisateur order by id_utilisateur';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql);
            return rows.map(row => this.mapRow(row));
        });
    }

    async findById(session, idUtilisateur) {
        const sql = 'select id_utilisateur, id_ecole, nom, prenom, email, role, date_creation from utilisateur where id_utilisateur = $1';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idUtilisateur]);
            return rows[0] ? this.mapRow(rows[0]) : null;
        });
    }

    async findByEcole(session, idEcole) {
        const sql = 'select id_utilisateur, id_ecole, nom, prenom, email, role, date_creation from utilisateur where id_ecole = $1 order by id_utilisateur';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idEcole]);
            return rows.map(row => this.mapRow(row));
        });
    }

    async findByEcoleAndRole(session, idEcole, role, limit = 50) {
        const sql = 'select id_utilisateur, id_ecole, nom, prenom, email, role, date_creation from utilisateur where id_ecole = $1 and role = $2 order by id_utilisateur limit $3';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idEcole, role, limit]);
            return rows.map(row => this.mapRow(row));
        });
    }

    async findByEmail(session, email) {
        const sql = 'select id_utilisateur, id_ecole, nom, prenom, email, role, date_creation from utilisateur where email = $1';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [email]);
            return rows[0] ? this.mapRow(rows[0]) : null;
        });
    }

    async authenticate(identifiant, motDePasse) {
        const authSession = { role: 'eleve', userId: 0, ecoleId: 0 };
        const cleanId = String(identifiant || '').trim();
        const isNumeric = /^\d+$/.test(cleanId);
        const sql = isNumeric
            ? 'select id_utilisateur, id_ecole, nom, prenom, email, role, date_creation from utilisateur where id_utilisateur = $1 and mot_de_passe = $2'
            : 'select id_utilisateur, id_ecole, nom, prenom, email, role, date_creation from utilisateur where lower(email) = lower($1) and mot_de_passe = $2';
        const param1 = isNumeric ? Number(cleanId) : cleanId;
        return ConnectionManager.withSession(authSession, async (client) => {
            const { rows } = await client.query(sql, [param1, String(motDePasse || '')]);
            return rows[0] ? this.mapRow(rows[0]) : null;
        });
    }

    async save(session, utilisateur) {
        const sql = 'insert into utilisateur (id_utilisateur, id_ecole, nom, prenom, email, mot_de_passe, role) values ($1, $2, $3, $4, $5, $6, $7)';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [
                utilisateur.idUtilisateur,
                utilisateur.idEcole,
                utilisateur.nom,
                utilisateur.prenom,
                utilisateur.email,
                utilisateur.motDePasse,
                utilisateur.role
            ]);
        });
    }

    async update(session, utilisateur) {
        const sql = 'update utilisateur set nom = $1, prenom = $2, email = $3, role = $4 where id_utilisateur = $5';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [
                utilisateur.nom,
                utilisateur.prenom,
                utilisateur.email,
                utilisateur.role,
                utilisateur.idUtilisateur
            ]);
        });
    }

    async delete(session, idUtilisateur) {
        const sql = 'delete from utilisateur where id_utilisateur = $1';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [idUtilisateur]);
        });
    }
}

class GroupeDAO {
    async findByEcole(session, idEcole) { throw new Error('methode non implementee'); }
    async findByEleve(session, idUtilisateur) { throw new Error('methode non implementee'); }
    async save(session, groupe) { throw new Error('methode non implementee'); }
    async ajouterEleve(session, idGroupe, idUtilisateur) { throw new Error('methode non implementee'); }
}

class GroupeDAOImpl extends GroupeDAO {
    mapRow(row) {
        return new Groupe(row.id_groupe, row.nom, row.id_ecole);
    }

    async findByEcole(session, idEcole) {
        const sql = 'select id_groupe, nom, id_ecole from groupe where id_ecole = $1 order by id_groupe';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idEcole]);
            return rows.map(row => this.mapRow(row));
        });
    }

    async findByEleve(session, idUtilisateur) {
        const sql = 'select g.id_groupe, g.nom, g.id_ecole from groupe g join grouper gr on gr.id_groupe = g.id_groupe where gr.id_utilisateur = $1 order by g.id_groupe';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idUtilisateur]);
            return rows.map(row => this.mapRow(row));
        });
    }

    async save(session, groupe) {
        const sql = 'insert into groupe (id_groupe, nom, id_ecole) values ($1, $2, $3)';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [groupe.idGroupe, groupe.nom, groupe.idEcole]);
        });
    }

    async ajouterEleve(session, idGroupe, idUtilisateur) {
        const sql = 'insert into grouper (id_groupe, id_utilisateur) values ($1, $2) on conflict do nothing';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [idGroupe, idUtilisateur]);
        });
    }
}

class CoursDAO {
    async findByEcole(session, idEcole) { throw new Error('methode non implementee'); }
    async findById(session, idCours) { throw new Error('methode non implementee'); }
    async save(session, cours) { throw new Error('methode non implementee'); }
    async inscrireGroupe(session, idGroupe, idCours, dateInscription) { throw new Error('methode non implementee'); }
}

class CoursDAOImpl extends CoursDAO {
    mapRow(row) {
        return new Cours(row.id_cours, row.id_ecole, row.nom, row.code_cours);
    }

    async findByEcole(session, idEcole) {
        const sql = 'select id_cours, id_ecole, nom, code_cours from cours where id_ecole = $1 order by id_cours';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idEcole]);
            return rows.map(row => this.mapRow(row));
        });
    }

    async findById(session, idCours) {
        const sql = 'select id_cours, id_ecole, nom, code_cours from cours where id_cours = $1';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idCours]);
            return rows[0] ? this.mapRow(rows[0]) : null;
        });
    }

    async save(session, cours) {
        const sql = 'insert into cours (id_cours, id_ecole, nom, code_cours) values ($1, $2, $3, $4)';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [cours.idCours, cours.idEcole, cours.nom, cours.codeCours]);
        });
    }

    async inscrireGroupe(session, idGroupe, idCours, dateInscription) {
        const sql = 'insert into s_inscrire (id_groupe, id_cours, date_inscription) values ($1, $2, $3) on conflict do nothing';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [idGroupe, idCours, dateInscription]);
        });
    }
}

class SalleDAO {
    async findByEcole(session, idEcole) { throw new Error('methode non implementee'); }
    async save(session, salle) { throw new Error('methode non implementee'); }
}

class SalleDAOImpl extends SalleDAO {
    mapRow(row) {
        return new Salle(row.id_salle, row.id_ecole, row.nom_salle, row.capacite, row.batiment);
    }

    async findByEcole(session, idEcole) {
        const sql = 'select id_salle, id_ecole, nom_salle, capacite, batiment from salle where id_ecole = $1 order by id_salle';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idEcole]);
            return rows.map(row => this.mapRow(row));
        });
    }

    async save(session, salle) {
        const sql = 'insert into salle (id_salle, id_ecole, nom_salle, capacite, batiment) values ($1, $2, $3, $4, $5)';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [salle.idSalle, salle.idEcole, salle.nomSalle, salle.capacite, salle.batiment]);
        });
    }
}

class EvaluationDAO {
    async findByEcole(session, idEcole) { throw new Error('methode non implementee'); }
}

class EvaluationDAOImpl extends EvaluationDAO {
    async findByEcole(session, idEcole) {
        const sql = `
            select
                ev.id_evaluation,
                ev.id_cours,
                c.code_cours,
                c.nom as nom_cours,
                ev.titre,
                ev.coefficient,
                ev.note_max,
                to_char(ev.date_evaluation, 'yyyy-mm-dd') as date_evaluation,
                ev.est_publiee
            from evaluation ev
            join cours c on c.id_cours = ev.id_cours
            where c.id_ecole = $1
            order by ev.id_evaluation
        `;
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idEcole]);
            return rows;
        });
    }
}

class SeanceDAO {
    async findEmploiDuTemps(session, filtres) { throw new Error('methode non implementee'); }
    async findSemaines(session) { throw new Error('methode non implementee'); }
    async getNextId(session, idEcole) { throw new Error('methode non implementee'); }
    async planifierSeance(session, seance) { throw new Error('methode non implementee'); }
    async delete(session, idSeance) { throw new Error('methode non implementee'); }
}

class SeanceDAOImpl extends SeanceDAO {
    async findEmploiDuTemps(session, filtres = {}) {
        const conditions = [];
        const params = [];

        if (filtres.idGroupe) {
            params.push(filtres.idGroupe);
            conditions.push(`id_groupe = $${params.length}`);
        }
        if (filtres.idProf) {
            params.push(filtres.idProf);
            conditions.push(`id_prof = $${params.length}`);
        }
        if (filtres.dateDebut) {
            params.push(filtres.dateDebut);
            conditions.push(`date_seance >= $${params.length}`);
        }
        if (filtres.dateFin) {
            params.push(filtres.dateFin);
            conditions.push(`date_seance <= $${params.length}`);
        }

        const whereClause = conditions.length > 0 ? `where ${conditions.join(' and ')}` : '';
        const sql = `
            select
                id_seance,
                id_ecole,
                nom_ecole,
                id_groupe,
                nom_groupe,
                id_cours,
                code_cours,
                nom_cours,
                id_salle,
                nom_salle,
                batiment,
                id_prof,
                nom_prof,
                prenom_prof,
                to_char(date_seance, 'yyyy-mm-dd') as date_seance,
                extract(isodow from date_seance)::int as jour_semaine,
                to_char(heure_debut, 'hh24:mi') as heure_debut,
                to_char(heure_fin, 'hh24:mi') as heure_fin,
                type_seance
            from v_emploi_du_temps
            ${whereClause}
            order by date_seance, heure_debut
            limit 150
        `;
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, params);
            return rows;
        });
    }

    async findSemaines(session) {
        const sql = `
            select distinct to_char(date_trunc('week', date_seance)::date, 'yyyy-mm-dd') as semaine
            from v_emploi_du_temps
            order by semaine
        `;
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql);
            return rows.map(r => r.semaine);
        });
    }

    async getNextId(session, idEcole) {
        const sql = `
            select case
                when coalesce(max(id_seance), 0) < 3000 then 3000 + $1::int
                else max(id_seance) + 10
            end as next_id
            from seance
        `;
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idEcole]);
            return Number(rows[0].next_id);
        });
    }

    async planifierSeance(session, seance) {
        const sql = 'call planifier_seance($1, $2, $3, $4, $5, $6, $7, $8, $9)';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [
                seance.idSeance,
                seance.idCours,
                seance.idSalle,
                seance.idUtilisateur,
                seance.idGroupe,
                seance.dateSeance,
                seance.heureDebut,
                seance.heureFin,
                seance.typeSeance
            ]);
        });
    }

    async delete(session, idSeance) {
        const sql = 'delete from seance where id_seance = $1';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [idSeance]);
        });
    }
}

class NoteDAO {
    async findBulletin(session, filtres) { throw new Error('methode non implementee'); }
    async getMoyenneEleve(session, idUtilisateur) { throw new Error('methode non implementee'); }
    async saisirNote(session, idUtilisateur, idEvaluation, valeurNote) { throw new Error('methode non implementee'); }
    async delete(session, idUtilisateur, idEvaluation) { throw new Error('methode non implementee'); }
}

class NoteDAOImpl extends NoteDAO {
    async findBulletin(session, filtres = {}) {
        const conditions = [];
        const params = [];
        let joinGroupe = '';

        if (filtres.idGroupe) {
            joinGroupe = 'join grouper gr on gr.id_utilisateur = vb.id_utilisateur';
            params.push(filtres.idGroupe);
            conditions.push(`gr.id_groupe = $${params.length}`);
        }
        if (filtres.idCours) {
            params.push(filtres.idCours);
            conditions.push(`vb.id_cours = $${params.length}`);
        }

        const whereClause = conditions.length > 0 ? `where ${conditions.join(' and ')}` : '';
        const sql = `
            select distinct
                vb.id_utilisateur,
                vb.id_ecole,
                vb.nom_eleve,
                vb.prenom_eleve,
                vb.id_cours,
                vb.code_cours,
                vb.nom_cours,
                vb.id_evaluation,
                vb.titre_evaluation,
                to_char(vb.date_evaluation, 'yyyy-mm-dd') as date_evaluation,
                vb.est_publiee,
                vb.coefficient,
                vb.note_max,
                vb.valeur_note,
                to_char(vb.date_saisie, 'yyyy-mm-dd hh24:mi') as date_saisie
            from v_bulletin_notes vb
            ${joinGroupe}
            ${whereClause}
            order by date_evaluation desc, vb.nom_eleve, vb.id_evaluation
            limit 250
        `;
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, params);
            return rows;
        });
    }

    async getMoyenneEleve(session, idUtilisateur) {
        const sql = 'select moyenne_eleve($1) as moyenne';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idUtilisateur]);
            return rows[0] && rows[0].moyenne !== null ? Number(rows[0].moyenne) : null;
        });
    }

    async saisirNote(session, idUtilisateur, idEvaluation, valeurNote) {
        const sql = 'call saisir_note($1, $2, $3)';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [idUtilisateur, idEvaluation, valeurNote]);
        });
    }

    async delete(session, idUtilisateur, idEvaluation) {
        const sql = 'delete from noter where id_utilisateur = $1 and id_evaluation = $2';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql, [idUtilisateur, idEvaluation]);
        });
    }
}

class StatistiqueDAO {
    async findSyntheseAcademique(session, idEcole) { throw new Error('methode non implementee'); }
    async rafraichirSynthese(session) { throw new Error('methode non implementee'); }
    async getClassementEleves(session, idEcole) { throw new Error('methode non implementee'); }
    async getResumeEcole(session, idEcole) { throw new Error('methode non implementee'); }
}

class StatistiqueDAOImpl extends StatistiqueDAO {
    async findSyntheseAcademique(session, idEcole) {
        const sql = 'select * from mv_synthese_academique where id_ecole = $1 order by id_groupe, id_cours';
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idEcole]);
            return rows;
        });
    }

    async rafraichirSynthese(session) {
        const sql = 'call rafraichir_synthese()';
        return ConnectionManager.withSession(session, async (client) => {
            await client.query(sql);
        });
    }

    async getResumeEcole(session, idEcole) {
        const sql = `
            select
                (select count(*) from utilisateur where id_ecole = $1 and role = 'eleve')::int as nb_eleves,
                (select count(*) from utilisateur where id_ecole = $1 and role = 'prof')::int as nb_profs,
                (select count(*) from groupe where id_ecole = $1)::int as nb_groupes,
                (select count(*) from cours where id_ecole = $1)::int as nb_cours,
                (select count(*) from salle where id_ecole = $1)::int as nb_salles,
                (select count(*) from seance)::int as nb_seances_visibles
        `;
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idEcole]);
            return rows[0];
        });
    }

    async getClassementEleves(session, idEcole) {
        const sql = `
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
                  and u.id_ecole = $1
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
            order by rang_ecole, me.nom
            limit 20
        `;
        return ConnectionManager.withSession(session, async (client) => {
            const { rows } = await client.query(sql, [idEcole]);
            return rows;
        });
    }
}

module.exports = {
    ConnectionManager,
    Ecole,
    Utilisateur,
    Groupe,
    Cours,
    Salle,
    Seance,
    Evaluation,
    Note,
    EcoleDAO,
    EcoleDAOImpl,
    UtilisateurDAO,
    UtilisateurDAOImpl,
    GroupeDAO,
    GroupeDAOImpl,
    CoursDAO,
    CoursDAOImpl,
    SalleDAO,
    SalleDAOImpl,
    EvaluationDAO,
    EvaluationDAOImpl,
    SeanceDAO,
    SeanceDAOImpl,
    NoteDAO,
    NoteDAOImpl,
    StatistiqueDAO,
    StatistiqueDAOImpl
};
