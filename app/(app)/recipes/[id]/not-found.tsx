import type { ReactNode } from "react";
import { IconChevronLeft } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { PageTransition } from "@/components/layout/page-transition";

export default function RecipeNotFound(): ReactNode {
    return (
        <PageTransition>
            <div className="text-center pt-32 pb-14 px-3 text-rice-dim md:pt-40">
                <h1 className="font-serif text-[1.953rem] text-rice mb-1.5">Recept nebyl nalezen</h1>
                <p>Možná byl smazaný, nebo odkaz nesedí.</p>
                <Button asChild className="mt-5">
                    <Link href="/">
                        <IconChevronLeft data-icon="inline-start" />
                        Zpět na recepty
                    </Link>
                </Button>
            </div>
        </PageTransition>
    );
}
