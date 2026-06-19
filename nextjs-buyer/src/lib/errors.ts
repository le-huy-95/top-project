import axios from 'axios';

/** Lấy thông điệp lỗi thân thiện từ AxiosError (hoặc lỗi bất kỳ). */
export function getErrorMessage(
  error: unknown,
  fallback = 'Đã có lỗi xảy ra',
): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string | string[] }
      | undefined;
    if (data?.message) {
      return Array.isArray(data.message)
        ? data.message.join(', ')
        : data.message;
    }
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
}
