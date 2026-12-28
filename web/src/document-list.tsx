import { useQuery } from "@tanstack/react-query";
import { fetchDocuments, fileUrl } from "./api.ts";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface DocumentListProps {
  userId: string;
  organisationId: string;
}

export function DocumentList({ userId, organisationId }: DocumentListProps) {
  const documents = useQuery({
    // The user is in the key, so one user never sees the cached list of another.
    queryKey: ["documents", userId, organisationId],
    queryFn: () => fetchDocuments(organisationId),
  });

  if (documents.isPending) return <p className="mt-6 text-gray-600">Loading documents</p>;
  if (documents.isError) {
    return (
      <p role="alert" className="mt-6 text-red-700">
        The documents could not be loaded.
      </p>
    );
  }
  if (documents.data.length === 0) {
    return <p className="mt-6 text-gray-600">This organisation has no documents yet.</p>;
  }

  return (
    <div className="mt-6 overflow-x-auto rounded border border-gray-200">
      <table className="w-full text-left text-sm">
        <thead className="bg-gray-50 text-gray-600">
          <tr>
            <th className="px-4 py-2 font-medium">Name</th>
            <th className="px-4 py-2 font-medium">Size</th>
            <th className="px-4 py-2 font-medium">Uploaded by</th>
            <th className="px-4 py-2 font-medium">Date</th>
          </tr>
        </thead>
        <tbody>
          {documents.data.map((document) => (
            <tr key={document.id} className="border-t border-gray-200">
              <td className="px-4 py-3">
                <a
                  href={fileUrl(organisationId, document.id)}
                  download
                  className="font-medium text-blue-700 underline"
                >
                  {document.name}
                </a>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">{sizeText(document.size)}</td>
              <td className="px-4 py-3 whitespace-nowrap">{document.uploadedBy}</td>
              <td className="px-4 py-3 whitespace-nowrap">
                {dateFormat.format(new Date(document.uploadedAt))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
