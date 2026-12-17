/** The version of the terms and privacy policy people agree to. Bump it when the text changes. */
export const POLICY_VERSION = "2026-12-17";
export const POLICY_DATE = "17 December 2026";

const env = (v: string | undefined) => v?.trim() || null;

/**
 * Who the business is. Indian e-commerce and data rules require these to be
 * shown; each appears once its variable is set.
 */
export const COMPANY = {
  legalName: env(process.env.NEXT_PUBLIC_COMPANY_LEGAL_NAME),
  address: env(process.env.NEXT_PUBLIC_COMPANY_ADDRESS),
  email: env(process.env.NEXT_PUBLIC_COMPANY_EMAIL),
  phone: env(process.env.NEXT_PUBLIC_COMPANY_PHONE),
  gstin: env(process.env.NEXT_PUBLIC_COMPANY_GSTIN),
  grievanceOfficer: env(process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER),
};
