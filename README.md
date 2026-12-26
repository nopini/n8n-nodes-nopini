# @notizy/n8n-nodes-notizy

This is the official n8n community node for [Notizy](https://notizy.id). It lets you use Notizy in your n8n workflows.

Notizy is a customer messaging inbox for WhatsApp, Messenger, Instagram, Telegram, live chat and email, with AI agents that answer your customers.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation and enter `@notizy/n8n-nodes-notizy` as the package name.

## Nodes

### Notizy Trigger

Starts a workflow when something happens in Notizy. Pick one or more events:

- **Messages**: received, sent, delivered, read, failed
- **Conversations**: assigned, unassigned, resolved, reopened, AI enabled, AI disabled
- **Contacts**: created, updated, deleted
- **Calls**: started, ended
- **Broadcasts**: completed

Each event is one item with `id`, `event`, `created_at` and `data`. For example, `{{ $json.data.text }}` is the text of a received message.

### Notizy

- **Account**
  - **Get Many**: retrieve the connected accounts of every channel. Each account's `id` is the `account_id` used across the Notizy API.

## Credentials

You need a Notizy account and must be an admin of the organization you connect.

1. In the Notizy dashboard, open **Settings > API** and create an API key.
2. In n8n, create a **Notizy API** credential and paste the key.

The key gives full access to your organization, so keep it secret.

## Usage

### Start a workflow when a customer writes

1. Add the **Notizy Trigger** node and choose your credential.
2. Keep the event **Message Received**.
3. Click **Listen for test event** and send a message to one of your Notizy accounts.
4. Add the nodes that should follow, then activate the workflow.

The node creates its own webhook in Notizy when the workflow is activated and removes it when the workflow is deactivated. It only accepts requests signed by Notizy.

Notizy must be able to reach your n8n over the internet, so a local address such as `http://localhost:5678` does not work. On a self-hosted n8n, set [`WEBHOOK_URL`](https://docs.n8n.io/hosting/configuration/configuration-examples/webhook-url/) to its public address.

If you rotate the webhook's signing secret in Notizy, deactivate the workflow and activate it again.

## Development

```bash
npm install
npm run dev       # starts n8n in Docker with this node loaded, at http://localhost:5678
npm run lint
npm test
npm run build
```

`npm run release` bumps the version, tags and pushes. The tag starts the [publish workflow](.github/workflows/publish.yml), which publishes to npm with provenance.

## Resources

- [Notizy API reference](https://api.notizy.id/docs)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
