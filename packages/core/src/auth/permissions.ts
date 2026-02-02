import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from 'better-auth/plugins/organization/access';

/**
 * Permission statements for the application
 *
 * Format: { resource: [actions] }
 * These define all possible permissions that can be assigned to roles.
 *
 * Note: We extend defaultStatements but override some to add "read" action
 * since we need read-only access for certain roles.
 */
const statement = {
    // Override organization with read action included
    organization: ["read", "update", "delete"],

    // Override member with read action included
    member: ["read", "create", "update", "delete"],

    // Keep invitation from defaults
    invitation: defaultStatements.invitation,

    // Application resources
    apps: ["view", "create", "update", "delete", "publish"],

    // Workflow resources
    workflows: ["view", "execute", "approve", "reject"],

    // Data source resources
    data: ["view", "create", "update", "delete"],

    // AI capabilities resources
    capabilities: ["view", "create", "update", "delete"],

    // Access control resources (for managing roles)
    ac: ["read", "create", "update", "delete"],
} as const;

export const ac = createAccessControl(statement);

/**
 * Default system roles
 * These are the base roles that come with every organization.
 * Organizations can create additional custom roles via Dynamic Access Control.
 */
export const member = ac.newRole({
    // Basic read access
    organization: ["read"],
    member: ["read"],
    apps: ["view"],
    workflows: ["view", "execute"],
    data: ["view"],
    capabilities: ["view"],
    ac: ["read"],
});

export const admin = ac.newRole({
    // Organization management
    organization: ["read", "update"],
    member: ["read", "create", "delete"],
    invitation: ["create", "cancel"],

    // Full app management
    apps: ["view", "create", "update", "publish"],
    workflows: ["view", "execute", "approve"],
    data: ["view", "create", "update"],
    capabilities: ["view", "create", "update"],

    // Can view roles but not create/modify
    ac: ["read"],
});

export const owner = ac.newRole({
    // Full organization control
    organization: ["read", "update", "delete"],
    member: ["read", "create", "update", "delete"],
    invitation: ["create", "cancel"],

    // Full app management
    apps: ["view", "create", "update", "delete", "publish"],
    workflows: ["view", "execute", "approve", "reject"],
    data: ["view", "create", "update", "delete"],
    capabilities: ["view", "create", "update", "delete"],

    // Full access control management
    ac: ["read", "create", "update", "delete"],
});

// Export statement for reference in UI
export { statement };

/**
 * Permission resource labels for UI rendering
 */
export const PERMISSION_LABELS: Record<string, { label: string; actions: Record<string, string> }> = {
    organization: {
        label: "Organization",
        actions: {
            read: "View organization details",
            update: "Update organization settings",
            delete: "Delete organization",
        },
    },
    member: {
        label: "Members",
        actions: {
            read: "View members",
            create: "Add members",
            update: "Update member roles",
            delete: "Remove members",
        },
    },
    invitation: {
        label: "Invitations",
        actions: {
            create: "Send invitations",
            cancel: "Cancel invitations",
        },
    },
    apps: {
        label: "Applications",
        actions: {
            view: "View applications",
            create: "Create applications",
            update: "Update applications",
            delete: "Delete applications",
            publish: "Publish applications",
        },
    },
    workflows: {
        label: "Workflows",
        actions: {
            view: "View workflows",
            execute: "Execute workflows",
            approve: "Approve workflow actions",
            reject: "Reject workflow actions",
        },
    },
    data: {
        label: "Data Sources",
        actions: {
            view: "View data sources",
            create: "Create data sources",
            update: "Update data sources",
            delete: "Delete data sources",
        },
    },
    capabilities: {
        label: "Capabilities",
        actions: {
            view: "View capabilities",
            create: "Create capabilities",
            update: "Update capabilities",
            delete: "Delete capabilities",
        },
    },
    ac: {
        label: "Access Control",
        actions: {
            read: "View roles",
            create: "Create roles",
            update: "Update roles",
            delete: "Delete roles",
        },
    },
};
