import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../../../..");

describe("signup request type profiles rules copy", () => {
  const rules = readFileSync(path.join(root, "firestore.rules"), "utf8");

  it("allows admin reads only for typed signup profiles and their documents", () => {
    expect(rules).toContain(
      [
        "    match /vendor_signup_requests/{requestId}/typeProfiles/{type} {",
        "      allow read: if isAdmin();",
        "      match /documents/{documentId} {",
        "        allow read: if isAdmin();",
        "      }",
        "    }",
      ].join("\n"),
    );
  });
});
