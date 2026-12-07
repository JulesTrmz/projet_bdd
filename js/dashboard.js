document.addEventListener('DOMContentLoaded', async () => {
    const context = await window.THE_ENT_READY;
    if (!context || !context.activeUser) return;

    const ctx = window.THE_ENT_CONTEXT;
    const role = ctx.currentRole;
    const user = context.activeUser;

    const welcomeEl = document.getElementById('welcomeDesc');
    if (welcomeEl) {
        welcomeEl.textContent = `Bienvenue ${window.formatNom(user.prenom, user.nom)} (${user.email}).`;
    }

    if (role === 'eleve') {
        await initEleveDashboard(context);
    } else if (role === 'prof') {
        await initProfDashboard(context);
    } else if (role === 'admin') {
        await initAdminDashboard(context);
    }
});

async function initEleveDashboard(context) {
    const avgEl = document.getElementById('studentAvg');
    const groupsBadge = document.getElementById('studentGroupsBadge');
    const countEl = document.getElementById('studentNotesCount');
    const nextCourseTitle = document.getElementById('nextCourseTitle');
    const nextCourseSub = document.getElementById('nextCourseSub');
    const coursesContainer = document.getElementById('studentNextCoursesList');
    const notesContainer = document.getElementById('studentRecentNotesList');

    if (avgEl) {
        avgEl.textContent = context.activeUserMoyenne !== null
            ? `${Number(context.activeUserMoyenne).toFixed(2)} / 20`
            : '-- / 20';
    }

    if (groupsBadge && context.activeUserGroupes) {
        const names = context.activeUserGroupes.map(g => g.nom.toUpperCase()).join(' · ');
        groupsBadge.textContent = names ? `Groupes : ${names}` : 'Aucun groupe assigné';
    }

    try {
        const [edtData, bulletinData] = await Promise.all([
            window.apiRequest('/api/emploi-du-temps'),
            window.apiRequest('/api/bulletin')
        ]);

        const seances = edtData.seances || [];
        const notes = bulletinData.notes || [];

        if (countEl) countEl.textContent = `${notes.length} note(s)`;

        if (seances.length > 0) {
            const first = seances[0];
            if (nextCourseTitle) nextCourseTitle.textContent = first.nom_cours;
            if (nextCourseSub) nextCourseSub.textContent = `${first.date_seance} · ${first.heure_debut} · ${first.nom_salle}`;
        }

        if (coursesContainer) {
            if (seances.length === 0) {
                coursesContainer.innerHTML = '<div class="empty-state">Aucune séance visible pour vos groupes.</div>';
            } else {
                coursesContainer.innerHTML = seances.slice(0, 4).map(s => `
                    <div class="schedule-card">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span class="schedule-time-badge">📅 ${s.date_seance} · ⏰ ${s.heure_debut} - ${s.heure_fin}</span>
                            <span class="schedule-type-pill">${s.type_seance}</span>
                        </div>
                        <div class="schedule-course-title">${s.nom_cours}</div>
                        <div class="schedule-meta-item"><span>👨‍🏫 ${window.formatNom(s.prenom_prof, s.nom_prof)}</span> · <strong>${s.nom_groupe}</strong></div>
                        <span class="schedule-room-tag">📍 ${s.nom_salle} (${s.batiment})</span>
                    </div>
                `).join('');
            }
        }

        if (notesContainer) {
            if (notes.length === 0) {
                notesContainer.innerHTML = '<div class="empty-state">Aucune note publiée pour le moment.</div>';
            } else {
                notesContainer.innerHTML = notes.slice(0, 5).map(n => {
                    const val = Number(n.valeur_note);
                    const cls = val >= 16 ? 'grade-excellent' : val >= 12 ? 'grade-good' : val >= 10 ? 'grade-average' : 'grade-warning';
                    return `
                        <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 14px; background:var(--bg-subtle); border-radius:var(--radius-md); gap:12px;">
                            <div>
                                <div style="font-weight:700; color:var(--primary);">${n.nom_cours}</div>
                                <div style="font-size:0.79rem; color:var(--text-muted);">${n.titre_evaluation} · Coef ${n.coefficient} · ${n.date_evaluation}</div>
                            </div>
                            <span class="grade-badge ${cls}">${val.toFixed(2)} / ${Number(n.note_max).toFixed(0)}</span>
                        </div>
                    `;
                }).join('');
            }
        }
    } catch (err) {
        window.showSqlError(err);
    }
}

