import { usePathname, useSearchParams } from "next/navigation";
import { FORM_VIEW_PARAM } from "@/lib/recipes/form-view-param";

const RECIPE_DETAIL_PATH = /^\/recipes\/\d+$/;
const RECIPE_EDIT_PATH = /^\/recipes\/\d+\/edit$/;
const NEW_RECIPE_PATH = "/recipes/new";

/** Pages whose main button sits in a bar at the bottom edge, where phones otherwise have the tab bar. */
export function usePageHasActionBar() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    return (
        RECIPE_DETAIL_PATH.test(pathname) ||
        RECIPE_EDIT_PATH.test(pathname) ||
        (pathname === NEW_RECIPE_PATH && searchParams.has(FORM_VIEW_PARAM))
    );
}
