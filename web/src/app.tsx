import { useQuery } from "@tanstack/react-query";

async function fetchHealth(): Promise<{ status: string }> {
  const response = await fetch("/api/health");
  if (!response.ok) throw new Error(`The server answered ${response.status}`);
  return response.json();
}

export function App() {
  const health = useQuery({ queryKey: ["health"], queryFn: fetchHealth });

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Client documents</h1>
      <p className="mt-2 text-gray-600">
        Server:{" "}
        {health.isPending ? "checking" : health.isError ? "not reachable" : health.data.status}
      </p>
    </main>
  );
}
