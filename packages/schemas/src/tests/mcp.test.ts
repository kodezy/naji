import { describe, expect, it } from "vitest";

import { mcpLevel } from "../mcp.js";

describe("mcpLevel", () => {
  it("returns the highest level present", () => {
    expect(mcpLevel(["mcp:read"])).toBe("read");
    expect(mcpLevel(["mcp:read", "mcp:write"])).toBe("write");
    expect(mcpLevel(["offline_access", "mcp:delete", "mcp:read"])).toBe("delete");
  });

  it("treats a higher scope as covering the lower ones", () => {
    expect(mcpLevel(["mcp:write"])).toBe("write");
    expect(mcpLevel(["mcp:delete"])).toBe("delete");
  });

  it("returns null when no mcp scope is present", () => {
    expect(mcpLevel([])).toBeNull();
    expect(mcpLevel(["openid", "offline_access"])).toBeNull();
  });
});
