const express = require('express');
const path = require('path');
const {
    EcoleDAOImpl,
    UtilisateurDAOImpl,
    GroupeDAOImpl,
    CoursDAOImpl,
    SalleDAOImpl,
    EvaluationDAOImpl,
    SeanceDAOImpl,
    NoteDAOImpl,
    StatistiqueDAOImpl,
    Seance
} = require('./dao/dao');

const app = express();
const PORT = Number(process.env.PORT || 3000);

const ecoleDAO = new EcoleDAOImpl();
const utilisateurDAO = new UtilisateurDAOImpl();
const groupeDAO = new GroupeDAOImpl();
const coursDAO = new CoursDAOImpl();
const salleDAO = new SalleDAOImpl();
const evaluationDAO = new EvaluationDAOImpl();
const seanceDAO = new SeanceDAOImpl();
const noteDAO = new NoteDAOImpl();
const statistiqueDAO = new StatistiqueDAOImpl();

app.use(express.json());
app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use('/looping', express.static(path.join(__dirname, 'looping')));
app.use(express.static(path.join(__dirname, 'html')));

function getSession(req) {
    const role = (req.headers['x-user-role'] || req.query.role || 'eleve').toString().toLowerCase();
    const userId = Number(req.headers['x-user-id'] || req.query.userId || 0);
    const ecoleId = Number(req.headers['x-ecole-id'] || req.query.ecoleId || 1);
    if (!['eleve', 'prof', 'admin'].includes(role)) {
        const err = new Error('role applicatif invalide');
        err.status = 400;
        throw err;
    }
    return { role, userId, ecoleId };
}

function handleError(res, err) {
    let status = err.status || 500;
    if (err.code === '42501') {
        status = 403;
    } else if (['P0001', '23514', '23505', '23503', '22P02'].includes(err.code)) {
        status = 400;
    }
    res.status(status).json({
        error: err.message || 'erreur serveur',
        code: err.code || null,
        detail: err.detail || null
    });
}

app.get('/api/ecoles', async (req, res) => {
    try {
        const session = { role: 'eleve', userId: 0, ecoleId: 0 };
        const ecoles = await ecoleDAO.findAll(session);
        res.json({ ecoles });
    } catch (err) {
        handleError(res, err);
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { identifiant, motDePasse } = req.body || {};
        if (!identifiant || !motDePasse) {
            return res.status(400).json({ error: 'Veuillez renseigner votre identifiant et votre mot de passe.' });
        }

        const user = await utilisateurDAO.authenticate(identifiant, motDePasse);
        if (!user) {
            return res.status(401).json({ error: 'Identifiant utilisateur ou mot de passe incorrect.' });
        }

        const ecole = await ecoleDAO.findById({ role: user.role, userId: user.idUtilisateur, ecoleId: user.idEcole }, user.idEcole);
        const folder = user.idEcole === 2 ? 'institute' : 'efrei';
        const redirectUrl = `/${folder}/accueil-${user.role}.html`;

        res.json({ user, ecole, redirectUrl });
    } catch (err) {
        handleError(res, err);
    }
});

app.get('/api/ecoles/:idEcole/context', async (req, res) => {
    try {
        const session = getSession(req);
        const idEcole = Number(req.params.idEcole);
        const [ecole, admins, profs, eleves, groupes, cours, salles, evaluations] = await Promise.all([
            ecoleDAO.findById(session, idEcole),
            utilisateurDAO.findByEcoleAndRole(session, idEcole, 'admin', 5),
            utilisateurDAO.findByEcoleAndRole(session, idEcole, 'prof', 20),
            utilisateurDAO.findByEcoleAndRole(session, idEcole, 'eleve', 30),
            groupeDAO.findByEcole(session, idEcole),
            coursDAO.findByEcole(session, idEcole),
            salleDAO.findByEcole(session, idEcole),
            evaluationDAO.findByEcole(session, idEcole)
        ]);

        if (!ecole) {
            return res.status(404).json({ error: 'ecole introuvable' });
        }

        let activeUser = null;
        let activeUserGroupes = [];
        let activeUserMoyenne = null;

        if (session.userId > 0) {
            activeUser = await utilisateurDAO.findById(session, session.userId);
        }
        if (!activeUser || activeUser.idEcole !== idEcole || activeUser.role !== session.role) {
            if (session.role === 'admin') activeUser = admins[0] || null;
            else if (session.role === 'prof') activeUser = profs[0] || null;
            else activeUser = eleves[0] || null;
        }

        if (activeUser && activeUser.role === 'eleve') {
            const userSession = { role: activeUser.role, userId: activeUser.idUtilisateur, ecoleId: idEcole };
            [activeUserGroupes, activeUserMoyenne] = await Promise.all([
                groupeDAO.findByEleve(userSession, activeUser.idUtilisateur),
                noteDAO.getMoyenneEleve(userSession, activeUser.idUtilisateur)
            ]);
        }

        res.json({
            ecole,
            activeUser,
            activeUserGroupes,
            activeUserMoyenne,
            comptes: { admins, profs, eleves },
            groupes,
            cours,
            salles,
            evaluations
        });
    } catch (err) {
        handleError(res, err);
    }
});

