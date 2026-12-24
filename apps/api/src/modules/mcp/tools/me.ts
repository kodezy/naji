import { getMeOutputSchema } from "@naji/schemas";
import { z } from "zod";

import { toIsoDateTime } from "../../../shared/date/iso-date.js";
import { defineTool } from "./tool.js";

export const getMe = defineTool({
  name: "get_me",
  title: "Get the logged-in user",
  effect: "read",
  description: "Returns the user this connection acts as, the access level, and the current UTC date and time.",
  input: z.object({}),
  output: getMeOutputSchema,
  run: async ({ id, email, name, level }) => ({
    user: { id, email, name },
    level,
    now: toIsoDateTime(new Date()),
  }),
});
