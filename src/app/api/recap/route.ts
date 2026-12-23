import { NextResponse } from "next/server";
import {
  generateMeetingRecap,
  MAX_TRANSCRIPT_LENGTH,
  RecapServiceError,
} from "@/lib/openai";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Некорректный формат запроса. Ожидался JSON." },
      { status: 400 }
    );
  }

  const transcript =
    body && typeof body === "object" && "transcript" in body
      ? (body as { transcript: unknown }).transcript
      : undefined;

  if (typeof transcript !== "string" || transcript.trim().length === 0) {
    return NextResponse.json(
      { error: "Введите текст расшифровки встречи перед запуском обработки." },
      { status: 400 }
    );
  }

  const trimmed = transcript.trim();

  if (trimmed.length > MAX_TRANSCRIPT_LENGTH) {
    return NextResponse.json(
      {
        error: `Текст слишком длинный (${trimmed.length.toLocaleString("ru-RU")} симв.). Максимум — ${MAX_TRANSCRIPT_LENGTH.toLocaleString("ru-RU")} символов.`,
      },
      { status: 400 }
    );
  }

  try {
    const result = await generateMeetingRecap(trimmed);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof RecapServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    return NextResponse.json(
      { error: "Произошла внутренняя ошибка сервера. Попробуйте повторить запрос." },
      { status: 500 }
    );
  }
}