async function initProfDashboard(context) {
    const user = context.activeUser;
    const seancesCountEl = document.getElementById('profSeancesCount');
    const notesCountEl = document.getElementById('profNotesCount');
    const avgEl = document.getElementById('profMoyenneMatiere');
    const coursesContainer = document.getElementById('profCoursesList');
    const notesContainer = document.getElementById('profRecentNotesList');

    try {
        const [edtData, bulletinData] = await Promise.all([
            window.apiRequest(`/api/emploi-du-temps?idProf=${user.idUtilisateur}`),
            window.apiRequest('/api/bulletin')
        ]);

        const seances = edtData.seances || [];
        const notes = bulletinData.notes || [];

        if (seancesCountEl) seancesCountEl.textContent = `${seances.length}+ séances`;
        if (notesCountEl) notesCountEl.textContent = `${notes.length} note(s)`;

        if (avgEl) {
            if (notes.length > 0) {
                let sum = 0;
                let coefs = 0;
                notes.forEach(n => {
                    const c = Number(n.coefficient) || 1;
                    sum += Number(n.valeur_note) * c;
                    coefs += c;
                });
                avgEl.textContent = coefs > 0 ? `${(sum / coefs).toFixed(2)} / 20` : '-- / 20';
            } else {
                avgEl.textContent = '-- / 20';
            }
        }

        if (coursesContainer) {
            if (seances.length === 0) {
                coursesContainer.innerHTML = '<div class="empty-state">Aucune séance assignée.</div>';
            } else {
                coursesContainer.innerHTML = seances.slice(0, 4).map(s => `
                    <div class="schedule-card">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span class="schedule-time-badge">📅 ${s.date_seance} · ⏰ ${s.heure_debut} - ${s.heure_fin}</span>
                            <span class="schedule-type-pill">${s.type_seance}</span>
                        </div>
                        <div class="schedule-course-title">${s.nom_cours}</div>
                        <div class="schedule-meta-item"><span>👥 Groupe : <strong>${s.nom_groupe}</strong></span></div>
                        <span class="schedule-room-tag">📍 ${s.nom_salle} (${s.batiment})</span>
                    </div>
                `).join('');
            }
        }

        if (notesContainer) {
            if (notes.length === 0) {
                notesContainer.innerHTML = '<div class="empty-state">Aucune note visible dans vos matières.</div>';
            } else {
                notesContainer.innerHTML = notes.slice(0, 5).map(n => {
                    const val = Number(n.valeur_note);
                    const cls = val >= 16 ? 'grade-excellent' : val >= 12 ? 'grade-good' : val >= 10 ? 'grade-average' : 'grade-warning';
                    return `
                        <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 14px; background:var(--bg-subtle); border-radius:var(--radius-md); gap:12px;">
                            <div>
                                <div style="font-weight:700; color:var(--primary);">${window.formatNom(n.prenom_eleve, n.nom_eleve)}</div>
                                <div style="font-size:0.79rem; color:var(--text-muted);">${n.nom_cours} · ${n.titre_evaluation}</div>
                            </div>
                            <span class="grade-badge ${cls}">${val.toFixed(2)} / ${Number(n.note_max).toFixed(0)}</span>
                        </div>
                    `;
                }).join('');
            }
        }
    } catch (err) {
        window.showSqlError(err);
    }
}

