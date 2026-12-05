import { redirect } from "next/navigation";
import { editorSession, emailSignInOn } from "./server";
import { SignInForm } from "./SignInForm";

// yoursite/edit: the one address Greg and Kristen need. Signed in: straight to the editing screen. Not yet: the
// email box. With email sign-in off (no CMS_GITHUB_TOKEN), it goes to Keystatic's GitHub sign-in as before.
export async function EditPage({ siteName }: { siteName: string }) {
  if (!emailSignInOn() || (await editorSession())) redirect("/keystatic");
  return (
    <main className="mx-auto w-full max-w-md px-5 py-16">
      <h1 className="text-2xl font-semibold">Edit the {siteName} site</h1>
      <p className="mt-3 text-stone-700">Enter your email and we will send you a link. Tap it to open the editing screen. No password needed.</p>
      <SignInForm />
    </main>
  );
}
