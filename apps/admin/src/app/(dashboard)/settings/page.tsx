"use client";

import { SettingsCard } from "@daveyplate/better-auth-ui";

export default function SettingsPage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Manage your account settings</p>
      </div>

      <SettingsCard />
    </div>
  );
}
