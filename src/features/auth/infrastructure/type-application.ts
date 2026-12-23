import {
  setPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { ref, uploadBytes } from "firebase/storage";
import { z } from "zod";
import { firebaseAuth, firebaseFunctions, firebaseStorage } from "@/lib/firebase";
import { invokeCallable } from "@/lib/callable";
import { ensureClientAuth } from "@/lib/client-auth";
import type { AppLocale } from "@/shared/preferences/domain/types";
import { documentSchema, typeOptionsSchema } from "../domain/type-application";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";

/**
 * Creates the owner account (with a name) or signs in to an existing one, and
 * sends the confirmation email when it is still needed. A failed email never
 * loses the account: the next step offers to send it again.
 */
export async function verifyOwner(email: string, password: string, locale: AppLocale, name?: string) {
  await setPersistence(firebaseAuth, browserSessionPersistence);
  const { user } = name
    ? await createUserWithEmailAndPassword(firebaseAuth, email, password)
    : await signInWithEmailAndPassword(firebaseAuth, email, password);
  if (name) await updateProfile(user, { displayName: name });
  if (user.emailVerified) return { verified: true, sent: false };
  firebaseAuth.languageCode = locale;
  const sent = await sendEmailVerification(user).then(
    () => true,
    () => false,
  );
  return { verified: false, sent };
}

/** The owner who created an account in this tab but has not applied yet. */
export async function unfinishedOwner() {
  await firebaseAuth.authStateReady();
  const user = firebaseAuth.currentUser;
  return user?.email ? { email: user.email, verified: user.emailVerified } : null;
}

/** The account to confirm. In the portal it always comes from the server session. */
async function currentOwner(portal: boolean) {
  if (portal) await ensureClientAuth();
  const user = firebaseAuth.currentUser;
  if (!user) throw new Error("No signed-in owner.");
  return user;
}

export async function sendOwnerVerification(locale: AppLocale, portal: boolean) {
  const user = await currentOwner(portal);
  firebaseAuth.languageCode = locale;
  await sendEmailVerification(user);
}

/** Asks for the latest state and renews the token, so the server sees it too. */
export async function ownerIsVerified(portal: boolean): Promise<boolean> {
  const user = await currentOwner(portal);
  await user.reload();
  if (!user.emailVerified) return false;
  await user.getIdToken(true);
  return true;
}

export async function verifiedToken() {
  const user = firebaseAuth.currentUser;
  if (!user) throw new Error();
  await user.reload();
  if (!user.emailVerified) throw new Error();
  return user.getIdToken(true);
}

export async function readOptions(existing: boolean) {
  const name = "vendors-listSignupOptions";
  const input = { schemaVersion: 2 };
  const result = existing
    ? await invokeCallable(name, input)
    : (await httpsCallable(firebaseFunctions, name)(input)).data;
  return typeOptionsSchema.parse(result);
}

export async function sendApplication(payload: object, retry: boolean) {
  if ("type" in payload) {
    // The email may have been confirmed in another tab or on a phone.
    const user = await currentOwner(true);
    if (!user.emailVerified) await ownerIsVerified(true);
    return invokeCallable(
      retry ? "vendor_signup-reapplyVendorSignupRequest" : "vendor_signup-requestVendorType",
      payload,
    );
  }
  const token = await verifiedToken();
  const result = await httpsCallable(
    firebaseFunctions,
    "vendor_signup-submitVendorSignupRequest",
  )(payload);
  z.object({ requestId: z.string(), revision: z.int() }).parse(result.data);
  return token;
}

export async function listEvidence(type: VendorType) {
  const data = await invokeCallable("vendor_documents-getMyVendorDocuments", { type });
  return z.object({ documents: z.array(documentSchema) }).parse(data).documents;
}

export async function uploadEvidence(type: VendorType, requirementId: string, file: File) {
  const slot = await invokeCallable("vendor_documents-submitVendorDocument", { type, requirementId });
  const { storagePath, version } = z
    .object({ storagePath: z.string(), version: z.string().uuid() })
    .parse(slot);
  if (
    storagePath !==
    ["vendorTypeEvidence", firebaseAuth.currentUser?.uid, type, requirementId, version].join("/")
  )
    throw new Error();
  await uploadBytes(ref(firebaseStorage, storagePath), file, { contentType: file.type });
}
