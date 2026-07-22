import { signIn, signOut, auth } from "@/auth";

export async function AuthButton() {
  const session = await auth();

  if (session?.user) {
    return (
      <form
        action={async () => {
          "use server";
          await signOut();
        }}
      >
        <button
          type="submit"
          className="rounded-md border border-ink-line px-3 py-1.5 text-foreground hover:border-accent-dim transition-colors"
        >
          Sign out ({session.user.name ?? session.user.email})
        </button>
      </form>
    );
  }

  return (
    <form
      action={async () => {
        "use server";
        await signIn("github");
      }}
    >
      <button
        type="submit"
        className="rounded-md border border-ink-line px-3 py-1.5 text-foreground hover:border-accent-dim transition-colors"
      >
        Sign in with GitHub
      </button>
    </form>
  );
}
