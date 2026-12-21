import { getMeOutputSchema } from "@naji/schemas";
import { z } from "zod";

import { defineTool } from "./tool.js";

const NOW_LENGTH = "YYYY-MM-DDTHH:mm".length;

export const getMe = defineTool({
  name: "get_me",
  title: "Get the signed-in user",
  effect: "read",
  description: "Returns the user this connection acts as, the access level, and the current UTC date and time.",
  input: z.object({}),
  output: getMeOutputSchema,
  run: async ({ id, email, name, level }) => ({
    user: { id, email, name },
    level,
    now: new Date().toISOString().slice(0, NOW_LENGTH),
  }),
});
