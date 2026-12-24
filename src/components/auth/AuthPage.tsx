import { Suspense } from "react";

export function AuthPage({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12 sm:px-6">
      <h1 className="font-heading text-3xl text-foreground">{title}</h1>
      {intro && <p className="mt-2 text-sm text-muted-foreground">{intro}</p>}
      <div className="mt-6 rounded-[10px] border border-border bg-card p-6">
        <Suspense>{children}</Suspense>
      </div>
    </div>
  );
}
