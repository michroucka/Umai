const NARROW_LETTERS = /[iíjltť]/;
const HALF_NARROW_LETTERS = /[frř]/;
const WIDE_LETTERS = /[mwA-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/;

function letterWidth(letter: string) {
    if (WIDE_LETTERS.test(letter)) return letter === letter.toLowerCase() ? 1.2 : 1;
    if (NARROW_LETTERS.test(letter)) return 0.47;
    if (HALF_NARROW_LETTERS.test(letter)) return 0.58;
    return 0.76;
}

// Browsers break lines after a hyphen, so the parts of a compound count as separate words.
const WORD_BREAKS = /\s+|(?<=-)/;

/**
 * The approximate width of the longest word set in Corben Bold, in em. CSS cannot shrink text until its longest word
 * fits, so the recipe names divide the space they have by this number.
 */
export function longestWordWidth(text: string) {
    const widths = text
        .split(WORD_BREAKS)
        .map((word) => Array.from(word).reduce((sum, letter) => sum + letterWidth(letter), 0));
    return Math.max(1, Number(Math.max(...widths).toFixed(2)));
}
