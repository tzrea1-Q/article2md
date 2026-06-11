# Security Policy

## Supported Versions

Security fixes target the latest version on the default branch until formal releases are established.

## Reporting a Vulnerability

Please do not open a public issue for a suspected security problem.

Use GitHub Security Advisories if they are enabled for the repository. If advisories are not available yet, contact the project maintainer privately and include:

- A short description of the issue
- Steps to reproduce
- Impact and affected versions, if known
- Any suggested fix or mitigation

## Scope

Security-sensitive areas include:

- Handling untrusted article URLs and rendered HTML
- Downloading remote images
- Writing archive files to local output paths
- Local UI request handling

`article2md` is not intended to bypass authentication, paywalls, rate limits, anti-abuse systems, or other access controls.
