import { beforeEach, expect, it, vi } from "vitest";
import { uploadEvidence } from "./type-application";

const mocks = vi.hoisted(() => ({ invoke: vi.fn(), upload: vi.fn() }));
vi.mock("@/lib/firebase", () => ({
  firebaseAuth: { currentUser: { uid: "owner" } },
  firebaseStorage: {},
}));
vi.mock("@/lib/callable", () => ({ invokeCallable: mocks.invoke }));
vi.mock("firebase/storage", () => ({
  ref: (_: unknown, path: string) => path,
  uploadBytes: mocks.upload,
}));
const version = "0b1e8f72-2676-42ac-90c9-097351f37f96";
const file = new File(["proof"], "document.pdf", { type: "application/pdf" });
beforeEach(() => vi.clearAllMocks());

it("uploads only to the issued version without submitting a URL", async () => {
  const storagePath = "vendorTypeEvidence/owner/doctor/professional_licence/" + version;
  mocks.invoke.mockResolvedValue({ storagePath, version });
  await uploadEvidence("doctor", "professional_licence", file);
  expect(mocks.invoke).toHaveBeenCalledWith("vendor_documents-submitVendorDocument", {
    type: "doctor",
    requirementId: "professional_licence",
  });
  expect(mocks.upload).toHaveBeenCalledWith(storagePath, file, { contentType: file.type });
});
it.each(["other/doctor/licence", "owner/clinic/licence", "owner/doctor/photo"])(
  "rejects mismatched evidence paths %s",
  async (path) => {
    mocks.invoke.mockResolvedValue({
      storagePath: "vendorTypeEvidence/" + path + "/" + version,
      version,
    });
    await expect(uploadEvidence("doctor", "licence", file)).rejects.toThrow();
    expect(mocks.upload).not.toHaveBeenCalled();
  },
);
