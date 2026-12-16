import { PortalSelect } from "@/components/ui/select/PortalSelect";
import { VENDOR_ORDER_STATUS_VALUES, type VendorOrderStatus } from "@/features/orders/domain/types";
import type { AppStrings } from "@/shared/i18n/types";

import styles from "./orders.module.css";

type OrderStatusUpdateProps = {
  cancelledByBuyer: boolean;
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
  cancelledByBuyer,
  isHeld,
  strings,
  nextStatus,
  note,
  disabled,
  onStatusChange,
  onNoteChange,
  onSubmit,
}: OrderStatusUpdateProps) {
  if (cancelledByBuyer) {
    return (
      <div className={`${styles.areaUpdate} ${styles.alert} ${styles.alertHold}`} role="status">
        {strings.orders.cancelledByBuyer}
      </div>
    );
  }
  if (isHeld) return null;

  const statusOptions = VENDOR_ORDER_STATUS_VALUES.map((status) => ({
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
