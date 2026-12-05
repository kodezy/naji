import type { Asset } from "@naji/schemas";
import { useState } from "react";

import { describeCatalogError } from "@/components/catalog/catalog-error";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSetCurrency } from "@/hooks/use-catalog-mutations";

type CurrencyDialogProps = {
  gameId: string;
  assets: Asset[];
  current: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CurrencyDialog({ gameId, assets, current, open, onOpenChange }: CurrencyDialogProps) {
  const setCurrency = useSetCurrency(gameId);
  const [chosen, setChosen] = useState(current ?? "");
  const [error, setError] = useState<string>();

  function change(next: boolean) {
    setError(undefined);
    setChosen(current ?? "");
    onOpenChange(next);
  }

  async function save() {
    try {
      await setCurrency.mutateAsync(chosen);
      change(false);
    } catch (failure) {
      setError(describeCatalogError(failure, "currency"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change currency</DialogTitle>
          <DialogDescription>
            The currency is the asset used as money in this game. It can only change while neither the current nor the
            new asset has transactions.
          </DialogDescription>
        </DialogHeader>
        {assets.length === 0 ? (
          <p className="text-sm text-muted-foreground">Add the currency in the Assets tab first.</p>
        ) : (
          <Select value={chosen} onValueChange={setChosen}>
            <SelectTrigger aria-label="Currency asset" className="w-full">
              <SelectValue placeholder="Choose an asset" />
            </SelectTrigger>
            <SelectContent>
              {assets.map((asset) => (
                <SelectItem key={asset.id} value={asset.id}>
                  {asset.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => change(false)}>
            Cancel
          </Button>
          <Button disabled={!chosen || chosen === current || setCurrency.isPending} onClick={save}>
            Save currency
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
