"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertCircle,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { TRANSCRIPT_EXAMPLES } from "@/lib/examples";
import type { RecapApiError, RecapResult } from "@/types/recap";
import { ResultPanel } from "./ResultPanel";

const MAX_LENGTH = 50_000;

export function MeetingRecapApp() {
  const [transcript, setTranscript] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [result, setResult] = useState<RecapResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runRecap = async () => {
    const trimmed = transcript.trim();

    if (!trimmed) {
      setValidationError(
        "Пожалуйста, введите текст расшифровки встречи — пустое поле обработать нельзя."
      );
      return;
    }

    if (trimmed.length > MAX_LENGTH) {
      setValidationError(
        `Текст превышает ограничение в ${MAX_LENGTH.toLocaleString("ru-RU")} символов.`
      );
      return;
    }

    setValidationError(null);
    setErrorMessage(null);
    setStatus("loading");

    try {
      const response = await fetch("/api/recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: trimmed }),
      });

      const data = (await response.json().catch(() => null)) as
        | RecapResult
        | RecapApiError
        | null;

      if (!response.ok) {
        const message =
          data && "error" in data && typeof data.error === "string"
            ? data.error
            : "Сервер вернул ошибку. Попробуйте повторить запрос.";
        setErrorMessage(message);
        setStatus("error");
        return;
      }

      if (!data || !("summary" in data) || !Array.isArray(data.tasks)) {
        setErrorMessage(
          "Получен некорректный ответ от сервера. Попробуйте повторить запрос."
        );
        setStatus("error");
        return;
      }

      setResult(data);
      setStatus("success");
    } catch {
      setErrorMessage(
        "Не удалось отправить запрос на сервер. Проверьте подключение к интернету и попробуйте снова."
      );
      setStatus("error");
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (status === "loading") return;
    void runRecap();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      if (status !== "loading") {
        void runRecap();
      }
    }
  };

  const handleSelectExample = (text: string) => {
    setTranscript(text);
    setValidationError(null);
  };

  const handleClear = () => {
    setTranscript("");
    setValidationError(null);
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      {/* Шапка */}
      <header className="mb-8 flex flex-col gap-3 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-teal-50/80 px-3 py-1 text-xs font-medium text-teal-800">
            <Sparkles className="h-3.5 w-3.5" />
            OpenAI
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
            Итоги встречи
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-[15px]">
            Вставьте расшифровку разговора — приложение выделит главные
            договорённости и соберёт список задач без лишних деталей.
          </p>
        </div>
      </header>

      {/* Основная сетка */}
      <main className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Левая колонка: ввод текста */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs sm:p-7 lg:col-span-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="meeting-transcript"
              className="text-sm font-semibold text-stone-900"
            >
              Расшифровка встречи
            </label>

            {transcript.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                disabled={status === "loading"}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Очистить
              </button>
            )}
          </div>

          <textarea
            id="meeting-transcript"
            value={transcript}
            onChange={(e) => {
              setTranscript(e.target.value);
              if (validationError) setValidationError(null);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Например: Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму."
            rows={11}
            aria-invalid={Boolean(validationError)}
            aria-describedby={validationError ? "transcript-error" : "transcript-hint"}
            className={`mt-3 w-full resize-y rounded-xl border bg-stone-50/50 px-4 py-3.5 text-[15px] leading-relaxed text-stone-900 placeholder:text-stone-400 transition-colors focus:bg-white focus:outline-none ${
              validationError
                ? "border-red-400 focus:border-red-500 focus:ring-3 focus:ring-red-100"
                : "border-stone-200 focus:border-teal-600 focus:ring-3 focus:ring-teal-50"
            }`}
          />

          {validationError ? (
            <p
              id="transcript-error"
              role="alert"
              className="mt-2.5 flex items-start gap-1.5 text-sm text-red-600"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{validationError}</span>
            </p>
          ) : (
            <div
              id="transcript-hint"
              className="mt-2.5 flex items-center justify-between text-xs text-stone-400"
            >
              <span>Ctrl + Enter для быстрого запуска</span>
              <span>
                {transcript.length.toLocaleString("ru-RU")} /{" "}
                {MAX_LENGTH.toLocaleString("ru-RU")}
              </span>
            </div>
          )}

          {/* Быстрые примеры */}
          <div className="mt-5 border-t border-stone-100 pt-4">
            <p className="text-xs font-medium text-stone-500">
              Попробовать на примере:
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {TRANSCRIPT_EXAMPLES.map((example) => (
                <button
                  key={example.id}
                  type="button"
                  disabled={status === "loading"}
                  onClick={() => handleSelectExample(example.text)}
                  className="cursor-pointer rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-teal-300 hover:bg-teal-50/60 hover:text-teal-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {example.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={status === "loading"}
            className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-xs transition-all hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:bg-teal-700/70"
          >
            {status === "loading" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Обрабатываем встречу…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Сформировать резюме
              </>
            )}
          </button>
        </form>

        {/* Правая колонка: результат */}
        <div className="lg:col-span-6">
          <ResultPanel
            status={status}
            result={result}
            errorMessage={errorMessage}
            onRetry={() => void runRecap()}
          />
        </div>
      </main>

      {/* Подвал */}
      <footer className="mt-10 border-t border-stone-200/70 pt-5 text-center text-xs text-stone-400">
        Ответственные и сроки указываются только в том случае, если они явно
        прозвучали на встрече.
      </footer>
    </div>
  );
}
