import type { Organisation, User } from "./api.ts";

interface NavbarProps {
  user: User;
  organisation: Organisation;
  onSwitch: (organisationId: string) => void;
}

export function Navbar({ user, organisation, onSwitch }: NavbarProps) {
  return (
    <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-gray-200 bg-white px-4 py-3">
      <span className="font-semibold">Client documents</span>
      <label className="flex items-center gap-2 text-sm">
        <span className="text-gray-600">Organisation</span>
        <select
          value={organisation.id}
          onChange={(event) => onSwitch(event.target.value)}
          className="rounded border border-gray-400 bg-white px-2 py-1 font-medium"
        >
          {user.organisations.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-900 capitalize">
        {organisation.role}
      </span>
      <span className="ml-auto flex items-center gap-2 text-sm">
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-full bg-gray-200 font-medium"
        >
          {user.name.at(-1)}
        </span>
        {user.name}
      </span>
    </nav>
  );
}
