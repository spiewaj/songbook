/**
 * Polish-notation guitar chord transposition & community favorite transposition voting
 * for spiewaj.com song HTML pages.
 */

const MAJOR_SCALE = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H'];
const MINOR_SCALE = ['c', 'cis', 'd', 'dis', 'e', 'f', 'fis', 'g', 'gis', 'a', 'b', 'h'];

const ROOT_TO_INDEX = {
    // Major (Polish + international accidentals)
    'C': 0, 'His': 0,
    'Cis': 1, 'C#': 1, 'Des': 1, 'Db': 1,
    'D': 2,
    'Dis': 3, 'D#': 3, 'Es': 3, 'Eb': 3,
    'E': 4, 'Fes': 4,
    'F': 5, 'Eis': 5,
    'Fis': 6, 'F#': 6, 'Ges': 6, 'Gb': 6,
    'G': 7,
    'Gis': 8, 'G#': 8, 'As': 8, 'Ab': 8,
    'A': 9,
    'B': 10, 'Bb': 10, 'Ais': 10, 'A#': 10, 'Hes': 10,
    'H': 11, 'Ces': 11,
    // Minor (lowercase Polish + international accidentals)
    'c': 0, 'his': 0,
    'cis': 1, 'c#': 1, 'des': 1, 'db': 1,
    'd': 2,
    'dis': 3, 'd#': 3, 'es': 3, 'eb': 3,
    'e': 4, 'fes': 4,
    'f': 5, 'eis': 5,
    'fis': 6, 'f#': 6, 'ges': 6, 'gb': 6,
    'g': 7,
    'gis': 8, 'g#': 8, 'as': 8, 'ab': 8,
    'a': 9,
    'b': 10, 'bb': 10, 'ais': 10, 'a#': 10, 'hes': 10,
    'h': 11, 'ces': 11
};

const ROOT_PATTERN =
    'Cis|Des|Dis|Eis|Fes|Fis|Ges|Gis|Hes|His|Ces|Ais|As|Es|' +
    'cis|des|dis|eis|fes|fis|ges|gis|hes|his|ces|ais|as|es|' +
    '[CDEFGABHcdefgabh][#b]?';

const CHORD_REGEX = new RegExp(
    `^(${ROOT_PATTERN})((?:maj|min|dim|aug|sus|add|m(?=[0-9]|aj|in|$)|[0-9+\\-°o])*)(?:\\/(${ROOT_PATTERN}))?$`
);

const TOKEN_REGEX = new RegExp(
    `(^|[\\s(\\[,/])(${ROOT_PATTERN})((?:maj|min|dim|aug|sus|add|m(?=[0-9]|aj|in|$)|[0-9+\\-°o])*)(?:\\/(${ROOT_PATTERN}))?(?=$|[\\s)\\],;:])`,
    'g'
);

export function normalizeSemitones(value) {
    const n = Math.trunc(Number(value) || 0);
    if (n > 6) return ((n + 5) % 12) - 5;
    if (n < -6) return ((n - 6) % 12) + 6;
    return n;
}

export function formatSemitoneOffset(semitones) {
    const n = normalizeSemitones(semitones);
    if (n > 0) return `+${n}`;
    return `${n}`;
}

function transposeRoot(root, semitones) {
    if (!(root in ROOT_TO_INDEX)) return root;
    const isMinor = root[0] === root[0].toLowerCase();
    const idx = ((ROOT_TO_INDEX[root] + semitones) % 12 + 12) % 12;
    return isMinor ? MINOR_SCALE[idx] : MAJOR_SCALE[idx];
}

export function transposeChord(chord, semitones) {
    if (!chord || !semitones) return chord;
    const trimmed = chord.trim();
    const match = CHORD_REGEX.exec(trimmed);
    if (!match) return chord;
    const [, root, suffix, bass] = match;
    const newRoot = transposeRoot(root, semitones);
    const newBass = bass ? '/' + transposeRoot(bass, semitones) : '';
    return chord.replace(trimmed, `${newRoot}${suffix || ''}${newBass}`);
}

