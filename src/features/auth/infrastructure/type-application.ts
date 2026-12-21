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
import { documentSchema, typeOptionsSchema } from "../domain/type-application";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";

export async function verifyOwner(email: string, password: string, name?: string) {
  await setPersistence(firebaseAuth, browserSessionPersistence);
  const { user } = name
    ? await createUserWithEmailAndPassword(firebaseAuth, email, password)
    : await signInWithEmailAndPassword(firebaseAuth, email, password);
  if (name) await updateProfile(user, { displayName: name });
  if (!user.emailVerified) await sendEmailVerification(user);
  return user.emailVerified;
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
