import { useQueryClient } from "@tanstack/react-query";
import { useState, type SubmitEvent } from "react";
import { uploadDocument } from "./api.ts";

interface Upload {
  id: string;
  name: string;
  state: "uploading" | "succeeded" | "failed";
  reason?: string;
}

const STATE_TEXT = { uploading: "Uploading", succeeded: "Uploaded", failed: "Failed" };
const STATE_COLOUR = {
  uploading: "text-gray-600",
  succeeded: "text-green-700",
  failed: "text-red-700",
};

export function UploadForm({ organisationId }: { organisationId: string }) {
  const queryClient = useQueryClient();
  const [uploads, setUploads] = useState<Upload[]>([]);

  const finish = (id: string, result: Pick<Upload, "state" | "reason">) =>
    setUploads((all) =>
      all.map((upload) => (upload.id === id ? { ...upload, ...result } : upload)),
    );

  const upload = async (id: string, file: File) => {
    try {
      await uploadDocument(organisationId, file);
    } catch (error) {
      finish(id, { state: "failed", reason: error instanceof Error ? error.message : undefined });
      return;
    }
    finish(id, { state: "succeeded" });
    void queryClient.invalidateQueries({ queryKey: ["documents"] });
  };

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const files = new FormData(form).getAll("files").filter((file) => file instanceof File);
    const added = files.map((file) => ({ id: crypto.randomUUID(), file }));
    form.reset();
    setUploads(added.map(({ id, file }) => ({ id, name: file.name, state: "uploading" })));
    for (const { id, file } of added) await upload(id, file);
  };

  const busy = uploads.some(({ state }) => state === "uploading");

  return (
    <section aria-label="Upload" className="mt-6 rounded border border-gray-200 p-4">
      <form onSubmit={submit} className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          name="files"
          aria-label="Files to upload"
          multiple
          required
          accept=".pdf,.docx,.xlsx,.csv,.jpg,.jpeg,.png"
          className="text-sm file:mr-3 file:cursor-pointer file:rounded file:border file:border-gray-400 file:bg-white file:px-3 file:py-1"
        />
        <button
          type="submit"
          disabled={busy}
          className="cursor-pointer rounded bg-blue-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-800 disabled:cursor-default disabled:opacity-50"
        >
          Upload
        </button>
      </form>
      <p className="mt-2 text-xs text-gray-600">
        PDF, DOCX, XLSX, CSV, JPEG or PNG, up to 10 MB each.
      </p>
      <ul aria-live="polite" className="text-sm">
        {uploads.map(({ id, name, state, reason }) => (
          <li key={id} className="mt-2">
            <span className={`font-medium ${STATE_COLOUR[state]}`}>{STATE_TEXT[state]}</span>:{" "}
            {name}
            {reason && <span className="text-gray-600"> ({reason})</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
