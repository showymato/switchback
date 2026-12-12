"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TownSelect } from "./TownSelect";
import { createPickupLocationAction } from "@/server/actions/partner";
import type { ActionResult } from "@/server/actions/auth";

const initialState: ActionResult | null = null;

export function NewPickupLocationForm() {
  const [state, formAction, pending] = useActionState(createPickupLocationAction, initialState);
  const router = useRouter();

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="loc-name">Location name</Label>
        <Input id="loc-name" name="name" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="loc-town">Town</Label>
        <TownSelect id="loc-town" name="town" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="loc-area">Area</Label>
        <Input id="loc-area" name="area" required placeholder="e.g. Mall Road" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="loc-address">Address</Label>
        <Input id="loc-address" name="addressLine" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="loc-open">Opens</Label>
        <Input id="loc-open" name="openingTime" type="time" defaultValue="08:00" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="loc-close">Closes</Label>
        <Input id="loc-close" name="closingTime" type="time" defaultValue="20:00" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="loc-lat">Latitude (optional)</Label>
        <Input id="loc-lat" name="latitude" inputMode="decimal" placeholder="32.2437" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="loc-lng">Longitude (optional)</Label>
        <Input id="loc-lng" name="longitude" inputMode="decimal" placeholder="77.1889" />
      </div>
      <p className="text-xs text-muted-foreground sm:col-span-2">
        Coordinates put your counter on the GOibex Radar map. In Google Maps, long-press your counter and copy the
        two numbers. Without them, your vehicles still appear in the list but not on the map.
      </p>
      {state && !state.ok && <p className="text-sm text-destructive sm:col-span-2">{state.error}</p>}
      <div className="sm:col-span-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving..." : "Add location"}
        </Button>
      </div>
    </form>
  );
}
