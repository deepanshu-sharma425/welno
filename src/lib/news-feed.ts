import type { News } from '@/data/news';
import { readNews } from './news';

let list: News[] = [];
/** What the server said last. */
export const fetchedNews = () => list;
/** Asks the server what's new. Without a connection, it's what it said before. */
export async function fetchNews(): Promise<News[]> {
  try {
    const response = await fetch('/api/news');
    if (response.ok) list = readNews(await response.json());
  } catch {
    // Offline.
  }
  return list;
}
