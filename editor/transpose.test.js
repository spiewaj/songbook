import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const transposeSrc = fs.readFileSync(
    path.join(__dirname, '../src/html/templates/transpose.js'),
    'utf8'
);
const {
    transposeChord,
    transposeChordText,
    normalizeSemitones,
    formatSemitoneOffset
} = new Function(
    `${transposeSrc.replace(/\bexport\s+(?=(?:async\s+)?function\b)/g, '')}
     return { transposeChord, transposeChordText, normalizeSemitones, formatSemitoneOffset };`
)();

describe('Polish chord transposition', () => {
    test('transposes Polish major chords including H and B (Bb)', () => {
        expect(transposeChord('C', 2)).toBe('D');
        expect(transposeChord('A', 2)).toBe('H');
        expect(transposeChord('A', 1)).toBe('B');
        expect(transposeChord('H', 1)).toBe('C');
        expect(transposeChord('B', 2)).toBe('C');
        expect(transposeChord('C', -1)).toBe('H');
        expect(transposeChord('C', -2)).toBe('B');
    });

    test('transposes Polish minor chords (lowercase)', () => {
        expect(transposeChord('a', 4)).toBe('cis');
        expect(transposeChord('e', 4)).toBe('gis');
        expect(transposeChord('h', 2)).toBe('cis');
        expect(transposeChord('d', -2)).toBe('c');
        expect(transposeChord('fis', -2)).toBe('e');
    });

    test('preserves suffixes and transposes slash bass notes', () => {
        expect(transposeChord('G7', 2)).toBe('A7');
        expect(transposeChord('C7+', 2)).toBe('D7+');
        expect(transposeChord('Dsus4', -2)).toBe('Csus4');
        expect(transposeChord('C/G', 2)).toBe('D/A');
        expect(transposeChord('a/G', 2)).toBe('h/A');
        expect(transposeChord('Gis7', -4)).toBe('E7');
        expect(transposeChord('As', 2)).toBe('B');
        expect(transposeChord('Es', 2)).toBe('F');
    });

    test('leaves chords unchanged when semitones is 0', () => {
        expect(transposeChord('As', 0)).toBe('As');
        expect(transposeChord('Dis', 0)).toBe('Dis');
        expect(transposeChordText('(C G) x2', 0)).toBe('(C G) x2');
    });

    test('transposes multi-chord and parenthesized sidechord strings without mangling markers', () => {
        expect(transposeChordText('(C G)', 2)).toBe('(D A)');
        expect(transposeChordText('e D (a H7)', 2)).toBe('fis E (h Cis7)');
        expect(transposeChordText('C G x2', 2)).toBe('D A x2');
    });

    test('normalizes and formats semitone offsets in -6..+6', () => {
        expect(normalizeSemitones(0)).toBe(0);
        expect(normalizeSemitones(6)).toBe(6);
        expect(normalizeSemitones(-6)).toBe(-6);
        expect(normalizeSemitones(7)).toBe(-5);
        expect(normalizeSemitones(-7)).toBe(5);
        expect(formatSemitoneOffset(2)).toBe('+2');
        expect(formatSemitoneOffset(-3)).toBe('-3');
        expect(formatSemitoneOffset(0)).toBe('0');
    });
});
