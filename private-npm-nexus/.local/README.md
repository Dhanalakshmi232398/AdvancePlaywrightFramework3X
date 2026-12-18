# Local Nexus development

The Nexus container's persistent database is stored in the Compose named
volume `nexus-data`. This folder is for local development notes and should not
contain credentials or Nexus database files.

Local registry settings live in ignored `.npmrc` files. The package publisher
maps the `@tta` scope to the hosted repository at
`http://127.0.0.1:4873/repository/tta-npm/`. Consumer projects use the npm
group at `http://127.0.0.1:4873/repository/npm-group/` so they can install
private and public packages. The current local Nexus has `tta-npm` configured;
create the optional `npm-proxy` and `npm-group` repositories in the Nexus UI
before using the consumer registry examples.

To run the local Nexus service from `private-npm-nexus/`:

```powershell
docker compose up -d
docker compose ps
```
