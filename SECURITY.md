# Security Policy

## Supported versions

Security fixes are provided for the latest released version of RssTube. The `dev` branch contains
work in progress and is not supported for production deployments.

| Version        | Supported |
| -------------- | --------- |
| Latest release | Yes       |
| Older releases | No        |

Before reporting a vulnerability, confirm that it still affects the latest release.

## Reporting a vulnerability

Do not disclose suspected vulnerabilities in a public issue, pull request, or discussion.

Use the **Report a vulnerability** button in the repository's Security tab when it is available. If
private vulnerability reporting is unavailable, open a discussion containing only a request for a
private security contact channel and tag [@tblt-gr](https://github.com/tblt-gr). Do not include any
vulnerability details in that public request.

Include the following information in the private report when possible:

- The affected version or commit
- The deployment method and relevant configuration, with secrets removed
- The vulnerability's impact and the conditions required to exploit it
- Reproduction steps or a minimal proof of concept
- Any suggested mitigation or remediation

You should receive an acknowledgement within seven days. The maintainer will validate the report,
coordinate a fix and release when necessary, and agree on disclosure timing with the reporter.
Please allow a reasonable remediation period before publishing details.

## Scope

Reports about authentication or authorization bypasses, session or 2FA weaknesses, injection,
server-side request abuse, exposure of secrets or private data, and similar security impacts are in
scope.

Regular bugs without a security impact belong in the
[bug report form](https://github.com/tblt-gr/rss-tube/issues/new?template=bug.yml). Vulnerabilities
that only affect unsupported releases and documented risks caused solely by an explicitly unsafe
deployment configuration are out of scope.

When testing, use systems and data you own or have explicit permission to test. Do not perform
denial-of-service testing, access other people's data, degrade shared services, or use social
engineering.
