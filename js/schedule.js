document.addEventListener('DOMContentLoaded', async () => {
    const context = await window.THE_ENT_READY;
    if (!context || !context.activeUser) return;

    const ctx = window.THE_ENT_CONTEXT;
    const role = ctx.currentRole;
    const user = context.activeUser;

    const filterSelect = document.getElementById('scheduleClassFilter');
    const weekSelect = document.getElementById('scheduleWeekFilter');
    const prevWeekBtn = document.getElementById('prevWeekBtn');
    const nextWeekBtn = document.getElementById('nextWeekBtn');
    const addCourseBtn = document.getElementById('openAddCourseModal');
    const courseModal = document.getElementById('courseModal');
    const courseForm = document.getElementById('courseForm');
    const closeModalBtns = document.querySelectorAll('.close-modal');

    let availableWeeks = [];

    if (filterSelect) {
        if (role === 'eleve') {
            const mesGroupes = context.activeUserGroupes || [];
            filterSelect.innerHTML = '<option value="all">Tous mes groupes (classe + spés)</option>' +
                mesGroupes.map(g => `<option value="${g.idGroupe}">${g.nom}</option>`).join('');
        } else if (role === 'prof') {
            filterSelect.innerHTML = `<option value="mes-cours">Mon emploi du temps (${window.formatNom(user.prenom, user.nom)})</option>` +
                (context.groupes || []).map(g => `<option value="${g.idGroupe}">Groupe : ${g.nom}</option>`).join('');
        } else {
            filterSelect.innerHTML = '<option value="all">Toute l\'école (tous les groupes)</option>' +
                (context.groupes || []).map(g => `<option value="${g.idGroupe}">Groupe : ${g.nom}</option>`).join('');
        }
        filterSelect.addEventListener('change', () => renderSchedule(false));
    }

    if (addCourseBtn) {
        if (role === 'admin') {
            addCourseBtn.style.display = 'inline-flex';
            addCourseBtn.addEventListener('click', () => {
                populateCourseModal();
                courseModal.classList.add('active');
            });
        } else {
            addCourseBtn.style.display = 'none';
        }
    }

    closeModalBtns.forEach(btn => {
        btn.addEventListener('click', () => courseModal.classList.remove('active'));
    });

    function populateCourseModal() {
        const groupeSel = document.getElementById('modalGroupeSelect');
        const coursSel = document.getElementById('modalCoursSelect');
        const salleSel = document.getElementById('modalSalleSelect');
        const profSel = document.getElementById('modalProfSelect');
        const dateInput = document.getElementById('modalDateSeance');

        if (groupeSel) {
            groupeSel.innerHTML = (context.groupes || []).map(g => `<option value="${g.idGroupe}">${g.nom}</option>`).join('');
        }
        if (coursSel) {
            coursSel.innerHTML = (context.cours || []).map(c => `<option value="${c.idCours}">${c.nom} (${c.codeCours})</option>`).join('');
        }
        if (salleSel) {
            salleSel.innerHTML = (context.salles || []).map(s => `<option value="${s.idSalle}">${s.nomSalle} · ${s.batiment} (${s.capacite} pl.)</option>`).join('');
        }
        if (profSel) {
            profSel.innerHTML = (context.comptes.profs || []).map(p => `<option value="${p.idUtilisateur}">${window.formatNom(p.prenom, p.nom)} (#${p.idUtilisateur})</option>`).join('');
        }
        if (dateInput && !dateInput.value) {
            dateInput.value = weekSelect && weekSelect.value ? weekSelect.value : '2026-09-07';
        }
    }

    if (courseForm) {
        courseForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            window.clearSqlError();
            const fd = new FormData(courseForm);
            const payload = {
                idGroupe: Number(fd.get('idGroupe')),
                idCours: Number(fd.get('idCours')),
                idSalle: Number(fd.get('idSalle')),
                idUtilisateur: Number(fd.get('idUtilisateur')),
                dateSeance: fd.get('dateSeance'),
                heureDebut: fd.get('heureDebut'),
                heureFin: fd.get('heureFin'),
                typeSeance: fd.get('typeSeance')
            };

            try {
                const res = await window.apiRequest('/api/seances', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                window.showToast(`Séance #${res.idSeance} planifiée (procédure planifier_seance + émargements créés) !`, 'success');
                courseModal.classList.remove('active');
                await renderSchedule(true);
            } catch (err) {
                window.showSqlError(err);
            }
        });
    }

    if (weekSelect) {
        weekSelect.addEventListener('change', () => renderSchedule(false));
    }
    if (prevWeekBtn) {
        prevWeekBtn.addEventListener('click', () => shiftWeek(-1));
    }
    if (nextWeekBtn) {
        nextWeekBtn.addEventListener('click', () => shiftWeek(1));
    }

    function shiftWeek(delta) {
        if (!weekSelect || availableWeeks.length === 0) return;
        const idx = availableWeeks.indexOf(weekSelect.value);
        const nextIdx = idx + delta;
        if (nextIdx >= 0 && nextIdx < availableWeeks.length) {
            weekSelect.value = availableWeeks[nextIdx];
            renderSchedule(false);
        }
    }

    function addDays(isoDate, days) {
        const d = new Date(`${isoDate}T00:00:00`);
        d.setDate(d.getDate() + days);
        return d.toISOString().slice(0, 10);
    }

    function formatShortDate(isoDate) {
        const d = new Date(`${isoDate}T00:00:00`);
        return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
    }

    async function renderSchedule(refreshWeeks) {
        const params = new URLSearchParams();
        const selectedFilter = filterSelect ? filterSelect.value : 'all';

        if (role === 'prof' && selectedFilter === 'mes-cours') {
            params.set('idProf', String(user.idUtilisateur));
        } else if (selectedFilter && selectedFilter !== 'all') {
            params.set('idGroupe', selectedFilter);
        }

        if (!refreshWeeks && weekSelect && weekSelect.value) {
            params.set('dateDebut', weekSelect.value);
            params.set('dateFin', addDays(weekSelect.value, 6));
        }

        try {
            let data = await window.apiRequest(`/api/emploi-du-temps?${params.toString()}`);

            if ((refreshWeeks || availableWeeks.length === 0) && data.semaines && data.semaines.length > 0) {
                availableWeeks = data.semaines;
                if (weekSelect) {
                    const currentVal = weekSelect.value;
                    weekSelect.innerHTML = availableWeeks.map(w =>
                        `<option value="${w}">Semaine du ${formatShortDate(w)} (${w})</option>`
                    ).join('');
                    weekSelect.value = availableWeeks.includes(currentVal) ? currentVal : availableWeeks[0];
                }
                params.set('dateDebut', weekSelect.value);
                params.set('dateFin', addDays(weekSelect.value, 6));
                data = await window.apiRequest(`/api/emploi-du-temps?${params.toString()}`);
            }

            const activeWeek = weekSelect && weekSelect.value ? weekSelect.value : '2026-09-07';
            for (let j = 1; j <= 5; j++) {
                const dateEl = document.getElementById(`day-date-${j}`);
                if (dateEl) dateEl.textContent = formatShortDate(addDays(activeWeek, j - 1));
                const col = document.getElementById(`day-col-${j}`);
                if (col) col.innerHTML = '';
            }

            const seances = data.seances || [];
            const counterEl = document.getElementById('scheduleCountBadge');
            if (counterEl) {
                counterEl.textContent = `${seances.length} séance(s) cette semaine · ${data.rolePg}`;
            }

            if (seances.length === 0) {
                const col3 = document.getElementById('day-col-3');
                if (col3) col3.innerHTML = '<div class="empty-state">Aucune séance sur cette semaine.</div>';
                return;
            }

            seances.forEach(s => {
                const col = document.getElementById(`day-col-${s.jour_semaine}`);
                if (!col) return;

                const card = document.createElement('div');
                card.className = 'schedule-card';
                const deleteBtn = role === 'admin'
                    ? `<button type="button" class="btn btn-danger-ghost" data-delete-id="${s.id_seance}" title="Supprimer">🗑️</button>`
                    : '';

                card.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <span class="schedule-time-badge">⏰ ${s.heure_debut} - ${s.heure_fin}</span>
                        <div style="display:flex; align-items:center; gap:6px;">
                            <span class="schedule-type-pill">${s.type_seance}</span>
                            ${deleteBtn}
                        </div>
                    </div>
                    <div class="schedule-course-title">${s.nom_cours}</div>
                    <div class="schedule-meta-item"><span>👨‍🏫</span><span>${window.formatNom(s.prenom_prof, s.nom_prof)}</span></div>
                    <div class="schedule-meta-item"><span>👥</span><strong style="color:var(--primary);">${s.nom_groupe}</strong></div>
                    <span class="schedule-room-tag">📍 ${s.nom_salle} · ${s.batiment}</span>
                `;

                const delEl = card.querySelector('[data-delete-id]');
                if (delEl) {
                    delEl.addEventListener('click', () => deleteSeance(s.id_seance));
                }
                col.appendChild(card);
            });
        } catch (err) {
            window.showSqlError(err);
        }
    }

    async function deleteSeance(idSeance) {
        if (!confirm(`Supprimer la séance #${idSeance} de la base PostgreSQL ?`)) return;
        window.clearSqlError();
        try {
            await window.apiRequest(`/api/seances/${idSeance}`, { method: 'DELETE' });
            window.showToast(`Séance #${idSeance} supprimée.`, 'info');
            await renderSchedule(false);
        } catch (err) {
            window.showSqlError(err);
        }
    }

    await renderSchedule(true);
});
