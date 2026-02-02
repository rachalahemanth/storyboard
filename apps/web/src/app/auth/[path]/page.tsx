"use client";

import { use } from "react";
import { AuthView } from "@daveyplate/better-auth-ui";
import Link from "next/link";
import Image from "next/image";

export default function AuthPage({
    params,
}: {
    params: Promise<{ path: string }>;
}) {
    const { path } = use(params);

    return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
            <div className="w-full max-w-md">
                {/* Logo with title */}
                <Link href="/" className="inline-flex items-center gap-2 ml-3 mb-2">
                    <Image
                        src="/logo.svg"
                        alt="AzntAI"
                        width={32}
                        height={32}
                        priority
                    />
                    <div className="leading-tight">
                        <div className="text-sm font-semibold tracking-wide">AzntAI</div>
                        <div className="text-xs text-muted-foreground">Unified Execution Fabric</div>
                    </div>
                </Link>

                <AuthView path={path} />
            </div>
        </div>
    );
}
