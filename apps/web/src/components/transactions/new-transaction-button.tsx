import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";

export function NewTransactionButton() {
  return (
    <Button>
      <Plus />
      New transaction
    </Button>
  );
}
