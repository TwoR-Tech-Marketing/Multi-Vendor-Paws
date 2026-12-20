import styles from "./auth.module.css";

export function invalidProps(field: string, message?: string) {
  return message ? { "aria-invalid": true, "aria-describedby": field + "-error" } : {};
}

export function SignupFieldError({ field, message }: { field: string; message?: string }) {
  return message ? (
    <span id={field + "-error"} role="alert" className={styles.fieldError}>{message}</span>
  ) : null;
}
