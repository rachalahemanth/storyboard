/**
 * Connector Manifest
 *
 * Single source of truth for all connector metadata.
 * UI, agents, validation, and sync logic derive from this.
 */

// ============================================
// Field Definition Types
// ============================================

type FieldType = "string" | "number" | "boolean" | "select" | "multiselect" | "secret" | "url" | "json";

interface BaseField {
  key: string;
  label: string;
  description?: string;
  required?: boolean;
  default?: unknown;
  placeholder?: string;
  /** Field group for UI organization */
  group?: string;
}

interface StringField extends BaseField {
  type: "string";
  minLength?: number;
  maxLength?: number;
  pattern?: string; // regex
  default?: string;
}

interface SecretField extends BaseField {
  type: "secret";
  /** Hint for what kind of secret (for UI icons/help) */
  secretType?: "password" | "api_key" | "token" | "private_key";
}

interface NumberField extends BaseField {
  type: "number";
  min?: number;
  max?: number;
  default?: number;
}

interface BooleanField extends BaseField {
  type: "boolean";
  default?: boolean;
}

interface SelectField extends BaseField {
  type: "select";
  options: Array<{ value: string; label: string }>;
  default?: string;
}

interface MultiselectField extends BaseField {
  type: "multiselect";
  options: Array<{ value: string; label: string }>;
  default?: string[];
}

interface UrlField extends BaseField {
  type: "url";
  /** Allowed protocols */
  protocols?: string[];
  default?: string;
}

interface JsonField extends BaseField {
  type: "json";
  /** JSON schema for validation */
  schema?: object;
}

type ConnectionField =
  | StringField
  | SecretField
  | NumberField
  | BooleanField
  | SelectField
  | MultiselectField
  | UrlField
  | JsonField;

// ============================================
// Authentication Types
// ============================================

interface CredentialsAuth {
  type: "credentials";
  fields: ConnectionField[];
}

interface OAuth2Auth {
  type: "oauth2";
  /** OAuth provider identifier */
  provider: string;
  /** Required scopes */
  scopes: string[];
  /** Additional fields beyond OAuth (e.g., workspace ID) */
  additionalFields?: ConnectionField[];
}

interface ApiKeyAuth {
  type: "api_key";
  /** Where to send the key */
  location: "header" | "query" | "body";
  /** Header/query param name */
  paramName: string;
  /** Additional fields */
  additionalFields?: ConnectionField[];
}

interface NoAuth {
  type: "none";
  /** Fields still needed (e.g., base URL) */
  fields?: ConnectionField[];
}

type AuthConfig = CredentialsAuth | OAuth2Auth | ApiKeyAuth | NoAuth;

// ============================================
// Capability Definitions
// ============================================

interface Capabilities {
  /** Can read/query data */
  read: boolean;
  /** Can insert new records */
  insert: boolean;
  /** Can update existing records */
  update: boolean;
  /** Can delete records */
  delete: boolean;
  /** Can introspect schema */
  introspect: boolean;
  /** Supports real-time streaming/subscriptions */
  stream: boolean;
  /** Supports transactions */
  transactions: boolean;
}

// ============================================
// Sync Strategy Definitions
// ============================================

type SyncStrategy = "full" | "incremental" | "cdc";

interface FullSyncConfig {
  strategy: "full";
  /** Estimated time for full sync (helps UI show warnings) */
  estimatedDuration?: "fast" | "medium" | "slow";
}

interface IncrementalSyncConfig {
  strategy: "incremental";
  /** How to track changes */
  tracking: {
    /** Field to use for cursor (e.g., "updated_at") */
    cursorField?: string;
    /** Whether connector auto-detects the field */
    autoDetect?: boolean;
  };
}

interface CdcSyncConfig {
  strategy: "cdc";
  /** CDC mechanism */
  mechanism: "polling" | "webhook" | "database_trigger" | "log_replication";
  /** Webhook configuration if mechanism is webhook */
  webhook?: {
    /** Events this connector can receive */
    events: string[];
    /** Signature verification method */
    verification?: "hmac" | "jwt" | "none";
  };
}

type SyncConfig = FullSyncConfig | IncrementalSyncConfig | CdcSyncConfig;

