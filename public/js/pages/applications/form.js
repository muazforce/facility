Object.assign(App, {
    createApplicationForm({ banks, onSaved }) {
        const officers = this.createOfficersEditor();
        let editingId = null;
        let editingRow = null;

        const syncDischargeNote = () => {
            const cb = document.getElementById('discharge-note-check');
            const textGroup = document.getElementById('discharge-note-text-group');
            const textInput = document.getElementById('discharge-note-text');
            const hasNote = !!(cb && cb.checked);
            if (textGroup) textGroup.style.display = hasNote ? '' : 'none';
            if (textInput && !hasNote) textInput.value = '';
        };
        document.getElementById('discharge-note-check')?.addEventListener('change', syncDischargeNote);

        const syncBankCancelUpload = () => {
            const cb = document.getElementById('bank-cancel-letter-check');
            const uploadGroup = document.getElementById('bank-cancel-upload-group');
            const received = !!(cb && cb.checked);
            if (uploadGroup) uploadGroup.style.display = received ? '' : 'none';
            if (!received) {
                const fileInput = document.querySelector('#app-form [name="bank_cancellation_letter_file"]');
                if (fileInput) fileInput.value = '';
            }
        };

        document.getElementById('bank-cancel-letter-check')?.addEventListener('change', syncBankCancelUpload);

        document.querySelector('#app-form [name="status"]').addEventListener('change', (e) => {
            const status = e.target.value;
            const isHold = ApplicationStatus.needsHoldReason(status);
            const isDeclined = ApplicationStatus.isDeclined(status);
            const isDischarged = ApplicationStatus.isDischarged(status);
            const isCancelled = ApplicationStatus.isCancelled(status);
            const isDeclinedByCompany = status === 'DECLINED BY COMPANY';
            document.getElementById('hold-reason-group').style.display = isHold ? '' : 'none';
            document.getElementById('decline-reason-group').style.display = isDeclined ? '' : 'none';
            document.getElementById('discharge-note-group').style.display = isDischarged ? '' : 'none';
            document.getElementById('cancel-reason-group').style.display = isCancelled ? '' : 'none';
            document.getElementById('bank-cancel-letter-group').style.display = isDeclinedByCompany ? '' : 'none';
            if (!isDeclinedByCompany) {
                const letterCb = document.getElementById('bank-cancel-letter-check');
                if (letterCb) letterCb.checked = false;
                const existingLetter = document.getElementById('bank-cancel-existing');
                if (existingLetter) { existingLetter.style.display = 'none'; existingLetter.innerHTML = ''; }
            }
            syncBankCancelUpload();
            syncDischargeNote();
        });

        const typeSelect = document.querySelector('#app-form [name="type_facility"]');
        const typeCustomGroup = document.getElementById('type-facility-custom-group');
        if (typeSelect) {
            typeSelect.addEventListener('change', (e) => {
                if (e.target.value === 'OTHERS') {
                    typeCustomGroup.style.display = '';
                    document.querySelector('#app-form [name="type_facility_custom"]').setAttribute('required', 'true');
                } else {
                    typeCustomGroup.style.display = 'none';
                    document.querySelector('#app-form [name="type_facility_custom"]').removeAttribute('required');
                }
            });
        }

        document.querySelector('#app-form [name="bank"]').addEventListener('change', (e) => {
            const selectedBank = banks.find(b => b.name === e.target.value);
            const bfrField = document.querySelector('#app-form [name="bfr"]');
            if (selectedBank && selectedBank.bfr_current) {
                bfrField.value = selectedBank.bfr_current;
            } else {
                bfrField.value = '';
            }
        });

        for (const field of ['date_doc_sent', 'date_followup']) {
            document.querySelector(`#app-form [name="${field}"]`).addEventListener('change', () => {
                document.querySelector(`#app-form [name="${field}_note"]`).value = '';
            });
        }

        const openEdit = async (row) => {
            editingId = row.id;
            editingRow = row;
            document.getElementById('modal-app-title').textContent = 'Edit Application';
            document.getElementById('btn-save-app').textContent = 'Update Application';

            const typeSelect = document.querySelector('#app-form [name="type_facility"]');
            const selectOptions = typeSelect ? Array.from(typeSelect.options).map(opt => opt.value || opt.textContent) : [];
            const isStandard = selectOptions.includes(row.type_facility);

            let rowData = { ...row, app_details: UI.applicationDetails(row) };
            if (rowData.status === 'SETTLED') rowData.status = 'DISCHARGED';
            if (row.type_facility && !isStandard) {
                rowData.type_facility = 'OTHERS';
                rowData.type_facility_custom = row.type_facility;
            } else {
                rowData.type_facility_custom = '';
            }

            const legacyStatusSelect = document.querySelector('#app-form [name="status"]');
            legacyStatusSelect.querySelector('[data-legacy-status]')?.remove();
            if (rowData.status === 'DECLINED') {
                const legacyStatus = new Option('DECLINED (previous status)', 'DECLINED');
                legacyStatus.dataset.legacyStatus = 'true';
                legacyStatusSelect.add(legacyStatus);
            }
            UI.setFormData('app-form', rowData);
            for (const field of ['date_doc_sent', 'date_followup']) {
                document.querySelector(`#app-form [name="${field}_note"]`).value = rowData[`${field}_note`] || '';
            }

            if (typeSelect) {
                typeSelect.dispatchEvent(new Event('change'));
            }

            const statusSelect = document.querySelector('#app-form [name="status"]');
            statusSelect.dispatchEvent(new Event('change'));
            const dischargeCb = document.querySelector('#app-form [name="discharge_note"]');
            if (dischargeCb) dischargeCb.checked = rowData.discharge_note === true || rowData.discharge_note === 'true';
            const dischargeText = document.querySelector('#app-form [name="discharge_note_text"]');
            if (dischargeText) dischargeText.value = rowData.discharge_note_text || '';
            syncDischargeNote();

            const letterCb = document.getElementById('bank-cancel-letter-check');
            if (letterCb) letterCb.checked = row.bank_cancellation_letter === true || row.bank_cancellation_letter === 'true';
            syncBankCancelUpload();
            const existingLetter = document.getElementById('bank-cancel-existing');
            if (existingLetter) {
                existingLetter.innerHTML = '';
                if (row.bank_cancellation_letter_path) {
                    const label = document.createElement('span');
                    label.textContent = `Existing letter: ${row.bank_cancellation_letter_name || 'uploaded file'} — `;
                    const viewBtn = document.createElement('button');
                    viewBtn.type = 'button';
                    viewBtn.className = 'btn-secondary btn-xs';
                    viewBtn.textContent = 'View';
                    viewBtn.addEventListener('click', () => this.openCancellationLetter(row.bank_cancellation_letter_path));
                    existingLetter.appendChild(label);
                    existingLetter.appendChild(viewBtn);
                    existingLetter.style.display = '';
                } else {
                    existingLetter.style.display = 'none';
                }
            }

            officers.set(row.officers);
            UI.openModal('modal-app');
        };

        const openNew = () => {
            editingId = null;
            editingRow = null;
            document.getElementById('modal-app-title').textContent = 'New Application';
            document.getElementById('btn-save-app').textContent = 'Save Application';
            UI.resetForm('app-form');
            document.querySelector('#app-form [data-legacy-status]')?.remove();
            const existingLetter = document.getElementById('bank-cancel-existing');
            if (existingLetter) { existingLetter.style.display = 'none'; existingLetter.innerHTML = ''; }
            officers.set([]);
            if (typeSelect) {
                typeSelect.dispatchEvent(new Event('change'));
            }
            document.querySelector('#app-form [name="status"]')?.dispatchEvent(new Event('change'));
            UI.openModal('modal-app');
        };

        document.getElementById('app-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const data = UI.getFormData('app-form');
            if (editingRow?.notes) data.notes = null;
            for (const field of ['date_doc_sent', 'date_followup']) {
                if (data[`${field}_note`] && !data[field] && !editingRow?.[field]) {
                    UI.showToast('Choose a date for the document sent or follow-up note.', 'error');
                    document.querySelector(`#app-form [name="${field}"]`).focus();
                    return;
                }
            }
            if (data.type_facility === 'OTHERS') {
                data.type_facility = data.type_facility_custom || 'OTHERS';
            }
            delete data.type_facility_custom;
            const collSelect = document.querySelector('#app-form [name="collateral_id"]');
            if (collSelect) {
                const selectedOpt = collSelect.options[collSelect.selectedIndex];
                if (selectedOpt && selectedOpt.value) {
                    data.collateral = selectedOpt.text;
                } else {
                    data.collateral = '';
                    data.collateral_id = null;
                }
            }
            data.progress = ApplicationStatus.progressOf(data.status);
            const isDischarged = ApplicationStatus.isDischarged(data.status);
            const dischargeCb = document.querySelector('#app-form [name="discharge_note"]');
            data.discharge_note = isDischarged ? !!(dischargeCb && dischargeCb.checked) : false;
            const dischargeText = document.getElementById('discharge-note-text');
            data.discharge_note_text = data.discharge_note ? (dischargeText?.value.trim() || null) : null;
            data.officers = officers.collect();

            delete data.bank_cancellation_letter_file;
            const isDeclinedByCompany = data.status === 'DECLINED BY COMPANY';
            const letterCb = document.getElementById('bank-cancel-letter-check');
            const letterReceived = !!(isDeclinedByCompany && letterCb && letterCb.checked);
            const letterFile = document.querySelector('#app-form [name="bank_cancellation_letter_file"]')?.files?.[0] || null;
            const existingLetterPath = editingRow?.bank_cancellation_letter_path || null;
            const existingLetterName = editingRow?.bank_cancellation_letter_name || null;

            if (letterReceived) {
                data.bank_cancellation_letter = true;
                if (letterFile) {
                    data.bank_cancellation_letter_name = letterFile.name;
                } else if (existingLetterPath) {
                    data.bank_cancellation_letter_path = existingLetterPath;
                    data.bank_cancellation_letter_name = existingLetterName;
                } else {
                    UI.showToast('Please upload the cancellation letter from the bank.', 'error');
                    return;
                }
            } else {
                data.bank_cancellation_letter = false;
                data.bank_cancellation_letter_path = null;
                data.bank_cancellation_letter_name = null;
            }

            const btn = document.getElementById('btn-save-app');
            btn.disabled = true;
            btn.textContent = 'Saving...';
            try {
                if (isDeclinedByCompany && data.bank_cancellation_letter && letterFile) {
                    if (letterFile.size > 5 * 1024 * 1024) throw new Error('Cancellation letter must be 5MB or smaller');
                    data.bank_cancellation_letter_path = await DB.uploadCancellationLetter(letterFile);
                }
                const isEdit = !!editingId;
                const summary = `${isEdit ? 'Edit' : 'New'} application: ${data.company || '-'} — ${data.type_facility || '-'}${data.bank ? ' (' + data.bank + ')' : ''}`;
                const res = await DB.saveChange('application', isEdit ? 'UPDATE' : 'CREATE', editingId, data, summary, editingRow);
                UI.showToast(res.unchanged ? 'No changes to submit' : res.queued ? 'Submitted for HOD review. Original data stays unchanged until approved. Track it in My Requests.' : (isEdit ? 'Application updated successfully' : 'Application added successfully'), 'success');
                UI.closeModal('modal-app');
                onSaved();
            } catch (err) {
                UI.showToast('Error: ' + UI.errorMessage(err), 'error');
            }
            btn.disabled = false;
            btn.textContent = editingId ? 'Update Application' : 'Save Application';
        });

        return { openNew, openEdit };
    }
});
