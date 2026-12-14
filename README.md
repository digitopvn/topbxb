# TOPBXB

An open-source project for small teams to manage customers, projects and everyday work through AI assistants.

**Status — planning.** This repository has no runnable release or hosted service yet.

## First workflows

- Invite teammates and organize them into teams.
- Connect customers to projects, assign tasks and subtasks, and follow deadlines.
- Ask for a progress report in English or Vietnamese and get a summary the requester can access.

## Design goals

The primary interface will be a remote Model Context Protocol (MCP) server. The API and CLI will use the same operations and permissions. Each organization will own its data. The planned deployment targets are Cloudflare Workers with D1 and R2, and a self-hosted Docker container.

## License

[Apache License 2.0](LICENSE)
