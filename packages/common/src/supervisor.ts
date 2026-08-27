import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { EventEmitter } from "node:events";

export interface SupervisorOptions {
  cwd: string;
  command: string;
  args: string[];
  env?: NodeJS.ProcessEnv;
}

export interface SupervisorResult {
  exitCode: number | null;
  stderr: string;
  stdout: string;
}

export class CordisSupervisor extends EventEmitter {
  private child: ChildProcessWithoutNullStreams | null = null;
  private stderrBuf = "";
  private stdoutBuf = "";

  constructor(private readonly opts: SupervisorOptions) {
    super();
  }

  start(): void {
    this.stderrBuf = "";
    this.stdoutBuf = "";
    this.child = spawn(this.opts.command, this.opts.args, {
      cwd: this.opts.cwd,
      env: { ...process.env, ...this.opts.env },
      stdio: ["pipe", "pipe", "pipe"],
    });
    this.child.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      this.stderrBuf += text;
      this.emit("stderr", text);
    });
    this.child.stdout.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      this.stdoutBuf += text;
      this.emit("stdout", text);
    });
    this.child.on("exit", (code) => {
      this.emit("exit", code);
    });
  }

  writeStdin(data: string): void {
    this.child?.stdin.write(data);
  }

  endStdin(): void {
    this.child?.stdin.end();
  }

  kill(signal: NodeJS.Signals = "SIGTERM"): void {
    this.child?.kill(signal);
  }

  async wait(): Promise<SupervisorResult> {
    const child = this.child;
    if (!child) {
      return { exitCode: null, stderr: this.stderrBuf, stdout: this.stdoutBuf };
    }
    const exitCode = await new Promise<number | null>((resolve) => {
      if (child.exitCode !== null) {
        resolve(child.exitCode);
        return;
      }
      child.once("exit", (code) => resolve(code));
    });
    return { exitCode, stderr: this.stderrBuf, stdout: this.stdoutBuf };
  }

  getDiagnostics(): { stderr: string; stdout: string } {
    return { stderr: this.stderrBuf, stdout: this.stdoutBuf };
  }
}
