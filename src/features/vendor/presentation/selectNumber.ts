export function selectNumber(event: { target: EventTarget | null }) {
  const field = event.target;
  if (field instanceof HTMLInputElement && field.value &&
      (field.type === "number" || ["numeric", "decimal"].includes(field.inputMode))) {
    field.select();
  }
}
