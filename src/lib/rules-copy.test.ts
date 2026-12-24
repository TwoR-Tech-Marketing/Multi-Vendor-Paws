import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

it("matches PANEL vendor root read permissions", () => {
  const rules = readFileSync(path.join(root, "firestore.rules"), "utf8");
  expect(rules).toContain(
    [
      "    match /vendors/{vendorId} {",
      "      // Test stores require a test buyer. A converted multi-type root",
      "      // is private to its owner and admins; buyers get it from Cloud Functions.",
      "      // Only admins list vendors: no buyer or vendor app queries this collection.",
      "      allow get: if resource == null",
      "        || isOwner(vendorId) || isAdmin()",
      "        || (isSignedIn() && resource.data.get('ownerUid', '') == request.auth.uid)",
      "        || (resource.data.get('multiTypeEnabled', false) == false",
      "          && (!resource.data.get('isTest', false) || testBuyer()));",
      "      allow list: if isAdmin();",
    ].join("\n"),
  );
});

describe("vendor order rules", () => {
  it("blocks updates to cancelled orders for vendors and admins", () => {
    const rules = readFileSync(path.join(root, "firestore.rules"), "utf8");
    const block = rules.split("match /vendorOrders/{vendorOrderId} {")[1].split("match /")[0];
    for (const actor of ["isVendor()", "isAdmin()"]) {
      expect(block.replace(/\s+/g, " ")).toContain(
        `(${actor} && resource.data.status != 'cancelled'`,
      );
    }
  });
});

describe("points rules and index repo copies", () => {
  const rules = readFileSync(path.join(root, "firestore.rules"), "utf8");

  it("denies every client write and lets only admins read", () => {
    for (const line of [
      "match /pointsLedger/{id}   { allow read: if isAdmin(); allow write: if false; }",
      "match /pointsBalances/{id} { allow read: if isAdmin(); allow write: if false; }",
      "match /pointsConfig/{id}   { allow read: if isAdmin(); allow write: if false; }",
    ]) {
      expect(rules).toContain(line);
    }
    // No other rule mentions the points collections.
    expect(rules.match(/points(Ledger|Balances|Config)/g)).toHaveLength(3);
  });

  it("has every points ledger index", () => {
    const indexes = JSON.parse(readFileSync(path.join(root, "firestore.indexes.json"), "utf8")) as {
      indexes: { collectionGroup: string; fields: { fieldPath: string; order?: string }[] }[];
    };
    const keys = new Set(
      indexes.indexes.map(
        (i) => `${i.collectionGroup}|${i.fields.map((f) => `${f.fieldPath}:${f.order}`).join(",")}`,
      ),
    );
    const A = "ASCENDING";
    const D = "DESCENDING";
    for (const key of [
      `pointsLedger|type:${A},open:${A},expiresAt:${A}`,
      `pointsLedger|uid:${A},counted:${A},createdAt:${D}`,
      `pointsLedger|uid:${A},open:${A},expiresAt:${A}`,
    ]) {
      expect(keys.has(key), key).toBe(true);
    }
  });
});

