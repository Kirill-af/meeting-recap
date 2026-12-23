import type { RecapResult, RecapTask } from "@/types/recap";

const DEFAULT_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_MODEL = "gpt-4o-mini";
const REQUEST_TIMEOUT_MS = 35_000;

export const MAX_TRANSCRIPT_LENGTH = 50_000;

const SYSTEM_PROMPT = `Ты — ассистент, который анализирует текстовую расшифровку рабочей встречи и составляет краткое резюме со списком задач.

Твоя задача — вернуть СТРОГО валидный JSON без пояснений, markdown-оберток и лишнего текста.

Формат ответа:
{
  "summary": "Краткое резюме встречи (1–4 предложения, по сути: главные темы и принятые решения).",
  "tasks": [
    {
      "title": "Конкретная формулировка задачи",
      "assignee": "Имя ответственного или null",
      "deadline": "Срок выполнения задачи или null"
    }
  ]
}

Критически важные правила:
1. Язык ответа должен совпадать с языком расшифровки (если встреча на русском — отвечай на русском).
2. НЕ выдумывай ответственных и сроки. Указывай "assignee" и "deadline" ТОЛЬКО если они явно названы в тексте для этой конкретной задачи. В остальных случаях ставь null.
3. Различай общую дату события/релиза и срок конкретной задачи. Например, если сказано «Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму», то пятница — это дата выпуска первой версии (она идет в резюме), а у задач Ани и Бориса поле "deadline" должно быть null, так как их личные сроки не уточнялись.
4. Если на встрече не обсуждались задачи, верни пустой массив: "tasks": [].
5. Формулируй задачи ясно и кратко, начиная с глагола (например: «Подготовить макет», «Проверить форму»). Не дублируй имя ответственного внутри поля "title", если оно уже вынесено в "assignee".
6. Если текст расшифровки очень короткий, все равно сформулируй аккуратное и точное резюме, не добавляя фактов, которых не было в тексте.`;

export class RecapServiceError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = "RecapServiceError";
    this.status = status;
  }
}

function normalizeOptionalString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === "null" || trimmed === "—") {
    return null;
  }
  return trimmed;
}

function parseRecapJson(rawContent: string): RecapResult {
  let cleaned = rawContent
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  // Если модель добавила текст до или после JSON-объекта, вырезаем сам объект
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new RecapServiceError(
      "Модель вернула ответ в неожиданном формате. Попробуйте повторить запрос.",
      502
    );
  }

  if (!parsed || typeof parsed !== "object") {
    throw new RecapServiceError(
      "Не удалось разобрать структуру ответа модели. Попробуйте повторить запрос.",
      502
    );
  }

  const record = parsed as Record<string, unknown>;
  const summary =
    typeof record.summary === "string" ? record.summary.trim() : "";

  if (!summary) {
    throw new RecapServiceError(
      "Модель не смогла сформировать резюме. Попробуйте повторить запрос.",
      502
    );
  }

  const rawTasks = Array.isArray(record.tasks) ? record.tasks : [];
  const tasks: RecapTask[] = rawTasks
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      title: typeof item.title === "string" ? item.title.trim() : "",
      assignee: normalizeOptionalString(item.assignee),
      deadline: normalizeOptionalString(item.deadline),
    }))
    .filter((task) => task.title.length > 0);

  return { summary, tasks };
}

export async function generateMeetingRecap(transcript: string): Promise<RecapResult> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  if (!apiKey) {
    throw new RecapServiceError(
      "На сервере не настроен ключ OPENAI_API_KEY. Добавьте его в переменные окружения и перезапустите приложение.",
      500
    );
  }

  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || DEFAULT_BASE_URL)
    .replace(/\/+$/, "")
    .replace(/\/chat\/completions$/i, "");
  const apiUrl = `${baseUrl}/chat/completions`;
  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL;
  const isDefaultOpenAI = baseUrl === DEFAULT_BASE_URL;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const requestBody: Record<string, unknown> = {
    model,
    temperature: 0.2,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `Вот текстовая расшифровка встречи:\n\n${transcript}`,
      },
    ],
  };

  if (isDefaultOpenAI) {
    requestBody.response_format = { type: "json_object" };
  }

  try {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new RecapServiceError(
          "Ошибка авторизации в OpenAI API. Проверьте корректность OPENAI_API_KEY.",
          502
        );
      }
      if (response.status === 429) {
        throw new RecapServiceError(
          "Превышен лимит запросов или квота OpenAI API. Проверьте баланс и повторите попытку чуть позже.",
          429
        );
      }
      if (response.status >= 500) {
        throw new RecapServiceError(
          "Сервис OpenAI временно недоступен. Попробуйте повторить запрос чуть позже.",
          503
        );
      }

      let providerDetail = "";
      try {
        const errJson = (await response.json()) as {
          error?: { message?: string };
        };
        if (errJson?.error?.message) {
          providerDetail = ` (${errJson.error.message})`;
        }
      } catch {
        // ignore non-JSON error body
      }

      throw new RecapServiceError(
        `Не удалось обработать встречу (код ответа API: ${response.status})${providerDetail}.`,
        502
      );
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new RecapServiceError(
        "OpenAI вернул пустой ответ. Попробуйте повторить запрос.",
        502
      );
    }

    return parseRecapJson(content);
  } catch (error) {
    if (error instanceof RecapServiceError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new RecapServiceError(
        "Превышено время ожидания ответа от языковой модели. Попробуйте повторить запрос.",
        504
      );
    }

    console.error("[recap] Ошибка запроса к OpenAI:", error);

    throw new RecapServiceError(
      "Не удалось связаться с сервером OpenAI. Проверьте подключение и повторите попытку.",
      502
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
