import { ReviewGrid } from "@/components/ReviewGrid";
import { access } from "@/lib/auth";
import { SignInForm } from "@/components/SignInForm";
import { NoBatch } from "@/lib/review";
import { sections } from "@/lib/types";

export const dynamic = "force-dynamic";

function Message({ children, signIn }: { children: React.ReactNode; signIn?: boolean }) {
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-2xl font-semibold">Photo review</h1>
      <p className="mt-3 text-stone-700">{children}</p>
      {signIn && <SignInForm />}
    </main>
  );
}

export default async function Home() {
  const a = await access();
  if ("error" in a) {
    return a.status === 401 ? <Message signIn>Enter your email and we will send you a link to open this page.</Message> : <Message>This page is not switched on yet.</Message>;
  }
  try {
    const [batch, tenant] = await Promise.all([a.store.loadBatch(), a.store.readTenant()]);
    const secs = sections(batch.photos, tenant.sites).map((s) => ({ ...s, items: s.items.map(({ reasons: _r, ...p }) => p) }));
    return <ReviewGrid sections={secs} sites={tenant.sites} initial={await a.store.readDecisions()} made={batch.made} login={a.login} />;
  } catch (e) {
    if (e instanceof NoBatch) return <Message>{e.message}</Message>;
    console.error("photo review: could not load the photos:", (e as Error).message);
    return (
      <Message>
        The photos could not be loaded just now. Please try again in a minute.
        <span className="mt-3 block text-sm text-stone-500">Details for turph: {(e as Error).message}</span>
      </Message>
    );
  }
}
