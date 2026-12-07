import { Badge } from "@/components/ui/badge";
import type { User } from "@/lib/types";

/** Shown to admins looking at someone else's work. */
export function ViewOnlyBadge({ owner }: { owner?: User }) {
  return <Badge variant="muted">View only{owner ? ` · ${owner.email}` : ""}</Badge>;
}
