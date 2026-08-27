export function apply(ctx, config) {
  ctx.on("dispose", () => {});
  return { message: `${config?.greeting ?? "Hello"}, world!` };
}
