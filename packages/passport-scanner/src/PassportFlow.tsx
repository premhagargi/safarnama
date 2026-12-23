/** Scan, then check. The app shows this one component and gets a checked passport back. */
import { useCallback, useEffect, useState } from "react";
import { PassportCheck, type CheckedPassport, type PassportCheckProps } from "./PassportCheck";
import { PassportScanner, type PassportScannerProps } from "./PassportScanner";
import { scanner } from "./native";
import type { ScanResult } from "./useScan";

export type PassportFlowProps = Omit<PassportScannerProps, "onDone"> & Pick<PassportCheckProps, "tripEnds" | "bookedName" | "onSave">;

export function PassportFlow({ onSave, tripEnds, bookedName, ...scan }: PassportFlowProps) {
  const [result, setResult] = useState<ScanResult | null>(null);
  const onDone = useCallback((r: ScanResult) => setResult(r), []);

  // Whatever way the guest leaves, no photo stays behind. The app copies or uploads what it needs inside onSave.
  useEffect(() => () => void scanner.discardAllAsync().catch(() => undefined), []);

  const again = () => {
    if (result?.photo) void scanner.discardAsync(result.photo.uri).catch(() => undefined);
    setResult(null);
  };
  if (!result) return <PassportScanner {...scan} onDone={onDone} />;
  return <PassportCheck result={result} traveller={scan.traveller} today={scan.today} tripEnds={tripEnds} bookedName={bookedName} theme={scan.theme} onSave={onSave} onScanAgain={again} onClose={again} />;
}
export type { CheckedPassport };