export function transposeChordText(text, semitones) {
    if (!text || !semitones) return text;
    if (CHORD_REGEX.test(text.trim())) {
        return transposeChord(text, semitones);
    }
    return text.replace(TOKEN_REGEX, (full, prefix, root, suffix, bass) => {
        const newRoot = transposeRoot(root, semitones);
        const newBass = bass ? '/' + transposeRoot(bass, semitones) : '';
        return `${prefix}${newRoot}${suffix || ''}${newBass}`;
    });
}

function getSongIdFromLocation() {
    if (typeof window === 'undefined') return null;
    const path = window.location.pathname || '';
    const match = path.match(/\/([^/]+)\.html$/i);
    if (match) return decodeURIComponent(match[1]);
    return null;
}

function formatVotesLabel(count) {
    if (count === 1) return '1 głos';
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
        return `${count} głosy`;
    }
    return `${count} głosów`;
}

function initTranspositionBar() {
    const bar = document.getElementById('transposition-bar');
    if (!bar) return;

    const chordEls = Array.from(document.querySelectorAll('.ch'));
    if (chordEls.length === 0) {
        bar.style.display = 'none';
        return;
    }

    // Snapshot original chord text losslessly
    chordEls.forEach(el => {
        if (!el.hasAttribute('data-orig-chord')) {
            el.setAttribute('data-orig-chord', el.textContent || '');
        }
    });

    const firstChordOrig = (chordEls.find(el => (el.getAttribute('data-orig-chord') || '').trim())?.getAttribute('data-orig-chord') || '').trim();
    const songId = getSongIdFromLocation();
    const storageKey = songId ? `spiewaj_transpose_${songId}` : null;

    const downBtn = bar.querySelector('[data-transpose-down]');
    const upBtn = bar.querySelector('[data-transpose-up]');
    const selectEl = bar.querySelector('[data-transpose-select]');
    const resetBtn = bar.querySelector('[data-transpose-reset]');
    const voteBtn = bar.querySelector('[data-transpose-vote]');
    const voteLabel = bar.querySelector('[data-transpose-vote-label]');
    const favBtn = bar.querySelector('[data-transpose-fav]');
    const statusEl = bar.querySelector('[data-transpose-status]');

    let currentSemitones = 0;
    let votesState = { counts: {}, totalVotes: 0, topSemitones: null, topCount: 0, userVote: null };
    let firebaseApi = null;
    let isVoting = false;

    // Populate select options (-6..+6) with compact first-chord preview
    if (selectEl) {
        selectEl.innerHTML = '';
        for (let s = -6; s <= 6; s++) {
            const opt = document.createElement('option');
            opt.value = String(s);
            const offsetStr = formatSemitoneOffset(s);
            const keyHint = firstChordOrig ? ` (${transposeChordText(firstChordOrig, s)})` : '';
            opt.textContent = `${offsetStr}${keyHint}`;
            selectEl.appendChild(opt);
        }
    }

    function updateVoteUI() {
        const currentCount = votesState.counts[currentSemitones] || 0;
        const isUserVote = votesState.userVote === currentSemitones;

        if (voteBtn && voteLabel) {
            voteBtn.classList.toggle('voted', isUserVote);
            voteBtn.setAttribute('aria-pressed', isUserVote ? 'true' : 'false');
            const countSuffix = currentCount > 0 ? ` (${currentCount})` : '';
            voteLabel.textContent = isUserVote
                ? `Twój głos${countSuffix}`
                : `Głosuj${countSuffix}`;
            const voterNote = firebaseApi && firebaseApi.getTranspositionVoterInfo().isAnonymous
                ? 'Głosujesz anonimowo (bez logowania)'
                : 'Zapisz jako ulubioną transpozycję';
            voteBtn.title = voterNote;
        }

        if (favBtn) {
            if (votesState.topSemitones !== null && votesState.topCount > 0) {
                const topStr = votesState.topSemitones === 0 ? '0' : formatSemitoneOffset(votesState.topSemitones);
                const topKey = firstChordOrig ? ` (${transposeChordText(firstChordOrig, votesState.topSemitones)})` : '';
                favBtn.textContent = `★ ${topStr} (${votesState.topCount})`;
                favBtn.title = `Ulubiona transpozycja: ${topStr}${topKey} · ${formatVotesLabel(votesState.topCount)}`;
                favBtn.hidden = false;
                favBtn.classList.toggle('is-active', votesState.topSemitones === currentSemitones);
            } else {
                favBtn.hidden = true;
            }
        }
    }

    function applyTransposition(semitones, { persist = true } = {}) {
        currentSemitones = normalizeSemitones(semitones);
        chordEls.forEach(el => {
            const orig = el.getAttribute('data-orig-chord') || '';
            const transposed = currentSemitones === 0 ? orig : transposeChordText(orig, currentSemitones);
            el.textContent = transposed;
            if (el.hasAttribute('aria-label')) {
                el.setAttribute('aria-label', `chord ${transposed}`);
            }
        });

        if (selectEl) selectEl.value = String(currentSemitones);
        if (resetBtn) resetBtn.hidden = currentSemitones === 0;
        if (persist && storageKey) {
            try {
                if (currentSemitones === 0) {
                    localStorage.removeItem(storageKey);
                } else {
                    localStorage.setItem(storageKey, String(currentSemitones));
                }
            } catch (e) {}
        }
        updateVoteUI();
    }

    // Restore initial transposition from ?t= query param or localStorage
    let initialSemitones = 0;
    try {
        const params = new URLSearchParams(window.location.search);
        if (params.has('t')) {
            initialSemitones = normalizeSemitones(params.get('t'));
        } else if (storageKey) {
            const saved = localStorage.getItem(storageKey);
            if (saved !== null) initialSemitones = normalizeSemitones(saved);
        }
    } catch (e) {}

    applyTransposition(initialSemitones, { persist: false });

    if (downBtn) {
        downBtn.addEventListener('click', () => {
            const next = currentSemitones <= -6 ? 5 : currentSemitones - 1;
            applyTransposition(next);
        });
    }
    if (upBtn) {
        upBtn.addEventListener('click', () => {
            const next = currentSemitones >= 6 ? -5 : currentSemitones + 1;
            applyTransposition(next);
        });
    }
    if (selectEl) {
        selectEl.addEventListener('change', () => {
            applyTransposition(Number(selectEl.value));
        });
    }
    if (resetBtn) {
        resetBtn.addEventListener('click', () => applyTransposition(0));
    }
    if (favBtn) {
        favBtn.addEventListener('click', () => {
            if (votesState.topSemitones !== null) {
                applyTransposition(votesState.topSemitones);
            }
        });
    }

    async function ensureFirebase() {
        if (firebaseApi) return firebaseApi;
        if (window.FirebaseSongbook && typeof window.FirebaseSongbook.getTranspositionVotes === 'function') {
            firebaseApi = window.FirebaseSongbook;
            return firebaseApi;
        }
        const mod = await import('./firebase_client.js');
        firebaseApi = mod.FirebaseSongbook || window.FirebaseSongbook;
        return firebaseApi;
    }

    async function refreshVotes() {
        if (!songId) return;
        try {
            const api = await ensureFirebase();
            votesState = await api.getTranspositionVotes(songId);
            updateVoteUI();
        } catch (err) {
            console.warn('Could not load transposition votes:', err);
        }
    }

    if (voteBtn) {
        voteBtn.addEventListener('click', async () => {
            if (!songId || isVoting) return;
            isVoting = true;
            voteBtn.disabled = true;
            if (statusEl) statusEl.textContent = '';
            try {
                const api = await ensureFirebase();
                votesState = await api.voteTransposition(songId, currentSemitones);
                updateVoteUI();
                if (statusEl) {
                    const isAnon = api.getTranspositionVoterInfo().isAnonymous;
                    statusEl.textContent = isAnon ? 'Zapisano głos (anonimowo)' : 'Zapisano głos';
                    setTimeout(() => {
                        if (statusEl) statusEl.textContent = '';
                    }, 3000);
                }
            } catch (err) {
                console.error('Failed to submit transposition vote:', err);
                if (statusEl) statusEl.textContent = 'Nie udało się zapisać głosu';
            } finally {
                isVoting = false;
                voteBtn.disabled = false;
            }
        });
    }

    // Load community votes asynchronously (non-blocking)
    refreshVotes();
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initTranspositionBar);
    } else {
        initTranspositionBar();
    }
}
