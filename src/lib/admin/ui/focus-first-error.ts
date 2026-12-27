/**
 * After a submit that failed validation, move focus to the first field that
 * shows an error, so keyboard and screen-reader users land on it. Runs on the
 * next frame, once React has rendered the error state.
 */
export function focusFirstError(root: HTMLElement | null | undefined): void {
  if (!root || typeof window === "undefined") return;
  window.requestAnimationFrame(() => {
    const field = root.querySelector<HTMLElement>('[aria-invalid="true"]');
    field?.focus();
  });
}

/** For a submit event: focus the first invalid field of the form that fired it. */
export function focusFirstErrorIn(event: { currentTarget: EventTarget | null }): void {
  focusFirstError(event.currentTarget instanceof HTMLElement ? event.currentTarget : null);
}
