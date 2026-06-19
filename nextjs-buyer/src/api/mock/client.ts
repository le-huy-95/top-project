'use client';

import axios from 'axios';
import { MOCK_BASE_URL } from '@/lib/config';

/** Axios instance gọi sang Shopee mock (nestjs-mockdata) cho phía người mua. */
export const mockApi = axios.create({
  baseURL: MOCK_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

/** Bao bọc phản hồi chuẩn của nestjs-mockdata. */
export interface Envelope<T> {
  error: string;
  message: string;
  response: T;
}
