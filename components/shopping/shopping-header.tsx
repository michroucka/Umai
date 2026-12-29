import { ChopstickPair } from "@/components/brand/chopsticks";
import { PageHeader } from "@/components/layout/page-header";

export function ShoppingHeader() {
    return (
        <div className="relative">
            <ChopstickPair className="absolute -top-24 -right-4 h-47 w-auto text-yuzu md:right-10" />
            <PageHeader title="Nákup" />
        </div>
    );
}
