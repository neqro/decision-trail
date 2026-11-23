import { makeResolver } from "@forge/resolver";
import { kvs as storage } from "@forge/kvs";

// makeResolver avoids the CJS default-export interop error ("is not a constructor") in the Forge bundle.
export const handler = makeResolver({
  getDecisions: async ({ context }) => {
    const key = context?.extension?.issue?.key;
    return { key, decisions: (await storage.get(`decisions:${key}`)) || [] };
  },
});
