import { getApps, toggleAppActive } from "@/actions/admin";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@repo/ui/components/ui/card";

export const dynamic = 'force-dynamic';
import { Button } from "@repo/ui/components/ui/button";
import { Badge } from "@repo/ui/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/ui/table";
import { Package, Check, X } from "lucide-react";
import { CreateAppForm } from "./create-app-form";
import { revalidatePath } from "next/cache";

export default async function AppsPage() {
  const apps = await getApps();

  async function handleToggle(appId: string, isActive: boolean) {
    "use server";
    await toggleAppActive(appId, isActive);
    revalidatePath("/apps");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Apps</h1>
          <p className="text-muted-foreground">Manage SaaS applications</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create App */}
        <Card>
          <CardHeader>
            <CardTitle>Add App</CardTitle>
            <CardDescription>Create a new SaaS application</CardDescription>
          </CardHeader>
          <CardContent>
            <CreateAppForm />
          </CardContent>
        </Card>

        {/* Apps List */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>All Apps</CardTitle>
            <CardDescription>
              {apps.length} app{apps.length !== 1 ? 's' : ''} available
            </CardDescription>
          </CardHeader>
          <CardContent>
            {apps.length === 0 ? (
              <div className="text-center py-8">
                <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No apps yet</p>
                <p className="text-sm text-muted-foreground">Create your first app to get started</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>App</TableHead>
                    <TableHead>ID</TableHead>
                    <TableHead>Subscriptions</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {apps.map((app) => (
                    <TableRow key={app.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{app.name}</p>
                          {app.description && (
                            <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                              {app.description}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                          {app.id}
                        </code>
                      </TableCell>
                      <TableCell>{app.subscriptionCount} active</TableCell>
                      <TableCell>
                        <Badge variant={app.isActive ? 'default' : 'secondary'}>
                          {app.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <form action={handleToggle.bind(null, app.id, !app.isActive)}>
                          <Button
                            variant="ghost"
                            size="sm"
                            type="submit"
                          >
                            {app.isActive ? (
                              <X className="h-4 w-4 text-destructive" />
                            ) : (
                              <Check className="h-4 w-4 text-green-600" />
                            )}
                          </Button>
                        </form>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
