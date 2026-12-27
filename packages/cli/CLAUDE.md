# The command line and the package for Node

This is the top: it may use every package, and only scripts and tests may use it.

- `src/commands` has the commands, `src/bin.ts` puts them together. A command reads its options and calls the engine. What a browser could
  need too belongs in the engine.
- Read files only through `src/inputs.ts` and write them only through `src/write.ts`. That is how a command never writes over a file it reads.
- `src/solve.ts` alone decides whether a figure is settled. Without the physics package the command ends with an error and draws nothing.
- `renderPng` needs native code, which is why it is here and not in the engine.
- `src/index.ts` is the public API of `@franzenzenhofer/asanakit`. It hands on the names of the other packages one by one, so a new export
  of the engine that a program in Node needs has to be added here too.
- `README.md` has the table of all commands and options, and `src/commands/readme.test.ts` compares it with the program.
