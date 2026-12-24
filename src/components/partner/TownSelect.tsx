import { selectClass } from "@/components/forms/ActionForm";
import { DISTRICTS } from "@/lib/himachal";

export function TownSelect({ id, name, defaultValue = "" }: { id: string; name: string; defaultValue?: string }) {
  return (
    <select id={id} name={name} required defaultValue={defaultValue} className={selectClass}>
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
