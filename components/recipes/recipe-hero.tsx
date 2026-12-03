import { RecipePhoto } from "@/components/recipes/recipe-photo";
import { Button } from "@/components/ui/button";
import { IconChevronLeft, IconDots, IconPencil, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function RecipeHero({ image, id, onDelete }: { image: string | null; id: number; onDelete: () => void }) {
    return (
        <div className="-mx-5 md:mx-0 relative">
            <div className="aspect-square rounded-none overflow-hidden md:aspect-16/10 md:rounded-card lg:aspect-4/3">
                <RecipePhoto src={image} id={id} />
            </div>
            <div className="absolute top-4 inset-x-4 flex justify-between z-10">
                <Button variant="glass" size="icon" asChild aria-label="Zpět">
                    <Link href="/" transitionTypes={["nav-back"]}>
                        <IconChevronLeft />
                    </Link>
                </Button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="glass" size="icon" aria-label="Další možnosti">
                            <IconDots />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                            <Link href={`/recipes/${id}/edit`}>
                                <IconPencil />
                                Upravit
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                            <IconTrash />
                            Smazat
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </div>
    );
}
