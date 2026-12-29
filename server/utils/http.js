export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const fail = (status, message) => { throw new HttpError(status, message); };

export function paging(req, size = 10) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  return { page, size, offset: (page - 1) * size };
}
export const search = (value) => `%${String(value ?? '').trim().slice(0, 100).replace(/[\\%_]/g, '\\$&')}%`;
export const id = (value) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 2147483647) fail(404, 'Not found');
  return n;
};
