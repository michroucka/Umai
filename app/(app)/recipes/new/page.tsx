import { Suspense } from "react";
import { RecipeAddFlow } from "@/components/recipes/recipe-add-flow";
import { PageTransition } from "@/components/layout/page-transition";

export default async function NewRecipePage() {
    return (
        <PageTransition>
            <Suspense>
                <RecipeAddFlow />
            </Suspense>
        </PageTransition>
    );
}
