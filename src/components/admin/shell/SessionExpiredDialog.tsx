"use client";

import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { LoginForm, type TeamMember } from "./Login";

/**
 * Shown over the page when the CRM sign-in ends mid-task. The page stays
 * mounted underneath, so a half-written reply, note or refund form is still
 * there after signing in again.
 */
export function SessionExpiredDialog({
  email,
  onSignedIn,
  onSignOut,
  signingOut,
}: {
  email: string;
  onSignedIn: (member: TeamMember) => void;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  return (
    <Modal
      open
      dismissible={false}
      onClose={() => undefined}
      size="sm"
      title="Sign in again to carry on"
      description="Your sign-in ended, so nothing more was saved. Everything on this page is still here."
      footer={
        <Button variant="ghost" size="sm" loading={signingOut} onClick={onSignOut} className="mr-auto">
          Sign out instead
        </Button>
      }
    >
      <LoginForm initialEmail={email} submitLabel="Sign in and continue" onLoginSuccess={onSignedIn} />
    </Modal>
  );
}
