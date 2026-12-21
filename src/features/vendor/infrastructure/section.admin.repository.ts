import "server-only";
import { getAdminFirestore } from "@/lib/firebase-admin";
import { readSectionDeal } from "@/features/deals/infrastructure/section-deal.admin.repository";
import type { SectionRequest } from "../domain/section-request";
import type { TypeSession } from "../domain/type-session";

export async function readSection(uid: string, session: TypeSession, request: SectionRequest) {
  const db = getAdminFirestore();
  const { serviceType: type, view, revision } = request;
  const [root, owner, pointer] = await db.getAll(
    db.doc("vendors/" + uid),
    db.doc("users/" + uid),
    db.doc("vendorTypeApplicants/" + uid),
  );
  const v = root.data(),
    u = owner.data();
  if (
    v &&
    (v.ownerUid !== uid ||
      u?.vendorId !== uid ||
      u.role !== "vendor" ||
      v.status !== "active" ||
      v.multiTypeEnabled !== true ||
      v.typeRevision !== revision ||
      v.isSuspended ||
      v.isBanned)
  )
    return null;
  if (
    u?.isBanned ||
    u?.is_banned ||
    u?.isSuspended ||
    (u?.accountStatus && u.accountStatus !== "active" && v)
  )
    return null;
  if (view === "categories") {
    let ids: unknown = v?.serviceCategoryIds;
    if (session.typeStatus.other?.status === "pending") {
      const key = pointer.data()?.requests?.other;
      if (!key) return null;
      const ref = db.collection("vendor_signup_requests").doc(key);
      const [application, draft] = await db.getAll(ref, ref.collection("typeProfiles").doc("other"));
      if (
        application.data()?.authUid !== uid ||
        application.data()?.typeStatus?.other?.status !== "pending"
      )
        return null;
      ids = draft.data()?.serviceCategoryIds;
    }
    if (!Array.isArray(ids)) return null;
    const docs = await db.collection("serviceCategories").where("enabled", "==", true).get();
    return docs.docs
      .filter((doc) => ids.includes(doc.id))
      .map((doc) => {
        const { nameEn, nameAr, order } = doc.data();
        return { id: doc.id, nameEn, nameAr, order };
      })
      .sort((a, b) => a.order - b.order);
  }
  if (v?.typeStatus?.[type]?.status !== "approved") return null;
  if (view === "deal") return readSectionDeal(uid, type, session.primaryType);
  const inbox = db.collection("vendorNotifications");
  let query = inbox.where("vendorId", "==", uid).orderBy("createdAt", "desc");
  if (request.cursor) {
    const cursor = await inbox.doc(request.cursor).get();
    if (cursor.data()?.vendorId !== uid) return null;
    query = query.startAfter(cursor);
  }
  const snapshot = await query.limit(51).get();
  const nextCursor = snapshot.size > 50 ? snapshot.docs[49].id : null;
  const items = snapshot.docs.slice(0, 50).flatMap((doc) => {
    const {
      serviceType,
      link,
      params,
      titleFallback,
      bodyFallback,
      isRead,
      createdAt,
      readAt,
      type: event,
    } = doc.data();
    const scopes = [serviceType, link?.serviceType, params?.serviceType].filter((t) => t != null);
    if (scopes.some((t) => t !== type)) return [];
    const account =
      !scopes.length &&
      (["accountStatus", "profile", "documents"].includes(link?.target) ||
        (!link && (event?.startsWith("account_") || event === "payout_recorded")));
    if (!scopes.length && !account && type !== session.primaryType) return [];
    return [
      {
        notificationId: doc.id,
        type: event,
        params,
        titleFallback,
        bodyFallback,
        isRead,
        link,
        createdAt: createdAt?.toDate?.(),
        readAt: readAt?.toDate?.(),
      },
    ];
  });
  return { items, nextCursor, unreadCount: items.filter((item) => !item.isRead).length };
}
