import { Suspense } from "react";
import { RecipeAddFlow } from "@/components/recipes/recipe-add-flow";
import { PageTransition } from "@/components/layout/page-transition";
import { requireDevice } from "@/lib/auth/session";
import { listTagNames } from "@/lib/recipes/tags";

export default async function NewRecipePage() {
    await requireDevice();
    const existingTags = await listTagNames();

    return (
        <PageTransition>
            <Suspense>
                <RecipeAddFlow existingTags={existingTags} />
            </Suspense>
        </PageTransition>
    );
}
