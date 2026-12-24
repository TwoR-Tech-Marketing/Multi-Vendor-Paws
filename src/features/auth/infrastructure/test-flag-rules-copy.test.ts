import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../../../..");

describe("test account flag rules copy", () => {
  const rules = readFileSync(path.join(root, "firestore.rules"), "utf8");

  it("blocks owner and admin writes of the flag on users", () => {
    const start = rules.indexOf("match /users/{uid} {");
    expect(start).toBeGreaterThan(0);
    const body = rules.slice(start, start + 900).replace(/\s+/g, " ");
    expect(body).toContain(
      "allow create: if (isAdmin() && !('isTest' in request.resource.data)) " +
        "|| (isOwner(uid) && userCreateIsPlain());",
    );
    expect(body).toContain(
      "allow update: if (isAdmin() && !request.resource.data.diff(resource.data) .affectedKeys().hasAny(['isTest'])) " +
        "|| (isOwner(uid) && userKeepsPrivileged());",
    );
    expect(body).toContain("allow delete: if isAdmin() && !('isTest' in resource.data);");
    // The helpers list the flag, on create (keys) and on update (affected keys).
    const keeps = rules.slice(rules.indexOf("function userKeepsPrivileged()"));
    expect(keeps.slice(0, keeps.indexOf("\n    }"))).toContain(
      "!n.diff(o).affectedKeys().hasAny([\n          'role', 'isTest',",
    );
    const plain = rules.slice(rules.indexOf("function userCreateIsPlain()"));
    expect(plain.slice(0, plain.indexOf("\n    }"))).toContain(
      "!d.keys().hasAny([\n          'role', 'isTest',",
    );
  });

  it("blocks owner changes of the flag on vendors", () => {
    const start = rules.indexOf("match /vendors/{vendorId} {");
    expect(start).toBeGreaterThan(0);
    const update = rules.slice(start, rules.indexOf("\n    }", start));
    expect(update).toContain("allow update: if isOwner(vendorId) && isVendor()");
    expect(update).toMatch(
      /&& !request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\s*\.hasAny\(\[[^\]]*'isTest'[^\]]*\]\)/,
    );
  });

  it("refuses signup requests that carry the flag", () => {
    const start = rules.indexOf("match /vendor_signup_requests/{requestId} {");
    expect(start).toBeGreaterThan(0);
    const create = rules.slice(start, rules.indexOf(";", start) + 1);
    expect(create.replace(/\/\/.*$/gm, "").replace(/\s+/g, " ")).toContain(
      "allow create: if isSignedIn() && !request.resource.data.keys().hasAny(typedFields()) " +
        "&& legacyVendor(request.auth.uid) && !('isTest' in request.resource.data) " +
        "&& request.resource.data.get('vendorType', null) in [null, '', 'store', 'clinic', 'groomer', 'doctor'];",
    );
  });
});
