import { PortalSelect } from "@/components/ui/select/PortalSelect";
import { VENDOR_ORDER_STATUS_VALUES, type VendorOrder, type VendorOrderStatus } from "@/features/orders/domain/types";
import type { AppStrings } from "@/shared/i18n/types";

import styles from "./orders.module.css";

type OrderStatusUpdateProps = {
  order: Pick<VendorOrder, "status" | "cancelledByRole">;
  isHeld: boolean;
  strings: AppStrings;
  nextStatus: VendorOrderStatus;
  note: string;
  disabled: boolean;
  onStatusChange: (status: VendorOrderStatus) => void;
  onNoteChange: (note: string) => void;
  onSubmit: () => void;
};

export function OrderStatusUpdate({
  order,
  isHeld,
  strings,
  nextStatus,
  note,
  disabled,
  onStatusChange,
  onNoteChange,
  onSubmit,
}: OrderStatusUpdateProps) {
  if (order.status === "cancelled") {
    return (
      <div className={`${styles.areaUpdate} ${styles.alert} ${styles.alertHold}`} role="status">
        {order.cancelledByRole === "buyer"
          ? strings.orders.cancelledByBuyer
          : strings.orders.cancelledNotice}
      </div>
    );
  }
  if (isHeld) return null;

  const statuses = order.status === "delivered"
    ? (["delivered", "cancelled"] as const)
    : VENDOR_ORDER_STATUS_VALUES;
  const statusOptions = statuses.map((status) => ({
    value: status,
    label: strings.orders.statusLabels[status],
  }));

  return (
    <article className={`${styles.panel} ${styles.areaUpdate}`}>
      <div className={styles.detailPanel}>
        <h2 className={styles.sectionTitle}>{strings.orders.updateStatus}</h2>
        <div className={styles.statusForm}>
          <label>
            {strings.orders.updateStatus}
            <PortalSelect
              value={nextStatus}
              options={statusOptions}
              onChange={(value) => onStatusChange(value as VendorOrderStatus)}
              ariaLabel={strings.orders.updateStatus}
            />
          </label>
          <label>
            {strings.orders.statusNote}
            <textarea value={note} onChange={(event) => onNoteChange(event.target.value)} />
          </label>
          <button
            type="button"
            className={styles.btnPrimary}
            disabled={disabled}
            onClick={onSubmit}
          >
            {strings.orders.updateStatus}
          </button>
        </div>
      </div>
    </article>
  );
}
