"use client";

import { useEffect, useRef, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { EstimatedProgress } from "@/components/recipes/estimated-progress";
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
                <Button variant="field" type="button" onClick={requestFirstProposal}>
                    Zkusit znovu
                </Button>
            </div>
        );
    }

    return <EstimatedProgress label="AI upravuje recept…" />;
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
        <div>
            {hasChanges ? (
                <p>
                    Změněné kroky: {changedStepCount}/{recipe.steps.length}
                </p>
            ) : (
                <p className="rounded-card bg-field p-4.5 font-semibold">AI nenašla nic k doplnění.</p>
            )}

            {hasChanges && (
                <ol className="mt-5 flex flex-col gap-5">
                    {stepChanges.map((step, index) => (
                        <li key={step.id}>
                            <section aria-labelledby={`upgrade-step-${step.id}`}>
                                <h2
                                    id={`upgrade-step-${step.id}`}
                                    className="mb-1 text-[1.15rem] font-extrabold text-leaf"
                                >
                                    Krok {index + 1}
                                </h2>
                                {step.changed ? (
                                    <TextDiff before={step.before} after={step.after} />
                                ) : (
                                    <p className="text-muted-foreground">Beze změny</p>
                                )}
                            </section>
                        </li>
                    ))}
                </ol>
            )}

            {noteChanges.length > 0 && (
                <section aria-labelledby="upgrade-ingredient-notes" className="mt-6">
                    <h2 id="upgrade-ingredient-notes" className="mb-3 text-[1.55rem] leading-tight font-extrabold">
                        Poznámky u surovin
                    </h2>
                    <ul className="flex flex-col gap-3">
                        {noteChanges.map((change) => (
                            <li key={change.id}>
                                <p className="mb-1 text-[1.15rem] font-extrabold text-leaf">{change.name}</p>
                                <TextDiff before={change.before ?? ""} after={change.after ?? ""} />
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <label className="block">
                <span className="mt-7 mb-2 block font-bold">Poznámky pro AI</span>
                <Textarea
                    placeholder="např. máslo v kroku 4 je jen na vymazání formy"
                    value={note}
                    maxLength={AI_NOTE_MAX_LENGTH}
                    onChange={(event) => setNote(event.target.value)}
                    disabled={isBusy}
                />
            </label>

            <div className="mt-3 flex gap-2.5">
                <Button
                    variant="secondary"
                    size="main"
                    type="button"
                    className="flex-1 px-3"
                    disabled={isBusy || !note.trim()}
                    onClick={refine}
                >
                    {pendingRequest === "refine" && <Spinner aria-hidden className="size-5" />}
                    Doladit
                </Button>
                <Button
                    type="button"
                    size="main"
                    className="flex-1 px-3"
                    disabled={isBusy || !hasChanges}
                    onClick={save}
                >
                    {pendingRequest === "save" && <Spinner aria-hidden className="size-5" />}
                    Uložit
                </Button>
            </div>
            {error && <FieldError className="mt-3">{error}</FieldError>}
        </div>
    );
}

// Removed words are struck through in the danger colour, added words sit on a yellow highlight, so the change reads
// at a glance on a phone without relying on colour alone.
function TextDiff({ before, after }: { before: string; after: string }) {
    return (
        <p className="whitespace-pre-wrap text-[1.125rem] leading-[1.5]">
            {diffText(before, after).map((segment, index) =>
                segment.kind === "removed" ? (
                    <del key={index} className="text-destructive line-through decoration-2">
                        {segment.text}
                    </del>
                ) : segment.kind === "added" ? (
                    <ins
                        key={index}
                        className="rounded-[5px] bg-yuzu px-0.5 text-ink no-underline box-decoration-clone"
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
