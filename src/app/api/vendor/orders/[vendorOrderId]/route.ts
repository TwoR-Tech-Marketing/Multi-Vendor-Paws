import { NextResponse } from "next/server";

import { serializeVendorOrder } from "@/features/orders/application/vendor-order.serializer";
import { updateVendorOrderStatusSchema } from "@/features/orders/domain/schemas";
import {
  assertOrderNotCancelled,
  getVendorOrder,
  OrderCancelledError,
  isValidStatusTransition,
  OrderCancelledByBuyerError,
  OrderDeliveredError,
  updateVendorOrderStatus,
} from "@/features/orders/infrastructure/vendor-orders.admin.repository";
import {
  apiError,
  apiForbidden,
  apiGenericError,
  apiUnauthorized,
} from "@/lib/api/response";
import { storeRestrictedResponse } from "@/lib/api/vendor-message";
import { getActiveVendorApiContext } from "@/lib/auth/require-vendor-api";
import { Strings } from "@/constants/strings";
import { getStrings } from "@/shared/i18n/get-strings";

type RouteContext = {
  params: Promise<{ vendorOrderId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const apiContext = await getActiveVendorApiContext();
  if (!apiContext) return apiUnauthorized();

  try {
    const { vendorOrderId } = await context.params;
    const order = await getVendorOrder(apiContext.vendorId, vendorOrderId);
    if (!order) return apiError(Strings.errors.notFound, 404);

    return NextResponse.json({ order: serializeVendorOrder(order) });
  } catch {
    return apiGenericError();
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const apiContext = await getActiveVendorApiContext();
  if (!apiContext) return apiUnauthorized();

  if (apiContext.session.sessionKind !== "active") {
    return apiForbidden();
  }

  const strings = getStrings(apiContext.session.preferences.language);
  try {
    const { vendorOrderId } = await context.params;
    const payload = updateVendorOrderStatusSchema.parse(await request.json());

    const existing = await getVendorOrder(apiContext.vendorId, vendorOrderId);
    if (!existing) return apiError(strings.errors.notFound, 404);

    assertOrderNotCancelled(existing);

    if (existing.holdState === "held") {
      return apiError(strings.orders.holdBannerMessage, 409);
    }

    if (!isValidStatusTransition(existing.status, payload.status)) {
      if (existing.status === "delivered") throw new OrderDeliveredError();
      return apiError(strings.orders.invalidStatusTransition, 400);
    }

    const order = await updateVendorOrderStatus(
      apiContext.vendorId,
      vendorOrderId,
      apiContext.uid,
      payload,
    );

    if (!order) return apiError(strings.errors.generic, 400);

    return NextResponse.json({ order: serializeVendorOrder(order) });
  } catch (error) {
    if (error instanceof OrderDeliveredError) {
      return apiError(strings.orders.deliveredNotice, 409);
    }
    if (error instanceof OrderCancelledError) {
      const message = error instanceof OrderCancelledByBuyerError
        ? strings.orders.cancelledByBuyer
        : strings.orders.cancelledNotice;
      return apiError(message, 409);
    }
    return storeRestrictedResponse(apiContext.session, error) ?? apiGenericError();
  }
}
