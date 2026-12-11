// Empaqueta src/*.tsx en un único index.html autocontenido (React + Tailwind por CDN).
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { transformSync } from "esbuild";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = readdirSync(path.join(root, "src")).filter((f) => f.endsWith(".tsx")).sort();
const source = files.map((f) => `// ---- ${f} ----\n` + readFileSync(path.join(root, "src", f), "utf8")).join("\n");
const { code } = transformSync(source, { loader: "tsx", jsx: "transform", jsxFactory: "React.createElement", jsxFragment: "React.Fragment", target: "es2020", legalComments: "none" });
if (code.includes("</script")) throw new Error("El código contiene </script>");
const shell = readFileSync(path.join(root, "tools", "shell.html"), "utf8");
writeFileSync(path.join(root, "index.html"), shell.replace("/*__APP__*/", () => code));
console.log("index.html generado:", (Buffer.byteLength(shell) + Buffer.byteLength(code)) / 1024 | 0, "KB");
