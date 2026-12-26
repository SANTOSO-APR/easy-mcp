# Gemini Web, Easy MCP, and Rust Workflow

This guide explains how to use Gemini Web and Google Antigravity as two separate work surfaces, with Easy MCP providing Gemini Web controlled access to a local project. It also documents the Rust/Cargo profile and the optional rust-analyzer tools added to Easy MCP.

## 1. Mental model

Treat Gemini Web and Antigravity as separate quota pools. Easy MCP does not merge or increase quotas. It is a local MCP gateway. Gemini Web sends approved tool calls through an MCP endpoint, and Easy MCP performs those calls inside the workspace jail.

Use Gemini Web for repository understanding, research, planning, documentation, and independent review. Use Antigravity for implementation loops, IDE work, tests, compiler-driven fixes, and longer autonomous coding tasks.

## 2. Install Easy MCP

Requirements are Node.js 18 or newer. On Windows:

```powershell
cd C:\dev\easy-mcp
node easy-mcp.js C:\dev\your-project
```

Open `http://127.0.0.1:9494/`. The dashboard is local-only. Easy MCP can expose a workspace through a Cloudflare tunnel or Tailscale Funnel so a supported web AI connector can reach it.

## 3. Create a safe workspace

1. Select **New Workspace**.
2. Give it a project-specific name.
3. Add only the project directory Gemini needs.
4. Select the matching profile.
5. Keep general Shell disabled initially.
6. Review the MCP tab before copying its link.

Do not expose a broad parent such as `C:\dev` when a single repository is sufficient. Keep raw credentials, private keys, payment documents, OCR output, and sensitive screenshots outside the workspace.

## 4. Connect Gemini Web

1. Open the workspace's **MCP** tab.
2. Select Cloudflare or Tailscale according to your deployment needs.
3. Copy the generated MCP URL.
4. In Gemini Web, open Settings and find the custom MCP, connected apps, or extensions area available to your account.
5. Add the URL and approve the connection in the Easy MCP dashboard.
6. Test with a read-only request:

> List the top-level files in the connected workspace. Do not modify anything.

Custom MCP availability is account- and product-surface-dependent. Easy MCP cannot add a missing Gemini connector UI.

## 5. Configure Antigravity

Open the same project directly in Antigravity. Antigravity does not need Easy MCP for its normal IDE, CLI, or agent workflows. Check its usage panel or run `/usage` or `/quota` to see model quota and reset information.

Use Antigravity for implementation, tests, debugging, and multi-file edit-test-fix loops. Keep Gemini Web connected through Easy MCP for planning and review.

## 6. Rust profile

Select **Rust / Cargo** in the workspace Profiles tab. The profile exposes structured tools without enabling general Shell:

- `cargo_check`
- `cargo_build`
- `cargo_test`
- `cargo_lint`
- `rust_symbols`
- `rust_diagnostics`

Install Rust and rust-analyzer with Rustup on Windows:

```powershell
winget install --id Rustlang.Rustup -e
rustup default stable
rustup component add rust-analyzer
rust-analyzer --version
```

Restart Easy MCP after installation so the server inherits the Cargo bin directory on `PATH`.

### Rust tool examples

```text
Use rust_symbols on src/main.rs. Explain the module structure without editing files.
```

```text
Run rust_diagnostics on the relevant Rust files, then run cargo_check. Report only actionable errors.
```

```text
Implement the approved change, run cargo_check and the relevant cargo_test, and show the final diff.
```

`rust_symbols` uses rust-analyzer document symbols. `rust_diagnostics` collects diagnostics published while rust-analyzer opens the file. The tools validate paths through Easy MCP's workspace jail.

## 7. Quota-efficient workflow

### Phase A — Gemini Web

Use batch reads, project summaries, and Rust symbols to map the repository. Ask for a plan and wait before editing.

```text
Inspect this Rust repository with batch_read and rust_symbols. Identify the smallest files that need changing for the requested feature. Do not edit.
```

### Phase B — Antigravity

Move the approved plan to Antigravity.

```text
Implement the approved plan. Run cargo_check and the relevant tests. Fix failures and summarize the diff.
```

### Phase C — Gemini Web review

Return to Gemini Web for an independent review through Easy MCP.

```text
Review the current Git diff. Check for security issues, missing tests, unnecessary changes, and Rust error-handling problems. Do not modify files.
```

### Efficiency rules

- Keep one project per workspace.
- Use one objective per chat.
- Use `batch_read` for related files.
- Ask for concise output and line ranges.
- Prefer structured Cargo tools over general Shell.
- Reserve Antigravity for implementation and repeated test-fix cycles.
- Check usage independently in both products.

## 8. Security and recovery

Easy MCP has Folder Jail, Secret Guard, Shell controls, audit history, and revert support. Treat a tunnel URL as an access credential. Rotate or revoke access if it is exposed. Review diffs before accepting edits. Keep Shell disabled unless a narrowly scoped preset or profile tool is sufficient.

The Cloudflare URL can change after restart. Tailscale Funnel is appropriate when a stable endpoint is required and Tailscale is installed and authenticated.

## 9. Troubleshooting

### Gemini cannot see the workspace

Check that Easy MCP is running, the MCP URL is current, the workspace contains the intended folder, and the dashboard approval was accepted.

### Rust tools are missing

Select the Rust / Cargo profile, confirm `rust-analyzer --version` works in a new PowerShell window, and restart Easy MCP.

### The launcher exits

Easy MCP may hand control to its persistent server. Confirm that `http://127.0.0.1:9494/` responds and that port 9494 is listening.

### A tool is blocked

Check the active profile, Shell setting, read-only mode, Secret Guard, and workspace path. Do not work around these controls by exposing a broader folder.

## 10. Recommended default

Use Gemini Web plus Easy MCP for thinking, research, planning, repository review, and documentation. Use Antigravity for implementation, testing, and debugging. Use the Rust / Cargo profile for structured Rust operations and rust-analyzer for semantic navigation.
