export interface RecapTask {
  title: string;
  assignee: string | null;
  deadline: string | null;
}

export interface RecapResult {
  summary: string;
  tasks: RecapTask[];
}

export interface RecapApiError {
  error: string;
}
