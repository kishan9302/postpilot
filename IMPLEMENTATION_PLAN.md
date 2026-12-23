# PostPilot rollout

1. Preserve SSR, campaign UI and existing customer rows. Audit schema compatibility and remove direct client state writes.
2. Implement locked transitions, version checks, bounded generation, isolated n8n draft output and stale recovery.
3. Bind private Telegram chats and LinkedIn OAuth identities to customers. Add explicit approval and guarded dispatch.
4. Add scheduling, polling, history and draft actions. Verify with isolated PostgreSQL and mocked HTTP.
5. Compare production schema and grants, stage migration and credential bindings, then run consented staging checks before deployment.
