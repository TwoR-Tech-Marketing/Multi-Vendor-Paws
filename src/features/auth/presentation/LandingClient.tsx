"use client";

import { useEffect, useRef, useState } from "react";
import { fetchCurrentSession } from "@/lib/auth-client";
import type { VendorSessionDto } from "../domain/session-dto";
import { LandingActions } from "./LandingActions";
import { LandingAccount } from "./LandingAccount";
import { SkeletonAvatar } from "@/components/ui/skeleton";

import { useStrings } from "@/shared/preferences/PreferencesContext";

import { LandingHeader } from "./LandingHeader";
import { LandingFooter } from "./LandingFooter";
import { ToolIcon } from "./landing-icons";
import { PortalPreview } from "./PortalPreview";
import { BrandText } from "./BrandText";
import { publicPalette } from "./publicPalette";
import styles from "./landing.module.css";

export function LandingClient({ hasSession = false }: { hasSession?: boolean }) {
  const { landing: copy, common } = useStrings();
  const [session, setSession] = useState<VendorSessionDto | null | undefined>(hasSession ? undefined : null);
  const request = useRef<ReturnType<typeof fetchCurrentSession> | null>(null);

  useEffect(() => {
    if (!hasSession) return;
    request.current ??= fetchCurrentSession().catch(() => null);
    void request.current.then(setSession);
  }, [hasSession]);

  return (
    <div className={styles.page} style={publicPalette}>
      <LandingHeader>
        {session === undefined ? (
          <div role="status" aria-busy="true" aria-label={common.loading}><SkeletonAvatar /></div>
        ) : session && <LandingAccount session={session} onSignedOut={() => setSession(null)} />}
      </LandingHeader>
      <main>
        <section className={styles.hero}>
          <div>
            <h1>{copy.headline}</h1>
            <p><BrandText text={copy.lead} /></p>
            <div className={styles.actions}>
              <LandingActions session={session} hero />
            </div>
            <ul className={styles.proof}>
              {copy.proof.map((point) => <li key={point}>{point}</li>)}
            </ul>
          </div>
          <PortalPreview />
        </section>
        <section className={styles.tools} id="tools">
          <h2>{copy.features}</h2>
          <dl>
            {copy.tools.map(({ title, detail }, index) => (
              <div key={title}>
                <dt><ToolIcon index={index} />{title}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className={styles.steps} id="join">
          <h2>{copy.how}</h2>
          <ol>
            {copy.steps.map(({ title, detail }) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className={styles.faq} id="faq">
          <h2>{copy.faqHeading}</h2>
          <div>
            {copy.faq.map(({ question, answer }) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section className={styles.band}>
          <h2><BrandText text={session ? copy.signedInHeading : copy.join} /></h2>
          <LandingActions session={session} />
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
