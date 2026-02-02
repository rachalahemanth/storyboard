import { notFound } from "next/navigation";
import { getOrganizationById, getApps, revokeAccess } from "@/actions/admin";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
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
import { ArrowLeft, Users, Package } from "lucide-react";
import Link from "next/link";
import { GrantAccessForm } from "./grant-access-form";
// import { ImpersonateButton } from "./impersonate-button";

export const dynamic = 'force-dynamic';

export default async function OrganizationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const org = await getOrganizationById(id);

  if (!org) {
    notFound();
  }

  const allApps = await getApps();
  const subscribedAppIds = org.subscriptions
    .filter(s => s.status === 'active')
    .map(s => s.appId);
  const availableApps = allApps.filter(a => !subscribedAppIds.includes(a.id));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/organizations">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-bold">{org.name}</h1>
        <p className="text-muted-foreground">{org.slug || 'No slug'}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Members */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Members
            </CardTitle>
            <CardDescription>{org.members.length} member{org.members.length !== 1 ? 's' : ''}</CardDescription>
          </CardHeader>
          <CardContent>
            {org.members.length === 0 ? (
              <p className="text-sm text-muted-foreground">No members</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="w-[80px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {org.members.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell className="font-medium">{member.userName}</TableCell>
                      <TableCell className="text-muted-foreground">{member.userEmail}</TableCell>
                      <TableCell>
                        <Badge variant={member.role === 'OWNER' ? 'default' : 'secondary'}>
                          {member.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {/* <ImpersonateButton
                          userId={member.userId}
                          userName={member.userName}
                        /> */}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Subscriptions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              App Access
            </CardTitle>
            <CardDescription>Apps this organization can access</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {org.subscriptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No app access</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>App</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {org.subscriptions.map((sub) => (
                    <TableRow key={sub.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{sub.appName}</p>
                          <p className="text-xs text-muted-foreground">{sub.appId}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={sub.status === 'active' ? 'default' : 'secondary'}>
                          {sub.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {sub.status === 'active' && (
                          <form action={async () => {
                            "use server";
                            await revokeAccess(sub.id);
                          }}>
                            <Button variant="destructive" size="sm" type="submit">
                              Revoke
                            </Button>
                          </form>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            {/* Grant Access Form */}
            {availableApps.length > 0 && (
              <div className="pt-4 border-t">
                <p className="text-sm font-medium mb-2">Grant Access</p>
                <GrantAccessForm
                  organizationId={org.id}
                  apps={availableApps.map(a => ({ id: a.id, name: a.name }))}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
