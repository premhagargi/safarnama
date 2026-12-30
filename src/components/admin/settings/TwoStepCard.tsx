"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/client-api";
import { formatDate } from "@/lib/admin/ui/format";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { Button } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import { Field, Input } from "@/components/admin/ui/Field";
import { LoadingArea } from "@/components/admin/ui/Spinner";

type Status = { ready: boolean; enabled: boolean; enabledAt: string | null; canStart: boolean };
type Started = { secret: string; uri: string; qr: string };
const KEY = ["admin", "two-step"] as const;

/** Six digits from an authenticator app at every sign-in, so a leaked password alone can't open the CRM. */
export function TwoStepCard() {
  const qc = useQueryClient();
  const status = useQuery({ queryKey: KEY, queryFn: () => api<Status>("/api/admin/auth/totp") });
  const [started, setStarted] = useState<Started | null>(null);
  const [turningOff, setTurningOff] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const call = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await fn();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const reset = () => {
    setStarted(null);
    setTurningOff(false);
    setCode("");
    setProblem(null);
  };

  const start = () => call(async () => setStarted(await api<Started>("/api/admin/auth/totp", { body: { action: "start" } })));
  const confirm = (e: FormEvent) => {
    e.preventDefault();
    void call(async () => {
      await api("/api/admin/auth/totp", { body: { action: "confirm", code } });
      reset();
      await qc.invalidateQueries({ queryKey: KEY });
      toast.success("Two-step sign-in is on");
    });
  };
  const turnOff = (e: FormEvent) => {
    e.preventDefault();
    void call(async () => {
      await api("/api/admin/auth/totp", { method: "DELETE", body: { code } });
      reset();
      await qc.invalidateQueries({ queryKey: KEY });
      toast.success("Two-step sign-in is off");
    });
  };

  const s = status.data;
  const codeField = (
    <Field label="6-digit code from the app" error={problem}>
      {(p) => (
        <Input
          {...p}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
          className="max-w-[10rem] tabular-nums tracking-[0.2em]"
        />
      )}
    </Field>
  );

  return (
    <Card>
      <CardHeader
        title="Two-step sign-in"
        description={
          !s ? "Loading…" : !s.ready ? "Starts once the two-step SQL file has run" : s.enabled ? `On for your login since ${formatDate(s.enabledAt!)}` : "Off for your login"
        }
        action={
          s?.ready && !started && !turningOff ? (
            s.enabled ? (
              <Button size="sm" variant="secondary" onClick={() => setTurningOff(true)}>
                Turn off
              </Button>
            ) : (
              <Button size="sm" variant="primary" loading={busy} disabled={!s.canStart} onClick={() => void start()}>
                Turn on
              </Button>
            )
          ) : null
        }
      />
      {!s ? (
        <CardBody>
          <LoadingArea label="Loading two-step sign-in" className="min-h-16" />
        </CardBody>
      ) : s.ready && !s.enabled && !s.canStart ? (
        <CardBody>
          <Callout tone="warning">Add PII_KEY in Vercel first. The key your app uses is stored encrypted with it.</Callout>
        </CardBody>
      ) : started ? (
        <CardBody>
          <form onSubmit={confirm} className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-start">
            {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made on the server */}
            <img src={started.qr} alt="QR code for your authenticator app" width={176} height={176} className="rounded-lg border border-stone-200 bg-white p-1" />
            <div className="grid gap-3">
              <p className="text-[13px] text-stone-700">
                Scan this with Google Authenticator, Microsoft Authenticator or 1Password. Can&rsquo;t scan? Type this key:{" "}
                <span className="font-mono text-stone-900">{started.secret}</span>
              </p>
              {codeField}
              <div className="flex gap-2">
                <Button type="submit" size="sm" variant="primary" loading={busy}>
                  Confirm and turn on
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={reset}>
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        </CardBody>
      ) : turningOff ? (
        <CardBody>
          <form onSubmit={turnOff} className="grid gap-3">
            <p className="text-[13px] text-stone-700">Enter a current code to turn it off. Lost your phone? Ask the owner to turn it off for you.</p>
            {codeField}
            <div className="flex gap-2">
              <Button type="submit" size="sm" variant="danger" loading={busy}>
                Turn off
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={reset}>
                Cancel
              </Button>
            </div>
          </form>
        </CardBody>
      ) : problem ? (
        <CardBody>
          <Callout tone="danger">{problem}</Callout>
        </CardBody>
      ) : null}
    </Card>
  );
}
