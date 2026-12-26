# MCP Integration

Twiggy Genie exposes an authenticated **Streamable HTTP Model Context Protocol (MCP)** endpoint:

```text
http://localhost:8000/mcp
```

It allows compatible MCP clients to interact with Twiggy Genie's restaurant discovery, menu, cart, and order-management capabilities through server-side tools.

## 1. Start the MCP Server

From the `backend/` directory:

1. Install the backend requirements.
2. Configure `DATABASE_URL` and a stable, secure `JWT_SECRET` in your environment.
3. Apply database migrations:

   ```bash
   alembic upgrade head
   ```

4. Start the FastAPI server:

   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```

The MCP endpoint is now available at `http://localhost:8000/mcp`.

## 2. Evaluation Tokens (Local Testing Only)

Twiggy Genie provides an evaluation-token endpoint for isolated local testing. It is disabled by default.

To enable it, set the following environment variable before starting the backend:

```env
ENABLE_EVAL_TOKEN=true
```

Request an evaluation token:

```bash
curl -X POST http://localhost:8000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

**Security notice:** Never enable evaluation-token generation on a public or production deployment. Normal users should authenticate through:

- `POST /api/auth/register`
- `POST /api/auth/login`

These endpoints provide the JWT credentials required for authenticated REST and MCP access.

## 3. Connect an MCP Client

All MCP clients must connect using the Streamable HTTP transport and provide a valid authorization header:

```http
Authorization: Bearer <JWT>
```

### MCP Inspector

Run the inspector:

```bash
npx @modelcontextprotocol/inspector
```

Configure the connection:

- Transport: Streamable HTTP
- URL: `http://localhost:8000/mcp`
- Authorization header: `Bearer <JWT>`

### Cursor

Configure a Streamable HTTP MCP server in Cursor's MCP settings. Set the server URL to `http://localhost:8000/mcp` and provide the authorization header using the configuration format supported by your installed Cursor version.

### Claude Desktop

Use a supported remote Streamable HTTP MCP server configuration. If your installed Claude Desktop version requires a bridge, configure the `mcp-remote` bridge to connect to the endpoint.

Refer to the respective client documentation for version-specific configuration details.

## 4. Available MCP Tools

Twiggy Genie exposes eight tools:

| Tool | Description |
|---|---|
| `search_restaurants` | Discover restaurants using supported search criteria. |
| `get_menu` | Retrieve a restaurant's menu. |
| `add_to_cart` | Set a dish's cart quantity; quantity `0` removes the item. |
| `view_cart` | View the authenticated user's current cart. |
| `preview_order` | Preview an order, using the default saved address when available. |
| `place_order` | Place an order after the required confirmation checks. |
| `track_order` | Retrieve order status and tracking information. |
| `cancel_order` | Request cancellation of an eligible order. |

## 5. Authentication and Order Safety

- Every MCP request requires a valid, non-revoked user JWT.
- Authentication is shared across REST API and MCP requests.
- Logging out revokes the associated token, preventing further authenticated requests using that token.
- MCP tool approval should remain enabled in connected clients, especially for `place_order`.
- An order preview does not authorize an order.
- The backend requires a separate, explicit user confirmation after the preview.
- A model-generated tool request alone cannot bypass the backend confirmation gate.

These safeguards keep authentication, cart operations, and order placement under backend control rather than relying solely on the AI assistant's instructions.

---

*Twiggy Genie — Secure, tool-driven food ordering through MCP.*