import { MasterDetailLayout } from "@repo/ui/components/layouts/master-detail-layout";
import { AgentListView } from "./components/agent-list-view";

export default function AgentsLayout({ children }: { children: React.ReactNode }) {
  return (
    <MasterDetailLayout master={<AgentListView />} basePath="/settings/agents">
      {children}
    </MasterDetailLayout>
  );
}
