# Setting up the AI Key

To power the **Atam Brain** and **Custom Agents**, you need a Google Generative AI API Key.

## 1. Generate Key
1. Go to [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Click **Create API Key**.
3. Select a project (or create new).
4. Copy the generated key string (starts with `AIza...`).

## 2. Add to Environment
1. Open the file `.env.local` in the root of this project.
2. Add (or update) the following line:

```bash
GOOGLE_GENERATIVE_AI_API_KEY=AIzaSy...your_key_here
```

3. **Restart the server**: Stop the terminal (`Ctrl+C`) and run `npm run dev` again to load the new key.
