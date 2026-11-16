/**
 * Shared API response helpers for ONE-X-DESTINY route handlers.
 */

import { NextResponse } from "next/server";

export type ApiSuccess<T = unknown> = {
  success: true;
  data: T;
};

export type ApiError = {
  success: false;
  error: string;
  code?: string;
};

export function ok<T>(data: T, status = 200): NextResponse<ApiSuccess<T>> {
  return NextResponse.json({ success: true, data }, { status });
}

export function err(
  message: string,
  status = 400,
  code?: string
): NextResponse<ApiError> {
  return NextResponse.json(
    { success: false, error: message, ...(code ? { code } : {}) },
    { status }
  );
}

export function badRequest(message = "Bad request"): NextResponse<ApiError> {
  return err(message, 400, "BAD_REQUEST");
}

export function unauthorized(message = "Unauthorized"): NextResponse<ApiError> {
  return err(message, 401, "UNAUTHORIZED");
}

export function forbidden(message = "Forbidden"): NextResponse<ApiError> {
  return err(message, 403, "FORBIDDEN");
}

export function notFound(message = "Not found"): NextResponse<ApiError> {
  return err(message, 404, "NOT_FOUND");
}

export function serverError(
  message = "Internal server error"
): NextResponse<ApiError> {
  return err(message, 500, "SERVER_ERROR");
}

/** Generate a padded, sequential-ish booking number */
export function generateBookingNumber(suffix: string): string {
  // OXD-BK-2026-<random 6 digits>
  const year = new Date().getFullYear();
  return `OXD-BK-${year}-${suffix.padStart(6, "0")}`;
}

/** Generate a Scout referral code */
export function generateReferralCode(name: string): string {
  const clean = name.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6);
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `OXD-${clean}-${rand}`;
}