describe("payments rules and index repo copies", () => {
  const rules = readFileSync(path.join(root, "firestore.rules"), "utf8");

  it("lets only an admin read a payment and denies writes", () => {
    expect(rules).toContain(
      "match /payments/{id} { allow read: if isAdmin(); allow write: if false; }",
    );
    expect(rules).toContain("match /refundProofs/{id} { allow read, write: if false; }");
  });

  it("keeps the other payment collections, order holds and payment method copies admin read only", () => {
    for (const line of [
      "match /paymentInvoices/{id}      { allow read: if isAdmin(); allow write: if false; }",
      "match /paymentWebhookEvents/{id} { allow read: if isAdmin(); allow write: if false; }",
      "match /paymentsConfig/{id}       { allow read: if isAdmin(); allow write: if false; }",
      "match /orderHolds/{id}           { allow read: if isAdmin(); allow write: if false; }",
      "match /orderPaymentMethods/{id}  { allow read: if isAdmin(); allow write: if false; }",
    ]) {
      expect(rules).toContain(line);
    }
    expect(rules.match(/match \/(payments|paymentInvoices|paymentWebhookEvents|paymentsConfig|orderHolds|orderPaymentMethods)\//g)).toHaveLength(6);
  });

  it("has every payment and hold sweep index", () => {
    const indexes = JSON.parse(readFileSync(path.join(root, "firestore.indexes.json"), "utf8")) as {
      indexes: { collectionGroup: string; queryScope: string; fields: { fieldPath: string; order?: string }[] }[];
    };
    const keys = new Set(
      indexes.indexes.map(
        (i) =>
          `${i.collectionGroup}|${i.queryScope}|${i.fields.map((f) => `${f.fieldPath}:${f.order}`).join(",")}`,
      ),
    );
    const A = "ASCENDING";
    const D = "DESCENDING";
    for (const key of [
      `payments|COLLECTION|state:${A},holdExpiresAt:${A}`,
      `payments|COLLECTION|state:${A},updatedAt:${A}`,
      `payments|COLLECTION|buyerUid:${A},createdAt:${D}`,
      `orderHolds|COLLECTION|state:${A},holdExpiresAt:${A}`,
      `appointments|COLLECTION|status:${A},holdExpiresAt:${A}`,
    ]) {
      expect(keys.has(key), key).toBe(true);
    }
  });
});

describe("account deletion, payment check and maps rules and index repo copies", () => {
  const rules = readFileSync(path.join(root, "firestore.rules"), "utf8");

  it("lets only an admin or the owner read a deletion request and denies writes", () => {
    expect(rules).toContain(
      [
        "    match /accountDeletionRequests/{id} {",
        "      allow read: if isAdmin() || (isSignedIn() && resource.data.uid == request.auth.uid);",
        "      allow write: if false;",
        "    }",
      ].join("\n"),
    );
  });

  it("keeps the deletion switch, payment checks and maps collections admin read only", () => {
    for (const line of [
      "match /accountDeletionConfig/{id} { allow read: if isAdmin(); allow write: if false; }",
      "match /legacyPaymentChecks/{id}  { allow read: if isAdmin(); allow write: if false; }",
      "match /mapsConfig/{id}           { allow read: if isAdmin(); allow write: if false; }",
      "match /mapsRateLimits/{id}       { allow read: if isAdmin(); allow write: if false; }",
    ]) {
      expect(rules).toContain(line);
    }
    expect(
      rules.match(/match \/(accountDeletionRequests|accountDeletionConfig|legacyPaymentChecks|mapsConfig|mapsRateLimits)\//g),
    ).toHaveLength(5);
  });

  it("has the deletion queue, ended consultations and open vendor orders indexes", () => {
    const indexes = JSON.parse(readFileSync(path.join(root, "firestore.indexes.json"), "utf8")) as {
      indexes: { collectionGroup: string; queryScope: string; fields: { fieldPath: string; order?: string }[] }[];
    };
    const keys = new Set(
      indexes.indexes.map(
        (i) =>
          `${i.collectionGroup}|${i.queryScope}|${i.fields.map((f) => `${f.fieldPath}:${f.order}`).join(",")}`,
      ),
    );
    const A = "ASCENDING";
    const D = "DESCENDING";
    for (const key of [
      `accountDeletionRequests|COLLECTION|status:${A},createdAt:${D}`,
      `accountDeletionRequests|COLLECTION|uid:${A},createdAt:${D}`,
      `telehealthSessions|COLLECTION|status:${A},endedAt:${D}`,
      `vendorOrders|COLLECTION|vendorId:${A},status:${A}`,
    ]) {
      expect(keys.has(key), key).toBe(true);
    }
  });
});

describe("storage rules: per-account buyer upload folders", () => {
  const rules = readFileSync(path.join(root, "storage.rules"), "utf8");
  const folders = ["pet_profiles", "pet_verification", "pet_vaccines", "pet_media", "id_images"];

  it("lets only the account write its own folder, under the 50 MB ceiling", () => {
    expect(rules).toContain("return request.auth != null && request.auth.uid == uid;");
    expect(rules).toContain("return isAccount(uid) && request.resource.size < 50 * 1024 * 1024;");
    for (const folder of folders) {
      const block = rules.slice(rules.indexOf(`match /${folder}/{uid}/{rest=**} {`));
      expect(block.length, folder).toBeLessThan(rules.length);
      expect(block.split("\n    }")[0]).toContain("allow write: if accountWrite(uid);");
    }
  });

  it("keeps pet photos and media public to get, the other folders to the account and admins", () => {
    for (const folder of ["pet_profiles", "pet_media"]) {
      expect(rules).toContain(
        [
          `    match /${folder}/{uid}/{rest=**} {`,
          "      allow get: if true;",
          "      allow list: if isAccount(uid) || isStorageAdmin();",
          "      allow write: if accountWrite(uid);",
          "    }",
        ].join("\n"),
      );
    }
    for (const folder of ["pet_verification", "pet_vaccines", "id_images"]) {
      expect(rules).toContain(
        [
          `    match /${folder}/{uid}/{rest=**} {`,
          "      allow read: if isAccount(uid) || isStorageAdmin();",
          "      allow write: if accountWrite(uid);",
          "    }",
        ].join("\n"),
      );
    }
  });

  it("keeps old flat id_images files signed-in only and the guarded folders out of the catch-all", () => {
    expect(rules).toContain(
      [
        "    match /id_images/{file} {",
        "      allow read: if request.auth != null;",
        "      allow write: if sharedWrite();",
        "    }",
      ].join("\n"),
    );
    // The catch-all skips every guarded folder, id_images included.
    expect(rules).toContain("match /{topFolder}/{allPaths=**} {");
    expect(rules).toContain("allow read: if !(topFolder in guardedFolders());");
    expect(rules).toContain("&& !(topFolder in guardedFolders())");
    const guarded = rules.slice(rules.indexOf("function guardedFolders()"));
    for (const folder of [...folders, "vendors", "vendor_documents", "telehealth"]) {
      expect(guarded.slice(0, guarded.indexOf("]")), folder).toContain(`'${folder}'`);
    }
  });
});

describe("saved addresses rules copy", () => {
  it("matches the PANEL canonical users/{uid}/addresses block", () => {
    const block = (file: string) => {
      const text = readFileSync(file, "utf8");
      const start = text.indexOf("      match /addresses/{addressId} {");
      const end = text.indexOf("\n      }\n", start);
      expect(start).toBeGreaterThan(-1);
      return text.slice(start, end);
    };
    const local = block(path.join(root, "firestore.rules"));
    expect(local).toContain("addressId.matches('^a[0-9]$')");
    expect(local).toContain("allow read, delete: if isOwner(uid);");
    const panel = path.join(root, "../tinderpaws_panel/emulator-rules/firestore.rules");
    if (existsSync(panel)) expect(local).toBe(block(panel));
  });
});

it("matches both rules files byte for byte with PANEL", ({ skip }) => {
  // WEB is a sibling of PANEL or a worktree under local/wt/.
  const panel = [
    path.join(root, "../tinderpaws_panel"),
    path.join(root, "../../../tinderpaws_panel"),
  ].find((dir) => existsSync(dir));
  if (!panel) return skip("PANEL checkout is absent (standalone WEB build on CI or Vercel)");

  for (const name of ["firestore.rules", "storage.rules"]) {
    const local = readFileSync(path.join(root, name));
    const canonical = readFileSync(path.join(panel, "emulator-rules", name));
    expect(local, name).toEqual(canonical);
  }
});
