document.addEventListener('DOMContentLoaded', async () => {
    const context = await window.THE_ENT_READY;
    if (!context || !context.activeUser) return;

    const ctx = window.THE_ENT_CONTEXT;
    const role = ctx.currentRole;

    const filterClasse = document.getElementById('gradeClassFilter');
    const filterMatiere = document.getElementById('gradeSubjectFilter');
    const addGradeBtn = document.getElementById('openAddGradeModal');
    const gradeModal = document.getElementById('gradeModal');
    const gradeForm = document.getElementById('gradeForm');
    const closeModalBtns = document.querySelectorAll('.close-modal');

    const gradeTableBody = document.getElementById('gradeTableBody');
    const statAverageEl = document.getElementById('statAverage');
    const statCountEl = document.getElementById('statCount');
    const statHighestEl = document.getElementById('statHighest');
    const filterSecTag = document.getElementById('filterSecurityTag');

    if (filterClasse) {
        if (role === 'eleve') {
            const gNames = (context.activeUserGroupes || []).map(g => g.nom).join(', ');
            filterClasse.innerHTML = `<option value="all">Mes groupes : ${gNames || 'aucun'}</option>`;
            filterClasse.disabled = true;
        } else {
            filterClasse.innerHTML = '<option value="all">Tous les groupes</option>' +
                (context.groupes || []).map(g => `<option value="${g.idGroupe}">${g.nom}</option>`).join('');
            filterClasse.addEventListener('change', renderGrades);
        }
    }

    if (filterMatiere) {
        filterMatiere.innerHTML = '<option value="all">Toutes les matières visibles</option>' +
            (context.cours || []).map(c => `<option value="${c.idCours}">${c.nom} (${c.codeCours})</option>`).join('');
        filterMatiere.addEventListener('change', renderGrades);
    }

    if (filterSecTag) {
        const desc = {
            eleve: '🔒 RLS role_eleve : uniquement vos notes publiées',
            prof: '🔒 RLS role_prof : uniquement les cours que vous enseignez',
            admin: '⚡ RLS role_admin : toutes les notes de votre école'
        };
        filterSecTag.textContent = desc[role] || '🔒 RLS active';
    }

    if (addGradeBtn) {
        if (role === 'eleve') {
            addGradeBtn.style.display = 'none';
        } else {
            addGradeBtn.style.display = 'inline-flex';
            addGradeBtn.addEventListener('click', () => {
                populateGradeModal();
                gradeModal.classList.add('active');
            });
        }
    }

    closeModalBtns.forEach(btn => {
        btn.addEventListener('click', () => gradeModal.classList.remove('active'));
    });

    function populateGradeModal() {
        const eleveSelect = document.getElementById('modalEleveSelect');
        const evalSelect = document.getElementById('modalEvaluationSelect');

        if (eleveSelect) {
            eleveSelect.innerHTML = (context.comptes.eleves || []).map(e =>
                `<option value="${e.idUtilisateur}">${window.formatNom(e.prenom, e.nom)} (#${e.idUtilisateur})</option>`
            ).join('');
        }
        if (evalSelect) {
            evalSelect.innerHTML = (context.evaluations || []).map(ev =>
                `<option value="${ev.id_evaluation}">[#${ev.id_evaluation}] ${ev.nom_cours} — ${ev.titre} (coef ${ev.coefficient}, /${Number(ev.note_max).toFixed(0)})</option>`
            ).join('');
        }
    }

    if (gradeForm) {
        gradeForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            window.clearSqlError();
            const fd = new FormData(gradeForm);
            const payload = {
                idUtilisateur: Number(fd.get('idUtilisateur')),
                idEvaluation: Number(fd.get('idEvaluation')),
                valeurNote: Number(fd.get('valeurNote'))
            };

            try {
                await window.apiRequest('/api/notes', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                window.showToast(`Note ${payload.valeurNote}/20 enregistrée via la procédure saisir_note !`, 'success');
                gradeModal.classList.remove('active');
                gradeForm.reset();
                await renderGrades();
            } catch (err) {
                window.showSqlError(err);
            }
        });
    }

    async function renderGrades() {
        const params = new URLSearchParams();
        if (filterClasse && filterClasse.value !== 'all') {
            params.set('idGroupe', filterClasse.value);
        }
        if (filterMatiere && filterMatiere.value !== 'all') {
            params.set('idCours', filterMatiere.value);
        }

        try {
            const data = await window.apiRequest(`/api/bulletin?${params.toString()}`);
            const notes = data.notes || [];

            if (!gradeTableBody) return;
            if (notes.length === 0) {
                gradeTableBody.innerHTML = '<tr><td colspan="7" class="empty-state">Aucune note visible pour ces critères (filtré par RLS PostgreSQL).</td></tr>';
                if (statAverageEl) statAverageEl.textContent = '-- / 20';
                if (statCountEl) statCountEl.textContent = '0';
                if (statHighestEl) statHighestEl.textContent = '-- / 20';
                return;
            }

            let sum = 0;
            let coefs = 0;
            let maxVal = -1;
            notes.forEach(n => {
                const v = Number(n.valeur_note);
                const c = Number(n.coefficient) || 1;
                sum += v * c;
                coefs += c;
                if (v > maxVal) maxVal = v;
            });

            const moyenneAffichee = (role === 'eleve' && data.moyenneFonction !== null && (!filterMatiere || filterMatiere.value === 'all'))
                ? Number(data.moyenneFonction).toFixed(2)
                : (coefs > 0 ? (sum / coefs).toFixed(2) : '--');

            if (statAverageEl) statAverageEl.textContent = `${moyenneAffichee} / 20`;
            if (statCountEl) statCountEl.textContent = `${notes.length}`;
            if (statHighestEl) statHighestEl.textContent = `${maxVal.toFixed(2)} / 20`;

            gradeTableBody.innerHTML = notes.map(n => {
                const v = Number(n.valeur_note);
                const badgeCls = v >= 16 ? 'grade-excellent' : v >= 12 ? 'grade-good' : v >= 10 ? 'grade-average' : 'grade-warning';
                const statusTag = n.est_publiee
                    ? '<span class="badge-tag">Publiée</span>'
                    : '<span class="badge-tag badge-draft">Brouillon</span>';
                const deleteBtn = role === 'admin'
                    ? `<button type="button" class="btn btn-danger-ghost" data-del-user="${n.id_utilisateur}" data-del-eval="${n.id_evaluation}">🗑️</button>`
                    : '';

                return `
                    <tr>
                        <td>${n.date_evaluation}</td>
                        <td><strong>${window.formatNom(n.prenom_eleve, n.nom_eleve)}</strong> <span class="badge-tag">#${n.id_utilisateur}</span></td>
                        <td>
                            <div style="font-weight:700; color:var(--primary);">${n.nom_cours}</div>
                            <div style="font-size:0.78rem; color:var(--text-muted);">${n.titre_evaluation} (${n.code_cours})</div>
                        </td>
                        <td><span class="badge-tag">Coef ${Number(n.coefficient).toFixed(1)}</span></td>
                        <td><span class="grade-badge ${badgeCls}">${v.toFixed(2)} / ${Number(n.note_max).toFixed(0)}</span></td>
                        <td>${statusTag}</td>
                        <td style="text-align:right;">${deleteBtn}</td>
                    </tr>
                `;
            }).join('');

            gradeTableBody.querySelectorAll('[data-del-user]').forEach(btn => {
                btn.addEventListener('click', () => deleteNote(Number(btn.dataset.delUser), Number(btn.dataset.delEval)));
            });
        } catch (err) {
            window.showSqlError(err);
        }
    }

    async function deleteNote(idUtilisateur, idEvaluation) {
        if (!confirm('Supprimer cette note de la base PostgreSQL ?')) return;
        window.clearSqlError();
        try {
            await window.apiRequest(`/api/notes/${idUtilisateur}/${idEvaluation}`, { method: 'DELETE' });
            window.showToast('Note supprimée avec succès.', 'info');
            await renderGrades();
        } catch (err) {
            window.showSqlError(err);
        }
    }

    await renderGrades();
});
