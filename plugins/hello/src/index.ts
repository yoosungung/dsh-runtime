import type { Context } from "@deepseek-ai/cordis";
import Schema from "@deepseek-ai/schemastery";

export interface HelloConfig {
  greeting: string;
}

export const Config = Schema.object({
  greeting: Schema.string().default("Hello"),
});

export const disposeHooks = new Set<() => void>();

export function apply(ctx: Context, config: HelloConfig) {
  const hook = () => {
    disposeHooks.delete(hook);
  };
  disposeHooks.add(hook);
  ctx.on("dispose", hook);

  const message = `${config.greeting}, Cordis!`;
  if (process.env.HELLO_PLUGIN_LOG !== "0") {
    console.error(`[hello-plugin] loaded: ${message}`);
  }
  return { message };
}

export function resolveGreeting(config: HelloConfig): string {
  const envFallback = process.env.HELLO_GREETING;
  return envFallback ?? config.greeting;
}
