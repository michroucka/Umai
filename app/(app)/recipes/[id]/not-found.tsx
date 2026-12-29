import type { ReactNode } from "react";
import { IconChevronLeft } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { PageTransition } from "@/components/layout/page-transition";

export default function RecipeNotFound(): ReactNode {
    return (
        <PageTransition>
            <div className="px-1 pt-32 pb-14 md:pt-40">
                <h1 className="font-display mb-3 text-[2.6rem] leading-[1.18]">Recept nebyl nalezen</h1>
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
