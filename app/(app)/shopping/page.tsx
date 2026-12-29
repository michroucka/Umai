import { PageTransition } from "@/components/layout/page-transition";
import { ShoppingHeader } from "@/components/shopping/shopping-header";
import { ShoppingList } from "@/components/shopping/shopping-list";
import { requireDevice } from "@/lib/auth/session";
import { getShoppingList } from "@/lib/shopping/shopping-store";

export default async function ShoppingPage() {
    await requireDevice();
    const { recipes, items } = await getShoppingList();

    return (
        <PageTransition>
            <ShoppingHeader />
            <ShoppingList recipes={recipes} items={items} />
        </PageTransition>
    );
}
