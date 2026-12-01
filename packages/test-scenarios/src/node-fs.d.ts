/* The project tsconfig sets "types": [], deliberately: nothing in packages/ or
   apps/ runs on node except the build tools, which are .mjs and untyped. One
   test (voice.test.ts rule 4) has to read apps/web/src/app.ts as text to prove
   the app never reads an option label without going through labelFor(), so it
   needs readFileSync. prioritizationFacts.test.ts adds readdirSync for the
   same kind of reason: it proves that NO file in the assessment engine other
   than the two that own it mentions the facts object, and "no file" cannot be
   checked by naming the files. Declaring the two functions they use is
   narrower, and easier to reason about, than pulling @types/node into every
   file.

   honestAnswers.test.ts adds three more, for the same narrow reason: it hashes
   canonical payloads (node:crypto), it can rewrite its own baseline fixture
   when a change is MEANT to move an old payload (writeFileSync), and it reads
   one environment variable to decide whether to (process.env). Declaring the
   three shapes it touches keeps the "types": [] rule intact.

   v0.102.0 adds four, for three tests: build-deployment.test.ts and
   boundedAndConfigured.test.ts skip a block where the file it reads is not
   present, so they ask existsSync; register-scope.test.ts builds a scratch
   configs/ folder to prove a demo deployment never reaches the community
   directory, so it needs mkdtempSync, mkdirSync, tmpdir and join.
*/
declare module "node:fs" {
  export function readFileSync(path: string | URL, encoding: "utf8"): string;
  export function readdirSync(path: string | URL): string[];
  export function writeFileSync(path: string | URL, data: string): void;
  export function existsSync(path: string | URL): boolean;
  export function mkdtempSync(prefix: string): string;
  export function mkdirSync(path: string | URL, options?: { recursive?: boolean }): void;
}
declare module "node:os" {
  export function tmpdir(): string;
}
declare module "node:path" {
  export function join(...parts: string[]): string;
}
declare module "node:crypto" {
  interface Hash {
    update(data: string): Hash;
    digest(encoding: "hex"): string;
  }
  export function createHash(algorithm: "sha256"): Hash;
}
declare const process: { env: Record<string, string | undefined> };