// ============================================
// Operational Limits
// ============================================

interface OperationalLimits {
  /** Max records per batch operation */
  maxBatchSize?: number;
  /** Requests per second (null = unlimited) */
  rateLimit?: number | null;
  /** Default timeout in ms */
  defaultTimeout?: number;
  /** Max timeout in ms */
  maxTimeout?: number;
  /** Max file size for file-based connectors (bytes) */
  maxFileSize?: number;
  /** Pagination strategy */
  pagination?: {
    type: "offset" | "cursor" | "page" | "none";
    defaultPageSize?: number;
    maxPageSize?: number;
  };
}

// ============================================
// Schema Output Type
// ============================================

type SchemaType = "database" | "api" | "files" | "cloud_storage";

interface SchemaOutput {
  /** What type of schema this connector produces */
  type: SchemaType;
  /** Whether schema is known at config time or requires introspection */
  discovery: "static" | "dynamic";
  /** For file connectors: supported file types */
  supportedFileTypes?: string[];
}

// ============================================
// Connector Manifest Entry
// ============================================

type ConnectorStatus = "stable" | "beta" | "alpha" | "deprecated" | "planned";
type ConnectorCategory = "databases" | "files" | "saas";

interface ConnectorManifestEntry {
  /** Unique identifier (matches DataSourceType) */
  id: string;
  /** Display name */
  name: string;
  /** Short description */
  description: string;
  /** Category for grouping */
  category: ConnectorCategory;
  /** Implementation status */
  status: ConnectorStatus;
  /** Icon identifier (for UI) */
  icon?: string;
  /** Documentation URL */
  docsUrl?: string;

  /** Authentication configuration */
  auth: AuthConfig;

  /** What operations this connector supports */
  capabilities: Capabilities;

  /** Supported sync strategies (ordered by preference) */
  sync: SyncConfig[];

  /** Operational limits and constraints */
  limits: OperationalLimits;

  /** Schema output configuration */
  schema: SchemaOutput;

  /** Feature flags for optional behaviors */
  features?: {
    /** Supports schema editing/DDL */
    schemaEditing?: boolean;
    /** Supports query builder */
    queryBuilder?: boolean;
    /** Supports raw query execution */
    rawQuery?: boolean;
    /** Has lookup/enum resolution */
    lookupResolution?: boolean;
  };
}

// ============================================
// The Manifest
// ============================================

