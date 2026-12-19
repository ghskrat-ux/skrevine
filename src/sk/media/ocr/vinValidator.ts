/** ISO 3779 VIN validator: 17 chars, no I/O/Q, optional North American check digit verification. */
const VIN_TRANSLITERATION: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
  "0": 0, "1": 1, "2": 2, "3": 3, "4": 4,
  "5": 5, "6": 6, "7": 7, "8": 8, "9": 9,
};

const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

export interface SkVinValidationResult {
  valid: boolean;
  normalized: string;
  checkDigitValid: boolean | null;
  expectedCheckDigit?: string;
  errors: string[];
}

export function skComputeVinCheckDigit(vin17: string): string | null {
  if (vin17.length !== 17) return null;
  let sum = 0;
  for (let i = 0; i < 17; i += 1) {
    const ch = vin17[i];
    const val = VIN_TRANSLITERATION[ch];
    if (val === undefined) return null;
    sum += val * VIN_WEIGHTS[i];
  }
  const rem = sum % 11;
  return rem === 10 ? "X" : String(rem);
}

/**
 * Validates a Vehicle Identification Number (VIN).
 * By default `strictCheckDigit` is false because non-North-American VINs may not follow mod-11.
 */
export function skValidateVin(
  raw: string | null | undefined,
  options: { strictCheckDigit?: boolean; isAr?: boolean } = {}
): SkVinValidationResult {
  const isAr = options.isAr ?? true;
  const normalized = typeof raw === "string"
    ? raw.replace(/[\s-]+/g, "").toUpperCase()
    : "";
  const errors: string[] = [];

  if (normalized.length !== 17) {
    errors.push(
      isAr
        ? `رقم الشاصي (VIN) يجب أن يتكون من 17 خانة (الحالي: ${normalized.length}).`
        : `VIN must be exactly 17 characters (got ${normalized.length}).`
    );
  }

  if (/[IOQ]/.test(normalized)) {
    errors.push(
      isAr
        ? "رقم الشاصي (VIN) لا يمكن أن يحتوي على الأحرف I أو O أو Q."
        : "VIN cannot contain the letters I, O, or Q."
    );
  }

  if (normalized && !/^[A-HJ-NPR-Z0-9]+$/.test(normalized)) {
    errors.push(
      isAr
        ? "رقم الشاصي (VIN) يجب أن يحتوي على أحرف إنجليزية وأرقام فقط."
        : "VIN must contain only alphanumeric ASCII characters."
    );
  }

  let checkDigitValid: boolean | null = null;
  let expectedCheckDigit: string | undefined;

  if (normalized.length === 17 && /^[A-HJ-NPR-Z0-9]{17}$/.test(normalized)) {
    const expected = skComputeVinCheckDigit(normalized);
    if (expected !== null) {
      expectedCheckDigit = expected;
      checkDigitValid = normalized[8] === expected;
      if (!checkDigitValid && options.strictCheckDigit) {
        errors.push(
          isAr
            ? `خانة التحقق (الخانة 9) غير مطابقة. المتوقع: ${expected}.`
            : `Check digit (position 9) mismatch. Expected: ${expected}.`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    normalized,
    checkDigitValid,
    expectedCheckDigit,
    errors,
  };
}
