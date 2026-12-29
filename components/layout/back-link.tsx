import Link from "next/link";
import { IconChevronLeft } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

export function BackLink({ href, label = "Zpět", className }: { href: string; label?: string; className?: string }) {
    return (
        <Button variant="secondary" size="icon-lg" asChild className={className}>
            <Link href={href} aria-label={label} transitionTypes={["nav-back"]}>
                <IconChevronLeft />
            </Link>
        </Button>
    );
}
