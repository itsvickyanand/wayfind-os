import { LinkButton } from "@/components/ui";

export default function DeniedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-100 text-center">
      <div className="text-5xl font-bold text-brand">403</div>
      <p className="text-zinc-600">
        You don&apos;t have permission to access this area.
      </p>
      <LinkButton href="/dashboard">Back to Dashboard</LinkButton>
    </div>
  );
}
