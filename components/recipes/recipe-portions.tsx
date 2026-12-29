import { PortionStepper } from "@/components/recipes/portion-stepper";

export function RecipePortions({ portions, onChange }: { portions: number; onChange: (portions: number) => void }) {
    return (
        <div className="bg-slate rounded-card p-4 flex items-center justify-between mt-6">
            <div>
                <p className="font-bold tracking-tight text-lg">Porce</p>
                <p className="text-rice-dim text-[.85rem]">Množství se přepočítají</p>
            </div>
            <PortionStepper value={portions} onChange={onChange} />
        </div>
    );
}
