import { IconDeviceMobileVibration } from "@tabler/icons-react";
import { SettingsGroup, settingsRowClass } from "@/components/layout/settings-group";

// Safari keeps typing history for the whole document, and client-side navigation never reloads it,
// so shaking the phone offers to undo text typed on an earlier page. A page cannot clear that history.
export function ShakeToUndoTip() {
    return (
        <SettingsGroup title="iPhone">
            <div className={settingsRowClass}>
                <IconDeviceMobileVibration size={22} />
                <div className="min-w-0 flex-1">
                    <p className="font-medium">Dialog „Undo Typing“ při vaření</p>
                    <p className="mt-0.5 text-[0.8rem] leading-[1.4] text-rice-dim">
                        Když s telefonem zatřeseš, iOS nabídne vrácení naposledy napsaného textu. Vypneš to v Settings
                        -&gt; Accessibility -&gt; Touch -&gt; Shake to Undo.
                    </p>
                </div>
            </div>
        </SettingsGroup>
    );
}
