import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fetchMe, type User } from "./api.ts";
import { DemoBanner } from "./demo-banner.tsx";
import { DocumentList } from "./document-list.tsx";
import { Navbar } from "./navbar.tsx";
import { UploadForm } from "./upload-form.tsx";

const ROLE_TEXT = {
  uploader: "You can view this organisation's documents and upload new ones.",
  viewer: "You can view this organisation's documents, but you cannot upload.",
};

function Workspace({ user }: { user: User }) {
  const [organisationId, setOrganisationId] = useState(user.organisations[0]?.id);
  const organisation = user.organisations.find(({ id }) => id === organisationId);

  if (!organisation) return <p className="p-8">You do not belong to an organisation yet.</p>;

  return (
    <>
      <Navbar user={user} organisation={organisation} onSwitch={setOrganisationId} />
      <div className="flex-1 overflow-y-auto">
        <main className="mx-auto max-w-3xl p-8">
          <h1 className="text-2xl font-semibold">{organisation.name}</h1>
          <p className="mt-2 text-gray-600">{ROLE_TEXT[organisation.role]}</p>
          {organisation.role === "uploader" && (
            <UploadForm key={organisation.id} organisationId={organisation.id} />
          )}
          <DocumentList userId={user.id} organisationId={organisation.id} />
        </main>
      </div>
    </>
  );
}

export function App() {
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe });

  return (
    <div className="flex h-dvh flex-col">
      <DemoBanner currentUserId={me.data?.id} />
      {me.isError && <p className="p-8 text-red-700">The page could not load your account.</p>}
      {me.data === null && (
        <p className="p-8 text-gray-600">Choose a user in the banner to start.</p>
      )}
      {/* The key starts a new workspace for each user, so no choice of the last user remains. */}
      {me.data && <Workspace key={me.data.id} user={me.data} />}
    </div>
  );
}
