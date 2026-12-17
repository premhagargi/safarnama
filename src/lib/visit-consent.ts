/** Whether this visitor lets us remember what brought them. Browser only. */
export const VISIT_CHOICE_KEY = "onex.visit-consent";
export const VISIT_CHOICE_EVENT = "onex:visit-choice";
export type VisitChoiceValue = "yes" | "no";

export function readVisitChoice(): VisitChoiceValue | null {
  try {
    const v = localStorage.getItem(VISIT_CHOICE_KEY);
    return v === "yes" || v === "no" ? v : null;
  } catch {
    return null;
  }
}

export function saveVisitChoice(v: VisitChoiceValue) {
  try {
    localStorage.setItem(VISIT_CHOICE_KEY, v);
  } catch {
    /* storage blocked: the choice lasts for this page only */
  }
  window.dispatchEvent(new CustomEvent(VISIT_CHOICE_EVENT, { detail: v }));
}
