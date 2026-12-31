const ApplicationStatus = {
    groups: {
        inforce: ['IN FORCE'],
        progress: ['IN PROGRESS', 'PREPARATION DOC BY FINANCE', 'SUBMISSION DOC TO BANK', 'REVIEW BY BANK'],
        hold: ['ON HOLD', 'PENDING', 'REVIEW BY HOD', 'REVIEW BY BOS'],
        pending: ['PENDING'],
        discharged: ['DISCHARGED', 'SETTLED'],
        done: ['DONE'],
        declined: ['DECLINED', 'DECLINED BY BANK', 'DECLINED BY COMPANY'],
        cancelled: ['CANCELLED BY BANK'],
    },

    groupLabels: {
        inforce: 'In force', progress: 'In progress', hold: 'Hold', pending: 'Pending',
        discharged: 'Discharged', done: 'Done', declined: 'Declined', cancelled: 'Cancelled by bank',
    },

    descriptions: {
        'IN FORCE': 'Approved by the bank and the facility is active.',
        'IN PROGRESS': 'The application is being processed.',
        'PREPARATION DOC BY FINANCE': 'Finance is preparing the documents for the bank.',
        'SUBMISSION DOC TO BANK': 'Documents have been sent to the bank.',
        'REVIEW BY BANK': 'The bank is reviewing the application.',
        'ON HOLD': 'Paused for now. See the hold reason.',
        'PENDING': 'Not started yet.',
        'REVIEW BY HOD': 'Waiting for HOD approval.',
        'REVIEW BY BOS': 'Waiting for management approval.',
        'DISCHARGED': 'The facility has been fully paid and closed.',
        'SETTLED': 'The facility has been settled and closed.',
        'DONE': 'Completed.',
        'DECLINED': 'Not approved.',
        'DECLINED BY BANK': 'The bank rejected the application.',
        'DECLINED BY COMPANY': 'The company decided not to proceed.',
        'CANCELLED BY BANK': 'The bank cancelled the facility.'
    },

    progress: {
        'DONE': 100,
        'IN PROGRESS': 50,
        'PENDING': 0,
        'ON HOLD': 30,
        'REVIEW BY BOS': 80,
        'PREPARATION DOC BY FINANCE': 20,
        'SUBMISSION DOC TO BANK': 70,
        'REVIEW BY BANK': 70,
        'DECLINED': 0,
        'DECLINED BY BANK': 0,
        'DECLINED BY COMPANY': 0,
        'CANCELLED BY BANK': 0
    },

    isDeclined(status) {
        return this.groups.declined.includes(status);
    },

    isDischarged(status) {
        return this.groups.discharged.includes(status);
    },

    isCancelled(status) {
        return this.groups.cancelled.includes(status);
    },

    needsHoldReason(status) {
        return ['ON HOLD', 'PENDING', 'PREPARATION DOC BY FINANCE', 'SUBMISSION DOC TO BANK'].includes(status);
    },

    sortRank(status) {
        if (this.isDeclined(status)) return 4;
        if (['ON HOLD', 'HOLD', 'PENDING', 'REVIEW BY HOD', 'REVIEW BY BOS'].includes(status)) return 3;
        if (status === 'IN FORCE') return 2;
        return 1;
    },

    progressOf(status) {
        return this.progress[status] !== undefined ? this.progress[status] : 0;
    }
};
