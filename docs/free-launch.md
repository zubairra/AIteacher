# Free launch

OrbitTeach can run with no teacher or student API key and no chalk charges. The server calls OpenRouter with `OPENROUTER_API_KEY`. That value is server-only. Do not put it in a `NEXT_PUBLIC_` variable, a log line, or the repository.

## When it is on

`FREE_LAUNCH` defaults to on while `BILLING_ENABLED` is off.

| `FREE_LAUNCH` | `BILLING_ENABLED` | Result |
| --- | --- | --- |
| unset | off | Free launch on |
| unset | on | Free launch off. Plans and chalks work as they do today. |
| `true` or `1` | on or off | Free launch on. Chalks are not spent. |
| `false` or `0` | off | Free launch off. The older `FREE_LESSON_DAILY_CAP` applies, and the app asks for a key when the server key is missing. |
| `false` or `0` | on | Plans and chalks are enforced again. |

While free launch is on:

- Signed-in teachers and students can create lessons, use the tutor, chat, and the classroom tools without saving a key.
- Calls that are not using a teacher's saved key use `FREE_LAUNCH_MODEL` (default `deepseek/deepseek-v4-flash`) through OpenRouter. A client-selected model does not replace it.
- A teacher who has saved their own provider key still uses that key and that model.
- The "set up a model" and "add your API key" prompts are hidden on Create Lesson.
- Each user has a UTC daily cap on new lessons and on messages (tutor and classroom chat).

## Variables

Set these in `.env` or `.env.local`, not in the browser.

```
OPENROUTER_API_KEY=
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
FREE_LAUNCH=true
FREE_LAUNCH_MODEL=deepseek/deepseek-v4-flash
FREE_LAUNCH_LESSON_DAILY_CAP=30
FREE_LAUNCH_MESSAGE_DAILY_CAP=80
```

`0` on either cap removes that cap. A non-integer falls back to the default (30 lessons, 80 messages).

Restart the server after changing them. Create Lesson reads the flag on each request.

## Turning it off

Set `FREE_LAUNCH=false`. If `BILLING_ENABLED=true` as well, lesson generation uses the existing trial, chalk hold, and subscription checks. A missing teacher key is required again unless `OPENROUTER_API_KEY` is set for the older fallback, which then uses the first `OPENROUTER_MODELS` entry rather than `FREE_LAUNCH_MODEL`.