export const CONNECTOR_MANIFEST: Record<string, ConnectorManifestEntry> = {
  // ==========================================
  // DATABASES
  // ==========================================
  postgres: {
    id: "postgres",
    name: "PostgreSQL",
    description: "Connect to PostgreSQL database",
    category: "databases",
    status: "stable",
    icon: "postgres",
    docsUrl: "/docs/connectors/postgres",

    auth: {
      type: "credentials",
      fields: [
        { key: "host", type: "string", label: "Host", required: true, placeholder: "localhost" },
        { key: "port", type: "number", label: "Port", default: 5432, min: 1, max: 65535 },
        { key: "database", type: "string", label: "Database", required: true },
        { key: "user", type: "string", label: "Username", required: true },
        { key: "password", type: "secret", label: "Password", required: true, secretType: "password" },
        {
          key: "ssl",
          type: "select",
          label: "SSL Mode",
          options: [
            { value: "disable", label: "Disabled" },
            { value: "require", label: "Required" },
            { value: "verify-ca", label: "Verify CA" },
            { value: "verify-full", label: "Verify Full" },
          ],
          default: "disable",
        },
      ],
    },

    capabilities: {
      read: true,
      insert: true,
      update: true,
      delete: true,
      introspect: true,
      stream: false,
      transactions: true,
    },

    sync: [
      { strategy: "incremental", tracking: { autoDetect: true, cursorField: "updated_at" } },
      { strategy: "full", estimatedDuration: "medium" },
    ],

    limits: {
      maxBatchSize: 1000,
      rateLimit: null,
      defaultTimeout: 30000,
      maxTimeout: 300000,
      pagination: { type: "offset", defaultPageSize: 100, maxPageSize: 10000 },
    },

    schema: {
      type: "database",
      discovery: "dynamic",
    },

    features: {
      schemaEditing: false,
      queryBuilder: true,
      rawQuery: true,
      lookupResolution: true,
    },
  },

  mysql: {
    id: "mysql",
    name: "MySQL",
    description: "Connect to MySQL database",
    category: "databases",
    status: "planned",
    icon: "mysql",

    auth: {
      type: "credentials",
      fields: [
        { key: "host", type: "string", label: "Host", required: true, placeholder: "localhost" },
        { key: "port", type: "number", label: "Port", default: 3306, min: 1, max: 65535 },
        { key: "database", type: "string", label: "Database", required: true },
        { key: "username", type: "string", label: "Username", required: true },
        { key: "password", type: "secret", label: "Password", required: true, secretType: "password" },
      ],
    },

    capabilities: {
      read: true,
      insert: true,
      update: true,
      delete: true,
      introspect: true,
      stream: false,
      transactions: true,
    },

    sync: [
      { strategy: "incremental", tracking: { autoDetect: true } },
      { strategy: "full", estimatedDuration: "medium" },
    ],

    limits: {
      maxBatchSize: 1000,
      rateLimit: null,
      defaultTimeout: 30000,
      pagination: { type: "offset", defaultPageSize: 100, maxPageSize: 10000 },
    },

    schema: {
      type: "database",
      discovery: "dynamic",
    },
  },

  sqlserver: {
    id: "sqlserver",
    name: "SQL Server",
    description: "Connect to Microsoft SQL Server",
    category: "databases",
    status: "planned",
    icon: "sqlserver",

    auth: {
      type: "credentials",
      fields: [
        { key: "server", type: "string", label: "Server", required: true, placeholder: "localhost\\SQLEXPRESS" },
        { key: "port", type: "number", label: "Port", default: 1433 },
        { key: "database", type: "string", label: "Database", required: true },
        { key: "username", type: "string", label: "Username", required: true },
        { key: "password", type: "secret", label: "Password", required: true, secretType: "password" },
        { key: "encrypt", type: "boolean", label: "Encrypt Connection", default: true },
        { key: "trustServerCertificate", type: "boolean", label: "Trust Server Certificate", default: false },
      ],
    },

    capabilities: {
      read: true,
      insert: true,
      update: true,
      delete: true,
      introspect: true,
      stream: false,
      transactions: true,
    },

    sync: [
      { strategy: "incremental", tracking: { autoDetect: true } },
      { strategy: "full", estimatedDuration: "medium" },
      { strategy: "cdc", mechanism: "database_trigger" }, // SQL Server has built-in CDC
    ],

    limits: {
      maxBatchSize: 1000,
      rateLimit: null,
      defaultTimeout: 30000,
      pagination: { type: "offset", defaultPageSize: 100 },
    },

    schema: {
      type: "database",
      discovery: "dynamic",
    },
  },

  snowflake: {
    id: "snowflake",
    name: "Snowflake",
    description: "Connect to Snowflake data warehouse",
    category: "databases",
    status: "planned",
    icon: "snowflake",

    auth: {
      type: "credentials",
      fields: [
        { key: "account", type: "string", label: "Account", required: true, placeholder: "xy12345.us-east-1" },
        { key: "username", type: "string", label: "Username", required: true },
        { key: "password", type: "secret", label: "Password", required: true, secretType: "password" },
        { key: "warehouse", type: "string", label: "Warehouse", required: true },
        { key: "database", type: "string", label: "Database", required: true },
        { key: "schema", type: "string", label: "Schema", default: "PUBLIC" },
        { key: "role", type: "string", label: "Role", placeholder: "Optional role" },
      ],
    },

    capabilities: {
      read: true,
      insert: true,
      update: true,
      delete: true,
      introspect: true,
      stream: true, // Snowflake Streams
      transactions: true,
    },

    sync: [
      { strategy: "cdc", mechanism: "log_replication" }, // Snowflake Streams
      { strategy: "incremental", tracking: { autoDetect: true } },
      { strategy: "full", estimatedDuration: "slow" },
    ],

    limits: {
      maxBatchSize: 10000,
      rateLimit: null,
      defaultTimeout: 60000,
      maxTimeout: 600000,
      pagination: { type: "offset", defaultPageSize: 1000, maxPageSize: 100000 },
    },

    schema: {
      type: "database",
      discovery: "dynamic",
    },
  },

  // ==========================================
  // FILES & DOCUMENTS
  // ==========================================
  files: {
    id: "files",
    name: "File Upload",
    description: "Upload documents and files (PDF, Word, Excel, CSV)",
    category: "files",
    status: "stable",
    icon: "upload",

    auth: {
      type: "none",
      fields: [
        // applicationId and dataSourceId injected by system
      ],
    },

    capabilities: {
      read: true,
      insert: false, // Files uploaded via separate API
      update: false,
      delete: false, // Deletion via separate API
      introspect: true,
      stream: false,
      transactions: false,
    },

    sync: [
      { strategy: "full", estimatedDuration: "fast" },
    ],

    limits: {
      maxFileSize: 50 * 1024 * 1024, // 50MB
      maxBatchSize: 100,
      defaultTimeout: 60000,
    },

    schema: {
      type: "files",
      discovery: "dynamic",
      supportedFileTypes: [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-powerpoint",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "text/plain",
        "text/csv",
        "text/markdown",
        "application/json",
      ],
    },
  },

  "google-drive": {
    id: "google-drive",
    name: "Google Drive",
    description: "Sync files from Google Drive",
    category: "files",
    status: "stable",
    icon: "google-drive",

    auth: {
      type: "oauth2",
      provider: "google",
      scopes: [
        "https://www.googleapis.com/auth/drive.readonly",
        "https://www.googleapis.com/auth/drive.metadata.readonly",
      ],
      additionalFields: [
        { key: "folderId", type: "string", label: "Folder ID", description: "Specific folder to sync (optional)", placeholder: "Leave empty for entire drive" },
        { key: "credentials", type: "secret", label: "Service Account JSON", description: "Service account credentials JSON (alternative to OAuth)", secretType: "private_key" },
        { key: "accessToken", type: "secret", label: "Access Token", description: "OAuth access token (provided by OAuth flow)", secretType: "token" },
      ],
    },

    capabilities: {
      read: true,
      insert: false,
      update: false,
      delete: false,
      introspect: true,
      stream: false,
      transactions: false,
    },

    sync: [
      { strategy: "incremental", tracking: { cursorField: "modifiedTime" } },
      { strategy: "full", estimatedDuration: "slow" },
      { strategy: "cdc", mechanism: "webhook", webhook: { events: ["change"], verification: "none" } },
    ],

    limits: {
      rateLimit: 10, // Google API quota
      maxBatchSize: 100,
      defaultTimeout: 30000,
      maxFileSize: 100 * 1024 * 1024, // 100MB
      pagination: { type: "cursor", defaultPageSize: 100, maxPageSize: 1000 },
    },

    schema: {
      type: "cloud_storage",
      discovery: "dynamic",
      supportedFileTypes: [
        "application/pdf",
        "application/vnd.google-apps.document",
        "application/vnd.google-apps.spreadsheet",
        "application/vnd.google-apps.presentation",
        "text/plain",
      ],
    },
  },

  s3: {
    id: "s3",
    name: "Amazon S3",
    description: "Connect to AWS S3 or S3-compatible storage",
    category: "files",
    status: "stable",
    icon: "aws-s3",

    auth: {
      type: "credentials",
      fields: [
        { key: "bucket", type: "string", label: "Bucket Name", required: true },
        { key: "region", type: "string", label: "Region", required: true, placeholder: "us-east-1" },
        { key: "accessKeyId", type: "string", label: "Access Key ID", required: true },
        { key: "secretAccessKey", type: "secret", label: "Secret Access Key", required: true, secretType: "api_key" },
        { key: "prefix", type: "string", label: "Prefix", description: "Filter by key prefix", placeholder: "documents/" },
        {
          key: "endpoint",
          type: "url",
          label: "Custom Endpoint",
          description: "For S3-compatible services (R2, MinIO)",
          placeholder: "https://your-endpoint.com",
        },
      ],
    },

    capabilities: {
      read: true,
      insert: false,
      update: false,
      delete: false,
      introspect: true,
      stream: false,
      transactions: false,
    },

    sync: [
      { strategy: "incremental", tracking: { cursorField: "LastModified" } },
      { strategy: "full", estimatedDuration: "medium" },
      { strategy: "cdc", mechanism: "webhook", webhook: { events: ["s3:ObjectCreated:*", "s3:ObjectRemoved:*"], verification: "hmac" } },
    ],

    limits: {
      rateLimit: 100,
      maxBatchSize: 1000,
      defaultTimeout: 30000,
      maxFileSize: 5 * 1024 * 1024 * 1024, // 5GB
      pagination: { type: "cursor", defaultPageSize: 1000, maxPageSize: 1000 },
    },

    schema: {
      type: "cloud_storage",
      discovery: "dynamic",
    },
  },

  sharepoint: {
    id: "sharepoint",
    name: "SharePoint",
    description: "Connect to Microsoft SharePoint",
    category: "files",
    status: "planned",
    icon: "sharepoint",

    auth: {
      type: "oauth2",
      provider: "microsoft",
      scopes: ["Sites.Read.All", "Files.Read.All"],
      additionalFields: [
        { key: "siteUrl", type: "url", label: "Site URL", required: true, placeholder: "https://contoso.sharepoint.com/sites/mysite" },
        { key: "libraryName", type: "string", label: "Library Name", placeholder: "Documents" },
      ],
    },

    capabilities: {
      read: true,
      insert: false,
      update: false,
      delete: false,
      introspect: true,
      stream: false,
      transactions: false,
    },

    sync: [
      { strategy: "incremental", tracking: { cursorField: "lastModifiedDateTime" } },
      { strategy: "full", estimatedDuration: "slow" },
      { strategy: "cdc", mechanism: "webhook", webhook: { events: ["updated", "created", "deleted"], verification: "none" } },
    ],

    limits: {
      rateLimit: 20,
      maxBatchSize: 200,
      defaultTimeout: 30000,
      pagination: { type: "cursor", defaultPageSize: 200, maxPageSize: 5000 },
    },

    schema: {
      type: "cloud_storage",
      discovery: "dynamic",
    },
  },

  documentum: {
    id: "documentum",
    name: "Documentum",
    description: "Connect to OpenText Documentum",
    category: "files",
    status: "planned",
    icon: "documentum",

    auth: {
      type: "credentials",
      fields: [
        { key: "baseUrl", type: "url", label: "REST API URL", required: true },
        { key: "repository", type: "string", label: "Repository", required: true },
        { key: "username", type: "string", label: "Username", required: true },
        { key: "password", type: "secret", label: "Password", required: true, secretType: "password" },
      ],
    },

    capabilities: {
      read: true,
      insert: false,
      update: false,
      delete: false,
      introspect: true,
      stream: false,
      transactions: false,
    },

    sync: [
      { strategy: "incremental", tracking: { cursorField: "r_modify_date" } },
      { strategy: "full", estimatedDuration: "slow" },
    ],

    limits: {
      rateLimit: 10,
      maxBatchSize: 100,
      defaultTimeout: 60000,
      pagination: { type: "offset", defaultPageSize: 100 },
    },

    schema: {
      type: "cloud_storage",
      discovery: "dynamic",
    },
  },

  // ==========================================
  // SAAS APIs
  // ==========================================
  "rest-api": {
    id: "rest-api",
    name: "REST API",
    description: "Connect to any REST API",
    category: "saas",
    status: "stable",
    icon: "api",

    auth: {
      type: "api_key",
      location: "header",
      paramName: "Authorization",
      additionalFields: [
        { key: "baseUrl", type: "url", label: "Base URL", required: true, placeholder: "https://api.example.com" },
        { key: "apiKey", type: "secret", label: "API Key", secretType: "api_key" },
        {
          key: "authType",
          type: "select",
          label: "Auth Type",
          options: [
            { value: "none", label: "None" },
            { value: "bearer", label: "Bearer Token" },
            { value: "basic", label: "Basic Auth" },
            { value: "api_key", label: "API Key Header" },
          ],
          default: "bearer",
        },
        { key: "headers", type: "json", label: "Custom Headers", description: "Additional headers as JSON object" },
        { key: "supportsWrites", type: "boolean", label: "Enable Write Operations", description: "Allow INSERT, UPDATE, DELETE via POST/PUT/DELETE requests", default: false },
      ],
    },

    capabilities: {
      read: true,
      insert: true,
      update: true,
      delete: true,
      introspect: false, // No standard introspection for generic REST
      stream: false,
      transactions: false,
    },

    sync: [
      { strategy: "full", estimatedDuration: "medium" },
      { strategy: "incremental", tracking: { autoDetect: false } }, // User must configure
    ],

    limits: {
      rateLimit: 10, // Conservative default
      maxBatchSize: 100,
      defaultTimeout: 30000,
      pagination: { type: "cursor", defaultPageSize: 100 },
    },

    schema: {
      type: "api",
      discovery: "dynamic",
    },
  },

  graphql: {
    id: "graphql",
    name: "GraphQL",
    description: "Connect to GraphQL APIs",
    category: "saas",
    status: "planned",
    icon: "graphql",

    auth: {
      type: "api_key",
      location: "header",
      paramName: "Authorization",
      additionalFields: [
        { key: "endpoint", type: "url", label: "GraphQL Endpoint", required: true },
        { key: "apiKey", type: "secret", label: "API Key / Token", secretType: "token" },
        { key: "headers", type: "json", label: "Custom Headers" },
      ],
    },

    capabilities: {
      read: true,
      insert: true,
      update: true,
      delete: true,
      introspect: true, // GraphQL has introspection
      stream: true, // Subscriptions
      transactions: false,
    },

    sync: [
      { strategy: "full", estimatedDuration: "medium" },
      { strategy: "cdc", mechanism: "webhook", webhook: { events: ["subscription"], verification: "none" } },
    ],

    limits: {
      rateLimit: 10,
      maxBatchSize: 100,
      defaultTimeout: 30000,
    },

    schema: {
      type: "api",
      discovery: "dynamic",
    },
  },

  greenhouse: {
    id: "greenhouse",
    name: "Greenhouse",
    description: "Connect to Greenhouse ATS",
    category: "saas",
    status: "planned",
    icon: "greenhouse",

    auth: {
      type: "api_key",
      location: "header",
      paramName: "Authorization",
      additionalFields: [
        { key: "apiKey", type: "secret", label: "API Key", required: true, secretType: "api_key", description: "Harvest API key from Greenhouse" },
      ],
    },

    capabilities: {
      read: true,
      insert: false,
      update: false,
      delete: false,
      introspect: true,
      stream: false,
      transactions: false,
    },

    sync: [
      { strategy: "incremental", tracking: { cursorField: "updated_at" } },
      { strategy: "full", estimatedDuration: "medium" },
      { strategy: "cdc", mechanism: "webhook", webhook: { events: ["candidate_hired", "application_updated", "offer_created"], verification: "hmac" } },
    ],

    limits: {
      rateLimit: 50, // Greenhouse limit
      maxBatchSize: 500,
      defaultTimeout: 30000,
      pagination: { type: "page", defaultPageSize: 100, maxPageSize: 500 },
    },

    schema: {
      type: "api",
      discovery: "static", // Known entities: candidates, jobs, applications, etc.
    },
  },

  workday: {
    id: "workday",
    name: "Workday",
    description: "Connect to Workday HCM",
    category: "saas",
    status: "planned",
    icon: "workday",

    auth: {
      type: "oauth2",
      provider: "workday",
      scopes: ["r_basicprofile", "r_organization"],
      additionalFields: [
        { key: "tenant", type: "string", label: "Tenant ID", required: true },
        { key: "apiVersion", type: "string", label: "API Version", default: "v1" },
      ],
    },

    capabilities: {
      read: true,
      insert: false,
      update: false,
      delete: false,
      introspect: true,
      stream: false,
      transactions: false,
    },

    sync: [
      { strategy: "incremental", tracking: { cursorField: "lastModified" } },
      { strategy: "full", estimatedDuration: "slow" },
    ],

    limits: {
      rateLimit: 10,
      maxBatchSize: 100,
      defaultTimeout: 60000,
      pagination: { type: "offset", defaultPageSize: 100 },
    },

    schema: {
      type: "api",
      discovery: "static",
    },
  },

  salesforce: {
    id: "salesforce",
    name: "Salesforce",
    description: "Connect to Salesforce CRM",
    category: "saas",
    status: "planned",
    icon: "salesforce",

    auth: {
      type: "oauth2",
      provider: "salesforce",
      scopes: ["api", "refresh_token"],
      additionalFields: [
        { key: "instanceUrl", type: "url", label: "Instance URL", description: "Auto-populated after OAuth" },
        { key: "sandbox", type: "boolean", label: "Sandbox Environment", default: false },
      ],
    },

    capabilities: {
      read: true,
      insert: true,
      update: true,
      delete: true,
      introspect: true,
      stream: true, // Streaming API / Platform Events
      transactions: false,
    },

    sync: [
      { strategy: "cdc", mechanism: "log_replication" }, // Salesforce Change Data Capture
      { strategy: "incremental", tracking: { cursorField: "SystemModstamp" } },
      { strategy: "full", estimatedDuration: "slow" },
    ],

    limits: {
      rateLimit: 100, // Varies by edition
      maxBatchSize: 200, // Salesforce composite limit
      defaultTimeout: 30000,
      pagination: { type: "cursor", defaultPageSize: 200, maxPageSize: 2000 },
    },

    schema: {
      type: "api",
      discovery: "dynamic", // Salesforce describe calls
    },

    features: {
      queryBuilder: true, // SOQL
      rawQuery: true,
    },
  },
} as const;

