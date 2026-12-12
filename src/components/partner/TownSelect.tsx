import { DISTRICTS } from "@/lib/himachal";

export function TownSelect({ id, name }: { id: string; name: string }) {
  return (
    <select id={id} name={name} required defaultValue="" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
      <option value="" disabled>
        Choose a town
      </option>
      {DISTRICTS.map((d) => (
        <optgroup key={d.district} label={`${d.district} district`}>
          {d.towns.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
