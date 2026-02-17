export class HttpTimeoutError extends Error {
  constructor(message = "Request timed out") {
    super(message);
    this.name = "HttpTimeoutError";
  }
}

export class HttpNetworkError extends Error {
  constructor(message = "Network error") {
    super(message);
    this.name = "HttpNetworkError";
  }
}
