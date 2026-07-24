# Tiffany Chatbot Project

Enterprise scaffold for a Tiffany luxury sales chatbot built with React, Node.js, Express, SQL Server 2022, and OpenAI Assistants API with File Search RAG.

## Architecture

```text
tiffany-chatbot-project/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── frontend/
    ├── public/
    ├── src/
    │   ├── assets/
    │   ├── components/
    │   ├── context/
    │   ├── features/
    │   │   └── chat/
    │   ├── hooks/
    │   ├── App.tsx
    │   ├── main.tsx
    │   └── index.css
    ├── .env.example
    ├── package.json
    └── vite.config.ts
```

## Backend Setup

1. Install dependencies:

```bash
cd backend
npm install
```

2. Create `.env` from `.env.example` and fill real credentials:

```bash
cp .env.example .env
```

3. Create the `AdaTiffany` database objects using `backend/src/models/schema.sql`.

4. Seed mock product data using `backend/src/models/seed-mock-data.sql`.

5. Start the API:

```bash
npm run dev
```

The backend exposes:

- `POST /api/chat`: runs the configured Gemini agent and returns `{ threadId, answer }`. The agent can prepare and explicitly confirm an order through trusted backend tools.
- `POST /api/order`: creates an order directly from a product code and customer checkout data. Product name, price, and stock are always loaded from SQL Server.
- `GET /health`: simple health check.

Apply the idempotent database schema and verify the transactional order flow:

```bash
npm run db:schema
npm run verify:order
```

Direct order requests must include an `Idempotency-Key` header (or `IdempotencyKey` body field), customer name, phone, delivery address, payment method, product code, and quantity. Never send a product price from a client.

## OpenAI Assistant RAG Setup

Create an Assistant in OpenAI Platform, enable File Search, upload Tiffany knowledge files, then copy the Assistant ID into `OPENAI_ASSISTANT_ID`.

Recommended instruction pattern:

```text
You are Tiffany's enterprise sales assistant. Answer only from the uploaded Tiffany knowledge files via file_search. If the files do not contain the answer, say the information is not available and offer to connect the customer to a human sales representative. Do not invent prices, policies, product availability, promotions, or warranty details.
```

## Frontend Setup

1. Install dependencies:

```bash
cd frontend
npm install
```

2. Create `.env` from `.env.example`:

```bash
cp .env.example .env
```

3. Start React:

```bash
npm run dev
```

The TypeScript chat UI keeps `threadId` in React state and sends it with every next message so the Assistant can preserve conversation context.

## Security Notes

- Do not commit `.env` files.
- Keep OpenAI API keys and SQL credentials only on the backend.
- SQL writes use parameterized queries through `mssql`.
- Order confirmation revalidates product price and stock, decrements stock in a SQL transaction, and is idempotent.
- New orders have pending payment status. The chatbot does not verify payment.
- CORS is restricted by `CLIENT_ORIGIN`.

## Ada STD Tables

The local `AdaTiffany` database uses Ada-style naming only:

- `TCNMTfyPdt`: Tiffany product master.
- `TCNTTfyChatHD`: chat session/thread header.
- `TCNTTfyChatDT`: chat message detail.
- `TCNTTfyOrdHD`: order header.
- `TCNTTfyOrdDT`: order detail.

## Mock Mode

Set `USE_MOCK_AI=true` in `backend/.env` to run the chatbot without a real OpenAI Assistant or uploaded Tiffany knowledge files.

Mock knowledge is stored in `backend/src/knowledge/tiffany-mock-knowledge.md`, and the mock response logic is in `backend/src/services/mockAssistantService.js`.
Product catalog answers and recommendations read active product data from `AdaTiffany.dbo.TCNMTfyPdt` through `backend/src/models/productModel.js`.

Use `USE_MOCK_AI=false` when the real OpenAI Assistant with File Search is ready.

See `docs/requirement-fit.md` for requirement coverage and remaining omnichannel work.

## Gemini Mode

The backend can use Gemini API instead of OpenAI while keeping the same React chat UI and `/api/chat` endpoint.

Set these values in `backend/.env`:

```env
USE_MOCK_AI=false
AI_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash
```

Gemini responses use active product data from `AdaTiffany.dbo.TCNMTfyPdt` as prompt context, plus mock policy context for delivery, payment, warranty, and returns.
The backend also applies a local scope guard before calling the AI provider, so out-of-scope questions are refused without spending a model request.

To return to no-cost local testing:

```env
USE_MOCK_AI=true
```
