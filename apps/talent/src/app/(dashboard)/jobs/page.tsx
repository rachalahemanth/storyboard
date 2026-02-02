import { Briefcase } from "lucide-react";

export default function JobsPage() {
  return (
    <div className="flex-1 flex items-center justify-center text-muted-foreground">
      <div className="text-center">
        <Briefcase className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p className="text-sm">Select a job to view details</p>
      </div>
    </div>
  );
}