// ============================================
// Type Exports
// ============================================

export type ConnectorId = keyof typeof CONNECTOR_MANIFEST;
export type {
  ConnectorManifestEntry,
  ConnectionField,
  AuthConfig,
  Capabilities,
  SyncConfig,
  OperationalLimits,
  SchemaOutput,
  ConnectorStatus,
  ConnectorCategory,
};

// ============================================
// Helper Functions
// ============================================

/** Get all implemented connectors */
export function getImplementedConnectors(): ConnectorManifestEntry[] {
  return Object.values(CONNECTOR_MANIFEST).filter(c => c.status === "stable" || c.status === "beta");
}

/** Get all connectors by category */
export function getConnectorsByCategory(category: ConnectorCategory): ConnectorManifestEntry[] {
  return Object.values(CONNECTOR_MANIFEST).filter(c => c.category === category);
}

/** Get connector by ID */
export function getConnector(id: string): ConnectorManifestEntry | undefined {
  return CONNECTOR_MANIFEST[id as ConnectorId];
}

/** Check if connector supports a sync strategy */
export function supportsSyncStrategy(id: string, strategy: SyncStrategy): boolean {
  const connector = getConnector(id);
  return connector?.sync.some(s => s.strategy === strategy) ?? false;
}

/** Get required auth fields for a connector */
export function getRequiredAuthFields(id: string): ConnectionField[] {
  const connector = getConnector(id);
  if (!connector) return [];

  const auth = connector.auth;
  switch (auth.type) {
    case "credentials":
      return auth.fields.filter(f => f.required);
    case "oauth2":
      return auth.additionalFields?.filter(f => f.required) ?? [];
    case "api_key":
      return auth.additionalFields?.filter(f => f.required) ?? [];
    case "none":
      return auth.fields?.filter(f => f.required) ?? [];
  }
}

/** Validate connection config against manifest */
export function validateConnectionConfig(id: string, config: Record<string, unknown>): { valid: boolean; errors: string[] } {
  const connector = getConnector(id);
  if (!connector) {
    return { valid: false, errors: [`Unknown connector: ${id}`] };
  }

  const errors: string[] = [];
  const requiredFields = getRequiredAuthFields(id);

  for (const field of requiredFields) {
    const value = config[field.key];
    if (value === undefined || value === null || value === "") {
      errors.push(`Missing required field: ${field.label}`);
    }
  }

  return { valid: errors.length === 0, errors };
}
