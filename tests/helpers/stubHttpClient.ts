import type { HttpClient, HttpRequest, HttpResponse } from "../../src/http/types";

export type StubResponse =
  | HttpResponse
  | {
      error: Error;
    };

export type RequestMatcher = (request: HttpRequest) => boolean;

interface QueueEntry {
  match: RequestMatcher;
  response: StubResponse | ((request: HttpRequest) => StubResponse);
}

export class StubHttpClient implements HttpClient {
  readonly requests: HttpRequest[] = [];
  private queue: QueueEntry[] = [];

  enqueue(match: RequestMatcher, response: QueueEntry["response"]): void {
    this.queue.push({ match, response });
  }

  async request(request: HttpRequest): Promise<HttpResponse> {
    this.requests.push(request);

    const entry = this.queue.shift();
    if (!entry) {
      throw new Error(`No stubbed response for ${request.method} ${request.url}`);
    }

    if (!entry.match(request)) {
      throw new Error(`Unexpected request for ${request.method} ${request.url}`);
    }

    const response =
      typeof entry.response === "function" ? entry.response(request) : entry.response;

    if ("error" in response) {
      throw response.error;
    }

    return response;
  }
}