async function initAdminDashboard(context) {
    const ctx = window.THE_ENT_CONTEXT;
    const refreshBtn = document.getElementById('btnRefreshSynthese');
    const filterSelect = document.getElementById('adminSyntheseGroupFilter');
    const tabBtns = document.querySelectorAll('.tab-btn');

    let syntheseRows = [];

    if (filterSelect && context.groupes) {
        filterSelect.innerHTML = '<option value="all">Tous les groupes</option>' +
            context.groupes.map(g => `<option value="${g.idGroupe}">${g.nom}</option>`).join('');
        filterSelect.addEventListener('change', () => renderSyntheseTable(syntheseRows, filterSelect.value));
    }

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const target = btn.dataset.tab;
            document.getElementById('panelSynthese').style.display = target === 'synthese' ? 'block' : 'none';
            document.getElementById('panelClassement').style.display = target === 'classement' ? 'block' : 'none';
        });
    });

    async function loadDashboard() {
        try {
            const data = await window.apiRequest(`/api/dashboard/${ctx.ecoleId}`);
            const r = data.resume || {};
            syntheseRows = data.synthese || [];
            const classement = data.classement || [];

            const setVal = (id, text) => {
                const el = document.getElementById(id);
                if (el) el.textContent = text;
            };

            setVal('statNbEleves', `${r.nb_eleves ?? 0}`);
            setVal('statNbProfs', `${r.nb_profs ?? 0}`);
            setVal('statNbSeances', `${r.nb_seances_visibles ?? 0}`);
            setVal('statNbGroupesCours', `${r.nb_groupes ?? 0} gr. / ${r.nb_cours ?? 0} cours`);

            const validAvgs = syntheseRows.filter(row => row.moyenne_ponderee !== null).map(row => Number(row.moyenne_ponderee));
            if (validAvgs.length > 0) {
                const globalAvg = validAvgs.reduce((a, b) => a + b, 0) / validAvgs.length;
                setVal('adminGlobalAvg', `${globalAvg.toFixed(2)} / 20`);
            }

            renderSyntheseTable(syntheseRows, filterSelect ? filterSelect.value : 'all');
            renderClassementTable(classement);
        } catch (err) {
            window.showSqlError(err);
        }
    }

    if (refreshBtn) {
        refreshBtn.addEventListener('click', async () => {
            refreshBtn.disabled = true;
            window.clearSqlError();
            try {
                await window.apiRequest('/api/dashboard/refresh', { method: 'POST' });
                window.showToast('Vue matérialisée mv_synthese_academique rafraîchie !', 'success');
                await loadDashboard();
            } catch (err) {
                window.showSqlError(err);
            } finally {
                refreshBtn.disabled = false;
            }
        });
    }

    await loadDashboard();
}

function renderSyntheseTable(rows, groupFilter) {
    const tbody = document.getElementById('syntheseTableBody');
    if (!tbody) return;

    const filtered = groupFilter && groupFilter !== 'all'
        ? rows.filter(r => String(r.id_groupe) === String(groupFilter))
        : rows;

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state">Aucune donnée dans la vue matérialisée.</td></tr>';
        return;
    }

    tbody.innerHTML = filtered.map(r => {
        const avg = r.moyenne_ponderee !== null ? Number(r.moyenne_ponderee) : null;
        const badgeCls = avg === null ? 'badge-draft' : avg >= 15 ? 'grade-excellent' : avg >= 12 ? 'grade-good' : avg >= 10 ? 'grade-average' : 'grade-warning';
        return `
            <tr>
                <td><span class="badge-tag">${r.nom_groupe}</span></td>
                <td>
                    <div style="font-weight:700; color:var(--primary);">${r.nom_cours}</div>
                    <div style="font-size:0.76rem; color:var(--text-muted);">${r.code_cours}</div>
                </td>
                <td>${r.nb_notes}</td>
                <td><span class="grade-badge ${badgeCls}">${avg !== null ? `${avg.toFixed(2)} / 20` : 'Non noté'}</span></td>
                <td>${r.note_min !== null ? `${Number(r.note_min).toFixed(2)} — ${Number(r.note_max_obtenue).toFixed(2)}` : '--'}</td>
                <td>${r.nb_absences}</td>
                <td><strong>${Number(r.total_heures_absence).toFixed(1)} h</strong></td>
            </tr>
        `;
    }).join('');
}

function renderClassementTable(rows) {
    const tbody = document.getElementById('classementTableBody');
    if (!tbody) return;

    if (rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state">Aucun classement disponible.</td></tr>';
        return;
    }

    tbody.innerHTML = rows.map(r => {
        const avg = Number(r.moyenne_ponderee);
        const ecart = Number(r.ecart_ecole);
        const badgeCls = avg >= 16 ? 'grade-excellent' : avg >= 14 ? 'grade-good' : avg >= 10 ? 'grade-average' : 'grade-warning';
        const ecartColor = ecart >= 0 ? '#15803d' : '#b91c1c';
        return `
            <tr>
                <td><strong>#${r.rang_ecole}</strong></td>
                <td><strong>${window.formatNom(r.prenom, r.nom)}</strong> <span class="badge-tag">#${r.id_utilisateur}</span></td>
                <td>${r.nb_notes}</td>
                <td><span class="grade-badge ${badgeCls}">${avg.toFixed(2)} / 20</span></td>
                <td style="color:${ecartColor}; font-weight:700;">${ecart >= 0 ? '+' : ''}${ecart.toFixed(2)}</td>
                <td><span class="badge-tag">${r.mention}</span></td>
                <td>${r.nb_absences} (${Number(r.total_heures_absence).toFixed(1)} h)</td>
            </tr>
        `;
    }).join('');
}
