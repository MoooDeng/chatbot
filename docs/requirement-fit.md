# Tiffany Chatbot Requirement Fit

## Requirement Summary

Chatbot must be able to:

- Answer customer questions.
- Recommend and sell products.
- Close sales.

Channels:

- LINE OA
- WeChat
- Messenger
- WhatsApp
- Website Chat

## Current Fit

### 1. Answer Customer Questions

Status: covered for prototype.

Current implementation:

- `POST /api/chat`
- Website chat UI in React TypeScript.
- Mock Tiffany knowledge mode via `USE_MOCK_AI=true`.
- Future production path: OpenAI Assistant with File Search RAG.

### 2. Recommend and Sell Products

Status: covered for prototype.

Current implementation:

- Mock catalog supports product recommendation.
- Bot can ask for occasion, budget, and recipient style.
- Mock products:
  - `TFY-RING-001`
  - `TFY-NECK-001`
  - `TFY-BRACE-001`

### 3. Close Sales

Status: partially covered.

Current implementation:

- `POST /api/order`
- Ada STD order tables:
  - `TCNTTfyOrdHD`
  - `TCNTTfyOrdDT`
- Bot can ask for customer name, contact, and delivery details in mock mode.

Remaining:

- Connect chat flow to automatically call `/api/order` from the UI or future channel adapter.
- Add validation for customer phone, address, payment method, and order confirmation.

## Channel Coverage

### Website Chat

Status: covered.

Current implementation:

- React TypeScript frontend.
- Backend API gateway.

### LINE OA, WeChat, Messenger, WhatsApp

Status: not implemented yet.

Recommended architecture:

- Keep `POST /api/chat` as the central agent gateway.
- Add channel adapter routes:
  - `POST /webhooks/line`
  - `POST /webhooks/wechat`
  - `POST /webhooks/messenger`
  - `POST /webhooks/whatsapp`
- Each adapter should normalize channel payloads into:

```json
{
  "channel": "line",
  "customerId": "channel-user-id",
  "message": "customer text",
  "threadId": "mapped-openai-thread-id"
}
```

Then each adapter sends the normalized message to the same chat service.

## Conclusion

The current project is close to the required architecture for a prototype because it already has:

- Agent API gateway.
- Website chat.
- Mock knowledge.
- Product recommendation.
- Sales closing API.
- Ada STD SQL Server tables.

The main remaining gap is omnichannel webhook integration for LINE OA, WeChat, Messenger, and WhatsApp.
