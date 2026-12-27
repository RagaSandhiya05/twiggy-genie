## 🧪 Genie Evaluation

Twiggy Genie includes a model-assisted evaluation runner to assess the AI assistant's decision-making and conversational ordering behavior.

The evaluation runner is intended for smoke testing and model-assisted assessment. It complements, but does not replace, deterministic backend tests.

### Running the Evaluation

**1. Configure Gemini**

Set the following variables in the backend environment:

```env
GEMINI_API_KEY=your-gemini-api-key
AI_MODEL=gemini-3.5-flash-lite
```

**2. Enable the evaluation endpoint**

For isolated local evaluation only, set:

```env
ENABLE_EVAL_TOKEN=true
```

Keep this disabled in normal and production environments.

**3. Start the backend**

Ensure the FastAPI server is running.

**4. Execute the evaluation script**

From the `backend/` directory:

```bash
python scripts/evaluate.py --delay 5
```

**5. Review the results**

The evaluation generates:

```text
eval_results.json
```

Review the recorded transcripts, assistant decisions, and cases marked `needs_manual_review`.

### Evaluation Cost Estimation

For an approximate Gemini API cost estimate, configure:

```env
PRICE_IN_PER_M=your_input_price_per_million_tokens
PRICE_OUT_PER_M=your_output_price_per_million_tokens
```

Use the current provider pricing in USD per million tokens. These values are optional and intended for rough cost estimation.

### Evaluation Scope and Limitations

- Evaluates assistant decisions and conversational behavior.
- Uses a bundled dataset of 40 sample intents, including repeated patterns.
- Backend safety rules and MCP protocol behavior are evaluated separately through automated tests.
- Heuristic checks may produce false positives and false negatives.
- Cases marked `needs_manual_review` require transcript inspection.
- A stand-in model may pass certain clarification checks without demonstrating genuine food-ordering capability.

**Important:** A dry run using a stand-in model must not be interpreted as a successful live Gemini evaluation. Only results obtained using a valid Gemini API key demonstrate the configured provider's actual behavior.
