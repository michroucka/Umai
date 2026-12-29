"use client";

import { useParams } from "next/navigation";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";

/** The header of a page below a recipe. It reads the id from the URL, so the page and its skeleton share it. */
export function RecipeSubpageHeader({ title }: { title: string }) {
    const { id } = useParams<{ id: string }>();
    return <PageHeader title={title} back={<BackLink href={`/recipes/${id}`} label="Zpět na recept" />} />;
}
