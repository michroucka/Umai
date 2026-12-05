import { removeDiacritics } from "@/lib/utils";

const MIN_WORD_LENGTH = 3;
const MIN_STEM_LENGTH = 4;

function normalizedWords(text: string): string[] {
    return removeDiacritics(text)
        .toLowerCase()
        .split(/[^\p{L}]+/u)
        .filter((word) => word.length >= MIN_WORD_LENGTH);
}

// Czech inflects nouns ("mouka" -> "mouky", "mléko" -> "mlékem"), so the word is cut to a stem that still
// matches the inflected forms: without its last two letters, but never shorter than four.
function stemOf(word: string): string {
    return word.slice(0, Math.max(MIN_STEM_LENGTH, word.length - 2));
}

// Steps carry no links to ingredients yet, so this guesses them from the step text. A name matches when any
// of its words shares a stem with a word of the step, which can miss irregular forms ("vejce" -> "vajec")
// and can over-match on shared adjectives ("hladká mouka" for "hladce").
export function ingredientsMentionedInStep<T extends { name: string }>(ingredients: T[], stepText: string): T[] {
    const stepWords = normalizedWords(stepText);
    return ingredients.filter((ingredient) =>
        normalizedWords(ingredient.name).some((nameWord) => {
            const stem = stemOf(nameWord);
            return stepWords.some((stepWord) => stepWord.startsWith(stem));
        }),
    );
}
