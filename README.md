# @nopini/n8n-nodes-nopini

This is the official n8n community node for [Nopini](https://nopini.com). It lets you use Nopini in your n8n workflows.

Nopini is a customer messaging inbox for WhatsApp, Messenger, Instagram, Telegram, live chat and email, with AI agents that answer your customers.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation and enter `@nopini/n8n-nodes-nopini` as the package name.

### Moving from the Notizy node

Nopini was called Notizy until this release. Workflows that use `@notizy/n8n-nodes-notizy` keep working. To move one, install this package, create a **Nopini API** credential with the same API key, and replace each Notizy node with the Nopini node of the same name.

## Nodes

### Nopini Trigger

Starts a workflow when something happens in Nopini. Pick one or more events:

- **Messages**: received, sent, delivered, read, failed
- **Conversations**: assigned, unassigned, resolved, reopened, AI enabled, AI disabled
- **Contacts**: created, updated, deleted
- **Calls**: started, ended
- **Broadcasts**: completed

Each event is one item with `id`, `event`, `created_at` and `data`. For example, `{{ $json.data.text }}` is the text of a received message.

### Nopini

- **Message**
  - **Get Many**: retrieve the messages of a conversation, or of all of them, newest first.
  - **Reply**: send text, an image, a video, audio or a document in an existing conversation, on any channel. Files come from an earlier node or a public link. On WhatsApp and Telegram, also buttons, a list of options, or a button that opens a link.
  - **Send Template**: send an approved WhatsApp template to a phone number, at any time. The node shows a field for every value the template needs.
- **Conversation**
  - **Assign** and **Unassign**: hand a conversation to a team member, or take it back.
  - **Enable AI** and **Disable AI**: choose whether the AI answers in a conversation.
  - **Resolve** and **Reopen**: close a conversation or open it again.
  - **Add Note**: leave an internal note that only your team sees.
  - **Get** and **Get Many**: retrieve one conversation, or filter by account, contact or status.
- **Contact**
  - **Create or Update**: save a contact by phone number. A contact that already exists is updated.
  - **Get** and **Get Many**: retrieve one contact, or search by name, phone number, email or tag.
  - **Update** and **Delete**: change or delete a contact.
  - **Add Tags** and **Remove Tags**: change a contact's tags and keep the others.
  - **Subscribe** and **Unsubscribe**: choose whether a contact receives broadcasts.
- **Account**
  - **Get Many**: retrieve the connected accounts of every channel. Each account's `id` is the `account_id` used across the Nopini API.

## Credentials

You need a Nopini account and must be an admin of the organization you connect.

1. In the Nopini dashboard, open **Settings > API & Webhooks** and create an API key.
2. In n8n, create a **Nopini API** credential and paste the key.

The key gives full access to your organization, so keep it secret.

## Usage

### Answer a customer's message

1. Add the **Nopini Trigger** node and choose your credential.
2. Keep the event **Message Received**.
3. Click **Execute step** (**Listen for test event** in older n8n versions) and send a message to one of your Nopini accounts.
4. Add the **Nopini** node with the resource **Message** and the operation **Reply**.
5. Set **Conversation ID** to `{{ $json.data.conversation_id }}` and write the text.
6. Activate the workflow.

WhatsApp, Messenger and Instagram only take replies within 24 hours of the contact's last message. After that, use **Send Template** on WhatsApp.

If you also start workflows on **Message Sent**, do not reply in them: every reply would start the workflow again.

### Send a file from an earlier node

1. Add the **Nopini** node with the resource **Message** and the operation **Reply**.
2. Choose the **Message Type**, such as **Document**, and set **File Source** to **Input Data**.
3. Set **Input Data Field Name** to the field that holds the file. Most nodes call it `data`.

Files can be up to 100 MB. WhatsApp limits images to 5 MB, and audio and video to 16 MB. The file is stored at a public link: anyone who has the link can open it.

### Ask a question with buttons

1. Add the **Nopini** node with the resource **Message** and the operation **Reply**.
2. Set **Message Type** to **Buttons** for up to 3 answers, or to **List** for up to 10, and add them.
3. A tap comes back as a received message whose text is the answer, such as "Yes". Handle it in a workflow that starts on **Message Received**.

This works on WhatsApp and Telegram.

### Hand a conversation to your team

1. After the **Nopini Trigger**, add an **If** node that looks for a word in `{{ $json.data.text }}`, such as "refund".
2. Add the **Nopini** node with the resource **Conversation** and the operation **Assign**, and choose the team member. They are notified and the AI stops answering.
3. Add another **Nopini** node with the operation **Add Note** to tell them why.

### Send a WhatsApp template

1. Add the **Nopini** node with the resource **Message** and the operation **Send Template**.
2. Choose the number to send from, enter the contact's phone number with its country code, such as `6281234567890`, and choose a template.
3. Fill in the template's fields. They accept expressions, so you can use data from earlier nodes.

Templates use your Nopini message quota. Carousel templates whose cards have variables and limited-time offers with an end date are not supported yet.

The output has the status `PENDING`: Nopini accepted the message and sends it right after. To follow it, start a workflow on **Message Delivered** or **Message Failed**. When n8n retries a step, the message is still sent only once.

### Save contacts from another app

1. Add the **Nopini** node with the resource **Contact** and the operation **Create or Update**.
2. Set **Phone** to the phone number with its country code, such as `6281234567890`.
3. Under **Additional Fields**, add the name, email, tags and custom fields you want to save.

Fields that are empty are left unchanged, and new tags and custom fields are added to the ones the contact has. Nopini writes custom field names in lowercase with underscores, so `Order Total` becomes `order_total`.

If a workflow starts on **Contact Created** or **Contact Updated**, do not save the same contact in it: every change would start the workflow again.

### How the trigger works

The node creates its own webhook in Nopini when the workflow is activated and removes it when the workflow is deactivated. It only accepts requests signed by Nopini.

Nopini must be able to reach your n8n over the internet, so a local address such as `http://localhost:5678` does not work. On a self-hosted n8n, set [`WEBHOOK_URL`](https://docs.n8n.io/hosting/configuration/configuration-examples/webhook-url/) to its public address.

If you rotate the webhook's signing secret in Nopini, deactivate the workflow and activate it again.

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

- [Nopini API reference](https://api.nopini.com/docs)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
