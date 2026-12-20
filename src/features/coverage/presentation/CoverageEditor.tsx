import { SkeletonText } from "@/components/ui/skeleton";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import type { Draft, Zone } from "../domain/form";
import type { GovernorateOption } from "../domain/types";
import { CoverageMap } from "./CoverageMap";
import { CoverageModeToggle } from "./CoverageModeToggle";
import { GovernoratePicker } from "./GovernoratePicker";
import { ZoneControls } from "./ZoneControls";
import styles from "./coverage.module.css";

type Props = {
  draft: Draft;
  items: GovernorateOption[];
  change: (patch: Partial<Draft>) => void;
  changeZone: (patch: Partial<Zone>) => void;
  required?: boolean;
  loadingGovernorates?: boolean;
  retryGovernorates?: () => void;
};

export function CoverageEditor({
  draft, items, change, changeZone, required, loadingGovernorates, retryGovernorates,
}: Props) {
  const strings = useStrings();
  const t = strings.coverage;
  const unavailable = required && !items.length;
  return (
    <>
      <h2 className={styles.panelTitle}>{required ? strings.signup.deliveryArea : t.title}{required && " *"}</h2>
      {loadingGovernorates ? (
        <div role="status" aria-busy="true" aria-label={strings.common.loading}><SkeletonText /></div>
      ) : unavailable ? (
        <div className={styles.toolbar}>
          <span role="status" className={styles.hint}>{strings.signup.zoneHint}</span>
          <button type="button" className={styles.modeButton} onClick={retryGovernorates}>
            {strings.common.retry}
          </button>
        </div>
      ) : (
        <p className={styles.hint}>{t.subtitle}</p>
      )}
      <CoverageModeToggle governoratesDisabled={unavailable} mode={draft.mode}
        strings={strings} onChange={mode => change({ mode })} />
      {draft.mode === "zone" ? (
        <>
          <CoverageMap {...draft.zone} deliveryControls onPick={(lat, lng) => changeZone({ lat, lng })} />
          <ZoneControls zone={draft.zone} change={changeZone} />
        </>
      ) : (
        <GovernoratePicker items={items} ids={draft.governorateIds}
          change={governorateIds => change({ governorateIds })} />
      )}
    </>
  );
}
