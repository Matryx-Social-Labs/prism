import { PHASE_PRODUCTION_BUILD } from "next/constants";

// At build only a refused connection is "no API" (CI's test build points at
// localhost:8000 with nothing there): the page prerenders without the API and
// fills in at its first refresh. Any other failure at build is the production
// build meeting a live API that answered badly or not at all: it fails the build,
// so the previous deployment and its good pages stay, since a deploy would discard
// them. At request time every failure throws, so ISR keeps the last good copy.
export const building = () => process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;

export const refused = (e: unknown) => {
  const cause = e instanceof Error ? e.cause : undefined;
  return typeof cause === "object" && cause !== null && "code" in cause && cause.code === "ECONNREFUSED";
};

/** `.catch(nullAtBuild)`: null for a build with no API; rethrows anything else. */
export const nullAtBuild = (e: unknown): null => {
  if (building() && refused(e)) return null;
  throw e;
};
