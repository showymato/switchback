import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Plain GET form, so a search has its own address and works without JavaScript. */
export function SearchBar({ label, defaultValue, children }: { label: string; defaultValue?: string; children?: React.ReactNode }) {
  return (
    <form className="mb-4 flex flex-wrap items-end gap-2">
      <label className="min-w-56 flex-1 text-sm">
        <span className="mb-1.5 block">{label}</span>
        <Input name="q" type="search" defaultValue={defaultValue} maxLength={100} />
      </label>
      {children}
      <Button type="submit" variant="outline">Search</Button>
    </form>
  );
}
