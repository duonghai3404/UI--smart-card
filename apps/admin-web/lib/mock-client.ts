import type { DemoData } from './mock-types';

export async function loadDemoData(signal?: AbortSignal): Promise<DemoData> {
  const response = await fetch('/api/mock', { cache: 'no-store', signal });
  if (!response.ok) throw new Error(response.status === 404 ? 'Chế độ demo chưa bật.' : 'Không tải được dữ liệu demo. Hãy chạy script tạo fixture.');
  return response.json() as Promise<DemoData>;
}
