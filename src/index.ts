#!/usr/bin/env node

const args = process.argv.slice(2);

// No subcommand or explicit 'tui' → launch TUI
if (args.length === 0 || args[0] === 'tui') {
  const { startTUI } = await import('./tui/index.js');
  startTUI();
} else {
  const { buildCli } = await import('./cli.js');
  const program = buildCli();
  program.parse(process.argv);
}
