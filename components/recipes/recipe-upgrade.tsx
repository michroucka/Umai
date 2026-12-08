"use client";

import { useEffect, useRef, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { applyRecipeUpgrade, proposeRecipeUpgrade } from "@/lib/actions/upgrade-recipe";
import type { UpgradeProposal, UpgradeRecipe } from "@/lib/recipes/recipe-upgrade";
import { AI_NOTE_MAX_LENGTH } from "@/lib/recipes/ai-note";
import { diffText, hasTextChanged } from "@/lib/recipes/text-diff";

const REQUEST_FAILED_ERROR = "Spojení se nepodařilo, zkus to znovu.";
const SAVE_FAILED_ERROR = "Recept se nepodařilo uložit. Zkus to znovu.";

type PendingRequest = "refine" | "save" | null;

export function RecipeUpgrade({ recipeId, recipe }: { recipeId: number; recipe: UpgradeRecipe }) {
    const [proposal, setProposal] = useState<UpgradeProposal | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const firstRequestSent = useRef(false);

    async function requestFirstProposal() {
        setLoadError(null);
        try {
            const result = await proposeRecipeUpgrade(recipeId);
            if (result.ok) setProposal(result.proposal);
            else setLoadError(result.error);
        } catch (caught) {
            unstable_rethrow(caught);
            setLoadError(REQUEST_FAILED_ERROR);
        }
    }

    useEffect(() => {
        // Strict mode mounts twice; the ref survives that remount, so only one paid AI request goes out.
        if (firstRequestSent.current) return;
        firstRequestSent.current = true;
        void requestFirstProposal();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only the first proposal is requested on mount; retries go through the button.
    }, []);

    if (proposal) {
        return <UpgradeReview recipeId={recipeId} recipe={recipe} proposal={proposal} onProposal={setProposal} />;
    }

    if (loadError) {
        return (
            <div className="mt-6 flex flex-col items-start gap-3">
                <FieldError>{loadError}</FieldError>
                <Button variant="slate" type="button" onClick={requestFirstProposal}>
                    Zkusit znovu
                </Button>
            </div>
        );
    }

    return (
        <p className="mt-10 flex items-center justify-center gap-3 text-rice-dim">
            <Spinner aria-hidden className="size-5" />
            AI upravuje recept…
        </p>
    );
}

function UpgradeReview({
    recipeId,
    recipe,
    proposal,
    onProposal,
}: {
    recipeId: number;
    recipe: UpgradeRecipe;
    proposal: UpgradeProposal;
    onProposal: (proposal: UpgradeProposal) => void;
}) {
    const [note, setNote] = useState("");
    const [pendingRequest, setPendingRequest] = useState<PendingRequest>(null);
    const [error, setError] = useState<string | null>(null);

    const proposedSteps = new Map(proposal.steps.map((step) => [step.id, step.content]));
    const proposedNotes = new Map(proposal.ingredientNotes.map((ingredient) => [ingredient.id, ingredient.note]));

    const stepChanges = recipe.steps.map((step) => {
        const after = proposedSteps.get(step.id) ?? step.content;
        return { id: step.id, before: step.content, after, changed: hasTextChanged(step.content, after) };
    });
    const noteChanges = recipe.ingredients
        .map((ingredient) => {
            const proposedNote = proposedNotes.get(ingredient.id);
            const after = proposedNote === undefined ? ingredient.note : proposedNote;
            return { id: ingredient.id, name: ingredient.name, before: ingredient.note, after };
        })
        .filter((change) => hasTextChanged(change.before, change.after));

    const changedStepCount = stepChanges.filter((step) => step.changed).length;
    const hasChanges = changedStepCount > 0 || noteChanges.length > 0;
    const isBusy = pendingRequest !== null;

    async function refine() {
        setError(null);
        setPendingRequest("refine");
        try {
            const result = await proposeRecipeUpgrade(recipeId, { proposal, note });
            if (result.ok) {
                onProposal(result.proposal);
                setNote("");
            } else {
                setError(result.error);
            }
        } catch (caught) {
            unstable_rethrow(caught);
            setError(REQUEST_FAILED_ERROR);
        } finally {
            setPendingRequest(null);
        }
    }

    async function save() {
        setError(null);
        setPendingRequest("save");
        try {
            const result = await applyRecipeUpgrade(recipeId, proposal);
            setError(result.error);
            setPendingRequest(null);
        } catch (caught) {
            // A successful save redirects, which reaches the client as a rejected action that Next has to handle.
            // The buttons stay disabled until the navigation replaces this page.
            unstable_rethrow(caught);
            setError(SAVE_FAILED_ERROR);
            setPendingRequest(null);
        }
    }

    return (
        <div className="mt-4.5">
            {hasChanges ? (
                <p className="text-rice-dim">
                    Změněné kroky: {changedStepCount}/{recipe.steps.length}
                </p>
            ) : (
                <p className="rounded-card bg-slate p-4 text-rice-dim">AI nenašla nic k doplnění.</p>
            )}

            {hasChanges && (
                <ol className="mt-3 flex flex-col gap-3">
                    {stepChanges.map((step, index) => (
                        <li key={step.id}>
                            <section aria-labelledby={`upgrade-step-${step.id}`} className="rounded-card bg-slate p-4">
                                <h2
                                    id={`upgrade-step-${step.id}`}
                                    className="mb-1.5 text-[.8rem] font-medium uppercase tracking-widest text-rice-dim"
                                >
                                    Krok {index + 1}
                                </h2>
                                {step.changed ? (
                                    <TextDiff before={step.before} after={step.after} />
                                ) : (
                                    <p className="text-rice-dim">Beze změny</p>
                                )}
                            </section>
                        </li>
                    ))}
                </ol>
            )}

            {noteChanges.length > 0 && (
                <section aria-labelledby="upgrade-ingredient-notes" className="mt-6">
                    <h2 id="upgrade-ingredient-notes" className="mb-3 font-serif text-xl">
                        Poznámky u surovin
                    </h2>
                    <ul className="flex flex-col gap-3">
                        {noteChanges.map((change) => (
                            <li key={change.id} className="rounded-card bg-slate p-4">
                                <p className="mb-1.5 text-[.85rem] font-medium text-rice-dim">{change.name}</p>
                                <TextDiff before={change.before ?? ""} after={change.after ?? ""} />
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <label className="block">
                <span className="mt-5.5 mb-2 block text-[.85rem] text-rice-dim">Poznámky pro AI</span>
                <Textarea
                    placeholder="např. máslo v kroku 4 je jen na vymazání formy"
                    value={note}
                    maxLength={AI_NOTE_MAX_LENGTH}
                    onChange={(event) => setNote(event.target.value)}
                    disabled={isBusy}
                    className="min-h-20 rounded-[14px] border-transparent bg-slate px-3.5 py-3 focus-visible:border-nori-light focus-visible:ring-0 dark:bg-slate dark:disabled:bg-slate"
                />
            </label>

            <div className="mt-3 flex gap-3">
                <Button
                    variant="slate"
                    type="button"
                    className="flex-1"
                    disabled={isBusy || !note.trim()}
                    onClick={refine}
                >
                    {pendingRequest === "refine" && <Spinner aria-hidden className="size-5" />}
                    Doladit
                </Button>
                <Button type="button" className="flex-1" disabled={isBusy || !hasChanges} onClick={save}>
                    {pendingRequest === "save" && <Spinner aria-hidden className="size-5" />}
                    Uložit
                </Button>
            </div>
            {error && <FieldError className="mt-3">{error}</FieldError>}
        </div>
    );
}

// Removed words are struck through in the danger colour, added words sit on a nori highlight, so the change reads
// at a glance on a phone without relying on colour alone.
function TextDiff({ before, after }: { before: string; after: string }) {
    return (
        <p className="whitespace-pre-wrap text-[1.02rem] leading-relaxed">
            {diffText(before, after).map((segment, index) =>
                segment.kind === "removed" ? (
                    <del key={index} className="text-danger line-through decoration-2">
                        {segment.text}
                    </del>
                ) : segment.kind === "added" ? (
                    <ins
                        key={index}
                        className="rounded-[5px] bg-nori px-0.5 text-nori-light no-underline box-decoration-clone"
                    >
                        {segment.text}
                    </ins>
                ) : (
                    <span key={index}>{segment.text}</span>
                ),
            )}
        </p>
    );
}
