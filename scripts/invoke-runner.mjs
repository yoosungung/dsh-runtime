#!/usr/bin/env node
import { createInterface } from "node:readline";

const rl = createInterface({ input: process.stdin });
rl.once("line", (line) => {
  let input = {};
  try {
    input = JSON.parse(line);
  } catch {
    /* empty */
  }
  const text =
    typeof input === "object" && input !== null && "message" in input
      ? String(input.message)
      : `Echo: ${JSON.stringify(input)}`;
  process.stdout.write(`data: ${JSON.stringify({ text })}\n\n`);
  rl.close();
});
