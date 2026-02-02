"use client";

import { SettingsHeader } from "../components/settings-header";
import { ScrollArea } from "@repo/ui/components/ui/scroll-area";
import {
  OrganizationMembersCard,
  OrganizationInvitationsCard,
} from "@daveyplate/better-auth-ui";

export default function MembersPage() {
  return (
    <div className="flex flex-col h-full min-w-0">
      <SettingsHeader />

      <ScrollArea className="flex-1 min-w-0">
        <div className="px-4 py-4 space-y-6 max-w-2xl">
          <OrganizationMembersCard />
          <OrganizationInvitationsCard />
        </div>
      </ScrollArea>
    </div>
  );
}