app.get('/api/emploi-du-temps', async (req, res) => {
    try {
        const session = getSession(req);
        const idGroupe = req.query.idGroupe ? Number(req.query.idGroupe) : null;
        const idProf = req.query.idProf ? Number(req.query.idProf) : null;
        const dateDebut = req.query.dateDebut || null;
        const dateFin = req.query.dateFin || null;

        const [seances, semaines] = await Promise.all([
            seanceDAO.findEmploiDuTemps(session, { idGroupe, idProf, dateDebut, dateFin }),
            seanceDAO.findSemaines(session)
        ]);

        res.json({ seances, semaines, rolePg: `role_${session.role}` });
    } catch (err) {
        handleError(res, err);
    }
});

app.post('/api/seances', async (req, res) => {
    try {
        const session = getSession(req);
        const body = req.body;
        const idSeance = body.idSeance
            ? Number(body.idSeance)
            : await seanceDAO.getNextId(session, session.ecoleId);

        const seance = new Seance(
            idSeance,
            Number(body.idCours),
            Number(body.idSalle),
            Number(body.idUtilisateur),
            body.dateSeance,
            body.heureDebut,
            body.heureFin,
            body.typeSeance,
            Number(body.idGroupe)
        );

        await seanceDAO.planifierSeance(session, seance);
        res.status(201).json({ message: 'seance planifiee et emargements generes', idSeance });
    } catch (err) {
        handleError(res, err);
    }
});

app.delete('/api/seances/:idSeance', async (req, res) => {
    try {
        const session = getSession(req);
        await seanceDAO.delete(session, Number(req.params.idSeance));
        res.json({ message: 'seance supprimee' });
    } catch (err) {
        handleError(res, err);
    }
});

app.get('/api/bulletin', async (req, res) => {
    try {
        const session = getSession(req);
        const idCours = req.query.idCours ? Number(req.query.idCours) : null;
        const idGroupe = req.query.idGroupe ? Number(req.query.idGroupe) : null;

        const notes = await noteDAO.findBulletin(session, { idCours, idGroupe });
        let moyenneFonction = null;
        if (session.role === 'eleve' && session.userId > 0) {
            moyenneFonction = await noteDAO.getMoyenneEleve(session, session.userId);
        }

        res.json({ notes, moyenneFonction, rolePg: `role_${session.role}` });
    } catch (err) {
        handleError(res, err);
    }
});

app.post('/api/notes', async (req, res) => {
    try {
        const session = getSession(req);
        const idUtilisateur = Number(req.body.idUtilisateur);
        const idEvaluation = Number(req.body.idEvaluation);
        const valeurNote = Number(req.body.valeurNote);

        await noteDAO.saisirNote(session, idUtilisateur, idEvaluation, valeurNote);
        res.status(201).json({ message: 'note enregistree via procedure saisir_note' });
    } catch (err) {
        handleError(res, err);
    }
});

app.delete('/api/notes/:idUtilisateur/:idEvaluation', async (req, res) => {
    try {
        const session = getSession(req);
        await noteDAO.delete(
            session,
            Number(req.params.idUtilisateur),
            Number(req.params.idEvaluation)
        );
        res.json({ message: 'note supprimee' });
    } catch (err) {
        handleError(res, err);
    }
});

app.get('/api/dashboard/:idEcole', async (req, res) => {
    try {
        const session = getSession(req);
        const idEcole = Number(req.params.idEcole);

        const [resume, synthese, classement] = await Promise.all([
            statistiqueDAO.getResumeEcole(session, idEcole),
            statistiqueDAO.findSyntheseAcademique(session, idEcole),
            statistiqueDAO.getClassementEleves(session, idEcole)
        ]);

        res.json({ resume, synthese, classement, rolePg: `role_${session.role}` });
    } catch (err) {
        handleError(res, err);
    }
});

app.post('/api/dashboard/refresh', async (req, res) => {
    try {
        const session = getSession(req);
        await statistiqueDAO.rafraichirSynthese(session);
        res.json({ message: 'vue materialisee mv_synthese_academique rafraichie' });
    } catch (err) {
        handleError(res, err);
    }
});

app.listen(PORT, () => {
    console.log(`THE_ENT serveur actif sur http://localhost:${PORT}`);
});
