import Resolver from "@forge/resolver";
import { storage } from "@forge/api";
const resolver = new Resolver();
resolver.define("getDecisions", async ({ context }) => {
  const key = context?.extension?.issue?.key;
  return { key, decisions: (await storage.get(`decisions:${key}`)) || [] };
});
export const handler = resolver.getDefinitions();
