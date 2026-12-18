"use client";

import { useEffect, useState } from "react";
import { LoadErrorState } from "@/components/ui/error-state/LoadErrorState";
import { toLoadErrorView } from "@/components/ui/error-state/load-error";
import { Toast } from "@/components/ui/toast/Toast";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import {
  fetchGovernoratesForCoverage, fetchMyDeliveryCoverage, saveMyDeliveryCoverage,
} from "../application/coverage.api";
import { buildPayload, initialDraft, isDirty, type Draft, type Zone } from "../domain/form";
import type { GovernorateOption } from "../domain/types";
import { CoverageMap } from "./CoverageMap";
import { CoverageModeToggle } from "./CoverageModeToggle";
import { CoverageSave } from "./CoverageSave";
import { CoverageSkeleton } from "./CoverageSkeleton";
import { GovernoratePicker } from "./GovernoratePicker";
import { useCoverageWarning } from "./useCoverageWarning";
import { ZoneControls } from "./ZoneControls";
import styles from "./coverage.module.css";

type State =
  | { status: "loading" | "unsupported" }
  | { status: "error"; cause: unknown }
  | { status: "ready"; draft: Draft; saved: Draft; items: GovernorateOption[] };

export function CoverageSection() {
  const strings = useStrings();
  const t = strings.coverage;
  const [state, setState] = useState<State>({ status: "loading" });
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const dirty = state.status === "ready" && isDirty(state.draft, state.saved);
  useCoverageWarning(dirty, t.leave);

  useEffect(() => {
    if (state.status !== "loading") return;
    let active = true;
    void Promise.all([fetchMyDeliveryCoverage(), fetchGovernoratesForCoverage()])
      .then(([mine, items]) => {
        if (!active) return;
        if (mine.vendorType && mine.vendorType !== "store") {
          setState({ status: "unsupported" });
          return;
        }
        const draft = initialDraft(mine.deliveryCoverage);
        setState({ status: "ready", draft, saved: draft, items });
      })
      .catch(cause => {
        if (active) setState({ status: "error", cause });
      });
    return () => { active = false; };
  }, [state.status]);

  useEffect(() => {
    if (save !== "saved") return;
    const timer = window.setTimeout(() => setSave("idle"), 4000);
    return () => window.clearTimeout(timer);
  }, [save]);

  if (state.status === "error") {
    return <LoadErrorState view={toLoadErrorView(state.cause, strings, t.loadError)}
      strings={strings} onRetry={() => setState({ status: "loading" })} />;
  }
  if (state.status === "unsupported") return <p className={styles.panel}>{t.notForVendorType}</p>;
  if (state.status !== "ready") return <CoverageSkeleton />;

  const { draft, items } = state;
  const payload = buildPayload(draft);
  const invalidMessage = draft.mode === "zone" ? t.invalidCoordinates : t.governoratesRequired;
  function change(patch: Partial<Draft>) {
    setSave(value => value === "saving" ? value : "idle");
    setState(previous => previous.status === "ready"
      ? { ...previous, draft: { ...previous.draft, ...patch } } : previous);
  }
  function changeZone(patch: Partial<Zone>) {
    setState(previous => previous.status === "ready" ? {
      ...previous, draft: { ...previous.draft, zone: { ...previous.draft.zone, ...patch } },
    } : previous);
    setSave(value => value === "saving" ? value : "idle");
  }
  async function onSave() {
    if (!payload || !dirty || save === "saving") return;
    setSave("saving");
    try {
      const response = await saveMyDeliveryCoverage(payload);
      if (!response.ok) return setSave("failed");
      setState(previous => previous.status === "ready"
        ? { ...previous, saved: initialDraft(response.deliveryCoverage) } : previous);
      setSave("saved");
    } catch {
      setSave("failed");
    }
  }

  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitle}>{t.title}</h2>
      <p className={styles.hint}>{t.subtitle}</p>
      <CoverageModeToggle mode={draft.mode} strings={strings} onChange={mode => change({ mode })} />
      {draft.mode === "zone" ? (
        <>
          <CoverageMap {...draft.zone} deliveryControls onPick={(lat, lng) => changeZone({ lat, lng })} />
          <ZoneControls zone={draft.zone} change={changeZone} />
        </>
      ) : (
        <GovernoratePicker items={items} ids={draft.governorateIds}
          change={governorateIds => change({ governorateIds })} />
      )}
      <CoverageSave copy={t} dirty={dirty} saving={save === "saving"} invalid={!payload}
        error={!payload ? invalidMessage : save === "failed" ? t.saveError : undefined}
        onSave={onSave} />
      <Toast tone="info" open={save === "saved"} message={t.saveSuccess}
        dismissLabel={strings.settings.dismiss} onDismiss={() => setSave("idle")} />
    </section>
  );
}
