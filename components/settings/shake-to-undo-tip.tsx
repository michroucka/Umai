import { IconDeviceMobileVibration } from "@tabler/icons-react";
import { SettingsGroup, SettingsIcon, SettingsRowText, settingsRowClass } from "@/components/layout/settings-group";

// Safari keeps typing history for the whole document, and client-side navigation never reloads it,
// so shaking the phone offers to undo text typed on an earlier page. A page cannot clear that history.
export function ShakeToUndoTip() {
    return (
        <SettingsGroup title="iPhone">
            <div className={settingsRowClass}>
                <SettingsIcon Icon={IconDeviceMobileVibration} />
                <SettingsRowText
                    title="Dialog „Undo Typing“ při vaření"
                    description="Když s telefonem zatřeseš, iOS nabídne vrácení naposledy napsaného textu. Vypneš to v Settings -> Accessibility -> Touch -> Shake to Undo."
                />
            </div>
        </SettingsGroup>
    );
}
