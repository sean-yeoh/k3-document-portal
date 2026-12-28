import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchDemoUsers, signInAs, type User } from "./api.ts";

const rolesOf = (user: User) => user.organisations.map((o) => `${o.name}: ${o.role}`).join(", ");

export function DemoBanner({ currentUserId }: { currentUserId: string | undefined }) {
  const queryClient = useQueryClient();
  const users = useQuery({ queryKey: ["demo-users"], queryFn: fetchDemoUsers });
  const signIn = useMutation({
    mutationFn: signInAs,
    onSuccess: () => queryClient.resetQueries({ queryKey: ["me"] }),
  });

  return (
    <aside
      aria-label="Demo sign-in"
      className="flex flex-wrap items-center gap-2 bg-slate-900 px-4 py-2 text-sm text-white"
    >
      <span className="mr-2 font-medium text-amber-300">Demo: sign in as</span>
      {users.data?.map((user) => (
        <button
          key={user.id}
          type="button"
          aria-pressed={user.id === currentUserId}
          disabled={signIn.isPending}
          onClick={() => signIn.mutate(user.id)}
          className="cursor-pointer rounded px-3 py-1 text-left ring-1 ring-slate-600 hover:bg-slate-700 aria-pressed:bg-white aria-pressed:text-slate-900"
        >
          <span className="font-medium">{user.name}</span>{" "}
          <span className="hidden text-xs opacity-75 sm:inline">({rolesOf(user)})</span>
        </button>
      ))}
      {(users.isError || signIn.isError) && (
        <span role="alert" className="text-red-300">
          The demo sign-in failed. Check that the server is running.
        </span>
      )}
    </aside>
  );
}
