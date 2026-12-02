# AI provider setup

Architect AI BIM Studio can request a proposed model-command batch from either the OpenAI Responses API or the Anthropic Messages API. The provider call runs on the server; API credentials are read from private environment variables and are never sent to the browser.

## Configure a provider

Copy `.env.example` to `.env` for local development and supply the provider credentials and model identifier:

- `AI_ENABLED=true` explicitly enables the endpoint (default: disabled)
- `AI_PROVIDER=openai` or `AI_PROVIDER=anthropic` selects the default provider
- `OPENAI_API_KEY` and `OPENAI_MODEL` configure the OpenAI Responses API
- `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` configure Anthropic Messages API

The selected provider must have its matching key and model configured. Keep `.env` out of version control. See the provider's current documentation for available model names and account access:
- OpenAI Responses API: https://developers.openai.com/api/docs/guides/function-calling
- Anthropic Messages / tool use: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview

## Approval and model safety

The endpoint never applies commands. It asks the provider for a JSON envelope containing a short explanation and a command array, parses the response, then runs the batch through the same atomic `applyModelTransaction` validation used by manual model batches. It returns only a preview. The editor then shows the proposed element IDs and asks the user to confirm before committing the transaction. Undo remains available.

The model is instructed to preserve existing IDs, use metres and radians, avoid invented references, and return an empty command array where required information is missing. Validation is still a gate, not proof of architectural, structural, accessibility or statutory compliance.

## Deployment warning

This is a self-hosting integration foundation, not a multi-user SaaS security layer. The endpoint is disabled unless `AI_ENABLED=true`, but the current app does not implement user authentication, per-user quotas, persistent server-side rate limiting or project-level authorization. **Do not enable it on a public internet deployment until those controls are added at the application or reverse-proxy layer.** A user request sends the complete current project snapshot (subject to the 700 KB context limit) to the chosen AI provider. Do not submit confidential projects unless your organization has approved that provider and data flow.

Provider responses are limited to 40 commands and 4096 output tokens on the Anthropic path. The application retains a local browser change audit; it is not a server-side tamper-proof audit trail.
