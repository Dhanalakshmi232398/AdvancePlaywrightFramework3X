# Private Nexus npm workflow

This diagram summarizes the local/cloud setup and the `@tta/tta-cart-common`
publish and install workflow. The cloud Nexus endpoint must use HTTPS and a
trusted DNS name.

```mermaid
flowchart TD
    A([Start]) --> B{Where will Nexus run?}

    B -->|Local development| C[Docker Compose on developer machine]
    C --> C1[Persistent nexus-data volume]
    C1 --> C2[Loopback only: 127.0.0.1:4873]

    B -->|AWS or DigitalOcean| D[EC2 or Droplet]
    D --> D1[Attach persistent data volume]
    D1 --> D2[Docker Nexus bound to loopback]
    D2 --> D3[DNS + HTTPS reverse proxy]
    D3 --> D4[Firewall: trusted SSH and HTTPS only]

    C2 --> E[Complete Nexus first-run setup]
    D4 --> E

    E --> F[Create npm hosted repository: tta-npm]
    F --> G[Optional: npm proxy for registry.npmjs.org]
    G --> H[Create npm group for consumer installs]
    H --> I[Configure realms, users, and least-privilege permissions]

    I --> J[Edit reusable package source in tta-cart-common]
    J --> K[Update exports and README when public API changes]
    K --> L[Bump package version]
    L --> M[Build: npm run build]
    M --> N[Inspect package: npm pack --dry-run]
    N --> O{Contents and build look correct?}
    O -->|No| J
    O -->|Yes| P[Login to hosted tta-npm URL]
    P --> Q[Verify identity: npm whoami]
    Q --> R{Authentication works?}
    R -->|No| S[Check registry URL, realm, account, and permissions]
    S --> P
    R -->|Yes| T[Publish to hosted tta-npm]
    T --> U[Verify npm publish success]
    U --> V[Check Nexus Browse and npm view version]
    V --> W[Consumer config points to npm-group]
    W --> X[Install/update package and commit lockfile]
    X --> Y([Done])
```

See the [step-by-step guide](./nexus-private-npm-setup-and-publishing-guide.md)
for commands and deployment details.
