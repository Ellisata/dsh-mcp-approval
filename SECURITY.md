# Security Policy

## Reporting a vulnerability

Please report security vulnerabilities privately through GitHub Security Advisories:

<https://github.com/Ellisata/dsh-mcp-approval/security/advisories/new>

Do **not** open a public issue for a vulnerability. You can expect an initial
response within a few days; please include the affected version, reproduction
steps, and the impact you believe it has.

## Scope

In scope:

- Bypassing the approval gate (a gated tool executes without asking, including
  via pattern matching or name aliases).
- An approval or `exemptPatterns`/`toolOverrides` change affecting calls other
  than intended, or persisting beyond its documented lifecycle.
- Leaking tool arguments into approval prompts, the persisted `reason`, or logs
  beyond the bounded fields documented in the README.
- Unauthenticated access to the `/dsh-mcp-approval/tools` or
  `/dsh-mcp-approval/refresh` routes when the Web host's origin protection is
  relied upon (the plugin itself implements no authentication layer — see the
  README security notes).

Out of scope:

- The approval gate is not a data-privacy control: tools that are exempted or
  allowed run regardless of the data they return.
- Exposing the DSH Web host to untrusted networks.
- Vulnerabilities in DSH itself — report those to the DSH maintainers.

## Supported versions

Only the latest published release receives fixes.
