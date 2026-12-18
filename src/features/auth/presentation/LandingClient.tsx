"use client";

import Link from "next/link";

import { Routes } from "@/constants/routes";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import { LandingHeader } from "./LandingHeader";
import { LandingFooter } from "./LandingFooter";
import { ToolIcon } from "./landing-icons";
import { PortalPreview } from "./PortalPreview";
import { BrandText } from "./BrandText";
import { publicPalette } from "./publicPalette";
import styles from "./landing.module.css";

export function LandingClient() {
  const { landing: copy, auth } = useStrings();

  return (
    <div className={styles.page} style={publicPalette}>
      <LandingHeader />
      <main>
        <section className={styles.hero}>
          <div>
            <h1>{copy.headline}</h1>
            <p><BrandText text={copy.lead} /></p>
            <div className={styles.actions}>
              <Link className={styles.primary} href={Routes.auth.register}>{copy.partner}</Link>
              <Link className={styles.secondary} href={Routes.auth.login}>{auth.signIn}</Link>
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
          <h2><BrandText text={copy.join} /></h2>
          <Link className={styles.primary} href={Routes.auth.register}>{copy.partner}</Link>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
