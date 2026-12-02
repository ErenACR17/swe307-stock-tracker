// Same shape as the API error body: { error: "CODE", message: "text" } (docs/api-endpoints.md, section 1)
export class ApiError extends Error {
  constructor(status, error, message) {
    super(message);
    this.name = "ApiError";
    this.status = status; // 400, 401, 403, 404, 409
    this.error = error; // e.g. "INSUFFICIENT_STOCK"
  }
}
