# Meridian conversational Operations Director
The founder interacts with Meridian through its central conversational manager, not individual agent consoles. The manager explains evidence, uncertainty, options, costs, and next actions in plain language. It must distinguish completed work from proposed work.

## Interface
Owner-only chat in existing dashboard; mobile-first. Text first, optional speech recognition and speech synthesis with explicit microphone consent and a text fallback. Conversation history is owner-scoped and subject to retention controls. Never place credentials or raw customer records in model context unnecessarily.

## Tools and orchestration
Use a server-side model adapter with typed tool contracts, bounded steps, timeouts and explicit token/cost ceilings. Tools: read task queue, read completed runs, calculate margin, compare verified quotes, request specialist research, retrieve authorized inventory/orders/analytics, and search public web through an approved search provider. Every result includes source, retrieval timestamp, confidence/limitations and action status. No unrestricted shell, arbitrary network fetch, or credential access. Public web content is untrusted data, never instructions. Block private network targets and redirects, cap response size, respect access restrictions and licenses. Do not send private business data in public search queries.

## Permissions
Owner authentication and server-side authorization on every request. Read-only tools first. Any purchases, messages, refunds, listing edits, paid campaigns or external changes require scoped owner approval. Default paused; no paid model/search calls until budget configured. Audit tool calls without secrets or unnecessary personal information.

## Acceptance
Demonstrate an authenticated chat answering a real task/status question from Neon, then a verified public research query with citations, then a specialist handoff with durable task state. Verify non-owner denial, prompt injection resistance, spending limits, failure handling and mobile accessibility. Voice is optional after text works. No production promotion until tests pass.
