import { parsePhoneNumberFromString, PhoneNumber } from "libphonenumber-js";

export interface PhoneValidationResult {
  isValid: boolean;
  normalized: string;
  formattedDisplay: string;
  country?: string;
  error?: string;
}

/**
 * Normalizes a phone number to standard E.164 format (e.g. +919876543210).
 * Defaults to India ("IN") for numbers entered without an explicit country code.
 * Seamlessly supports both Indian numbers and international numbers.
 */
export function normalizePhoneNumber(raw: string): PhoneValidationResult {
  if (!raw || typeof raw !== "string") {
    return {
      isValid: false,
      normalized: "",
      formattedDisplay: "",
      error: "Phone number is required.",
    };
  }

  const trimmed = raw.trim();
  const digitsOnly = trimmed.replace(/\D/g, "");

  if (digitsOnly.length < 7) {
    return {
      isValid: false,
      normalized: "",
      formattedDisplay: trimmed,
      error: "Please enter a valid phone number.",
    };
  }

  try {
    // If user provided '+' or a country code, parse globally; otherwise default to "IN"
    let phoneNumber: PhoneNumber | undefined;

    if (trimmed.startsWith("+")) {
      phoneNumber = parsePhoneNumberFromString(trimmed);
    } else {
      // Clean leading zeroes if national format e.g. 09876543210
      const cleaned = trimmed.replace(/^0+/, "");
      phoneNumber = parsePhoneNumberFromString(cleaned, "IN");
    }

    if (phoneNumber && phoneNumber.isValid()) {
      return {
        isValid: true,
        normalized: phoneNumber.number, // e.g. +919876543210 in E.164
        formattedDisplay: phoneNumber.formatInternational(), // e.g. +91 98765 43210
        country: phoneNumber.country,
      };
    }

    // Fallback: If 10 digits without country code, treat as Indian mobile
    if (digitsOnly.length === 10) {
      const fallbackE164 = `+91${digitsOnly}`;
      const fallbackParsed = parsePhoneNumberFromString(fallbackE164);
      if (fallbackParsed && fallbackParsed.isValid()) {
        return {
          isValid: true,
          normalized: fallbackParsed.number,
          formattedDisplay: fallbackParsed.formatInternational(),
          country: "IN",
        };
      }
    }

    return {
      isValid: false,
      normalized: "",
      formattedDisplay: trimmed,
      error: "Please enter a valid phone number with valid country/area code.",
    };
  } catch (err) {
    return {
      isValid: false,
      normalized: "",
      formattedDisplay: trimmed,
      error: "Could not parse phone number.",
    };
  }
}
