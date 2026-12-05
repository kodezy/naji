import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";

export function NewTransactionButton({ onClick }: { onClick: () => void }) {
  return (
    <Button onClick={onClick}>
      <Plus />
      New transaction
    </Button>
  );
}
