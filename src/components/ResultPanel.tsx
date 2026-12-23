"use client";

import { useState } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  FileText,
  Loader2,
  RefreshCw,
  User,
} from "lucide-react";
import type { RecapResult } from "@/types/recap";

interface ResultPanelProps {
  status: "idle" | "loading" | "success" | "error";
  result: RecapResult | null;
  errorMessage: string | null;
  onRetry: () => void;
}

function formatRecapForCopy(result: RecapResult): string {
  const lines: string[] = ["Резюме встречи", result.summary, "", "Задачи"];

  if (result.tasks.length === 0) {
    lines.push("На встрече задачи не обсуждались.");
  } else {
    for (const task of result.tasks) {
      const parts: string[] = [];
      if (task.assignee) {
        parts.push(`${task.assignee} — ${task.title}`);
      } else {
        parts.push(task.title);
      }
      if (task.deadline) {
        parts.push(`(срок: ${task.deadline})`);
      }
      lines.push(`• ${parts.join(" ")}`);
    }
  }

  return lines.join("\n");
}

export function ResultPanel({
  status,
  result,
  errorMessage,
  onRetry,
}: ResultPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(formatRecapForCopy(result));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Игнорируем, если буфер обмена недоступен в текущей среде
    }
  };

  if (status === "idle") {
    return (
      <div className="flex h-full min-h-[420px] flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs sm:p-7">
        <div className="my-auto flex flex-col items-center py-10 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-500">
            <ClipboardList className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <h2 className="text-base font-semibold text-stone-900">
            Здесь появятся итоги встречи
          </h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-stone-500">
            Вставьте расшифровку разговора слева и нажмите «Сформировать резюме».
            Мы выделим главное и соберём список задач.
          </p>

          <div className="mt-7 grid w-full max-w-sm grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
            <div className="rounded-xl border border-stone-100 bg-stone-50/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-stone-700">
                <FileText className="h-3.5 w-3.5 text-teal-700" />
                Резюме встречи
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-500">
                Ключевые решения и договорённости без лишней воды
              </p>
            </div>
            <div className="rounded-xl border border-stone-100 bg-stone-50/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-stone-700">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" />
                Список задач
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-500">
                Ответственные и сроки — только если их назвали
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div
        className="flex h-full min-h-[420px] flex-col rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs sm:p-7"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="flex items-center gap-2.5 border-b border-stone-100 pb-4">
          <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
          <span className="text-sm font-medium text-stone-700">
            Анализируем расшифровку встречи…
          </span>
        </div>

        <div className="mt-6 space-y-6">
          <div>
            <div className="h-4 w-36 animate-pulse rounded-md bg-stone-200/80" />
            <div className="mt-3 space-y-2.5">
              <div className="h-3.5 w-full animate-pulse rounded-md bg-stone-100" />
              <div className="h-3.5 w-11/12 animate-pulse rounded-md bg-stone-100" />
              <div className="h-3.5 w-3/4 animate-pulse rounded-md bg-stone-100" />
            </div>
          </div>

          <div className="border-t border-stone-100 pt-6">
            <div className="h-4 w-24 animate-pulse rounded-md bg-stone-200/80" />
            <div className="mt-3 space-y-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="rounded-xl border border-stone-100 bg-stone-50/60 p-3.5"
                >
                  <div className="h-3.5 w-4/5 animate-pulse rounded-md bg-stone-200/70" />
                  <div className="mt-2.5 flex gap-2">
                    <div className="h-5 w-20 animate-pulse rounded-full bg-stone-200/60" />
                    <div className="h-5 w-24 animate-pulse rounded-full bg-stone-100" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div
        className="flex h-full min-h-[420px] flex-col justify-center rounded-2xl border border-red-200/80 bg-white p-6 shadow-xs sm:p-7"
        role="alert"
      >
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <AlertCircle className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <h2 className="text-base font-semibold text-stone-900">
            Не удалось обработать встречу
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            {errorMessage ||
              "Произошла непредвиденная ошибка. Ваш текст сохранён — попробуйте повторить запрос."}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
          >
            <RefreshCw className="h-4 w-4" />
            Повторить запрос
          </button>
        </div>
      </div>
    );
  }

  if (!result) return null;

  return (
    <div
      className="flex h-full min-h-[420px] flex-col rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs sm:p-7"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-3 border-b border-stone-100 pb-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-teal-800">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />
          Результат анализа
        </span>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-50"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-teal-700" />
              Скопировано
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-stone-500" />
              Скопировать итоги
            </>
          )}
        </button>
      </div>

      <div className="mt-6 space-y-7">
        {/* Раздел 1: Краткое резюме */}
        <section aria-labelledby="recap-summary-heading">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-teal-700" strokeWidth={2} />
            <h2
              id="recap-summary-heading"
              className="text-sm font-semibold text-stone-900"
            >
              Резюме встречи
            </h2>
          </div>
          <p className="mt-3 rounded-xl bg-stone-50/90 p-4 text-[15px] leading-relaxed text-stone-800">
            {result.summary}
          </p>
        </section>

        {/* Раздел 2: Список задач */}
        <section aria-labelledby="recap-tasks-heading">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-700" strokeWidth={2} />
              <h2
                id="recap-tasks-heading"
                className="text-sm font-semibold text-stone-900"
              >
                Задачи
              </h2>
            </div>
            {result.tasks.length > 0 && (
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600">
                {result.tasks.length}
              </span>
            )}
          </div>

          {result.tasks.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-stone-200 bg-stone-50/50 p-4 text-sm text-stone-600">
              На этой встрече задачи не обсуждались.
            </div>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {result.tasks.map((task, index) => (
                <li
                  key={`${task.title}-${index}`}
                  className="rounded-xl border border-stone-200/80 bg-white p-3.5 transition-colors hover:border-stone-300"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-50 text-xs font-semibold text-teal-800">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] leading-snug font-medium text-stone-900">
                        {task.title}
                      </p>

                      {(task.assignee || task.deadline) && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {task.assignee && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700">
                              <User className="h-3 w-3 text-stone-500" />
                              {task.assignee}
                            </span>
                          )}
                          {task.deadline && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                              <Calendar className="h-3 w-3 text-amber-700" />
                              {task.deadline}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
