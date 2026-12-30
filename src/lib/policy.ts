/** The version of the terms and privacy policy people agree to. Bump it when the text changes. */
export const POLICY_VERSION = "2026-12-30.2";
export const POLICY_DATE = "30 December 2026";

import { officeAddress, supportPhone } from "@/lib/site";

const env = (v: string | undefined) => v?.trim() || null;

/**
 * Who the business is. Indian e-commerce and data rules require these to be
 * shown. Address and phone default to the office (lib/site.ts); the rest
 * appear once their variable is set.
 */
export const COMPANY = {
  legalName: env(process.env.NEXT_PUBLIC_COMPANY_LEGAL_NAME),
  address: officeAddress(),
  email: env(process.env.NEXT_PUBLIC_COMPANY_EMAIL),
  phone: env(process.env.NEXT_PUBLIC_COMPANY_PHONE) ?? supportPhone().display,
  gstin: env(process.env.NEXT_PUBLIC_COMPANY_GSTIN),
  grievanceOfficer: env(process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER),
};
