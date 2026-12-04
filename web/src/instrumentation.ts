import type { Instrumentation } from "next";
import { SENTRY_PRIVACY } from "@/lib/reportError";

// Server render and route errors to Sentry. With SENTRY_DSN unset nothing is
// imported. No default integrations: exceptions still carry stack traces, and
// no OpenTelemetry http instrumentation is installed (no tracing, no request data).
const enabled = () => process.env.NEXT_RUNTIME === "nodejs" && !!process.env.SENTRY_DSN;

export async function register(): Promise<void> {
  if (!enabled()) return;
  try {
    await start();
  } catch (error) {
    // Error tracking that cannot start must not take the site down with it.
    console.error("sentry_init_failed", error);
  }
}

async function start(): Promise<void> {
  const Sentry = await import("@sentry/node");
  // No module-loader hooks (they rewrite instrumented modules for tracing we do not use), no host name.
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    release: process.env.NEXT_PUBLIC_RELEASE,
    ...SENTRY_PRIVACY,
    enableRuntimeChannelInjection: false,
    includeServerName: false,
  });
}

export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (!enabled()) return;
  const Sentry = await import("@sentry/node");
  // The route TEMPLATE (/story/[slug]), never request.path: a path can hold a token or a labelling key.
  Sentry.captureException(error, { tags: { route: context.routePath, routeType: context.routeType } });
  // A serverless function freezes after the response; Next awaits this hook.
  await Sentry.flush(2000);
};
