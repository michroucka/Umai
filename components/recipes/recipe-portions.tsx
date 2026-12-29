import { PortionStepper } from "@/components/recipes/portion-stepper";

export function RecipePortions({ portions, onChange }: { portions: number; onChange: (portions: number) => void }) {
    return (
        <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="text-[1.55rem] leading-tight font-extrabold">Suroviny</h2>
            <PortionStepper value={portions} onChange={onChange} />
        </div>
    );
}
