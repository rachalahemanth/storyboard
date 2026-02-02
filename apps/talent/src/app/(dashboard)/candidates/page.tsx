import { Users } from "lucide-react";

export default function CandidatesPage() {
  return (
    <div className="flex-1 flex items-center justify-center text-muted-foreground">
      <div className="text-center">
        <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p className="text-sm">Select a candidate to view details</p>
      </div>
    </div>
  );
}
